import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 3000);
const VALID_LANGS = new Set(['en', 'hi', 'or', 'te', 'ta', 'bn', 'kn', 'ml', 'mr', 'pa', 'as', 'gu']);

const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  or: 'Odia',
  te: 'Telugu',
  ta: 'Tamil',
  bn: 'Bengali',
  kn: 'Kannada',
  ml: 'Malayalam',
  mr: 'Marathi',
  pa: 'Punjabi',
  as: 'Assamese',
  gu: 'Gujarati',
};

const SARVAM_LANG_CODES: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  or: 'od-IN',
  te: 'te-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  pa: 'pa-IN',
  as: 'as-IN',
  gu: 'gu-IN',
};

const SARVAM_TTS_AND_TRANSLATE_SUPPORTED = new Set([
  'en',
  'hi',
  'or',
  'te',
  'ta',
  'bn',
  'kn',
  'ml',
  'mr',
  'pa',
  'gu',
]);

const INDICTRANS2_LANG_CODES: Record<string, string> = {
  en: 'eng_Latn',
  hi: 'hin_Deva',
  or: 'ory_Orya',
  te: 'tel_Telu',
  ta: 'tam_Taml',
  bn: 'ben_Beng',
  kn: 'kan_Knda',
  ml: 'mal_Mlym',
  mr: 'mar_Deva',
  pa: 'pan_Guru',
  as: 'asm_Beng',
  gu: 'guj_Gujr',
};

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
const SARVAM_API_KEY = process.env.SARVAM_API_KEY?.trim() || '';
const INDICTRANS2_ENDPOINT = process.env.INDICTRANS2_ENDPOINT?.trim() || '';
const HF_TOKEN = process.env.HF_TOKEN?.trim() || '';
const TTS_DISK_CACHE_DIR = path.resolve(process.cwd(), '.tts-cache');

const geminiAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta on @google/genai >= 2.29.1.
const ttsAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface CachedAudioEntry {
  buffer: Buffer;
  mimeType: 'audio/mpeg' | 'audio/wav';
}

const MAX_MEMORY_CACHE_ENTRIES = 250;
const audioMemoryCache = new Map<string, CachedAudioEntry>();
const inFlightSyntheses = new Map<string, Promise<CachedAudioEntry>>();

let ffmpegAvailableCache: boolean | null = null;
let geminiTts429CooldownUntil = 0;

async function isFfmpegAvailable(): Promise<boolean> {
  if (ffmpegAvailableCache !== null) return ffmpegAvailableCache;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
    ffmpegAvailableCache = true;
  } catch {
    ffmpegAvailableCache = false;
  }
  return ffmpegAvailableCache;
}

function setBoundedMemoryCache(key: string, value: CachedAudioEntry): void {
  if (audioMemoryCache.has(key)) {
    audioMemoryCache.delete(key);
  } else if (audioMemoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = audioMemoryCache.keys().next().value;
    if (oldestKey) audioMemoryCache.delete(oldestKey);
  }
  audioMemoryCache.set(key, value);
}

function getDiskCachePaths(lang: string, text: string): { mp3Path: string; wavPath: string } {
  const hash = crypto.createHash('sha256').update(`${lang}:${text}`).digest('hex').slice(0, 24);
  return {
    mp3Path: path.join(TTS_DISK_CACHE_DIR, `${lang}-${hash}.mp3`),
    wavPath: path.join(TTS_DISK_CACHE_DIR, `${lang}-${hash}.wav`),
  };
}

async function readDiskCache(lang: string, text: string): Promise<CachedAudioEntry | null> {
  const { mp3Path, wavPath } = getDiskCachePaths(lang, text);
  try {
    const mp3Data = await fs.readFile(mp3Path);
    if (mp3Data.length > 256) {
      return { buffer: mp3Data, mimeType: 'audio/mpeg' };
    }
  } catch {
    // Check WAV fallback cache
  }
  try {
    const wavData = await fs.readFile(wavPath);
    if (wavData.length > 44) {
      return { buffer: wavData, mimeType: 'audio/wav' };
    }
  } catch {
    // Cache miss
  }
  return null;
}

