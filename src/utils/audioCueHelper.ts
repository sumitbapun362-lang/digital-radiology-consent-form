import { FormId, LanguageCode } from '../types/consent';

export const LANGUAGE_SPEECH_NAMES: Record<LanguageCode, string> = {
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

// Sarvam AI uses `od-IN` for Odia (whereas BCP-47/HTML uses `or` / `or-IN`).
export const SARVAM_LANG_CODES: Record<LanguageCode, string> = {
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

// AI4Bharat IndicTrans2 uses FLORES-200 script-qualified codes.
export const INDICTRANS2_LANG_CODES: Record<LanguageCode, string> = {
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

export function getSarvamLangCode(lang: LanguageCode): string {
  return SARVAM_LANG_CODES[lang] || 'en-IN';
}

export function getIndicTrans2LangCode(lang: LanguageCode): string {
  return INDICTRANS2_LANG_CODES[lang] || 'eng_Latn';
}

// Minimal valid 44-byte silent WAV data URI used solely to unlock browser autoplay inside user click gestures.
export const SILENT_UNLOCK_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

export function shouldMuteVideoElement(_lang: LanguageCode, hasVideoUrl: boolean): boolean {
  return hasVideoUrl;
}

export function usesExternalTtsAudio(_lang: LanguageCode, _hasVideoUrl: boolean): boolean {
  return true;
}

export function buildTtsCacheKey(formId: FormId, lang: LanguageCode, sceneIndex: number): string {
  return `form-${formId}:${lang}:scene-${sceneIndex}`;
}

export function buildStaticAudioUrl(formId: FormId, lang: LanguageCode, sceneIndex: number): string {
  return `/assets/audio/form-${formId}/${lang}/scene-${sceneIndex}.mp3`;
}

export interface TtsRequestPayload {
  text: string;
  lang: LanguageCode;
  languageName: string;
  cacheKey: string;
}

export function buildTtsRequestPayload(params: {
  formId: FormId;
  lang: LanguageCode;
  sceneIndex: number;
  text: string;
}): TtsRequestPayload {
  return {
    text: params.text.trim(),
    lang: params.lang,
    languageName: LANGUAGE_SPEECH_NAMES[params.lang],
    cacheKey: buildTtsCacheKey(params.formId, params.lang, params.sceneIndex),
  };
}

export function getPrefetchSceneIndices(currentIndex: number, totalScenes: number): number[] {
  if (totalScenes <= 0) return [];
  const safeCurrent = Math.max(0, Math.min(totalScenes - 1, currentIndex));
  const indices = [safeCurrent];
  if (safeCurrent + 1 < totalScenes) {
    indices.push(safeCurrent + 1);
  }
  return indices;
}

export function calculateFittedPlaybackRate(audioDurationSec: number, sceneWindowSec: number): number {
  if (!Number.isFinite(audioDurationSec) || audioDurationSec <= 0) return 1;
  if (!Number.isFinite(sceneWindowSec) || sceneWindowSec <= 0) return 1;

  const targetMaxSec = Math.max(1, sceneWindowSec - 0.3);
  if (audioDurationSec <= targetMaxSec) {
    return 1;
  }

  const ratio = audioDurationSec / targetMaxSec;
  return Math.min(1.28, Math.max(1, Number(ratio.toFixed(2))));
}

export function shouldPauseVideoAtSceneBoundary(params: {
  currentTimeSec: number;
  sceneEndSec?: number;
  totalDurationSec: number;
  externalTtsNeeded: boolean;
  isAudioSpeaking: boolean;
}): boolean {
  if (!params.externalTtsNeeded || !params.isAudioSpeaking) return false;
  if (typeof params.sceneEndSec !== 'number' || !Number.isFinite(params.sceneEndSec)) return false;
  if (params.sceneEndSec >= params.totalDurationSec) return false;
  return (
    params.currentTimeSec >= params.sceneEndSec - 0.15 &&
    params.currentTimeSec <= params.sceneEndSec + 0.6
  );
}

export interface SpeechVoiceCandidate {
  lang: string;
  name?: string;
  localService?: boolean;
}

export function findMatchingSpeechSynthesisVoice<T extends SpeechVoiceCandidate>(
  voices: T[],
  lang: LanguageCode,
  targetTag: string
): T | null {
  if (!voices || voices.length === 0) return null;
  const normalizedTag = targetTag.toLowerCase();
  const normalizedLang = lang.toLowerCase();

  const exactMatch = voices.find((v) => v.lang.toLowerCase() === normalizedTag);
  if (exactMatch) return exactMatch;

  const prefixMatch = voices.find((v) => {
    const voiceLang = v.lang.toLowerCase();
    return voiceLang === normalizedLang || voiceLang.startsWith(`${normalizedLang}-`);
  });

  return prefixMatch || null;
}
