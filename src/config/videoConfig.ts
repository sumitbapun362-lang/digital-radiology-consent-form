import { FormId, LanguageCode } from '../types/consent';

/**
 * Video source configuration per form per language.
 * Currently `videoUrl` is `null`, so the tablet renders the built-in animated SVG/CSS explainer
 * alongside Web SpeechSynthesis voice & translated captions.
 * To deploy real hospital-recorded MP4/WebM videos later, set `videoUrl` to the asset URL.
 */
export interface FormVideoSourceEntry {
  videoUrl: string | null;
  durationSeconds: number;
  speechLangTag: string;
}

export const SPEECH_LANG_TAGS: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  or: 'or-IN',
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

const UPLOADED_CONTRAST_VIDEO_URL = '/assets/aistudio/contrast_risks_with_sound_aea8c5a8.mp4';

export const VIDEO_SOURCE_CONFIG: Record<FormId, Record<LanguageCode, FormVideoSourceEntry>> = {
  A: {
    en: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'en-IN' },
    hi: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'hi-IN' },
    or: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'or-IN' },
    te: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'te-IN' },
    ta: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'ta-IN' },
    bn: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'bn-IN' },
    kn: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'kn-IN' },
    ml: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'ml-IN' },
    mr: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'mr-IN' },
    pa: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'pa-IN' },
    as: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'as-IN' },
    gu: { videoUrl: UPLOADED_CONTRAST_VIDEO_URL, durationSeconds: 66, speechLangTag: 'gu-IN' },
  },
  B: {
    en: { videoUrl: null, durationSeconds: 100, speechLangTag: 'en-IN' },
    hi: { videoUrl: null, durationSeconds: 108, speechLangTag: 'hi-IN' },
    or: { videoUrl: null, durationSeconds: 128, speechLangTag: 'or-IN' },
    te: { videoUrl: null, durationSeconds: 119, speechLangTag: 'te-IN' },
    ta: { videoUrl: null, durationSeconds: 133, speechLangTag: 'ta-IN' },
    bn: { videoUrl: null, durationSeconds: 117, speechLangTag: 'bn-IN' },
    kn: { videoUrl: null, durationSeconds: 114, speechLangTag: 'kn-IN' },
    ml: { videoUrl: null, durationSeconds: 109, speechLangTag: 'ml-IN' },
    mr: { videoUrl: null, durationSeconds: 101, speechLangTag: 'mr-IN' },
    pa: { videoUrl: null, durationSeconds: 105, speechLangTag: 'pa-IN' },
    as: { videoUrl: null, durationSeconds: 116, speechLangTag: 'as-IN' },
    gu: { videoUrl: null, durationSeconds: 116, speechLangTag: 'gu-IN' },
  },
  C: {
    en: { videoUrl: null, durationSeconds: 48, speechLangTag: 'en-IN' },
    hi: { videoUrl: null, durationSeconds: 48, speechLangTag: 'hi-IN' },
    or: { videoUrl: null, durationSeconds: 48, speechLangTag: 'or-IN' },
    te: { videoUrl: null, durationSeconds: 48, speechLangTag: 'te-IN' },
    ta: { videoUrl: null, durationSeconds: 48, speechLangTag: 'ta-IN' },
    bn: { videoUrl: null, durationSeconds: 48, speechLangTag: 'bn-IN' },
    kn: { videoUrl: null, durationSeconds: 48, speechLangTag: 'kn-IN' },
    ml: { videoUrl: null, durationSeconds: 48, speechLangTag: 'ml-IN' },
    mr: { videoUrl: null, durationSeconds: 48, speechLangTag: 'mr-IN' },
    pa: { videoUrl: null, durationSeconds: 48, speechLangTag: 'pa-IN' },
    as: { videoUrl: null, durationSeconds: 48, speechLangTag: 'as-IN' },
    gu: { videoUrl: null, durationSeconds: 48, speechLangTag: 'gu-IN' },
  },
};
