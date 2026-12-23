import { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  DesignLayer,
  FadeMaskConfig,
  GarmentView,
  GradientConfig,
  LayerBlendMode,
  PartKey,
  PartsMap,
  ToolTab,
} from '../types/studio';
import {
  BLEND_MODE_OPTIONS,
  FONT_OPTIONS,
  PART_NAMES,
  PART_ORDER,
  SHIRT_SWATCHES,
  getResolvedColor,
} from '../lib/shirtGeometry';
import { loadFileAsCanvas, removeImageBackgroundWithStats } from '../lib/shirtRenderer';
import { countActiveEffects } from '../lib/layerEffects';
import { GarmentMiniMap } from './GarmentMiniMap';
import { GradientEditor } from './GradientEditor';
import { FadeMaskEditor } from './FadeMaskEditor';
import { EffectsEditor } from './EffectsEditor';
import { ColorPickerField, SavedColorsStrip } from './ColorPickerField';

interface InspectorPanelProps {
  activeTool: ToolTab;
  view: GarmentView;
  parts: PartsMap;
  selectedPart: PartKey;
  layers: DesignLayer[];
  selectedLayer: DesignLayer | null;
  onSelectPart: (part: PartKey) => void;
  onSetPartColor: (part: PartKey, hex: string) => void;
  onSetPartGradient: (part: PartKey, g: GradientConfig) => void;
  onSetPartFade: (part: PartKey, fade: FadeMaskConfig) => void;
  onApplyPartStyleToAll: () => void;
  onUploadPartArtwork: (part: PartKey, canvas: HTMLCanvasElement, name: string) => void;
  onUpdatePartArtwork: (
    part: PartKey,
    patch: Partial<{ ax: number; ay: number; as: number; ar: number }>,
    commit?: boolean
  ) => void;
  onResetPartArtwork: (part: PartKey) => void;
  onRemovePartArtwork: (part: PartKey) => void;
  onAddText: () => void;
  onAddLogo: (canvas: HTMLCanvasElement, name: string) => void;
  onSelectLayer: (id: number, switchView?: GarmentView) => void;
  onUpdateLayer: (id: number, patch: Partial<DesignLayer>, commit?: boolean) => void;
  onMoveLayer: (id: number, direction: 1 | -1) => void;
  onDuplicateLayer: (id: number) => void;
  onDeleteLayer: (id: number) => void;
  onSwitchTool: (tool: ToolTab) => void;
  onNotify: (msg: string) => void;
}

