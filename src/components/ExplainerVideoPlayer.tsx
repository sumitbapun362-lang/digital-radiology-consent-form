import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SPEECH_LANG_TAGS, VIDEO_SOURCE_CONFIG } from '../config/videoConfig';
import { LANGUAGE_OPTIONS, PATIENT_TRANSLATIONS } from '../i18n/translations';
import { FormId, LanguageCode } from '../types/consent';
import {
  buildStaticAudioUrl,
  buildTtsCacheKey,
  buildTtsRequestPayload,
  calculateFittedPlaybackRate,
  findMatchingSpeechSynthesisVoice,
  LANGUAGE_SPEECH_NAMES,
  shouldMuteVideoElement,
  shouldPauseVideoAtSceneBoundary,
  SILENT_UNLOCK_WAV_DATA_URI,
  usesExternalTtsAudio,
} from '../utils/audioCueHelper';

interface ExplainerVideoPlayerProps {
  formId: FormId;
  formIndex: number;
  totalForms: number;
  onUnlockNext: () => void;
  onBackToLanguage: () => void;
}

type AudioPlaybackStatus = 'idle' | 'loading' | 'playing' | 'fallback_voice' | 'native_video' | 'error';

// Session-level client cache for synthesized WAV Blob URLs so language switches & replays are instant.
const ttsBlobUrlCache = new Map<string, string>();
const inFlightTtsFetches = new Map<string, Promise<string>>();

class TtsEndpointError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function fetchSceneTtsBlobUrl(params: {
  formId: FormId;
  lang: LanguageCode;
  sceneIndex: number;
  text: string;
}): Promise<string> {
  const cacheKey = buildTtsCacheKey(params.formId, params.lang, params.sceneIndex);
  const existingUrl = ttsBlobUrlCache.get(cacheKey);
  if (existingUrl) {
    return existingUrl;
  }

  const pending = inFlightTtsFetches.get(cacheKey);
  if (pending) {
    return pending;
  }

  const requestPromise = (async () => {
    // 1. Prefer pre-bundled static MP3 audio clip if available (zero latency, zero API quota usage)
    try {
      const staticUrl = buildStaticAudioUrl(params.formId, params.lang, params.sceneIndex);
      const staticRes = await fetch(staticUrl);
      const contentType = staticRes.headers.get('content-type') || '';
      if (staticRes.ok && contentType.startsWith('audio/')) {
        const audioBlob = await staticRes.blob();
        if (audioBlob.size > 512) {
          const blobUrl = URL.createObjectURL(audioBlob);
          ttsBlobUrlCache.set(cacheKey, blobUrl);
          return blobUrl;
        }
      }
    } catch {
      // Fall through to live server Gemini TTS endpoint
    }

    // 2. Live Gemini TTS endpoint with server-side memory + disk cache
    const payload = buildTtsRequestPayload(params);
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let errCode = 'TTS_FAILED';
      let errMsg = `Audio synthesis failed (HTTP ${res.status}).`;
      try {
        const body = (await res.json()) as { error?: string; message?: string };
        if (body?.error) errCode = body.error;
        if (body?.message) errMsg = body.message;
      } catch {
        // Ignore JSON parse fallback
      }
      throw new TtsEndpointError(res.status, errCode, errMsg);
    }

    const wavBlob = await res.blob();
    if (!wavBlob || wavBlob.size === 0) {
      throw new TtsEndpointError(502, 'EMPTY_AUDIO', 'Received empty audio from server.');
    }

    const blobUrl = URL.createObjectURL(wavBlob);
    ttsBlobUrlCache.set(cacheKey, blobUrl);
    return blobUrl;
  })();

  inFlightTtsFetches.set(cacheKey, requestPromise);
  try {
    return await requestPromise;
  } finally {
    inFlightTtsFetches.delete(cacheKey);
  }
}

