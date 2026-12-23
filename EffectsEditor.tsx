import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, Sparkles } from 'lucide-react';
import type {
  BevelMode,
  ExtrudeMode,
  GlowMode,
  LayerEffectsConfig,
  MetallicFinish,
  OutlineStyle,
  ShadowMode,
  WarpMode,
} from '../types/studio';
import {
  METALLIC_PRESETS,
  countActiveEffects,
  defaultEffects,
} from '../lib/layerEffects';
import { ColorPickerField } from './ColorPickerField';

interface EffectsEditorProps {
  value?: LayerEffectsConfig;
  layerType: 'text' | 'img';
  onChange: (next: LayerEffectsConfig, commit?: boolean) => void;
}

type EffectKey = keyof LayerEffectsConfig;

function Switch({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:focus-visible:ring-[#7d96ff] ${
        checked ? 'bg-[#2743d6] dark:bg-[#5c78ff]' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-600 dark:text-slate-400">{label}</span>
        <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
          {Math.round(value)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </label>
  );
}

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-slate-600 dark:text-slate-400">{label}</span>
      <ColorPickerField
        value={value}
        onChange={onChange}
        size="xs"
        showHex
        ariaLabel={label}
      />
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`h-7 rounded-md border px-1.5 text-[11px] font-medium transition-colors ${
              active
                ? 'border-[#2743d6] bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff] dark:bg-[#7d96ff]/15 dark:text-[#9cb1ff]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function EffectItem({
  title,
  enabled,
  expanded,
  onToggleExpand,
  onToggleEnabled,
  children,
}: {
  title: string;
  enabled: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleEnabled: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border transition-colors ${
        enabled
          ? 'border-[#2743d6]/35 bg-[#2743d6]/[0.03] dark:border-[#7d96ff]/40 dark:bg-[#7d96ff]/[0.05]'
          : 'border-slate-200/80 bg-white dark:border-slate-700/70 dark:bg-slate-900/40'
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-2 select-none"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
          <span
            className={`truncate text-xs font-medium ${
              enabled ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {title}
          </span>
        </div>
        <Switch checked={enabled} onToggle={onToggleEnabled} label={`Toggle ${title}`} />
      </div>

      {expanded && (
        <div className="space-y-2.5 border-t border-slate-200/70 px-2.5 py-2.5 dark:border-slate-700/60">
          {children}
        </div>
      )}
    </div>
  );
}

export function EffectsEditor({ value, layerType, onChange }: EffectsEditorProps) {
  const defaults = defaultEffects();
  const fx: LayerEffectsConfig = {
    outline: value?.outline ?? defaults.outline,
    hollow: value?.hollow ?? defaults.hollow,
    box: value?.box ?? defaults.box,
    splice: value?.splice ?? defaults.splice,
    shadow: value?.shadow ?? defaults.shadow,
    extrude: value?.extrude ?? defaults.extrude,
    bevel: value?.bevel ?? defaults.bevel,
    glow: value?.glow ?? defaults.glow,
    reflection: value?.reflection ?? defaults.reflection,
    metallic: value?.metallic ?? defaults.metallic,
    glitch: value?.glitch ?? defaults.glitch,
    distress: value?.distress ?? defaults.distress,
    warp: value?.warp ?? defaults.warp,
  };

  const [openKey, setOpenKey] = useState<EffectKey | null>(null);
  const [sectionOpen, setSectionOpen] = useState<Record<'edge' | 'depth' | 'style', boolean>>({
    edge: true,
    depth: false,
    style: false,
  });

  const activeCount = countActiveEffects(value);

  const patchEffect = <K extends EffectKey>(
    key: K,
    patch: Partial<NonNullable<LayerEffectsConfig[K]>>,
    commit = false
  ) => {
    const current = fx[key]!;
    const next: LayerEffectsConfig = {
      ...fx,
      [key]: { ...current, ...patch },
    };
    onChange(next, commit);
  };

  const toggleEffect = (key: EffectKey) => {
    const current = fx[key]!;
    const nextOn = !current.on;
    patchEffect(key, { on: nextOn } as Partial<NonNullable<LayerEffectsConfig[typeof key]>>, true);
    if (nextOn) setOpenKey(key);
    else if (openKey === key) setOpenKey(null);
  };

  const handleToggleExpand = (key: EffectKey) => {
    setOpenKey((curr) => (curr === key ? null : key));
  };

  const handleResetAll = () => {
    onChange(defaultEffects(), true);
    setOpenKey(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#2743d6] dark:text-[#7d96ff]" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Effects{activeCount > 0 ? ` (${activeCount})` : ''}
          </span>
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition-colors hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset all</span>
          </button>
        )}
      </div>

      {/* Category 1: Edge & Legibility */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setSectionOpen((s) => ({ ...s, edge: !s.edge }))}
          className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <span>Edge &amp; Legibility</span>
          {sectionOpen.edge ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        {sectionOpen.edge && (
          <div className="space-y-1.5">
            {/* Outline / Stroke */}
            <EffectItem
              title="Outline / Stroke"
              enabled={Boolean(fx.outline?.on)}
              expanded={openKey === 'outline'}
              onToggleExpand={() => handleToggleExpand('outline')}
              onToggleEnabled={() => toggleEffect('outline')}
            >
              <Segmented<OutlineStyle>
                value={fx.outline!.style}
                onChange={(style) => patchEffect('outline', { style, on: true }, true)}
                options={[
                  { value: 'solid', label: 'Solid' },
                  { value: 'dashed', label: 'Dashed' },
                  { value: 'dotted', label: 'Dotted' },
                ]}
              />
              <ColorRow
                label="Stroke color"
                value={fx.outline!.color}
                onChange={(color) => patchEffect('outline', { color, on: true })}
              />
              <SliderRow
                label="Thickness"
                value={fx.outline!.width}
                min={1}
                max={28}
                unit=" px"
                onChange={(width) => patchEffect('outline', { width, on: true })}
              />
            </EffectItem>

            {/* Hollow / Cutout */}
            <EffectItem
              title="Hollow / Cutout"
              enabled={Boolean(fx.hollow?.on)}
              expanded={openKey === 'hollow'}
              onToggleExpand={() => handleToggleExpand('hollow')}
              onToggleEnabled={() => toggleEffect('hollow')}
            >
              <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                Clears the interior fill so the shirt shows through. Turn on Outline to customize dashed or dotted edges.
              </p>
              <ColorRow
                label="Border color"
                value={fx.hollow!.strokeColor}
                onChange={(strokeColor) => patchEffect('hollow', { strokeColor, on: true })}
              />
              <SliderRow
                label="Border width"
                value={fx.hollow!.strokeWidth}
                min={1}
                max={20}
                unit=" px"
                onChange={(strokeWidth) => patchEffect('hollow', { strokeWidth, on: true })}
              />
            </EffectItem>

            {/* Background Box / Highlight */}
            <EffectItem
              title="Background Box / Highlight"
              enabled={Boolean(fx.box?.on)}
              expanded={openKey === 'box'}
              onToggleExpand={() => handleToggleExpand('box')}
              onToggleEnabled={() => toggleEffect('box')}
            >
              <ColorRow
                label="Box color"
                value={fx.box!.color}
                onChange={(color) => patchEffect('box', { color, on: true })}
              />
              <SliderRow
                label="Opacity"
                value={fx.box!.opacity}
                min={10}
                max={100}
                unit="%"
                onChange={(opacity) => patchEffect('box', { opacity, on: true })}
              />
              <SliderRow
                label="Horizontal padding"
                value={fx.box!.padX}
                min={0}
                max={60}
                unit=" px"
                onChange={(padX) => patchEffect('box', { padX, on: true })}
              />
              <SliderRow
                label="Vertical padding"
                value={fx.box!.padY}
                min={0}
                max={40}
                unit=" px"
                onChange={(padY) => patchEffect('box', { padY, on: true })}
              />
              <SliderRow
                label="Corner radius"
                value={fx.box!.radius}
                min={0}
                max={40}
                unit=" px"
                onChange={(radius) => patchEffect('box', { radius, on: true })}
              />
            </EffectItem>

            {/* Splice / Sliced */}
            <EffectItem
              title="Splice / Sliced"
              enabled={Boolean(fx.splice?.on)}
              expanded={openKey === 'splice'}
              onToggleExpand={() => handleToggleExpand('splice')}
              onToggleEnabled={() => toggleEffect('splice')}
            >
              <SliderRow
                label="Offset"
                value={fx.splice!.offset}
                min={1}
                max={50}
                unit=" px"
                onChange={(offset) => patchEffect('splice', { offset, on: true })}
              />
              <SliderRow
                label="Slices"
                value={fx.splice!.slices}
                min={2}
                max={6}
                onChange={(slices) => patchEffect('splice', { slices, on: true })}
              />
              <SliderRow
                label="Cut angle"
                value={fx.splice!.angle}
                min={0}
                max={180}
                unit="°"
                onChange={(angle) => patchEffect('splice', { angle, on: true })}
              />
            </EffectItem>
          </div>
        )}
      </div>

      {/* Category 2: Depth & Lighting */}
      <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSectionOpen((s) => ({ ...s, depth: !s.depth }))}
          className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <span>Depth &amp; Lighting</span>
          {sectionOpen.depth ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        {sectionOpen.depth && (
          <div className="space-y-1.5">
            {/* Shadow */}
            <EffectItem
              title="Shadow"
              enabled={Boolean(fx.shadow?.on)}
              expanded={openKey === 'shadow'}
              onToggleExpand={() => handleToggleExpand('shadow')}
              onToggleEnabled={() => toggleEffect('shadow')}
            >
              <Segmented<ShadowMode>
                value={fx.shadow!.mode}
                onChange={(mode) => patchEffect('shadow', { mode, on: true }, true)}
                options={[
                  { value: 'drop', label: 'Drop' },
                  { value: 'inner', label: 'Inner' },
                  { value: 'perspective', label: 'Persp' },
                  { value: 'long', label: 'Long' },
                ]}
              />
              <ColorRow
                label="Shadow color"
                value={fx.shadow!.color}
                onChange={(color) => patchEffect('shadow', { color, on: true })}
              />
              <SliderRow
                label="Opacity"
                value={fx.shadow!.opacity}
                min={5}
                max={100}
                unit="%"
                onChange={(opacity) => patchEffect('shadow', { opacity, on: true })}
              />
              <SliderRow
                label="Distance"
                value={fx.shadow!.distance}
                min={0}
                max={60}
                unit=" px"
                onChange={(distance) => patchEffect('shadow', { distance, on: true })}
              />
              <SliderRow
                label="Angle"
                value={fx.shadow!.angle}
                min={0}
                max={360}
                unit="°"
                onChange={(angle) => patchEffect('shadow', { angle, on: true })}
              />
              <SliderRow
                label="Blur"
                value={fx.shadow!.blur}
                min={0}
                max={40}
                unit=" px"
                onChange={(blur) => patchEffect('shadow', { blur, on: true })}
              />
            </EffectItem>

            {/* 3D Extrude & Echo */}
            <EffectItem
              title="3D Extrude & Echo"
              enabled={Boolean(fx.extrude?.on)}
              expanded={openKey === 'extrude'}
              onToggleExpand={() => handleToggleExpand('extrude')}
              onToggleEnabled={() => toggleEffect('extrude')}
            >
              <Segmented<ExtrudeMode>
                value={fx.extrude!.mode}
                onChange={(mode) => patchEffect('extrude', { mode, on: true }, true)}
                options={[
                  { value: '3d', label: '3D Extrude' },
                  { value: 'echo', label: 'Echo Trail' },
                ]}
              />
              <ColorRow
                label="Depth color"
                value={fx.extrude!.color}
                onChange={(color) => patchEffect('extrude', { color, on: true })}
              />
              <SliderRow
                label="Depth"
                value={fx.extrude!.depth}
                min={1}
                max={30}
                onChange={(depth) => patchEffect('extrude', { depth, on: true })}
              />
              <SliderRow
                label="Direction"
                value={fx.extrude!.angle}
                min={0}
                max={360}
                unit="°"
                onChange={(angle) => patchEffect('extrude', { angle, on: true })}
              />
              <SliderRow
                label="Opacity"
                value={fx.extrude!.opacity}
                min={10}
                max={100}
                unit="%"
                onChange={(opacity) => patchEffect('extrude', { opacity, on: true })}
              />
            </EffectItem>

            {/* Bevel & Emboss / Etched */}
            <EffectItem
              title="Bevel & Emboss / Etched"
              enabled={Boolean(fx.bevel?.on)}
              expanded={openKey === 'bevel'}
              onToggleExpand={() => handleToggleExpand('bevel')}
              onToggleEnabled={() => toggleEffect('bevel')}
            >
              <Segmented<BevelMode>
                value={fx.bevel!.mode}
                onChange={(mode) => patchEffect('bevel', { mode, on: true }, true)}
                options={[
                  { value: 'emboss', label: 'Raised Emboss' },
                  { value: 'etched', label: 'Carved Etched' },
                ]}
              />
              <ColorRow
                label="Highlight"
                value={fx.bevel!.highlightColor}
                onChange={(highlightColor) => patchEffect('bevel', { highlightColor, on: true })}
              />
              <ColorRow
                label="Shade"
                value={fx.bevel!.shadowColor}
                onChange={(shadowColor) => patchEffect('bevel', { shadowColor, on: true })}
              />
              <SliderRow
                label="Strength"
                value={fx.bevel!.strength}
                min={0}
                max={100}
                unit="%"
                onChange={(strength) => patchEffect('bevel', { strength, on: true })}
              />
              <SliderRow
                label="Depth"
                value={fx.bevel!.depth}
                min={1}
                max={12}
                unit=" px"
                onChange={(depth) => patchEffect('bevel', { depth, on: true })}
              />
              <SliderRow
                label="Light angle"
                value={fx.bevel!.angle}
                min={0}
                max={360}
                unit="°"
                onChange={(angle) => patchEffect('bevel', { angle, on: true })}
              />
            </EffectItem>

            {/* Glow & Neon */}
            <EffectItem
              title="Glow & Neon"
              enabled={Boolean(fx.glow?.on)}
              expanded={openKey === 'glow'}
              onToggleExpand={() => handleToggleExpand('glow')}
              onToggleEnabled={() => toggleEffect('glow')}
            >
              <Segmented<GlowMode>
                value={fx.glow!.mode}
                onChange={(mode) => patchEffect('glow', { mode, on: true }, true)}
                options={[
                  { value: 'glow', label: 'Soft Glow' },
                  { value: 'neon', label: 'Neon Tube' },
                ]}
              />
              <ColorRow
                label="Glow color"
                value={fx.glow!.color}
                onChange={(color) => patchEffect('glow', { color, on: true })}
              />
              <SliderRow
                label="Spread"
                value={fx.glow!.radius}
                min={2}
                max={50}
                unit=" px"
                onChange={(radius) => patchEffect('glow', { radius, on: true })}
              />
              <SliderRow
                label="Intensity"
                value={fx.glow!.intensity}
                min={10}
                max={100}
                unit="%"
                onChange={(intensity) => patchEffect('glow', { intensity, on: true })}
              />
            </EffectItem>

            {/* Reflection */}
            <EffectItem
              title="Reflection"
              enabled={Boolean(fx.reflection?.on)}
              expanded={openKey === 'reflection'}
              onToggleExpand={() => handleToggleExpand('reflection')}
              onToggleEnabled={() => toggleEffect('reflection')}
            >
              <SliderRow
                label="Opacity"
                value={fx.reflection!.opacity}
                min={5}
                max={100}
                unit="%"
                onChange={(opacity) => patchEffect('reflection', { opacity, on: true })}
              />
              <SliderRow
                label="Height"
                value={fx.reflection!.scale}
                min={20}
                max={100}
                unit="%"
                onChange={(scale) => patchEffect('reflection', { scale, on: true })}
              />
              <SliderRow
                label="Gap"
                value={fx.reflection!.offset}
                min={0}
                max={40}
                unit=" px"
                onChange={(offset) => patchEffect('reflection', { offset, on: true })}
              />
              <SliderRow
                label="Blur"
                value={fx.reflection!.blur}
                min={0}
                max={20}
                unit=" px"
                onChange={(blur) => patchEffect('reflection', { blur, on: true })}
              />
            </EffectItem>
          </div>
        )}
      </div>

      {/* Category 3: Color, Texture & Distortion */}
      <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSectionOpen((s) => ({ ...s, style: !s.style }))}
          className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <span>Color, Texture &amp; Distortion</span>
          {sectionOpen.style ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        {sectionOpen.style && (
          <div className="space-y-1.5">
            {/* Metallic & Gradient Finish */}
            <EffectItem
              title="Metallic & Sheen Finish"
              enabled={Boolean(fx.metallic?.on)}
              expanded={openKey === 'metallic'}
              onToggleExpand={() => handleToggleExpand('metallic')}
              onToggleEnabled={() => toggleEffect('metallic')}
            >
              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(METALLIC_PRESETS) as Array<Exclude<MetallicFinish, 'custom'>>).map(
                  (key) => {
                    const preset = METALLIC_PRESETS[key];
                    const active = fx.metallic!.finish === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          patchEffect(
                            'metallic',
                            { finish: key, c1: preset.c[0], c2: preset.c[1], c3: preset.c[2], on: true },
                            true
                          )
                        }
                        className={`flex h-7 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#2743d6] bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff] dark:text-[#9cb1ff]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                          style={{
                            background: `linear-gradient(135deg, ${preset.c[0]}, ${preset.c[1]}, ${preset.c[2]})`,
                          }}
                        />
                        <span className="truncate">{preset.label}</span>
                      </button>
                    );
                  }
                )}
                <button
                  type="button"
                  onClick={() => patchEffect('metallic', { finish: 'custom', on: true }, true)}
                  className={`h-7 rounded-md border px-1.5 text-[11px] font-medium transition-colors ${
                    fx.metallic!.finish === 'custom'
                      ? 'border-[#2743d6] bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff] dark:text-[#9cb1ff]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Custom
                </button>
              </div>
              {fx.metallic!.finish === 'custom' && (
                <div className="space-y-1.5 pt-1">
                  <ColorRow
                    label="Dark tone"
                    value={fx.metallic!.c1}
                    onChange={(c1) => patchEffect('metallic', { c1, finish: 'custom', on: true })}
                  />
                  <ColorRow
                    label="Shine highlight"
                    value={fx.metallic!.c2}
                    onChange={(c2) => patchEffect('metallic', { c2, finish: 'custom', on: true })}
                  />
                  <ColorRow
                    label="Midtone"
                    value={fx.metallic!.c3}
                    onChange={(c3) => patchEffect('metallic', { c3, finish: 'custom', on: true })}
                  />
                </div>
              )}
              <SliderRow
                label="Angle"
                value={fx.metallic!.angle}
                min={0}
                max={360}
                unit="°"
                onChange={(angle) => patchEffect('metallic', { angle, on: true })}
              />
              <SliderRow
                label="Strength"
                value={fx.metallic!.strength}
                min={10}
                max={100}
                unit="%"
                onChange={(strength) => patchEffect('metallic', { strength, on: true })}
              />
            </EffectItem>

            {/* Glitch / RGB Split */}
            <EffectItem
              title="Glitch / RGB Split"
              enabled={Boolean(fx.glitch?.on)}
              expanded={openKey === 'glitch'}
              onToggleExpand={() => handleToggleExpand('glitch')}
              onToggleEnabled={() => toggleEffect('glitch')}
            >
              <ColorRow
                label="Channel A"
                value={fx.glitch!.colorA}
                onChange={(colorA) => patchEffect('glitch', { colorA, on: true })}
              />
              <ColorRow
                label="Channel B"
                value={fx.glitch!.colorB}
                onChange={(colorB) => patchEffect('glitch', { colorB, on: true })}
              />
              <SliderRow
                label="Color shift"
                value={fx.glitch!.shift}
                min={1}
                max={30}
                unit=" px"
                onChange={(shift) => patchEffect('glitch', { shift, on: true })}
              />
              <SliderRow
                label="Scanline slices"
                value={fx.glitch!.sliceAmount}
                min={0}
                max={100}
                unit="%"
                onChange={(sliceAmount) => patchEffect('glitch', { sliceAmount, on: true })}
              />
              <SliderRow
                label="Split angle"
                value={fx.glitch!.angle}
                min={0}
                max={180}
                unit="°"
                onChange={(angle) => patchEffect('glitch', { angle, on: true })}
              />
            </EffectItem>

            {/* Distressed / Grunge */}
            <EffectItem
              title="Distressed / Grunge"
              enabled={Boolean(fx.distress?.on)}
              expanded={openKey === 'distress'}
              onToggleExpand={() => handleToggleExpand('distress')}
              onToggleEnabled={() => toggleEffect('distress')}
            >
              <SliderRow
                label="Wear amount"
                value={fx.distress!.amount}
                min={5}
                max={100}
                unit="%"
                onChange={(amount) => patchEffect('distress', { amount, on: true })}
              />
              <SliderRow
                label="Grain size"
                value={fx.distress!.scale}
                min={1}
                max={10}
                onChange={(scale) => patchEffect('distress', { scale, on: true })}
              />
              <SliderRow
                label="Pattern variation"
                value={fx.distress!.seed}
                min={1}
                max={99}
                onChange={(seed) => patchEffect('distress', { seed, on: true })}
              />
            </EffectItem>

            {/* Curved & Warped */}
            <EffectItem
              title="Curved & Warped"
              enabled={Boolean(fx.warp?.on)}
              expanded={openKey === 'warp'}
              onToggleExpand={() => handleToggleExpand('warp')}
              onToggleEnabled={() => toggleEffect('warp')}
            >
              <Segmented<WarpMode>
                value={fx.warp!.mode}
                onChange={(mode) => patchEffect('warp', { mode, on: true }, true)}
                options={[
                  { value: 'arch', label: 'Arch' },
                  { value: 'bridge', label: 'Bridge' },
                  { value: 'wave', label: 'Wave' },
                  { value: 'perspective', label: 'Tilt' },
                ]}
              />
              <SliderRow
                label={layerType === 'text' ? 'Curve / Bend' : 'Warp amount'}
                value={fx.warp!.amount}
                min={-100}
                max={100}
                unit="%"
                onChange={(amount) => patchEffect('warp', { amount, on: true })}
              />
              {fx.warp!.mode === 'wave' && (
                <SliderRow
                  label="Wave cycles"
                  value={fx.warp!.frequency}
                  min={1}
                  max={6}
                  onChange={(frequency) => patchEffect('warp', { frequency, on: true })}
                />
              )}
            </EffectItem>
          </div>
        )}
      </div>
    </div>
  );
}