export function InspectorPanel({
  activeTool,
  view,
  parts,
  selectedPart,
  layers,
  selectedLayer,
  onSelectPart,
  onSetPartColor,
  onSetPartGradient,
  onSetPartFade,
  onApplyPartStyleToAll,
  onUploadPartArtwork,
  onUpdatePartArtwork,
  onResetPartArtwork,
  onRemovePartArtwork,
  onAddText,
  onAddLogo,
  onSelectLayer,
  onUpdateLayer,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onSwitchTool,
  onNotify,
}: InspectorPanelProps) {
  const artworkInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const partState = parts[view][selectedPart];
  const resolvedColor = getResolvedColor(parts, view, selectedPart);

  const handleArtworkFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { canvas, name } = await loadFileAsCanvas(file);
      onUploadPartArtwork(selectedPart, canvas, name);
      onNotify(`Added artwork to ${PART_NAMES[selectedPart]}`);
    } catch {
      onNotify('Could not load that image.');
    }
  };

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { canvas, name } = await loadFileAsCanvas(file);
      onAddLogo(canvas, name);
      onNotify(`Added logo layer`);
    } catch {
      onNotify('Could not load that image.');
    }
  };

  const handleRemoveBg = (overrides?: { tol?: number; bgColor?: string; bgRemoveAll?: boolean }) => {
    if (!selectedLayer || selectedLayer.type !== 'img') return;
    const tol = overrides?.tol ?? selectedLayer.tol ?? 40;
    const targetColor = overrides && 'bgColor' in overrides ? overrides.bgColor : selectedLayer.bgColor;
    const removeAll = overrides?.bgRemoveAll ?? selectedLayer.bgRemoveAll ?? false;
    const { canvas, removedCount, detectedHex } = removeImageBackgroundWithStats(selectedLayer.orig, tol, {
      targetColor,
      removeAll,
    });
    onUpdateLayer(
      selectedLayer.id,
      {
        img: canvas,
        cut: true,
        tol,
        bgColor: targetColor ?? detectedHex ?? undefined,
        bgRemoveAll: removeAll,
      },
      overrides === undefined
    );
    if (overrides === undefined) {
      if (removedCount === 0) {
        onNotify('No matching background found — pick a color or raise Strength');
      } else {
        onNotify('Removed logo background');
      }
    }
  };

  const handleRestoreBg = () => {
    if (!selectedLayer || selectedLayer.type !== 'img') return;
    onUpdateLayer(
      selectedLayer.id,
      { img: selectedLayer.orig, cut: false, bgColor: undefined },
      true
    );
  };

  return (
    <aside className="studio-scroll flex w-full shrink-0 flex-col border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#171c28] lg:h-full lg:w-[336px] lg:overflow-y-auto lg:border-l lg:border-t-0">
      <div className="space-y-6 p-5">
        {/* COLORS TAB */}
        {activeTool === 'colors' && (
          <>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Garment colors
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Editing <span className="capitalize">{view}</span> view · Select any part below or
                click it on the canvas.
              </p>
            </div>

            <GarmentMiniMap
              view={view}
              parts={parts}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
            />

            {/* Part selector dropdown */}
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Selected part
              </span>
              <select
                value={selectedPart}
                onChange={(e) => onSelectPart(e.target.value as PartKey)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-[#7d96ff]"
              >
                {PART_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {PART_NAMES[key]}
                  </option>
                ))}
              </select>
            </label>

            {/* Color picker + swatches */}
            <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Solid color
                </span>
                <ColorPickerField
                  value={resolvedColor}
                  onChange={(hex) => onSetPartColor(selectedPart, hex)}
                  showHex
                  showSavedRow
                  size="sm"
                  ariaLabel={`${PART_NAMES[selectedPart]} color`}
                />
              </div>

              <div className="grid grid-cols-6 gap-2">
                {SHIRT_SWATCHES.map((swatch) => {
                  const active =
                    !partState.g?.on &&
                    resolvedColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      aria-label={`Color ${PART_NAMES[selectedPart]} ${swatch.name}`}
                      onClick={() => onSetPartColor(selectedPart, swatch.hex)}
                      className={`h-8 w-full rounded-lg border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] ${
                        active
                          ? 'border-[#2743d6] ring-2 ring-[#2743d6]/30 dark:border-[#7d96ff]'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>

              <SavedColorsStrip
                activeColor={!partState.g?.on ? resolvedColor : undefined}
                onSelect={(hex) => onSetPartColor(selectedPart, hex)}
              />
            </div>

            {/* Gradient editor */}
            <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
              <GradientEditor
                value={partState.g}
                onChange={(g) => onSetPartGradient(selectedPart, g)}
              />
            </div>

            {/* Apply to all */}
            <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
              <button
                type="button"
                onClick={onApplyPartStyleToAll}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Apply style to all parts
              </button>
              <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                Copies this color and gradient across both front and back.
              </p>
            </div>
          </>
        )}

        {/* ARTWORK TAB */}
        {activeTool === 'artwork' && (
          <>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Part artwork
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fill any garment panel with an edge-to-edge pattern or photo.
              </p>
            </div>

            <GarmentMiniMap
              view={view}
              parts={parts}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
            />

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Target part
              </span>
              <select
                value={selectedPart}
                onChange={(e) => onSelectPart(e.target.value as PartKey)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {PART_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {PART_NAMES[key]}
                  </option>
                ))}
              </select>
            </label>

            <input
              ref={artworkInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleArtworkFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => artworkInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-[#2743d6] hover:bg-[#2743d6]/5 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-[#7d96ff]"
            >
              <Upload className="h-5 w-5 text-slate-500 dark:text-slate-400" />
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {partState.img ? 'Replace artwork image' : `Upload artwork for ${PART_NAMES[selectedPart]}`}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                PNG, JPG, or WebP · Drag directly on shirt to position
              </div>
            </button>

            {partState.img && (
              <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Scale</span>
                    <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                      {Math.round(partState.as * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={400}
                    value={Math.round(partState.as * 100)}
                    onChange={(e) =>
                      onUpdatePartArtwork(selectedPart, { as: Number(e.target.value) / 100 }, false)
                    }
                    className="studio-slider"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Rotation</span>
                    <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                      {Math.round(partState.ar || 0)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={Math.round(partState.ar || 0)}
                    onChange={(e) =>
                      onUpdatePartArtwork(selectedPart, { ar: Number(e.target.value) }, false)
                    }
                    className="studio-slider"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onResetPartArtwork(selectedPart)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Fit to part</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePartArtwork(selectedPart)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                {/* Fade artwork to transparent */}
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <FadeMaskEditor
                    label="Fade artwork to transparent"
                    value={partState.fade}
                    onChange={(fade) => onSetPartFade(selectedPart, fade)}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* TEXT & LOGO TAB */}
        {activeTool === 'elements' && (
          <>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Text &amp; logo
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add custom typography or upload a graphic onto the <span className="capitalize">{view}</span>.
              </p>
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleLogoFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onAddText}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2743d6] px-3 text-sm font-medium text-white transition-colors hover:bg-[#1f36b0] dark:bg-[#5c78ff] dark:hover:bg-[#4c69f0]"
              >
                <Type className="h-4 w-4" />
                <span>Add text</span>
              </button>
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <ImageIcon className="h-4 w-4" />
                <span>Add logo</span>
              </button>
            </div>

            {selectedLayer ? (
              <div className="space-y-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Selected {selectedLayer.type === 'text' ? 'text' : 'logo'} ·{' '}
                    <span className="capitalize">{selectedLayer.view}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateLayer(selectedLayer.id)}
                      title="Duplicate layer"
                      aria-label="Duplicate layer"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLayer(selectedLayer.id)}
                      title="Delete layer"
                      aria-label="Delete layer"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Text-specific controls */}
                {selectedLayer.type === 'text' && (
                  <div className="space-y-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs text-slate-600 dark:text-slate-400">Content</span>
                      <input
                        type="text"
                        value={selectedLayer.text}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { text: e.target.value }, false)
                        }
                        onBlur={(e) =>
                          onUpdateLayer(selectedLayer.id, { text: e.target.value }, true)
                        }
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>

                    <div className="flex items-end gap-2">
                      <label className="flex-1 space-y-1.5">
                        <span className="text-xs text-slate-600 dark:text-slate-400">Font</span>
                        <select
                          value={selectedLayer.font}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, { font: e.target.value }, true)
                          }
                          className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          {FONT_OPTIONS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="space-y-1.5">
                        <span className="block text-xs text-slate-600 dark:text-slate-400">
                          Color
                        </span>
                        <ColorPickerField
                          value={selectedLayer.color}
                          onChange={(hex) =>
                            onUpdateLayer(selectedLayer.id, { color: hex }, false)
                          }
                          size="md"
                          showSavedRow
                          ariaLabel="Text color"
                        />
                      </div>
                    </div>

                    <SavedColorsStrip
                      activeColor={selectedLayer.color}
                      onSelect={(hex) =>
                        onUpdateLayer(selectedLayer.id, { color: hex }, true)
                      }
                      compact
                    />
                  </div>
                )}

                {/* Logo background removal controls */}
                {selectedLayer.type === 'img' && (
                  <div className="space-y-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Background cleanup
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleRemoveBg()}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>Remove bg</span>
                      </button>
                      <button
                        type="button"
                        disabled={!selectedLayer.cut}
                        onClick={handleRestoreBg}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs text-slate-600 dark:text-slate-400">Target color</span>
                      <div className="flex items-center gap-1.5">
                        <ColorPickerField
                          value={selectedLayer.bgColor ?? '#ffffff'}
                          onChange={(hex) => handleRemoveBg({ bgColor: hex })}
                          size="sm"
                          ariaLabel="Background color to remove"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveBg({ bgColor: undefined })}
                          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Auto
                        </button>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 select-none dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedLayer.bgRemoveAll)}
                        onChange={(e) => {
                          const nextAll = e.target.checked;
                          if (selectedLayer.cut) {
                            handleRemoveBg({ bgRemoveAll: nextAll });
                          } else {
                            onUpdateLayer(selectedLayer.id, { bgRemoveAll: nextAll }, false);
                          }
                        }}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#2743d6] focus:ring-[#2743d6]"
                      />
                      <span>Remove matching color everywhere</span>
                    </label>

                    <label className="block space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Strength</span>
                        <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                          {selectedLayer.tol ?? 40}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={200}
                        value={selectedLayer.tol ?? 40}
                        onChange={(e) => {
                          const nextTol = Number(e.target.value);
                          if (selectedLayer.cut) {
                            handleRemoveBg({ tol: nextTol });
                          } else {
                            onUpdateLayer(selectedLayer.id, { tol: nextTol }, false);
                          }
                        }}
                        className="studio-slider"
                      />
                    </label>
                  </div>
                )}

                {/* Transform sliders */}
                <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Position &amp; transform
                  </div>
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Size</span>
                      <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                        {Math.round(selectedLayer.s)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={900}
                      value={Math.round(selectedLayer.s)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { s: Number(e.target.value) }, false)
                      }
                      className="studio-slider"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Horizontal</span>
                      <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                        {Math.round(selectedLayer.x)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={900}
                      value={Math.round(selectedLayer.x)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { x: Number(e.target.value) }, false)
                      }
                      className="studio-slider"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Vertical</span>
                      <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                        {Math.round(selectedLayer.y)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={900}
                      value={Math.round(selectedLayer.y)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { y: Number(e.target.value) }, false)
                      }
                      className="studio-slider"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Rotation</span>
                      <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                        {Math.round(selectedLayer.rot)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={Math.round(selectedLayer.rot)}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { rot: Number(e.target.value) }, false)
                      }
                      className="studio-slider"
                    />
                  </label>
                </div>

                {/* Blend mode & opacity */}
                <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Blending
                  </div>
                  <label className="block space-y-1.5">
                    <span className="text-xs text-slate-600 dark:text-slate-400">Blend mode</span>
                    <select
                      value={selectedLayer.blend ?? 'source-over'}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          { blend: e.target.value as LayerBlendMode },
                          true
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {BLEND_MODE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">Opacity</span>
                      <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                        {Math.round(selectedLayer.opacity ?? 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(selectedLayer.opacity ?? 100)}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          { opacity: Number(e.target.value) },
                          false
                        )
                      }
                      className="studio-slider"
                    />
                  </label>
                </div>

                {/* Logo & Text Effects */}
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <EffectsEditor
                    value={selectedLayer.effects}
                    layerType={selectedLayer.type}
                    onChange={(effects, commit) =>
                      onUpdateLayer(selectedLayer.id, { effects }, commit)
                    }
                  />
                </div>

                {/* Layer gradient tint */}
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <GradientEditor
                    label={selectedLayer.type === 'img' ? 'Gradient overlay' : '3-color gradient'}
                    value={selectedLayer.g}
                    showStrength={selectedLayer.type === 'img'}
                    onChange={(g) => onUpdateLayer(selectedLayer.id, { g }, false)}
                  />
                </div>

                {/* Fade layer to transparent */}
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <FadeMaskEditor
                    label={
                      selectedLayer.type === 'img'
                        ? 'Fade logo to transparent'
                        : 'Fade text to transparent'
                    }
                    value={selectedLayer.fade}
                    onChange={(fade) => onUpdateLayer(selectedLayer.id, { fade }, false)}
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-900/60">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add a new text or logo above, or click an existing item on the shirt to customize
                  it here.
                </p>
              </div>
            )}
          </>
        )}

        {/* LAYERS TAB */}
        {activeTool === 'layers' && (
          <>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Layers
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Top of the list sits in front. Click a layer to select and edit it.
              </p>
            </div>

            {layers.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-slate-50 px-4 py-8 text-center dark:bg-slate-900/60">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No layers yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add text or upload a logo to start building your layout.
                </p>
                <button
                  type="button"
                  onClick={() => onSwitchTool('elements')}
                  className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2743d6] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1f36b0] dark:bg-[#5c78ff]"
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Add text or logo</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...layers].reverse().map((layer, revIdx) => {
                  const isSelected = selectedLayer?.id === layer.id;
                  const canMoveUp = revIdx > 0;
                  const canMoveDown = revIdx < layers.length - 1;
                  const title =
                    layer.type === 'text' ? layer.text || 'Empty text' : layer.name;

                  return (
                    <li
                      key={layer.id}
                      className={`flex items-center justify-between gap-2 py-2.5 transition-colors ${
                        isSelected
                          ? 'bg-[#2743d6]/5 -mx-2 rounded-lg px-2 dark:bg-[#7d96ff]/10'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectLayer(layer.id, layer.view);
                          onSwitchTool('elements');
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {layer.type === 'text' ? (
                            <Type className="h-4 w-4" />
                          ) : (
                            <ImageIcon className="h-4 w-4" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span
                            className={`block truncate text-sm font-medium ${
                              layer.vis
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-400 line-through dark:text-slate-500'
                            }`}
                          >
                            {title}
                          </span>
                          <span className="block text-xs capitalize text-slate-500 dark:text-slate-400">
                            {layer.type === 'text' ? 'Text' : 'Logo'} · {layer.view}
                            {layer.blend && layer.blend !== 'source-over'
                              ? ` · ${BLEND_MODE_OPTIONS.find((b) => b.value === layer.blend)?.label ?? ''}`
                              : ''}
                            {countActiveEffects(layer.effects) > 0
                              ? ` · ${countActiveEffects(layer.effects)} fx`
                              : ''}
                          </span>
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={() => onMoveLayer(layer.id, 1)}
                          aria-label="Bring forward"
                          title="Bring forward"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={() => onMoveLayer(layer.id, -1)}
                          aria-label="Send backward"
                          title="Send backward"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(layer.id, { vis: !layer.vis }, true)
                          }
                          aria-label={layer.vis ? 'Hide layer' : 'Show layer'}
                          title={layer.vis ? 'Hide layer' : 'Show layer'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          {layer.vis ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLayer(layer.id)}
                          aria-label="Delete layer"
                          title="Delete layer"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