async function writeDiskCache(lang: string, text: string, entry: CachedAudioEntry): Promise<void> {
  try {
    await fs.mkdir(TTS_DISK_CACHE_DIR, { recursive: true });
    const { mp3Path, wavPath } = getDiskCachePaths(lang, text);
    await fs.writeFile(entry.mimeType === 'audio/mpeg' ? mp3Path : wavPath, entry.buffer);
  } catch {
    // Non-fatal if disk cache cannot be written
  }
}

function extensionFromAudioMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) return 'm4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  return 'wav';
}

function normalizeAudioMimeForApi(mimeType: string): string {
  const base = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base.startsWith('audio/')) return base;
  return 'audio/webm';
}

function wrapPcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

/**
 * FFmpeg Voice Clarity Mastering:
 * Removes sub-80Hz rumble, applies speech presence bandpass (80Hz - 7.8kHz),
 * gentle dynamic compression, and EBU R128 loudness normalization (-16 LUFS)
 * so every language voice-over is crisp, loud, and clear on hospital tablets.
 */
async function masterVoiceAudioWithFfmpeg(
  inputBuffer: Buffer,
  inputExt: string
): Promise<CachedAudioEntry> {
  if (!(await isFfmpegAvailable())) {
    if (inputExt === 'pcm') {
      return { buffer: wrapPcm16ToWav(inputBuffer, 24000, 1), mimeType: 'audio/wav' };
    }
    return {
      buffer: inputBuffer,
      mimeType: inputExt === 'mp3' ? 'audio/mpeg' : 'audio/wav',
    };
  }

  const tmpId = crypto.randomUUID();
  const inPath = path.join(os.tmpdir(), `consent-tts-in-${tmpId}.${inputExt}`);
  const outPath = path.join(os.tmpdir(), `consent-tts-out-${tmpId}.mp3`);

  try {
    await fs.writeFile(inPath, inputBuffer);
    const inputArgs =
      inputExt === 'pcm'
        ? ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', inPath]
        : ['-y', '-i', inPath];
    await execFileAsync(
      'ffmpeg',
      [
        ...inputArgs,
        '-ar',
        '24000',
        '-ac',
        '1',
        '-af',
        'highpass=f=85,lowpass=f=8000,equalizer=f=220:t=q:w=1.2:g=-1.5,equalizer=f=2700:t=q:w=1.1:g=2.5,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120,silenceremove=start_periods=1:start_silence=0.1:start_threshold=-42dB,loudnorm=I=-14:TP=-1.0:LRA=7',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '96k',
        outPath,
      ],
      { timeout: 20000 }
    );
    const mastered = await fs.readFile(outPath);
    if (mastered.length > 256) {
      return { buffer: mastered, mimeType: 'audio/mpeg' };
    }
  } catch {
    // Fall back to raw audio if ffmpeg filter fails on unusual input
  } finally {
    await Promise.allSettled([fs.unlink(inPath), fs.unlink(outPath)]);
  }

  if (inputExt === 'pcm') {
    return { buffer: wrapPcm16ToWav(inputBuffer, 24000, 1), mimeType: 'audio/wav' };
  }
  return {
    buffer: inputBuffer,
    mimeType: inputExt === 'mp3' ? 'audio/mpeg' : 'audio/wav',
  };
}

/**
 * FFmpeg Speech-to-Text Pre-Processing:
 * Converts browser microphone recordings (WebM/Opus, M4A, OGG, MP3, WAV) into
 * clean 16kHz mono 16-bit PCM WAV with speech-band filtering & loudness normalization
 * before passing to Sarvam AI Saaras v4 or Gemini Transcribe.
 */
