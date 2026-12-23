import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { SPEECH_LANG_TAGS } from '../config/videoConfig';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

interface SpeechToTextFieldProps {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  highlightMissing?: boolean;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/mpeg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore browser quirks when probing MIME support
    }
  }
  return '';
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function SpeechToTextField({
  id,
  label,
  value,
  onChange,
  disabled = false,
  placeholder = 'Type or use Speech to Text dictation...',
  rows = 3,
  required = false,
  highlightMissing = false,
}: SpeechToTextFieldProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const modeRef = useRef<'none' | 'recorder' | 'browser_sr'>('none');
  const srFinalBufferRef = useRef('');

  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const stopMeterAndTimer = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mountedRef.current) {
      setMicLevel(0);
      setRecordingSeconds(0);
    }
  };

  const cleanupHardware = () => {
    stopMeterAndTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore cleanup error
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore cleanup error
      }
    }
    mediaRecorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    modeRef.current = 'none';
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupHardware();
    };
  }, []);

  const appendTranscript = (chunk: string) => {
    const clean = chunk.trim();
    if (!clean) return;
    const existing = latestValueRef.current.trim();
    onChange(existing ? `${existing} ${clean}` : clean);
  };

  const startLiveMeter = (stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioContextRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!mountedRef.current || !audioContextRef.current) return;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const deviation = Math.abs(data[i] - 128);
          if (deviation > peak) peak = deviation;
        }
        const normalized = Math.min(100, Math.round((peak / 64) * 100));
        setMicLevel(normalized);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Visual level meter is strictly optional
    }
  };

  const startTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }
    setRecordingSeconds(0);
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      if (mountedRef.current) {
        setRecordingSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }
    }, 500);
  };

  const transcribeBlobViaServer = async (blob: Blob, mimeType: string) => {
    if (!mountedRef.current) return;
    setIsTranscribing(true);
    setSpeechError('');
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || 'audio/webm',
          lang: 'auto',
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        transcript?: string;
        message?: string;
      };

      if (!res.ok) {
        throw new Error(body.message || `Speech transcription failed (HTTP ${res.status}).`);
      }

      const finalText = (body.transcript || '').trim();
      if (!finalText) {
        if (mountedRef.current) {
          setSpeechError(
            'No clear speech was detected. Please speak closer to the microphone and try again.'
          );
        }
        return;
      }
      appendTranscript(finalText);
    } catch (err) {
      if (mountedRef.current) {
        setSpeechError(err instanceof Error ? err.message : 'Unable to transcribe recorded speech.');
      }
    } finally {
      if (mountedRef.current) {
        setIsTranscribing(false);
      }
    }
  };

  const startBrowserSpeechFallback = (): boolean => {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) return false;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = SPEECH_LANG_TAGS.en || 'en-IN';
      srFinalBufferRef.current = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const txt = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            srFinalBufferRef.current = `${srFinalBufferRef.current} ${txt}`.trim();
            if (mountedRef.current) {
              appendTranscript(txt);
            }
          } else {
            interim += txt;
          }
        }
        if (mountedRef.current) {
          setInterimText(interim.trim());
        }
      };

      rec.onerror = (ev) => {
        stopMeterAndTimer();
        modeRef.current = 'none';
        if (!mountedRef.current) return;
        setIsRecording(false);
        setInterimText('');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setSpeechError(
            'Microphone permission was denied. Please allow microphone access in your browser site settings.'
          );
        } else if (ev.error === 'audio-capture') {
          setSpeechError('No working microphone was detected. Please check your device microphone.');
        } else if (ev.error === 'no-speech') {
          setSpeechError('No speech was detected. Please speak closer to the microphone and try again.');
        } else if (ev.error !== 'aborted') {
          setSpeechError(`Speech recognition error (${ev.error}). Please try again or type directly.`);
        }
      };

      rec.onend = () => {
        stopMeterAndTimer();
        recognitionRef.current = null;
        modeRef.current = 'none';
        if (mountedRef.current) {
          setIsRecording(false);
          setInterimText('');
        }
      };

      recognitionRef.current = rec;
      modeRef.current = 'browser_sr';
      rec.start();
      setIsRecording(true);
      startTimer();
      return true;
    } catch {
      recognitionRef.current = null;
      modeRef.current = 'none';
      return false;
    }
  };

  const stopRecording = () => {
    stopMeterAndTimer();

    if (modeRef.current === 'browser_sr') {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      modeRef.current = 'none';
      if (rec) {
        try {
          rec.stop();
        } catch {
          // ignore stop error
        }
      }
      setIsRecording(false);
      setInterimText('');
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        // Flush any buffered audio frames before stopping so final words are not dropped
        if (typeof recorder.requestData === 'function' && recorder.state === 'recording') {
          recorder.requestData();
        }
        recorder.stop();
      } catch {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        modeRef.current = 'none';
      }
    } else {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      modeRef.current = 'none';
    }

    setIsRecording(false);
    setInterimText('');
  };

  const requestMicrophoneStream = async (): Promise<MediaStream> => {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      // Relax audio constraints if a device rejects explicit DSP options
      if (
        err instanceof Error &&
        (err.name === 'OverconstrainedError' || err.name === 'TypeError' || err.name === 'NotSupportedError')
      ) {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      throw err;
    }
  };

  const startRecording = async () => {
    if (disabled || isTranscribing || isRecording) return;
    setSpeechError('');
    setInterimText('');

    const canRecordMedia = Boolean(
      typeof navigator !== 'undefined' &&
        typeof navigator.mediaDevices?.getUserMedia === 'function' &&
        typeof MediaRecorder !== 'undefined'
    );

    if (!canRecordMedia) {
      if (!startBrowserSpeechFallback()) {
        setSpeechError(
          'Live microphone dictation is unavailable in this browser. Please type directly or open in Chrome/Edge.'
        );
      }
      return;
    }

    try {
      // Single owner of the microphone stream to prevent conflicts with SpeechRecognition
      const stream = await requestMicrophoneStream();
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const chosenMime = pickRecorderMimeType();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopMeterAndTimer();
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        modeRef.current = 'none';

        if (!mountedRef.current) return;
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const audioBlob = new Blob(chunks, { type: mime });
        if (chunks.length === 0 || audioBlob.size <= 128) {
          setSpeechError(
            'Recording was too short. Tap Speech to Text, speak for at least a second, then tap Stop Dictation.'
          );
          return;
        }
        void transcribeBlobViaServer(audioBlob, mime);
      };

      mediaRecorderRef.current = recorder;
      modeRef.current = 'recorder';
      recorder.start(500);
      setIsRecording(true);
      startTimer();
      startLiveMeter(stream);
    } catch (err) {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      modeRef.current = 'none';
      setIsRecording(false);
      stopMeterAndTimer();

      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setSpeechError(
          'Microphone permission was denied. Please allow microphone access in your browser site settings and reload.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setSpeechError('No microphone device was found. Please connect a microphone or type directly.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setSpeechError(
          'Your microphone is busy in another app or tab. Please close the other app and try again.'
        );
      } else if (errName === 'SecurityError') {
        setSpeechError(
          'Microphone access is blocked on this connection. Please use HTTPS or allow microphone access.'
        );
      } else if (!startBrowserSpeechFallback()) {
        setSpeechError(
          'Could not access the microphone. Please check permissions or type directly.'
        );
      }
    }
  };

  const handleToggleSpeech = () => {
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
        {!disabled && (
          <button
            type="button"
            onClick={handleToggleSpeech}
            disabled={isTranscribing}
            data-testid={`stt-btn-${id}`}
            className={`min-h-[56px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap ${
              isRecording
                ? 'bg-red-700 border-red-700 text-white'
                : 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100 disabled:opacity-60'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>Stop Dictation ({formatDuration(recordingSeconds)})</span>
              </>
            ) : isTranscribing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Transcribing...</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Speech to Text</span>
              </>
            )}
          </button>
        )}
      </div>

      <textarea
        id={id}
        rows={rows}
        disabled={disabled}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full p-3.5 border rounded-lg text-base bg-white ${
          highlightMissing ? 'border-amber-400' : 'border-slate-300'
        }`}
      />

      {isRecording && (
        <div
          role="status"
          className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900 space-y-2"
        >
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="font-semibold">Listening...</span>
              {interimText
                ? ` "${interimText}"`
                : ' Speak clearly into the microphone, then tap Stop Dictation.'}
            </span>
          </div>
          {modeRef.current === 'recorder' && (
            <div className="w-full h-1.5 bg-blue-200/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-75"
                style={{ width: `${Math.max(4, micLevel)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {speechError && !isRecording && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 font-medium">
          {speechError}
        </div>
      )}
    </div>
  );
}
