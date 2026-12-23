import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { DesignLayer, PartsMap } from '../types/studio';
import { BACKDROP_SWATCHES_2D } from '../lib/shirtGeometry';
import { renderMockupCanvas } from '../lib/shirtRenderer';
import { canvasToPngBlob, triggerDownload } from '../lib/psdExport';
import { ColorPickerField } from './ColorPickerField';

interface MockupStageProps {
  parts: PartsMap;
  layers: DesignLayer[];
  backdrop: string;
  onBackdropChange: (hex: string) => void;
  fontsVersion: number;
  onNotify: (msg: string) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

export function MockupStage({
  parts,
  layers,
  backdrop,
  onBackdropChange,
  fontsVersion,
  onNotify,
}: MockupStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStartRef = useRef<{ px: number; py: number; sx: number; sy: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderMockupCanvas(canvas, parts, layers, backdrop);
  }, [parts, layers, backdrop, fontsVersion]);

  const clampPan = (nx: number, ny: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const el = viewportRef.current;
    const maxX = el ? (el.clientWidth * (z - 1)) / 2 : 300 * (z - 1);
    const maxY = el ? (el.clientHeight * (z - 1)) / 2 : 200 * (z - 1);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoom * 100) / 100));
    setZoom(z);
    setPan((curr) => clampPan(curr.x, curr.y, z));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    applyZoom(zoom * factor);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchStartRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        zoom,
      };
      panStartRef.current = null;
      setDragging(false);
      return;
    }

    if (zoom > 1) {
      panStartRef.current = { px: e.clientX, py: e.clientY, sx: pan.x, sy: pan.y };
      setDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchStartRef.current && pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      applyZoom((pinchStartRef.current.zoom * dist) / pinchStartRef.current.dist);
      return;
    }

    if (panStartRef.current) {
      const nx = panStartRef.current.sx + (e.clientX - panStartRef.current.px);
      const ny = panStartRef.current.sy + (e.clientY - panStartRef.current.py);
      setPan(clampPan(nx, ny, zoom));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) {
      panStartRef.current = null;
      setDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1) resetView();
    else applyZoom(1.8);
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await canvasToPngBlob(canvas);
      triggerDownload('tee-mockup-2d.png', blob);
      onNotify('Saved tee-mockup-2d.png');
    } catch {
      onNotify('Could not export 2D mockup PNG.');
    }
  };

  return (
    <section className="studio-mat relative flex min-h-[calc(100dvh-105px)] flex-1 flex-col items-center justify-between gap-4 overflow-hidden p-3 sm:p-6 lg:min-h-0">
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        style={{ touchAction: 'none' }}
        className={`relative flex w-full max-w-[1160px] flex-1 items-center justify-center overflow-hidden rounded-2xl select-none ${
          zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        <div
          className="w-full overflow-hidden rounded-2xl shadow-md ring-1 ring-slate-900/10 transition-transform duration-100 ease-out dark:ring-white/10"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transitionProperty: dragging || pinchStartRef.current ? 'none' : 'transform',
          }}
        >
          <canvas
            ref={canvasRef}
            width={2000}
            height={1100}
            className="block h-auto w-full"
          />
        </div>
      </div>

      {/* Bottom studio zoom, backdrop & export bar */}
      <div className="flex w-full max-w-[820px] flex-wrap items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm sm:w-auto sm:gap-4 sm:px-4 dark:border-slate-700/80 dark:bg-[#171c28]">
        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => applyZoom(zoom - 0.25)}
            aria-label="Zoom out"
            title="Zoom out"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => applyZoom(zoom + 0.25)}
            aria-label="Zoom in"
            title="Zoom in"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={resetView}
              aria-label="Reset zoom"
              title="Reset zoom"
              className="ml-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />

        {/* Backdrop Swatches */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Backdrop
          </span>
          <div className="flex items-center gap-1.5">
            {BACKDROP_SWATCHES_2D.map((swatch) => {
              const active = backdrop.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onBackdropChange(swatch.hex)}
                  title={swatch.name}
                  aria-label={`Set backdrop to ${swatch.name}`}
                  className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                    active
                      ? 'border-[#2743d6] ring-2 ring-[#2743d6]/30 dark:border-[#7d96ff]'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
            <ColorPickerField
              value={backdrop}
              onChange={onBackdropChange}
              size="sm"
              ariaLabel="Custom backdrop color"
            />
          </div>
        </div>

        <div className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />

        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download PNG</span>
        </button>
      </div>
    </section>
  );
}
