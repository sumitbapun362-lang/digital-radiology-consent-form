import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Sparkles } from 'lucide-react';
import { generateDemoPenSignatureDataUrl } from '../data/demoSampleData';

interface TabletPenPadProps {
  id: string;
  label: string;
  value?: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
  helperText?: string;
  timestampDisplay?: string;
  heightClass?: string;
  hideClearButton?: boolean;
  hideDemoFillButton?: boolean;
}

export function TabletPenPad({
  id,
  label,
  value = '',
  onChange,
  disabled = false,
  helperText = 'Sign using tablet pen / stylus',
  timestampDisplay,
  heightClass = 'h-32',
  hideClearButton = false,
  hideDemoFillButton = false,
}: TabletPenPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [hasStroke, setHasStroke] = useState(Boolean(value));

  useEffect(() => {
    setHasStroke(Boolean(value));
    if (!value && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [value]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCoords(e);
    lastPointRef.current = pt;

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = e.pointerType === 'pen' ? 3 : 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    const pt = getCoords(e);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = e.pointerType === 'pen' ? 3 : 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange('');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-slate-700">
          {label}
        </label>
        {!disabled && (!hideDemoFillButton || !hideClearButton) && (
          <div className="flex items-center gap-2">
            {!hideDemoFillButton && (
              <button
                type="button"
                data-testid={`fill-demo-sign-${id}`}
                onClick={() => {
                  const demoUrl = generateDemoPenSignatureDataUrl();
                  setHasStroke(true);
                  onChange(demoUrl);
                }}
                className="min-h-[44px] px-3.5 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-lg text-xs font-semibold text-blue-800 inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Fill Demo Sign
              </button>
            )}
            {!hideClearButton && (
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasStroke}
                className="min-h-[44px] px-3.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Eraser className="w-4 h-4" aria-hidden="true" />
                Clear Pen Sign
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative border-2 border-slate-300 rounded-xl bg-white overflow-hidden">
        {disabled || (value && !canvasRef.current) ? (
          <div className={`${heightClass} w-full flex items-center justify-center bg-slate-50 p-2`}>
            {value ? (
              <img src={value} alt={`${label} tablet pen signature`} className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-sm text-slate-400">No tablet pen signature recorded</span>
            )}
          </div>
        ) : (
          <>
            {value && (
              <img
                src={value}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90"
              />
            )}
            <canvas
              id={id}
              ref={canvasRef}
              width={640}
              height={180}
              data-testid={`tablet-pen-canvas-${id}`}
              aria-label={label}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className={`relative z-10 w-full ${heightClass} touch-none cursor-crosshair block`}
            />
            {!hasStroke && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <PenTool className="w-4 h-4" aria-hidden="true" />
                <span>{helperText}</span>
              </div>
            )}
          </>
        )}
      </div>

      <p className="text-xs text-slate-500 font-mono-tabular">
        {timestampDisplay
          ? `Signed via Tablet Pen · ${timestampDisplay}`
          : hasStroke
            ? 'Tablet Pen signature captured'
            : 'Awaiting Tablet Pen signature'}
      </p>
    </div>
  );
}