function SceneIllustration({ formId, sceneIndex }: { formId: FormId; sceneIndex: number }) {
  // Language-neutral vector scenes grounded in form concepts (no hardcoded English text)
  if (formId === 'A') {
    if (sceneIndex === 0) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="130" cy="78" r="44" fill="#E2E8F0" stroke="#1D4ED8" strokeWidth="5" />
          <circle cx="130" cy="78" r="22" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <rect x="75" y="112" width="110" height="14" rx="4" fill="#334155" />
          <circle cx="285" cy="74" r="36" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="4" />
          <line x1="285" y1="74" x2="285" y2="50" stroke="#1D4ED8" strokeWidth="4" strokeLinecap="round" />
          <line x1="285" y1="74" x2="304" y2="85" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <text x="285" y="130" textAnchor="middle" fill="#1E293B" fontSize="14" fontWeight="700">
            4h / 6h
          </text>
        </svg>
      );
    }
    if (sceneIndex === 1) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="55" y="34" width="125" height="92" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
          <text x="117" y="88" textAnchor="middle" fill="#1D4ED8" fontSize="28" fontWeight="700">1</text>
          <rect x="220" y="34" width="125" height="92" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
          <text x="282" y="88" textAnchor="middle" fill="#1D4ED8" fontSize="28" fontWeight="700">2</text>
        </svg>
      );
    }
    if (sceneIndex === 2) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="55" y="34" width="125" height="92" rx="10" fill="#FEF2F2" stroke="#DC2626" strokeWidth="2" />
          <text x="117" y="88" textAnchor="middle" fill="#991B1B" fontSize="28" fontWeight="700">3</text>
          <rect x="220" y="34" width="125" height="92" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
          <text x="282" y="88" textAnchor="middle" fill="#1D4ED8" fontSize="28" fontWeight="700">4</text>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
        <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
        <circle cx="200" cy="80" r="44" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="4" />
        <text x="200" y="90" textAnchor="middle" fill="#1D4ED8" fontSize="34" fontWeight="700">?</text>
      </svg>
    );
  }

  if (formId === 'B') {
    if (sceneIndex === 0) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="200" cy="80" r="54" fill="none" stroke="#93C5FD" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="200" cy="80" r="38" fill="none" stroke="#1D4ED8" strokeWidth="4" />
          <circle cx="200" cy="80" r="20" fill="#FFFFFF" stroke="#334155" strokeWidth="3" />
          <text x="200" y="85" textAnchor="middle" fill="#1D4ED8" fontSize="13" fontWeight="700">MRI</text>
        </svg>
      );
    }
    if (sceneIndex === 1) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <path d="M200 28 L252 48 V84 C252 114 226 132 200 140 C174 132 148 114 148 84 V48 Z" fill="#FEF2F2" stroke="#DC2626" strokeWidth="4" />
          <line x1="200" y1="62" x2="200" y2="96" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />
          <line x1="183" y1="79" x2="217" y2="79" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
    }
    if (sceneIndex === 2) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="200" cy="80" r="46" fill="#FEF2F2" stroke="#DC2626" strokeWidth="5" />
          <circle cx="200" cy="80" r="20" fill="none" stroke="#475569" strokeWidth="4" />
          <line x1="167" y1="47" x2="233" y2="113" stroke="#DC2626" strokeWidth="5" />
        </svg>
      );
    }
    if (sceneIndex === 3) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="75" y="100" width="170" height="16" rx="5" fill="#CBD5E1" />
          <rect x="95" y="84" width="120" height="14" rx="6" fill="#1D4ED8" />
          <circle cx="226" cy="88" r="11" fill="#1D4ED8" />
          <circle cx="305" cy="70" r="28" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="3" />
          <text x="305" y="75" textAnchor="middle" fill="#1D4ED8" fontSize="13" fontWeight="700">45–60m</text>
        </svg>
      );
    }
    if (sceneIndex === 4) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="172" y="34" width="56" height="84" rx="10" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="3" />
          <rect x="184" y="24" width="32" height="12" rx="4" fill="#334155" />
          <path d="M200 56 C214 74 214 96 200 96 C186 96 186 74 200 56 Z" fill="#1D4ED8" />
        </svg>
      );
    }
    if (sceneIndex === 5) {
      return (
        <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
          <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="200" cy="80" r="42" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="4" />
          <path d="M184 82 Q200 62 216 82" fill="none" stroke="#1D4ED8" strokeWidth="4" strokeLinecap="round" />
          <circle cx="200" cy="96" r="5" fill="#1D4ED8" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
        <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
        <rect x="130" y="32" width="140" height="96" rx="10" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="3" />
        <line x1="154" y1="60" x2="236" y2="60" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
        <line x1="154" y1="80" x2="220" y2="80" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
        <path d="M180 105 L194 117 L224 91" fill="none" stroke="#1D4ED8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Form C Sedation
  return (
    <svg viewBox="0 0 400 160" className="w-full h-36" aria-hidden="true">
      <rect x="20" y="12" width="360" height="136" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
      <circle cx="200" cy="80" r="44" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="4" />
      <text x="200" y="90" textAnchor="middle" fill="#1D4ED8" fontSize="28" fontWeight="700">
        {sceneIndex + 1} / 4
      </text>
    </svg>
  );
}

export function ExplainerVideoPlayer({
  formId,
  onUnlockNext,
  onBackToLanguage,
}: ExplainerVideoPlayerProps) {
  const { activeSession, updateSession } = useApp();
  const lang: LanguageCode = activeSession?.patientLanguage || 'en';
  const ui = PATIENT_TRANSLATIONS.en.ui;
  const videoContent = PATIENT_TRANSLATIONS[lang].video[formId];
  const config = VIDEO_SOURCE_CONFIG[formId][lang];
  const duration = config.durationSeconds;
  const scenes = videoContent;
  const hasVideoUrl = Boolean(config.videoUrl);
  const externalTtsNeeded = usesExternalTtsAudio(lang, hasVideoUrl);
  const videoMuted = shouldMuteVideoElement(lang, hasVideoUrl);

  const alreadyDone = activeSession?.patientProgress[formId]?.videoCompleted || false;

  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(alreadyDone ? duration : 0);
  const [hasCompleted, setHasCompleted] = useState(alreadyDone);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioPlaybackStatus>(
    externalTtsNeeded ? 'idle' : 'native_video'
  );
  const [audioError, setAudioError] = useState<string | null>(null);
  const [speechVoices, setSpeechVoices] = useState<SpeechSynthesisVoice[]>([]);

  const lastSpokenSceneRef = useRef<number>(-1);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackSessionTokenRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const serverTtsMissingKeyRef = useRef<boolean>(false);
  const isAudioSpeakingRef = useRef<boolean>(false);
  const videoPausedForAudioRef = useRef<boolean>(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Listen to browser voiceschanged so device speechSynthesis fallback has populated voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        setSpeechVoices(window.speechSynthesis.getVoices());
      } catch {
        // Ignore browser voice query issues
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  const sceneDuration = duration / scenes.length;
  const matchedIdx = scenes.findIndex(
    (s) =>
      typeof s.startSec === 'number' &&
      typeof s.endSec === 'number' &&
      elapsed >= s.startSec &&
      elapsed < s.endSec
  );
  const currentSceneIdx =
    matchedIdx >= 0
      ? matchedIdx
      : elapsed >= duration
        ? scenes.length - 1
        : Math.min(scenes.length - 1, Math.floor(elapsed / sceneDuration));
  const currentScene = scenes[currentSceneIdx];

  const getSceneWindowSec = useCallback(
    (idx: number) => {
      const s = scenes[idx];
      if (s && typeof s.startSec === 'number' && typeof s.endSec === 'number') {
        return Math.max(1, s.endSec - s.startSec);
      }
      return Math.max(1, sceneDuration);
    },
    [scenes, sceneDuration]
  );

  const stopAllExternalAudio = useCallback(() => {
    playbackSessionTokenRef.current += 1;
    isAudioSpeakingRef.current = false;
    videoPausedForAudioRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const pauseExternalAudio = useCallback(() => {
    playbackSessionTokenRef.current += 1;
    isAudioSpeakingRef.current = false;
    videoPausedForAudioRef.current = false;
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const tryBrowserSpeechFallback = useCallback(
    (idx: number, serverErrMessage?: string): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAudioStatus('error');
        setAudioError(
          serverErrMessage ||
            `Audio playback unavailable for ${LANGUAGE_SPEECH_NAMES[lang]} on this browser.`
        );
        return false;
      }

      const availableVoices =
        speechVoices.length > 0 ? speechVoices : window.speechSynthesis.getVoices();
      const targetTag = SPEECH_LANG_TAGS[lang];
      const matchingVoice = findMatchingSpeechSynthesisVoice(availableVoices, lang, targetTag);

      if (!matchingVoice) {
        setAudioStatus('error');
        setAudioError(
          serverErrMessage
            ? `${serverErrMessage} This device also does not have a matching ${LANGUAGE_SPEECH_NAMES[lang]} speech voice installed.`
            : `No ${LANGUAGE_SPEECH_NAMES[lang]} voice-over audio is available on this device.`
        );
        return false;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(scenes[idx].caption);
        utter.voice = matchingVoice;
        utter.lang = matchingVoice.lang;
        utter.rate = 0.95;
        utter.volume = isAudioMuted ? 0 : 1;
        isAudioSpeakingRef.current = true;
        utter.onend = () => {
          isAudioSpeakingRef.current = false;
        };
        utter.onerror = () => {
          isAudioSpeakingRef.current = false;
        };
        window.speechSynthesis.speak(utter);
        setAudioError(null);
        setAudioStatus('fallback_voice');
        return true;
      } catch {
        isAudioSpeakingRef.current = false;
        setAudioStatus('error');
        setAudioError(
          serverErrMessage ||
            `Unable to play ${LANGUAGE_SPEECH_NAMES[lang]} voice-over on this device.`
        );
        return false;
      }
    },
    [isAudioMuted, lang, scenes, speechVoices]
  );

  const playTtsForScene = useCallback(
    async (idx: number) => {
      if (!externalTtsNeeded) {
        setAudioError(null);
        setAudioStatus('native_video');
        return;
      }

      const sceneText = scenes[idx]?.caption;
      if (!sceneText) return;

      const token = ++playbackSessionTokenRef.current;

      // If server already reported missing GEMINI_API_KEY, go directly to OS voice check/error
      if (serverTtsMissingKeyRef.current) {
        tryBrowserSpeechFallback(
          idx,
          'Voice-over service is not configured on the server (GEMINI_API_KEY missing).'
        );
        return;
      }

      const cacheKey = buildTtsCacheKey(formId, lang, idx);
      const cachedUrl = ttsBlobUrlCache.get(cacheKey);

      const startAudioElementWithUrl = async (url: string) => {
        if (token !== playbackSessionTokenRef.current || !isPlayingRef.current) return;
        const audio = audioRef.current;
        if (!audio) return;

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }

        const windowSec = getSceneWindowSec(idx);
        audio.pause();
        audio.src = url;
        audio.muted = isAudioMuted;
        audio.volume = 1;
        audio.currentTime = 0;

        audio.onloadedmetadata = () => {
          if (token !== playbackSessionTokenRef.current || !audioRef.current) return;
          audioRef.current.playbackRate = calculateFittedPlaybackRate(
            audioRef.current.duration,
            windowSec
          );
        };
        const resumeHeldVideoIfNeeded = () => {
          if (!videoPausedForAudioRef.current) return;
          videoPausedForAudioRef.current = false;
          if (isPlayingRef.current && videoRef.current && videoRef.current.paused) {
            void videoRef.current.play().catch(() => {
              // Ignore browser autoplay interruption
            });
          }
        };

        audio.onended = () => {
          if (token === playbackSessionTokenRef.current) {
            isAudioSpeakingRef.current = false;
            resumeHeldVideoIfNeeded();
          }
        };
        audio.onerror = () => {
          if (token === playbackSessionTokenRef.current) {
            isAudioSpeakingRef.current = false;
            resumeHeldVideoIfNeeded();
          }
        };

        try {
          isAudioSpeakingRef.current = true;
          await audio.play();
          if (token === playbackSessionTokenRef.current) {
            setAudioError(null);
            setAudioStatus('playing');
          }
        } catch (playErr) {
          isAudioSpeakingRef.current = false;
          if (token === playbackSessionTokenRef.current) {
            const msg = playErr instanceof Error ? playErr.message : 'Browser blocked audio playback.';
            setAudioStatus('error');
            setAudioError(`Tap Play to enable audio: ${msg}`);
          }
        }
      };

      if (cachedUrl) {
        await startAudioElementWithUrl(cachedUrl);
        return;
      }

      setAudioStatus('loading');
      setAudioError(null);

      try {
        const blobUrl = await fetchSceneTtsBlobUrl({
          formId,
          lang,
          sceneIndex: idx,
          text: sceneText,
        });
        await startAudioElementWithUrl(blobUrl);
      } catch (err) {
        if (token !== playbackSessionTokenRef.current) return;
        if (err instanceof TtsEndpointError && err.code === 'GEMINI_API_KEY_MISSING') {
          serverTtsMissingKeyRef.current = true;
        }
        const errMessage =
          err instanceof Error ? err.message : 'Failed to load translated voice-over audio.';
        tryBrowserSpeechFallback(idx, errMessage);
      }
    },
    [
      externalTtsNeeded,
      formId,
      getSceneWindowSec,
      isAudioMuted,
      lang,
      scenes,
      tryBrowserSpeechFallback,
    ]
  );

  // Sync mute state on active media elements
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = videoMuted || isAudioMuted;
      videoRef.current.volume = 1;
    }
    if (audioRef.current) {
      audioRef.current.muted = isAudioMuted;
      audioRef.current.volume = 1;
    }
  }, [videoMuted, isAudioMuted]);

  // Pre-fetch only the immediate next scene while actively playing to avoid consuming API RPM before Play is pressed
  useEffect(() => {
    if (!isPlaying || !externalTtsNeeded || serverTtsMissingKeyRef.current) return;

    const nextIdx = currentSceneIdx + 1;
    if (nextIdx >= scenes.length) return;
    const nextCaption = scenes[nextIdx]?.caption;
    if (!nextCaption) return;
    const key = buildTtsCacheKey(formId, lang, nextIdx);
    if (ttsBlobUrlCache.has(key)) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || serverTtsMissingKeyRef.current) return;
      void fetchSceneTtsBlobUrl({ formId, lang, sceneIndex: nextIdx, text: nextCaption }).catch(
        (err) => {
          if (err instanceof TtsEndpointError && err.code === 'GEMINI_API_KEY_MISSING') {
            serverTtsMissingKeyRef.current = true;
          }
        }
      );
    }, 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isPlaying, currentSceneIdx, externalTtsNeeded, formId, lang, scenes]);

  // Cleanup when switching form or unmounting
  useEffect(() => {
    return () => {
      stopAllExternalAudio();
    };
  }, [formId, lang, stopAllExternalAudio]);

  // Animated SVG timer for Form B / C / non-MP4 explainers (waits gracefully if audio is finishing a sentence)
  useEffect(() => {
    if (!isPlaying || hasVideoUrl) return;

    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const activeIdx = scenes.findIndex(
          (s) =>
            typeof s.startSec === 'number' &&
            typeof s.endSec === 'number' &&
            prev >= s.startSec &&
            prev < s.endSec
        );
        const currentBucketEnd =
          activeIdx >= 0 && typeof scenes[activeIdx]?.endSec === 'number'
            ? scenes[activeIdx].endSec!
            : (Math.floor(prev / sceneDuration) + 1) * sceneDuration;
        const nextRaw = Math.min(duration, +(prev + 0.25).toFixed(2));
        // Hold just before scene transition if spoken audio is still finishing its sentence
        if (
          isAudioSpeakingRef.current &&
          nextRaw >= currentBucketEnd - 0.15 &&
          prev < currentBucketEnd &&
          currentBucketEnd < duration
        ) {
          return prev;
        }
        if (nextRaw >= duration) {
          window.clearInterval(timer);
          setIsPlaying(false);
        }
        return nextRaw;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [isPlaying, hasVideoUrl, duration, sceneDuration, scenes]);

  // Unlock Next once full duration reached
  useEffect(() => {
    if (elapsed >= duration && !hasCompleted) {
      setHasCompleted(true);
      if (activeSession) {
        updateSession(activeSession.id, (sess) => ({
          ...sess,
          patientProgress: {
            ...sess.patientProgress,
            [formId]: {
              ...sess.patientProgress[formId],
              videoCompleted: true,
            },
          },
        }));
      }
    }
  }, [elapsed, duration, hasCompleted, activeSession, formId, updateSession]);

  // Trigger scene voice-over whenever scene index advances while playing
  useEffect(() => {
    if (!isPlaying) return;
    if (lastSpokenSceneRef.current !== currentSceneIdx) {
      lastSpokenSceneRef.current = currentSceneIdx;
      void playTtsForScene(currentSceneIdx);
    }
  }, [isPlaying, currentSceneIdx, playTtsForScene]);

  const unlockAudioElementOnUserGesture = () => {
    if (!externalTtsNeeded || !audioRef.current) return;
    const cacheKey = buildTtsCacheKey(formId, lang, currentSceneIdx);
    if (!ttsBlobUrlCache.has(cacheKey)) {
      try {
        audioRef.current.src = SILENT_UNLOCK_WAV_DATA_URI;
        audioRef.current.muted = false;
        audioRef.current.volume = 1;
        void audioRef.current.play().catch(() => {
          // Ignore unlock race errors
        });
      } catch {
        // Ignore unlock errors
      }
    }
  };

  const handlePlayPause = () => {
    if (!activeSession) return;

    if (hasVideoUrl && videoRef.current) {
      if (videoRef.current.paused) {
        unlockAudioElementOnUserGesture();
        if (videoRef.current.currentTime >= duration - 0.1) {
          videoRef.current.currentTime = 0;
          setElapsed(0);
          lastSpokenSceneRef.current = -1;
        }
        videoRef.current.muted = videoMuted || isAudioMuted;
        videoRef.current.volume = 1;
        isPlayingRef.current = true;
        setIsPlaying(true);
        void videoRef.current.play().catch(() => {
          // Ignore browser autoplay interruption errors
        });
        if (!externalTtsNeeded) {
          setAudioStatus('native_video');
          setAudioError(null);
        } else {
          lastSpokenSceneRef.current = currentSceneIdx;
          void playTtsForScene(currentSceneIdx);
        }
      } else {
        videoRef.current.pause();
        pauseExternalAudio();
        lastSpokenSceneRef.current = -1;
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (externalTtsNeeded) {
          setAudioStatus('idle');
        }
      }
      return;
    }

    if (!isPlaying) {
      unlockAudioElementOnUserGesture();
      if (elapsed >= duration) {
        setElapsed(0);
        lastSpokenSceneRef.current = -1;
      }
      isPlayingRef.current = true;
      setIsPlaying(true);
      const targetIdx = elapsed >= duration ? 0 : currentSceneIdx;
      lastSpokenSceneRef.current = targetIdx;
      void playTtsForScene(targetIdx);
    } else {
      pauseExternalAudio();
      lastSpokenSceneRef.current = -1;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setAudioStatus('idle');
    }
  };

  const handleReplay = () => {
    stopAllExternalAudio();
    lastSpokenSceneRef.current = -1;
    unlockAudioElementOnUserGesture();
    if (hasVideoUrl && videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.muted = videoMuted || isAudioMuted;
      videoRef.current.volume = 1;
      setElapsed(0);
      isPlayingRef.current = true;
      setIsPlaying(true);
      void videoRef.current.play().catch(() => {
        // Ignore browser autoplay interruption errors
      });
      if (externalTtsNeeded) {
        lastSpokenSceneRef.current = 0;
        void playTtsForScene(0);
      } else {
        setAudioStatus('native_video');
        setAudioError(null);
      }
      return;
    }
    setElapsed(0);
    isPlayingRef.current = true;
    setIsPlaying(true);
    lastSpokenSceneRef.current = 0;
    void playTtsForScene(0);
  };

  const handleChangeVideoLanguage = (nextLang: LanguageCode) => {
    if (!activeSession) return;
    stopAllExternalAudio();
    lastSpokenSceneRef.current = -1;
    setAudioError(null);

    const nextExternalTts = usesExternalTtsAudio(nextLang, hasVideoUrl);
    setAudioStatus(nextExternalTts ? (isPlaying ? 'loading' : 'idle') : 'native_video');

    if (isPlaying && nextExternalTts && audioRef.current) {
      const nextCacheKey = buildTtsCacheKey(formId, nextLang, currentSceneIdx);
      if (!ttsBlobUrlCache.has(nextCacheKey)) {
        try {
          audioRef.current.src = SILENT_UNLOCK_WAV_DATA_URI;
          audioRef.current.muted = isAudioMuted;
          audioRef.current.volume = 1;
          void audioRef.current.play().catch(() => {
            // Ignore autoplay race errors
          });
        } catch {
          // Ignore unlock errors
        }
      }
    }

    if (videoRef.current) {
      videoRef.current.muted = shouldMuteVideoElement(nextLang, hasVideoUrl) || isAudioMuted;
    }

    updateSession(activeSession.id, (prev) => ({
      ...prev,
      patientLanguage: nextLang,
      explanation: {
        ...prev.explanation,
        language: nextLang,
      },
    }));
  };

  const handleToggleMute = () => {
    setIsAudioMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = videoMuted || next;
      }
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  };

  const progressPct = Math.min(100, Math.round((elapsed / duration) * 100));
  const formTitle =
    formId === 'A' ? ui.formTitleA : formId === 'B' ? ui.formTitleB : ui.formTitleC;
  const currentLangLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === lang)?.englishName || 'English';

  const audioStatusLabel = (() => {
    if (isAudioMuted) return 'Audio muted';
    if (!externalTtsNeeded) return 'English video audio';
    switch (audioStatus) {
      case 'loading':
        return `Loading ${currentLangLabel} voice-over...`;
      case 'playing':
        return `${currentLangLabel} voice-over playing`;
      case 'fallback_voice':
        return `${currentLangLabel} device voice active`;
      case 'error':
        return `${currentLangLabel} audio unavailable`;
      default:
        return `${currentLangLabel} voice-over ready`;
    }
  })();

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      {/* Hidden persistent audio element unlocked by Play/Replay click gestures */}
      <audio ref={audioRef} playsInline preload="auto" aria-hidden="true" className="hidden" />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <p className="text-[0.8em] font-semibold uppercase tracking-wider text-blue-700">
            Form {formId} · Step 1: Animated Video Explanation ({currentLangLabel})
          </p>
          <h1 className="text-[1.3em] font-bold text-slate-900 mt-0.5">{formTitle}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="video-lang-select" className="text-xs font-semibold text-slate-600">
              Video Language:
            </label>
            <select
              id="video-lang-select"
              value={lang}
              onChange={(e) => handleChangeVideoLanguage(e.target.value as LanguageCode)}
              className="min-h-[56px] px-3 border border-slate-300 rounded-lg bg-white text-sm font-semibold text-slate-800"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.englishName} ({opt.nativeLabel})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onBackToLanguage}
            className="min-h-[56px] px-4 border border-slate-300 rounded-lg text-[0.9em] font-medium text-slate-700 inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            {ui.back}
          </button>
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl bg-slate-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.85em] font-semibold text-slate-600">
          <span>{currentScene.title}</span>
          <div className="flex items-center gap-4">
            <span data-testid="audio-status-label" className="inline-flex items-center gap-1.5 text-slate-700">
              {isAudioMuted ? (
                <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
              )}
              <span>{audioStatusLabel}</span>
            </span>
            <span className="text-slate-500">
              {currentSceneIdx + 1} / {scenes.length}
            </span>
          </div>
        </div>

        {/* Uploaded MP4 Video or Built-in Animated SVG Viewport */}
        {config.videoUrl ? (
          <video
            ref={videoRef}
            src={config.videoUrl}
            controls
            playsInline
            muted={videoMuted || isAudioMuted}
            onTimeUpdate={() => {
              const vid = videoRef.current;
              if (!vid) return;
              if (
                shouldPauseVideoAtSceneBoundary({
                  currentTimeSec: vid.currentTime,
                  sceneEndSec: currentScene?.endSec,
                  totalDurationSec: duration,
                  externalTtsNeeded,
                  isAudioSpeaking: isAudioSpeakingRef.current,
                })
              ) {
                if (!vid.paused) {
                  videoPausedForAudioRef.current = true;
                  vid.pause();
                }
                return;
              }
              setElapsed(vid.currentTime);
            }}
            onSeeked={() => {
              const vid = videoRef.current;
              if (!vid) return;
              videoPausedForAudioRef.current = false;
              setElapsed(vid.currentTime);
            }}
            onPlay={() => {
              videoPausedForAudioRef.current = false;
              isPlayingRef.current = true;
              setIsPlaying(true);
            }}
            onPause={() => {
              if (videoPausedForAudioRef.current) {
                return;
              }
              isPlayingRef.current = false;
              setIsPlaying(false);
              pauseExternalAudio();
              lastSpokenSceneRef.current = -1;
              if (externalTtsNeeded) {
                setAudioStatus('idle');
              }
            }}
            onEnded={() => {
              isPlayingRef.current = false;
              setIsPlaying(false);
              pauseExternalAudio();
              setElapsed(duration);
              setHasCompleted(true);
              if (activeSession) {
                updateSession(activeSession.id, (sess) => ({
                  ...sess,
                  patientProgress: {
                    ...sess.patientProgress,
                    [formId]: { ...sess.patientProgress[formId], videoCompleted: true },
                  },
                }));
              }
            }}
            className="w-full rounded-xl border border-slate-200 bg-white max-h-[280px] object-contain"
          />
        ) : (
          <SceneIllustration formId={formId} sceneIndex={currentSceneIdx} />
        )}

        {/* Clear alert if voice-over audio could not be played */}
        {audioError && (
          <div
            role="alert"
            data-testid="audio-error-banner"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900 flex items-start gap-2"
          >
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{audioError}</span>
          </div>
        )}

        {/* Translated Voice-Over Caption Box */}
        <div
          data-testid="video-caption-box"
          className="bg-white border border-slate-300 rounded-xl p-4 text-[1em] leading-relaxed font-medium text-slate-900 min-h-[76px] flex items-center"
        >
          {currentScene.caption}
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[0.8em] font-mono-tabular text-slate-600">
            <span>
              {Math.floor(elapsed)}s / {duration}s
            </span>
            <span>{progressPct}%</span>
          </div>
        </div>

        {/* Touch Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePlayPause}
              className="min-h-[56px] min-w-[140px] px-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-2 text-[0.95em]"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-5 h-5" aria-hidden="true" />
                  {ui.pause}
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" aria-hidden="true" />
                  {ui.play}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReplay}
              className="min-h-[56px] px-5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-lg inline-flex items-center gap-2 text-[0.95em]"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
              {ui.replay}
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isAudioMuted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[56px] px-5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-lg inline-flex items-center gap-2 text-[0.95em]"
            >
              {isAudioMuted ? (
                <>
                  <VolumeX className="w-5 h-5 text-red-700" aria-hidden="true" />
                  <span>Unmute</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5 text-blue-700" aria-hidden="true" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>

          {hasCompleted ? (
            <div className="inline-flex items-center gap-2 text-[0.9em] font-semibold text-blue-800">
              <CheckCircle2 className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <span>{ui.videoCompletedBanner}</span>
            </div>
          ) : (
            <span className="text-[0.85em] text-slate-600">{ui.videoMustFinishHint}</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          disabled={!hasCompleted}
          onClick={onUnlockNext}
          className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-xl inline-flex items-center gap-2 text-[1em]"
        >
          <span>{ui.nextToConsent}</span>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