async function prepareAudioForSttWithFfmpeg(
  inputBuffer: Buffer,
  mimeType: string
): Promise<{ audioBuffer: Buffer; mimeType: string; ffmpegProcessed: boolean }> {
  const fallbackMime = normalizeAudioMimeForApi(mimeType);
  const inputExt = extensionFromAudioMime(mimeType);
  if (!(await isFfmpegAvailable())) {
    return { audioBuffer: inputBuffer, mimeType: fallbackMime, ffmpegProcessed: false };
  }

  const tmpId = crypto.randomUUID();
  const inPath = path.join(os.tmpdir(), `consent-stt-in-${tmpId}.${inputExt}`);
  const outPath = path.join(os.tmpdir(), `consent-stt-out-${tmpId}.wav`);

  try {
    await fs.writeFile(inPath, inputBuffer);
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inPath,
        '-ar',
        '16000',
        '-ac',
        '1',
        '-af',
        'highpass=f=85,lowpass=f=7500,loudnorm=I=-16:TP=-1.5:LRA=11',
        '-c:a',
        'pcm_s16le',
        outPath,
      ],
      { timeout: 25000 }
    );
    const cleaned = await fs.readFile(outPath);
    if (cleaned.length > 44) {
      return { audioBuffer: cleaned, mimeType: 'audio/wav', ffmpegProcessed: true };
    }
  } catch (err) {
    console.warn('[STT ffmpeg fallback] Using raw audio buffer:', err instanceof Error ? err.message : err);
  } finally {
    await Promise.allSettled([fs.unlink(inPath), fs.unlink(outPath)]);
  }

  return { audioBuffer: inputBuffer, mimeType: fallbackMime, ffmpegProcessed: false };
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function getHttpStatusFromError(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const e = err as { status?: number; statusCode?: number; code?: number };
    if (typeof e.status === 'number') return e.status;
    if (typeof e.statusCode === 'number') return e.statusCode;
    if (typeof e.code === 'number') return e.code;
  }
  return 500;
}

function parseFriendlyApiError(
  err: unknown,
  status: number,
  defaultCode = 'AUDIO_PIPELINE_ERROR'
): { error: string; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Service request failed.';
  let parsedJson: {
    error?: {
      code?: number;
      status?: string;
      message?: string;
      details?: Array<{ retryDelay?: string }>;
    };
  } | null = null;

  if (rawMessage.trim().startsWith('{')) {
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      parsedJson = null;
    }
  }

  const effectiveStatus = parsedJson?.error?.code || status;
  if (effectiveStatus === 429 || parsedJson?.error?.status === 'RESOURCE_EXHAUSTED') {
    const retryDetail = parsedJson?.error?.details?.find((d) => typeof d.retryDelay === 'string');
    const waitHint = retryDetail?.retryDelay ? ` (retry in ${retryDetail.retryDelay})` : '';
    return {
      error: 'RATE_LIMIT',
      message: `Audio service is temporarily busy${waitHint}. Please wait a moment and try again.`,
    };
  }

  if (effectiveStatus === 403 || effectiveStatus === 400) {
    return {
      error: 'AUTH_OR_REQUEST_ERROR',
      message: parsedJson?.error?.message || rawMessage,
    };
  }

  return {
    error: defaultCode,
    message: parsedJson?.error?.message || rawMessage,
  };
}

