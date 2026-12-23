import type { FadeMaskConfig } from '../types/studio';
import { defaultFadeMask } from '../lib/shirtGeometry';

interface FadeMaskEditorProps {
  value?: FadeMaskConfig;
  onChange: (next: FadeMaskConfig) => void;
  label?: string;
}

const DIRECTION_PRESETS: Array<{ label: string; angle: number }> = [
  { label: 'Bottom', angle: 90 },
  { label: 'Top', angle: 270 },
  { label: 'Right', angle: 0 },
  { label: 'Left', angle: 180 },
];

export function FadeMaskEditor({
  value,
  onChange,
  label = 'Fade to transparent',
}: FadeMaskEditorProps) {
  const f = value ?? defaultFadeMask();

  const update = (patch: Partial<FadeMaskConfig>) => {
    onChange({
      ...f,
      ...patch,
    });
  };

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center justify-between gap-3 select-none">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={f.on}
          onClick={() => update({ on: !f.on })}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:focus-visible:ring-[#7d96ff] ${
            f.on ? 'bg-[#2743d6] dark:bg-[#5c78ff]' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
              f.on ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </label>

      {f.on && (
        <div className="space-y-3.5 pt-1">
          {/* Quick fade direction buttons */}
          <div className="grid grid-cols-4 gap-1.5">
            {DIRECTION_PRESETS.map((preset) => {
              const active = Math.round(((f.a % 360) + 360) % 360) === preset.angle;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => update({ on: true, a: preset.angle })}
                  className={`h-8 rounded-md border text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#2743d6] bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff] dark:bg-[#7d96ff]/15 dark:text-[#b4c4ff]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Direction</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(f.a)}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={f.a}
                onChange={(e) => update({ a: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Position</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(f.o)}%
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={f.o}
                onChange={(e) => update({ o: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Softness</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(f.f)}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={f.f}
                onChange={(e) => update({ f: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">Strength</span>
                <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {Math.round(f.m)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={f.m}
                onChange={(e) => update({ m: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
