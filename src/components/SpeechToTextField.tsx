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
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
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

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const liveTranscriptFallbackRef = useRef<string>('');

  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const appendTranscript = (chunk: string) => {
    const clean = chunk.trim();
    if (!clean) return;
    const existing = latestValueRef.current.trim();
    onChange(existing ? `${existing} ${clean}` : clean);
  };

  const transcribeBlobViaServer = async (blob: Blob, mimeType: string) => {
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
          lang: 'en',
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        transcript?: string;
        message?: string;
      };

      if (!res.ok) {
        if (liveTranscriptFallbackRef.current.trim()) {
          appendTranscript(liveTranscriptFallbackRef.current);
          liveTranscriptFallbackRef.current = '';
          return;
        }
        throw new Error(body.message || `Speech transcription failed (HTTP ${res.status}).`);
      }

      const finalText = (body.transcript || '').trim() || liveTranscriptFallbackRef.current.trim();
      liveTranscriptFallbackRef.current = '';
      if (!finalText) {
        setSpeechError('No clear speech was detected in the recording. Please speak closer to the microphone and try again.');
        return;
      }
      appendTranscript(finalText);
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : 'Unable to transcribe recorded speech.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const stopRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore recognition stop error
    }
    recognitionRef.current = null;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop error
      }
    } else {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    setIsRecording(false);
    setInterimText('');
  };

  const startRecording = async () => {
    if (disabled || isTranscribing) return;
    setSpeechError('');
    liveTranscriptFallbackRef.current = '';

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSpeechError('Live microphone recording is unavailable in this browser. Please type directly.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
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
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        if (chunks.length > 0) {
          const mime = recorder.mimeType || chosenMime || 'audio/webm';
          const audioBlob = new Blob(chunks, { type: mime });
          if (audioBlob.size > 128) {
            void transcribeBlobViaServer(audioBlob, mime);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      // Optional browser live preview while recording
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = SPEECH_LANG_TAGS.en || 'en-IN';
          rec.onresult = (event) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const txt = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) {
                liveTranscriptFallbackRef.current = `${liveTranscriptFallbackRef.current} ${txt}`.trim();
              } else {
                interim += txt;
              }
            }
            setInterimText(interim.trim());
          };
          rec.onerror = () => {
            // Live preview is strictly best-effort; server MediaRecorder STT remains active
          };
          recognitionRef.current = rec;
          rec.start();
        } catch {
          // Ignore browser preview errors
        }
      }
    } catch (err) {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setIsRecording(false);
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access to use Speech to Text.'
          : 'Could not access microphone hardware. Please check your microphone or type directly.';
      setSpeechError(msg);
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
            className={`min-h-[56px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap ${
              isRecording
                ? 'bg-red-700 border-red-700 text-white'
                : 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100 disabled:opacity-60'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>Stop Dictation</span>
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
        <div role="status" className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900">
          <span className="font-semibold">Listening...</span>
          {interimText ? ` "${interimText}"` : ' Speak clearly into the tablet microphone, then tap Stop Dictation.'}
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