function isTransientServerError(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

async function synthesizeWithSarvamTts(text: string, lang: string): Promise<Buffer> {
  const response = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': SARVAM_API_KEY,
    },
    body: JSON.stringify({
      text,
      target_language_code: SARVAM_LANG_CODES[lang] || 'en-IN',
      model: 'bulbul:v4-flash',
      speaker: 'anushka',
      pace: 0.96,
      speech_sample_rate: 24000,
      enable_preprocessing: true,
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const err = new Error(`Sarvam TTS HTTP ${response.status}: ${bodyText || response.statusText}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }

  const data = (await response.json()) as { audios?: string[] };
  const base64Audio = data.audios?.[0];
  if (!base64Audio) {
    throw new Error('Sarvam TTS returned an empty audio array.');
  }
  return Buffer.from(base64Audio, 'base64');
}

async function synthesizeWithGeminiTts(text: string, lang: string): Promise<Buffer> {
  if (!ttsAi) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const languageName = LANGUAGE_DISPLAY_NAMES[lang] || 'English';
  const styleInstruction = `Calm, warm, authoritative hospital medical narrator speaking clearly and fluently in ${languageName} with crisp articulation, natural sentence pauses, and zero repetition.`;

  const maxAttempts = 2;
  const modelsToTry = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ttsAi.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: styleInstruction,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: 'Kore',
                },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error('Gemini TTS returned an empty audio payload.');
        }

        return Buffer.from(base64Audio, 'base64');
      } catch (err) {
        lastError = err;
        const status = getHttpStatusFromError(err);
        if (status === 429) {
          break;
        }
        if (attempt < maxAttempts && isTransientServerError(status)) {
          await sleep(750);
          continue;
        }
        throw err;
      }
    }
  }

  throw lastError;
}

async function synthesizeWithGeminiLiveTts(text: string, lang: string): Promise<Buffer> {
  if (!ttsAi) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const languageName = LANGUAGE_DISPLAY_NAMES[lang] || 'English';
  const pcmChunks: Buffer[] = [];
  let settled = false;
  let resolveDone!: () => void;
  let rejectDone!: (err: unknown) => void;

  const donePromise = new Promise<void>((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  const timeoutHandle = setTimeout(() => {
    if (!settled) {
      settled = true;
      rejectDone(new Error('Gemini Live TTS timed out waiting for audio response.'));
    }
  }, 40000);

  let session: Awaited<ReturnType<typeof ttsAi.live.connect>> | null = null;
  try {
    session = await ttsAi.live.connect({
      model: 'gemini-4-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: 'Kore',
            },
          },
        },
        systemInstruction: `You are a calm, respectful hospital patient-consent narrator fluent in ${languageName}. Read ONLY the exact provided ${languageName} patient medical-consent text aloud once from start to finish at a clear, steady pace. Never repeat any sentence or phrase, and never speak greetings, confirmations, or extra words.`,
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          for (const part of message.serverContent?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              pcmChunks.push(Buffer.from(part.inlineData.data, 'base64'));
            }
          }
          if (message.serverContent?.turnComplete && !settled) {
            settled = true;
            resolveDone();
          }
        },
        onerror: (ev) => {
          if (!settled) {
            settled = true;
            rejectDone(new Error(ev?.message || 'Gemini Live TTS WebSocket error.'));
          }
        },
        onclose: (ev) => {
          if (!settled) {
            settled = true;
            if (pcmChunks.length > 0) {
              resolveDone();
            } else {
              rejectDone(
                new Error(
                  `Gemini Live TTS closed before returning audio (code=${ev?.code ?? 'unknown'}, reason=${ev?.reason || 'none'}).`
                )
              );
            }
          }
        },
      },
    });

    session.sendClientContent({
      turns: [
        {
          role: 'user',
          parts: [{ text: `Read aloud in ${languageName}: ${text}` }],
        },
      ],
      turnComplete: true,
    });

    await donePromise;
  } finally {
    clearTimeout(timeoutHandle);
    try {
      session?.close();
    } catch {
      // Ignore WebSocket close error
    }
  }

  const combined = Buffer.concat(pcmChunks);
  if (combined.length < 512) {
    throw new Error('Gemini Live TTS returned empty PCM audio.');
  }
  return combined;
}

async function synthesizeClarityVoiceOver(text: string, lang: string): Promise<CachedAudioEntry> {
  if (SARVAM_API_KEY && SARVAM_TTS_AND_TRANSLATE_SUPPORTED.has(lang)) {
    try {
      const sarvamWav = await synthesizeWithSarvamTts(text, lang);
      return await masterVoiceAudioWithFfmpeg(sarvamWav, 'wav');
    } catch (sarvamErr) {
      if (!ttsAi) {
        throw sarvamErr;
      }
      // Fall through cleanly to Gemini TTS if Sarvam fails
    }
  }

  const shouldSkipStandardGeminiTts = Date.now() < geminiTts429CooldownUntil;
  let ttsErr: unknown;

  if (!shouldSkipStandardGeminiTts) {
    try {
      const geminiWav = await synthesizeWithGeminiTts(text, lang);
      return await masterVoiceAudioWithFfmpeg(geminiWav, 'wav');
    } catch (err) {
      ttsErr = err;
      if (getHttpStatusFromError(err) === 429) {
        geminiTts429CooldownUntil = Date.now() + 5 * 60 * 1000;
      }
    }
  } else {
    const cooldownErr = new Error('Standard Gemini TTS on brief 429 cooldown; routing to Live voice synthesizer.');
    (cooldownErr as Error & { status?: number }).status = 429;
    ttsErr = cooldownErr;
  }

  try {
    const livePcm = await synthesizeWithGeminiLiveTts(text, lang);
    return await masterVoiceAudioWithFfmpeg(livePcm, 'pcm');
  } catch (liveErr) {
    console.error('[TTS Live fallback failed]', liveErr);
    throw ttsErr;
  }
}

function selectIndicTrans2HfModel(sourceLang: string, targetLang: string): string {
  if (sourceLang === 'en' && targetLang !== 'en') {
    return 'https://router.huggingface.co/hf-inference/models/ai4bharat/indictrans2-en-indic-1B';
  }
  if (sourceLang !== 'en' && targetLang === 'en') {
    return 'https://router.huggingface.co/hf-inference/models/ai4bharat/indictrans2-indic-en-1B';
  }
  return 'https://router.huggingface.co/hf-inference/models/ai4bharat/indictrans2-indic-indic-1B';
}

async function translateWithIndicTrans2(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const endpoint = INDICTRANS2_ENDPOINT || (HF_TOKEN ? selectIndicTrans2HfModel(sourceLang, targetLang) : '');
  if (!endpoint) {
    throw new Error('IndicTrans2 endpoint is not configured.');
  }

  const srcCode = INDICTRANS2_LANG_CODES[sourceLang] || 'eng_Latn';
  const tgtCode = INDICTRANS2_LANG_CODES[targetLang] || 'eng_Latn';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (HF_TOKEN) {
    headers.Authorization = `Bearer ${HF_TOKEN}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      inputs: text,
      text,
      src_lang: srcCode,
      tgt_lang: tgtCode,
      parameters: {
        src_lang: srcCode,
        tgt_lang: tgtCode,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`IndicTrans2 HTTP ${response.status}: ${errText || response.statusText}`);
  }

  const json = (await response.json()) as
    | Array<{ translation_text?: string; generated_text?: string }>
    | { translated_text?: string; translation_text?: string; text?: string; translations?: string[] };

  if (Array.isArray(json) && json[0]) {
    const candidate = json[0].translation_text || json[0].generated_text;
    if (candidate?.trim()) return candidate.trim();
  } else if (json && !Array.isArray(json)) {
    const candidate =
      json.translated_text || json.translation_text || json.text || json.translations?.[0];
    if (candidate?.trim()) return candidate.trim();
  }

  throw new Error('IndicTrans2 returned an unexpected response payload.');
}

async function translateWithSarvam(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const response = await fetch('https://api.sarvam.ai/translate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': SARVAM_API_KEY,
    },
    body: JSON.stringify({
      input: text,
      source_language_code: SARVAM_LANG_CODES[sourceLang] || 'auto',
      target_language_code: SARVAM_LANG_CODES[targetLang] || 'en-IN',
      model: 'mayura:v1',
      mode: 'formal',
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Sarvam Translate HTTP ${response.status}: ${errText || response.statusText}`);
  }

  const data = (await response.json()) as { translated_text?: string };
  if (!data.translated_text?.trim()) {
    throw new Error('Sarvam Translate returned an empty translation.');
  }
  return data.translated_text.trim();
}

async function translateWithGemini(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<{ translatedText: string; model: string }> {
  if (!geminiAi) {
    const err = new Error('GEMINI_API_KEY is not configured for translation.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const sourceName = LANGUAGE_DISPLAY_NAMES[sourceLang] || 'source language';
  const targetName = LANGUAGE_DISPLAY_NAMES[targetLang] || 'English';

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    try {
      const response = await geminiAi.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Translate the following hospital radiology clinical or patient-consent text from ${sourceName} into ${targetName}.
Rules:
- Keep every medical fact, symptom, and risk intact (do not add, remove, soften, or exaggerate).
- Use clear, plain, respectful language suitable for medical records or patient understanding.
- Output ONLY the translated text with no quotes or preamble.

Text:
${text}`,
              },
            ],
          },
        ],
      });

      const translated = response.text?.trim();
      if (translated) {
        return { translatedText: translated, model: modelName };
      }
    } catch (err) {
      lastError = err;
      const status = getHttpStatusFromError(err);
      if (status === 503 || status === 429 || status === 500 || status === 502) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Translation model returned empty output.');
}

