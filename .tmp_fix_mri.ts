import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import { PATIENT_TRANSLATIONS } from './src/i18n/translations.ts';

const execFileAsync = promisify(execFile);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
if (!GEMINI_API_KEY) throw new Error('Missing GEMINI_API_KEY');

const ttsAi = new GoogleGenAI({ apiKey: GEMINI_API_KEY, apiVersion: 'v1beta' });
const sttAi = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

const LANG_NAMES: Record<string, string> = {
  en: 'English', hi: 'Hindi', or: 'Odia', te: 'Telugu', ta: 'Tamil',
  bn: 'Bengali', kn: 'Kannada', ml: 'Malayalam', mr: 'Marathi', pa: 'Punjabi', as: 'Assamese',
};

const TARGETS: Array<[string, number]> = [
  ['kn', 1],
  ['ml', 0],
  ['ml', 1],
  ['pa', 3],
  ['as', 5],
];

const ALREADY_REGENED = new Set(['hi:4', 'or:3', 'or:4', 'kn:1', 'ml:0', 'ml:1', 'pa:3', 'as:5']);

const FF_FILTER = 'highpass=f=85,lowpass=f=8000,equalizer=f=220:t=q:w=1.2:g=-1.5,equalizer=f=2700:t=q:w=1.1:g=2.5,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120,silenceremove=start_periods=1:start_silence=0.1:start_threshold=-42dB,loudnorm=I=-14:TP=-1.0:LRA=7';

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function synthTts(text: string, lang: string): Promise<Buffer> {
  const languageName = LANG_NAMES[lang] || 'English';
  const styleInstruction = `Calm, warm, authoritative hospital medical narrator speaking clearly and fluently in ${languageName} with crisp articulation, natural sentence pauses, and zero repetition.`;
  const models = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  for (let round = 0; round < 6; round++) {
    for (const model of models) {
      try {
        const res = await ttsAi.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text, speechMetadata: { style: styleInstruction } }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
        });
        const b64 = res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (b64) {
          console.log(`  Synthesized via ${model}`);
          return Buffer.from(b64, 'base64');
        }
      } catch (err: any) {
        const msg = String(err?.message || err);
        console.log(`  [${model}] err: ${msg.slice(0, 140)}`);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          continue;
        }
        throw err;
      }
    }
    console.log('  Both TTS models hit 429, sleeping 32s...');
    await sleep(32000);
  }
  throw new Error('Exhausted TTS retries');
}

async function masterAudio(inputPath: string, outPath: string) {
  const tmpOut = path.join(os.tmpdir(), `master-${crypto.randomUUID()}.mp3`);
  await execFileAsync('ffmpeg', [
    '-y', '-i', inputPath,
    '-ar', '24000', '-ac', '1',
    '-af', FF_FILTER,
    '-c:a', 'libmp3lame', '-b:a', '96k',
    tmpOut,
  ]);
  await fs.copyFile(tmpOut, outPath);
  await fs.unlink(tmpOut);
}

async function probeDuration(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath,
  ]);
  return parseFloat(stdout.trim());
}

async function transcribeStt(mp3Path: string, lang: string): Promise<string> {
  const buf = await fs.readFile(mp3Path);
  const res = await sttAi.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { data: buf.toString('base64'), mimeType: 'audio/mp3' } },
          { text: `Transcribe this ${LANG_NAMES[lang]} medical audio accurately in its original script. Output only the spoken transcript.` },
        ],
      },
    ],
  });
  return (res.text || '').trim();
}

async function main() {
  for (const [lang, idx] of TARGETS) {
    const caption = PATIENT_TRANSLATIONS[lang as keyof typeof PATIENT_TRANSLATIONS].video.B[idx].caption;
    const outPath = path.resolve(`/app/applet/public/assets/audio/form-B/${lang}/scene-${idx}.mp3`);
    console.log(`\nRegenerating ${lang}:${idx}...`);
    const wavBuf = await synthTts(caption, lang);
    const tmpIn = path.join(os.tmpdir(), `in-${crypto.randomUUID()}.wav`);
    await fs.writeFile(tmpIn, wavBuf);
    await masterAudio(tmpIn, outPath);
    await fs.unlink(tmpIn);
    const dur = await probeDuration(outPath);
    console.log(`  Saved ${outPath} (${dur.toFixed(2)}s)`);
    await sleep(6000);
  }

  console.log('\nApplying FFmpeg clarity mastering to remaining 69 form-B MP3s...');
  const langs = Object.keys(LANG_NAMES);
  for (const lang of langs) {
    for (let idx = 0; idx < 7; idx++) {
      if (ALREADY_REGENED.has(`${lang}:${idx}`)) continue;
      const p = path.resolve(`/app/applet/public/assets/audio/form-B/${lang}/scene-${idx}.mp3`);
      await masterAudio(p, p);
    }
  }
  console.log('Done mastering all remaining form-B MP3s.');

  console.log('\nSTT verifying all 8 regenerated scenes:');
  for (const key of ['hi:4', 'or:3', 'or:4', 'kn:1', 'ml:0', 'ml:1', 'pa:3', 'as:5']) {
    const [lang, idxStr] = key.split(':');
    const idx = Number(idxStr);
    const p = path.resolve(`/app/applet/public/assets/audio/form-B/${lang}/scene-${idx}.mp3`);
    const transcript = await transcribeStt(p, lang);
    const dur = await probeDuration(p);
    console.log(`[${key}] (${dur.toFixed(2)}s)`);
    console.log(`  EXPECTED: ${PATIENT_TRANSLATIONS[lang as keyof typeof PATIENT_TRANSLATIONS].video.B[idx].caption}`);
    console.log(`  HEARD:    ${transcript}`);
    await sleep(3000);
  }

  console.log('\nAll form-B durations:');
  const durMap: Record<string, number[]> = {};
  for (const lang of langs) {
    durMap[lang] = [];
    for (let idx = 0; idx < 7; idx++) {
      const p = path.resolve(`/app/applet/public/assets/audio/form-B/${lang}/scene-${idx}.mp3`);
      durMap[lang].push(Number((await probeDuration(p)).toFixed(2)));
    }
    console.log(`${lang}: ${JSON.stringify(durMap[lang])}`);
  }
  console.log('ALL_DONE');
}

main().catch((e) => { console.error(e); process.exit(1); });
