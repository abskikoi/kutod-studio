import { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  Copy,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { DesignLayer, GarmentView, PartKey, PartsMap } from '../types/studio';
import {
  PART_HIT_ORDER,
  PART_NAMES,
  getPartPaths,
  normalizeAngle,
} from '../lib/shirtGeometry';
import {
  composeGarmentCanvas,
  drawPartHighlight,
  measureLayer,
  pointToLayerLocal,
} from '../lib/shirtRenderer';

interface CanvasStageProps {
  view: GarmentView;
  onViewChange: (view: GarmentView) => void;
  parts: PartsMap;
  layers: DesignLayer[];
  selectedLayer: DesignLayer | null;
  selectedPart: PartKey;
  onSelectLayer: (id: number | null) => void;
  onSelectPart: (part: PartKey, fromCanvas?: boolean) => void;
  onUpdateLayer: (id: number, patch: Partial<DesignLayer>, commit?: boolean) => void;
  onUpdatePartArtworkOffset: (part: PartKey, ax: number, ay: number, as?: number, ar?: number, commit?: boolean) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onCenterSelected: () => void;
  onRotateStep: (delta: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  fontsVersion: number;
}

type DragState =
  | { kind: 'move'; layerId: number; startPtr: [number, number]; startX: number; startY: number }
  | { kind: 'size'; layerId: number; startSize: number; startDist: number }
  | { kind: 'rot'; layerId: number }
  | { kind: 'art'; part: PartKey; startPtr: [number, number]; startAx: number; startAy: number };

interface PinchState {
  targetType: 'layer' | 'part';
  layerId?: number;
  part: PartKey;
  startSize: number;
  startGap: number;
  startRot: number;
  startAngle: number;
}

export function CanvasStage({
  view,
  onViewChange,
  parts,
  layers,
  selectedLayer,
  selectedPart,
  onSelectLayer,
  onSelectPart,
  onUpdateLayer,
  onUpdatePartArtworkOffset,
  onDuplicateSelected,
  onDeleteSelected,
  onCenterSelected,
  onRotateStep,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  fontsVersion,
}: CanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointersRef = useRef<Map<number, [number, number]>>(new Map());
  const dragRef = useRef<DragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const [hoveredPart, setHoveredPart] = useState<PartKey | null>(null);
  const [activeAngleReadout, setActiveAngleReadout] = useState<number | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [cursorStyle, setCursorStyle] = useState<string>('default');

  const viewLayersCount = layers.filter((l) => l.view === view).length;
  const activePartState = parts[view][selectedPart];
  const hasQuickActions =
    (selectedLayer && selectedLayer.view === view) || !!activePartState.img;

  // Render 2D studio canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 1000, 1000);
    ctx.drawImage(composeGarmentCanvas(parts, layers, view, true), 0, 0);

    // Subtle part hover highlight when no layer is actively being dragged
    if (hoveredPart && !dragRef.current) {
      drawPartHighlight(ctx, view, hoveredPart, hoveredPart === selectedPart ? 'selected' : 'hover');
    }

    // Center snap guides when dragging a layer
    if (snapGuide.x || snapGuide.y) {
      ctx.save();
      ctx.strokeStyle = 'rgba(39, 67, 214, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      if (snapGuide.x) {
        ctx.beginPath();
        ctx.moveTo(500, 130);
        ctx.lineTo(500, 900);
        ctx.stroke();
      }
      if (snapGuide.y) {
        ctx.beginPath();
        ctx.moveTo(120, 420);
        ctx.lineTo(880, 420);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Selection bounding box & interactive handles
    if (selectedLayer && selectedLayer.view === view && selectedLayer.vis) {
      const [w, h] = measureLayer(ctx, selectedLayer);
      ctx.save();
      ctx.translate(selectedLayer.x, selectedLayer.y);
      ctx.rotate((selectedLayer.rot * Math.PI) / 180);

      // Dashed frame
      ctx.strokeStyle = '#2743d6';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.setLineDash([]);

      // Resize corner handle (bottom-right)
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#2743d6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 16, h / 2 - 16, 32, 32, 6);
      ctx.fill();
      ctx.stroke();

      // Rotation stem + circular handle (top)
      ctx.beginPath();
      ctx.moveTo(0, -h / 2);
      ctx.lineTo(0, -h / 2 - 58);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -h / 2 - 58, 18, 0, Math.PI * 2);
      ctx.fillStyle = '#2743d6';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.restore();
    }
  }, [parts, layers, view, selectedLayer, selectedPart, hoveredPart, snapGuide, fontsVersion]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * 1000) / rect.width,
      ((e.clientY - rect.top) * 1000) / rect.height,
    ];
  };

  const getPinchMetrics = () => {
    const [a, b] = [...pointersRef.current.values()];
    return {
      gap: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
    };
  };

  const hitTestPart = (ctx: CanvasRenderingContext2D, pt: [number, number]): PartKey | null => {
    const paths = getPartPaths(view);
    for (const k of PART_HIT_ORDER) {
      if (ctx.isPointInPath(paths[k], pt[0], pt[1])) return k;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = toCanvasPoint(e);
    pointersRef.current.set(e.pointerId, pt);
    canvas.setPointerCapture(e.pointerId);

    // Two-finger pinch / twist gesture
    if (pointersRef.current.size === 2) {
      const metrics = getPinchMetrics();
      if (selectedLayer && selectedLayer.view === view) {
        pinchRef.current = {
          targetType: 'layer',
          layerId: selectedLayer.id,
          part: selectedPart,
          startSize: selectedLayer.s,
          startGap: metrics.gap,
          startRot: selectedLayer.rot,
          startAngle: metrics.angle,
        };
      } else {
        const partState = parts[view][selectedPart];
        pinchRef.current = {
          targetType: 'part',
          part: selectedPart,
          startSize: partState.as,
          startGap: metrics.gap,
          startRot: partState.ar || 0,
          startAngle: metrics.angle,
        };
      }
      dragRef.current = null;
      return;
    }

    // Check handles on currently selected layer first
    if (selectedLayer && selectedLayer.view === view && selectedLayer.vis) {
      const [w, h] = measureLayer(ctx, selectedLayer);
      const [lx, ly] = pointToLayerLocal(selectedLayer, pt);
      if (Math.hypot(lx - w / 2, ly - h / 2) < 52) {
        dragRef.current = {
          kind: 'size',
          layerId: selectedLayer.id,
          startSize: selectedLayer.s,
          startDist: Math.hypot(pt[0] - selectedLayer.x, pt[1] - selectedLayer.y) || 1,
        };
        return;
      }
      if (Math.hypot(lx, ly + h / 2 + 58) < 46) {
        dragRef.current = { kind: 'rot', layerId: selectedLayer.id };
        setActiveAngleReadout(Math.round(selectedLayer.rot));
        return;
      }
    }

    // Check hit on any visible layer on this side (top-most first)
    const hitLayer = [...layers]
      .reverse()
      .find((l) => {
        if (l.view !== view || !l.vis) return false;
        const [w, h] = measureLayer(ctx, l);
        const [lx, ly] = pointToLayerLocal(l, pt);
        return Math.abs(lx) < w / 2 + 10 && Math.abs(ly) < h / 2 + 10;
      });

    if (hitLayer) {
      onSelectLayer(hitLayer.id);
      dragRef.current = {
        kind: 'move',
        layerId: hitLayer.id,
        startPtr: pt,
        startX: hitLayer.x,
        startY: hitLayer.y,
      };
      setCursorStyle('grabbing');
      return;
    }

    // Otherwise check garment part hit
    const partKey = hitTestPart(ctx, pt);
    onSelectLayer(null);
    if (partKey) {
      onSelectPart(partKey, true);
      const partState = parts[view][partKey];
      if (partState.img) {
        dragRef.current = {
          kind: 'art',
          part: partKey,
          startPtr: pt,
          startAx: partState.ax,
          startAy: partState.ay,
        };
        setCursorStyle('grabbing');
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const pt = toCanvasPoint(e);

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, pt);
    }

    // Two-finger pinch / twist
    if (pinchRef.current && pointersRef.current.size > 1) {
      const p = pinchRef.current;
      const metrics = getPinchMetrics();
      const newRot = normalizeAngle(p.startRot + (metrics.angle - p.startAngle));
      if (p.targetType === 'layer' && p.layerId !== undefined) {
        const nextSize = Math.max(20, Math.min(900, (p.startSize * metrics.gap) / p.startGap));
        onUpdateLayer(p.layerId, { s: nextSize, rot: newRot }, false);
      } else {
        const nextScale = Math.max(0.1, Math.min(4, (p.startSize * metrics.gap) / p.startGap));
        const st = parts[view][p.part];
        onUpdatePartArtworkOffset(p.part, st.ax, st.ay, nextScale, newRot, false);
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag) {
      // Hover affordance feedback
      if (selectedLayer && selectedLayer.view === view && selectedLayer.vis) {
        const [w, h] = measureLayer(ctx, selectedLayer);
        const [lx, ly] = pointToLayerLocal(selectedLayer, pt);
        if (Math.hypot(lx - w / 2, ly - h / 2) < 52) {
          setCursorStyle('nwse-resize');
          setHoveredPart(null);
          return;
        }
        if (Math.hypot(lx, ly + h / 2 + 58) < 46) {
          setCursorStyle('grab');
          setHoveredPart(null);
          return;
        }
      }
      const overLayer = layers.some((l) => {
        if (l.view !== view || !l.vis) return false;
        const [w, h] = measureLayer(ctx, l);
        const [lx, ly] = pointToLayerLocal(l, pt);
        return Math.abs(lx) < w / 2 + 6 && Math.abs(ly) < h / 2 + 6;
      });
      if (overLayer) {
        setCursorStyle('move');
        setHoveredPart(null);
        return;
      }
      const partKey = hitTestPart(ctx, pt);
      setHoveredPart(partKey);
      setCursorStyle(partKey ? 'pointer' : 'default');
      return;
    }

    if (drag.kind === 'rot') {
      const target = layers.find((l) => l.id === drag.layerId);
      if (!target) return;
      const deg = normalizeAngle(
        (Math.atan2(pt[1] - target.y, pt[0] - target.x) * 180) / Math.PI + 90
      );
      // Light snap to 0, 90, -90, 180
      const snapped = [0, 90, -90, 180, -180].find((a) => Math.abs(deg - a) < 3.5);
      const finalDeg = snapped !== undefined ? normalizeAngle(snapped) : deg;
      setActiveAngleReadout(Math.round(finalDeg));
      onUpdateLayer(drag.layerId, { rot: finalDeg }, false);
      return;
    }

    if (drag.kind === 'size') {
      const target = layers.find((l) => l.id === drag.layerId);
      if (!target) return;
      const dist = Math.hypot(pt[0] - target.x, pt[1] - target.y);
      const nextSize = Math.max(20, Math.min(900, (drag.startSize * dist) / drag.startDist));
      onUpdateLayer(drag.layerId, { s: nextSize }, false);
      return;
    }

    if (drag.kind === 'move') {
      let nextX = drag.startX + (pt[0] - drag.startPtr[0]);
      let nextY = drag.startY + (pt[1] - drag.startPtr[1]);
      const snapX = Math.abs(nextX - 500) < 12;
      const snapY = Math.abs(nextY - 420) < 12;
      if (snapX) nextX = 500;
      if (snapY) nextY = 420;
      setSnapGuide({ x: snapX, y: snapY });
      onUpdateLayer(drag.layerId, { x: nextX, y: nextY }, false);
      return;
    }

    if (drag.kind === 'art') {
      const nextAx = drag.startAx + (pt[0] - drag.startPtr[0]);
      const nextAy = drag.startAy + (pt[1] - drag.startPtr[1]);
      onUpdatePartArtworkOffset(drag.part, nextAx, nextAy, undefined, undefined, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    const drag = dragRef.current;
    if (drag) {
      if (drag.kind === 'art') {
        const st = parts[view][drag.part];
        onUpdatePartArtworkOffset(drag.part, st.ax, st.ay, st.as, st.ar, true);
      } else {
        const target = layers.find((l) => l.id === drag.layerId);
        if (target) onUpdateLayer(drag.layerId, { x: target.x, y: target.y, s: target.s, rot: target.rot }, true);
      }
    }
    dragRef.current = null;
    pinchRef.current = null;
    setActiveAngleReadout(null);
    setSnapGuide({ x: false, y: false });
    setCursorStyle('default');
  };

  return (
    <section className="studio-mat relative flex min-h-[460px] flex-1 flex-col items-center justify-between overflow-hidden p-3 sm:p-5 lg:min-h-0">
      {/* Inline Stage Toolbar */}
      <div className="z-10 flex w-full max-w-[680px] flex-wrap items-center justify-between gap-2">
        {/* Front / Back Toggle */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-700/80 dark:bg-[#171c28]">
          {(['front', 'back'] as GarmentView[]).map((side) => {
            const active = view === side;
            return (
              <button
                key={side}
                type="button"
                onClick={() => onViewChange(side)}
                className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium capitalize transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {side}
              </button>
            );
          })}
        </div>

        {/* Quiet inline context metadata + Undo/Redo */}
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
            {hoveredPart
              ? PART_NAMES[hoveredPart]
              : `${PART_NAMES[selectedPart]} · ${viewLayersCount} ${
                  viewLayersCount === 1 ? 'layer' : 'layers'
                }`}
          </span>

          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs dark:border-slate-700/80 dark:bg-[#171c28]">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Garment Canvas */}
      <div className="relative flex w-full flex-1 items-center justify-center py-2">
        <div className="relative aspect-square w-full max-w-[min(620px,calc(100vh-220px))] rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/5 dark:bg-[#1b2231] dark:ring-white/10">
          <canvas
            ref={canvasRef}
            width={1000}
            height={1000}
            style={{ cursor: cursorStyle, touchAction: 'none' }}
            className="block h-full w-full rounded-2xl select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (!dragRef.current) setHoveredPart(null);
            }}
          />

          {activeAngleReadout !== null && (
            <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-medium text-white shadow-md tabular-nums">
              {activeAngleReadout}°
            </div>
          )}
        </div>
      </div>

      {/* Bottom contextual quick action bar (or quiet hint) */}
      <div className="z-10 flex min-h-[44px] w-full items-center justify-center">
        {hasQuickActions ? (
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-xs dark:border-slate-700/80 dark:bg-[#171c28]">
            <button
              type="button"
              onClick={() => onRotateStep(-15)}
              title="Rotate left 15°"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>-15°</span>
            </button>
            <button
              type="button"
              onClick={() => onRotateStep(15)}
              title="Rotate right 15°"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>+15°</span>
            </button>
            <button
              type="button"
              onClick={() => onRotateStep(90)}
              title="Turn 90°"
              className="inline-flex h-8 items-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Turn 90°
            </button>

            {selectedLayer && (
              <>
                <div className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />
                <button
                  type="button"
                  onClick={onCenterSelected}
                  title="Center on chest"
                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <AlignCenterHorizontal className="h-3.5 w-3.5" />
                  <span>Center</span>
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelected}
                  title="Duplicate layer"
                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Duplicate</span>
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  title="Delete layer"
                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Click any garment part to color it, or drag text and logos directly on the shirt.
          </p>
        )}
      </div>
    </section>
  );
}