async function translateMedicalText(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<{ translatedText: string; engine: string }> {
  if (sourceLang === targetLang) {
    return { translatedText: text, engine: 'passthrough' };
  }

  if (INDICTRANS2_ENDPOINT || HF_TOKEN) {
    try {
      const translatedText = await translateWithIndicTrans2(text, sourceLang, targetLang);
      return { translatedText, engine: 'indictrans2-ai4bharat' };
    } catch {
      // Fall through cleanly to Sarvam / Gemini
    }
  }

  if (
    SARVAM_API_KEY &&
    SARVAM_TTS_AND_TRANSLATE_SUPPORTED.has(sourceLang) &&
    SARVAM_TTS_AND_TRANSLATE_SUPPORTED.has(targetLang)
  ) {
    try {
      const translatedText = await translateWithSarvam(text, sourceLang, targetLang);
      return { translatedText, engine: 'sarvam-mayura-v1' };
    } catch {
      // Fall through cleanly to Gemini
    }
  }

  const res = await translateWithGemini(text, sourceLang, targetLang);
  return { translatedText: res.translatedText, engine: res.model };
}

async function transcribeWithSarvamStt(wavBuffer: Buffer, lang: string): Promise<string> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(wavBuffer)], { type: 'audio/wav' });
  form.append('file', blob, 'recording.wav');
  form.append('model', 'saaras:v4');
  form.append('language_code', SARVAM_LANG_CODES[lang] || 'unknown');
  form.append('mode', 'transcribe');

  const response = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: {
      'api-subscription-key': SARVAM_API_KEY,
    },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const err = new Error(`Sarvam STT HTTP ${response.status}: ${errText || response.statusText}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }

  const data = (await response.json()) as { transcript?: string };
  return (data.transcript || '').trim();
}

async function transcribeWithGeminiStt(
  audioBuffer: Buffer,
  mimeType: string,
  lang: string
): Promise<{ transcript: string; model: string }> {
  if (!ttsAi && !geminiAi) {
    const err = new Error('GEMINI_API_KEY is not configured for Speech-to-Text.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const isAuto = !lang || lang === 'auto';
  const langName = isAuto ? '' : LANGUAGE_DISPLAY_NAMES[lang] || 'English';
  const promptText = isAuto
    ? 'Transcribe this hospital radiology clinical dictation accurately in the exact language spoken. Return ONLY the exact spoken transcript with clean punctuation and no commentary. If there is only silence or noise with no speech, return an empty string.'
    : `Transcribe this hospital radiology clinical dictation accurately in ${langName}. Return ONLY the exact spoken transcript with clean punctuation and no commentary. If there is only silence or noise with no speech, return an empty string.`;

  const base64Audio = audioBuffer.toString('base64');
  const normalizedMime = normalizeAudioMimeForApi(mimeType);
  let lastError: unknown;

  // Primary: gemini-3.5-transcribe via v1beta Interactions API
  if (ttsAi) {
    try {
      const interaction = await ttsAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: base64Audio,
            mime_type: normalizedMime,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        store: false,
      });
      const transcript = (interaction.output_text || '').trim();
      return { transcript, model: 'gemini-3.5-transcribe' };
    } catch (err) {
      lastError = err;
      const status = getHttpStatusFromError(err);
      if (status === 400 || status === 403) {
        console.warn('[STT interactions fallback]', err instanceof Error ? err.message : err);
      }
    }
  }

  // Fallback: generateContent on transcribe / multimodal models
  const client = geminiAi || ttsAi;
  if (client) {
    const fallbackModels = ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    for (const modelName of fallbackModels) {
      try {
        const response = await client.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: base64Audio,
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
          ],
        });

        const transcript = (response.text || '').trim();
        if (transcript) {
          return { transcript, model: modelName };
        }
        return { transcript: '', model: modelName };
      } catch (err) {
        lastError = err;
        const status = getHttpStatusFromError(err);
        if (status === 429 || isTransientServerError(status)) {
          continue;
        }
        throw err;
      }
    }
  }

  if (lastError) throw lastError;
  return { transcript: '', model: 'gemini-3.5-transcribe' };
}

async function transcribeCleanAudio(
  rawBuffer: Buffer,
  mimeType: string,
  lang: string
): Promise<{ transcript: string; engine: string; ffmpegProcessed: boolean }> {
  const { audioBuffer, mimeType: effectiveMime, ffmpegProcessed } = await prepareAudioForSttWithFfmpeg(
    rawBuffer,
    mimeType
  );

  if (SARVAM_API_KEY) {
    try {
      const transcript = await transcribeWithSarvamStt(audioBuffer, lang === 'auto' ? 'unknown' : lang);
      return { transcript, engine: 'sarvam-saaras-v4', ffmpegProcessed };
    } catch (sarvamErr) {
      if (!geminiAi && !ttsAi) {
        throw sarvamErr;
      }
    }
  }

  const sttRes = await transcribeWithGeminiStt(audioBuffer, effectiveMime, lang);
  return { transcript: sttRes.transcript, engine: sttRes.model, ffmpegProcessed };
}

async function startServer() {
  const app = express();
  const smallJsonParser = express.json({ limit: '64kb' });
  const audioJsonParser = express.json({ limit: '15mb' });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/audio-tools/status', async (_req: Request, res: Response) => {
    const ffmpeg = await isFfmpegAvailable();
    res.json({
      ffmpeg,
      geminiConfigured: Boolean(geminiAi),
      sarvamConfigured: Boolean(SARVAM_API_KEY),
      indicTrans2Configured: Boolean(INDICTRANS2_ENDPOINT || HF_TOKEN),
      supportedLanguages: Array.from(VALID_LANGS),
    });
  });

  app.get('/api/tts/status', async (_req: Request, res: Response) => {
    const ffmpeg = await isFfmpegAvailable();
    res.json({
      configured: Boolean(ttsAi || SARVAM_API_KEY),
      ffmpeg,
      sarvamConfigured: Boolean(SARVAM_API_KEY),
      indicTrans2Configured: Boolean(INDICTRANS2_ENDPOINT || HF_TOKEN),
      model: SARVAM_API_KEY ? 'sarvam-bulbul-v4-flash' : 'gemini-3.8-flash-lite-tts',
      supportedLanguages: Array.from(VALID_LANGS),
    });
  });

  app.post('/api/tts', smallJsonParser, async (req: Request, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : 'en';
    const customCacheKey = typeof req.body?.cacheKey === 'string' ? req.body.cacheKey.trim() : '';

    if (!rawText) {
      res.status(400).json({ error: 'INVALID_TEXT', message: 'Text is required for TTS synthesis.' });
      return;
    }
    if (rawText.length > 2000) {
      res.status(400).json({ error: 'TEXT_TOO_LONG', message: 'Text exceeds 2000 character limit.' });
      return;
    }
    if (!VALID_LANGS.has(lang)) {
      res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE', message: `Unsupported language code: ${lang}` });
      return;
    }

    const memKey = customCacheKey ? `${lang}:${customCacheKey}:${rawText}` : `${lang}:${rawText}`;
    const memCached = audioMemoryCache.get(memKey);
    if (memCached) {
      res.setHeader('Content-Type', memCached.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(memCached.buffer);
      return;
    }

    const diskCached = await readDiskCache(lang, rawText);
    if (diskCached) {
      setBoundedMemoryCache(memKey, diskCached);
      res.setHeader('Content-Type', diskCached.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(diskCached.buffer);
      return;
    }

    if (!ttsAi && !SARVAM_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'Server text-to-speech is not configured (GEMINI_API_KEY or SARVAM_API_KEY missing).',
      });
      return;
    }

    try {
      let pending = inFlightSyntheses.get(memKey);
      if (!pending) {
        pending = synthesizeClarityVoiceOver(rawText, lang);
        inFlightSyntheses.set(memKey, pending);
      }

      const audioEntry = await pending;
      setBoundedMemoryCache(memKey, audioEntry);
      await writeDiskCache(lang, rawText, audioEntry);

      res.setHeader('Content-Type', audioEntry.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioEntry.buffer);
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const parsed = parseFriendlyApiError(err, status, 'TTS_SYNTHESIS_FAILED');
      const httpCode = status >= 400 && status < 600 ? status : 502;
      res.status(httpCode).json(parsed);
    } finally {
      inFlightSyntheses.delete(memKey);
    }
  });

  app.post('/api/translate', smallJsonParser, async (req: Request, res: Response) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const sourceLang = typeof req.body?.sourceLang === 'string' ? req.body.sourceLang.trim() : 'en';
    const targetLang = typeof req.body?.targetLang === 'string' ? req.body.targetLang.trim() : 'en';

    if (!text) {
      res.status(400).json({ error: 'INVALID_TEXT', message: 'Text is required for translation.' });
      return;
    }
    if (text.length > 4000) {
      res.status(400).json({ error: 'TEXT_TOO_LONG', message: 'Text exceeds 4000 character limit.' });
      return;
    }
    if (!VALID_LANGS.has(sourceLang) || !VALID_LANGS.has(targetLang)) {
      res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE', message: 'Unsupported source or target language.' });
      return;
    }

    if (!INDICTRANS2_ENDPOINT && !HF_TOKEN && !SARVAM_API_KEY && !geminiAi) {
      res.status(503).json({
        error: 'TRANSLATION_UNCONFIGURED',
        message: 'Translation backend requires INDICTRANS2_ENDPOINT, HF_TOKEN, SARVAM_API_KEY, or GEMINI_API_KEY.',
      });
      return;
    }

    try {
      const result = await translateMedicalText(text, sourceLang, targetLang);
      res.json({
        translatedText: result.translatedText,
        sourceLang,
        targetLang,
        engine: result.engine,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const parsed = parseFriendlyApiError(err, status, 'TRANSLATION_FAILED');
      res.status(status >= 400 && status < 600 ? status : 502).json(parsed);
    }
  });

  app.post('/api/stt', audioJsonParser, async (req: Request, res: Response) => {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : 'auto';

    if (!audioBase64) {
      res.status(400).json({ error: 'INVALID_AUDIO', message: 'Audio payload is required for Speech-to-Text.' });
      return;
    }
    if (lang !== 'auto' && !VALID_LANGS.has(lang)) {
      res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE', message: `Unsupported language code: ${lang}` });
      return;
    }
    if (!SARVAM_API_KEY && !geminiAi) {
      res.status(503).json({
        error: 'STT_UNCONFIGURED',
        message: 'Speech-to-Text is not configured on the server (GEMINI_API_KEY or SARVAM_API_KEY missing).',
      });
      return;
    }

    const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
    const rawBuffer = Buffer.from(cleanBase64, 'base64');
    if (rawBuffer.length < 128) {
      res.status(400).json({ error: 'AUDIO_TOO_SHORT', message: 'Recorded audio is too short to transcribe.' });
      return;
    }
    if (rawBuffer.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'AUDIO_TOO_LARGE', message: 'Audio clip exceeds 10 MB limit.' });
      return;
    }

    try {
      const result = await transcribeCleanAudio(rawBuffer, mimeType, lang);
      res.json({
        transcript: result.transcript,
        lang,
        engine: result.engine,
        ffmpegProcessed: result.ffmpegProcessed,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const parsed = parseFriendlyApiError(err, status, 'STT_FAILED');
      res.status(status >= 400 && status < 600 ? status : 502).json(parsed);
    }
  });

  app.post('/api/audio-translate', audioJsonParser, async (req: Request, res: Response) => {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const sourceLang = typeof req.body?.sourceLang === 'string' ? req.body.sourceLang.trim() : 'en';
    const targetLang = typeof req.body?.targetLang === 'string' ? req.body.targetLang.trim() : 'hi';

    if (!audioBase64) {
      res.status(400).json({ error: 'INVALID_AUDIO', message: 'Audio payload is required.' });
      return;
    }
    if (!VALID_LANGS.has(sourceLang) || !VALID_LANGS.has(targetLang)) {
      res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE', message: 'Unsupported source or target language.' });
      return;
    }

    const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
    const rawBuffer = Buffer.from(cleanBase64, 'base64');
    if (rawBuffer.length < 128) {
      res.status(400).json({ error: 'AUDIO_TOO_SHORT', message: 'Audio is too short.' });
      return;
    }

    try {
      const sttResult = await transcribeCleanAudio(rawBuffer, mimeType, sourceLang);
      if (!sttResult.transcript) {
        res.status(422).json({ error: 'EMPTY_TRANSCRIPT', message: 'Could not detect clear speech in audio.' });
        return;
      }

      const translationResult = await translateMedicalText(sttResult.transcript, sourceLang, targetLang);
      const audioOut = await synthesizeClarityVoiceOver(translationResult.translatedText, targetLang);

      res.json({
        sourceTranscript: sttResult.transcript,
        translatedText: translationResult.translatedText,
        sourceLang,
        targetLang,
        engines: {
          stt: sttResult.engine,
          translate: translationResult.engine,
          ffmpegMastered: true,
        },
        audioBase64: audioOut.buffer.toString('base64'),
        mimeType: audioOut.mimeType,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const parsed = parseFriendlyApiError(err, status, 'AUDIO_TRANSLATE_FAILED');
      res.status(status >= 400 && status < 600 ? status : 502).json(parsed);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Radiology e-Consent server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
