import type { GradientConfig } from '../types/studio';
import { GRADIENT_PRESETS, defaultGradient } from '../lib/shirtGeometry';
import { ColorPickerField } from './ColorPickerField';

interface GradientEditorProps {
  value?: GradientConfig;
  onChange: (next: GradientConfig) => void;
  showStrength?: boolean;
  label?: string;
}

export function GradientEditor({
  value,
  onChange,
  showStrength = false,
  label = '3-color gradient',
}: GradientEditorProps) {
  const g = value ?? defaultGradient();

  const update = (patch: Partial<GradientConfig>) => {
    onChange({
      ...g,
      ...patch,
      c: patch.c ? ([...patch.c] as [string, string, string]) : ([...g.c] as [string, string, string]),
    });
  };

  const setColorAt = (index: 0 | 1 | 2, hex: string) => {
    const nextColors = [...g.c] as [string, string, string];
    nextColors[index] = hex;
    update({ c: nextColors, on: true });
  };

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center justify-between gap-3 select-none">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={g.on}
          onClick={() => update({ on: !g.on })}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:focus-visible:ring-[#7d96ff] ${
            g.on ? 'bg-[#2743d6] dark:bg-[#5c78ff]' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
              g.on ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </label>

      {g.on && (
        <div className="space-y-4 pt-1">
          {/* Quick gradient presets */}
          <div className="flex flex-wrap gap-1.5">
            {GRADIENT_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  update({ on: true, c: [...preset.colors] as [string, string, string], a: preset.angle })
                }
                title={preset.name}
                className="group flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-slate-500"
              >
                <span
                  className="h-3 w-3 rounded-sm"
                  style={{
                    background: `linear-gradient(${preset.angle}deg, ${preset.colors[0]}, ${preset.colors[1]}, ${preset.colors[2]})`,
                  }}
                />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          {/* Color stops */}
          <div className="grid grid-cols-3 gap-2">
            {(['Start', 'Middle', 'End'] as const).map((stopLabel, i) => {
              const idx = i as 0 | 1 | 2;
              return (
                <label key={stopLabel} className="flex flex-col gap-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{stopLabel}</span>
                  <div className="flex items-center gap-1">
                    <ColorPickerField
                      value={g.c[idx]}
                      onChange={(hex) => setColorAt(idx, hex)}
                      size="xs"
                      ariaLabel={`Gradient ${stopLabel.toLowerCase()} color`}
                      popoverAlign={idx === 0 ? 'left' : 'right'}
                    />
                  </div>
                </label>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Angle</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(g.a)}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={g.a}
                onChange={(e) => update({ a: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Color shift</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(g.o || 0)}%
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={g.o || 0}
                onChange={(e) => update({ o: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Middle position</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(g.p || 50)}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={95}
                value={g.p || 50}
                onChange={(e) => update({ p: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            {showStrength && (
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Blend strength</span>
                  <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                    {Math.round(g.m ?? 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={g.m ?? 100}
                  onChange={(e) => update({ m: Number(e.target.value) })}
                  className="studio-slider"
                />
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
