import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Plus, Trash2, X } from 'lucide-react';
import { useSavedColors } from './SavedColorsContext';

interface ColorPickerFieldProps {
  value: string;
  onChange: (hex: string) => void;
  ariaLabel?: string;
  size?: 'xs' | 'sm' | 'md';
  showHex?: boolean;
  /** Shows a full inline saved-colors strip beneath the picker row */
  showSavedRow?: boolean;
  /** Optional class for the color input wrapper */
  className?: string;
  popoverAlign?: 'left' | 'right';
}

export function ColorPickerField({
  value,
  onChange,
  ariaLabel = 'Choose color',
  size = 'sm',
  showHex = false,
  showSavedRow = false,
  className = '',
  popoverAlign = 'right',
}: ColorPickerFieldProps) {
  const { savedColors, saveColor, removeColor, isSaved } = useSavedColors();
  const [open, setOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const alreadySaved = isSaved(value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const handleSave = () => {
    saveColor(value);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1100);
  };

  const inputSize =
    size === 'xs'
      ? 'h-6 w-7'
      : size === 'md'
        ? 'h-10 w-12'
        : 'h-7 w-9';

  const btnSize =
    size === 'xs'
      ? 'h-6 w-6'
      : size === 'md'
        ? 'h-10 w-8'
        : 'h-7 w-7';

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="inline-flex items-center gap-1">
        {showHex && (
          <span className="font-mono text-xs uppercase text-slate-500 tabular-nums dark:text-slate-400">
            {value}
          </span>
        )}
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel}
          className={`studio-color ${inputSize}`}
        />
        <button
          type="button"
          onClick={handleSave}
          title={alreadySaved ? 'Color saved' : `Save ${value.toUpperCase()} to saved colors`}
          aria-label={alreadySaved ? 'Color already saved' : `Save color ${value}`}
          className={`inline-flex ${btnSize} shrink-0 items-center justify-center rounded-md border transition-colors ${
            justSaved || alreadySaved
              ? 'border-[#2743d6]/40 bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff]/50 dark:bg-[#7d96ff]/15 dark:text-[#9cb1ff]'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          {justSaved ? (
            <Check className="h-3 w-3" />
          ) : alreadySaved ? (
            <Bookmark className="h-3 w-3 fill-current" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
        </button>

        {!showSavedRow && savedColors.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            title="Pick from saved colors"
            aria-label="Open saved colors"
            className={`inline-flex ${btnSize} shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold transition-colors ${
              open
                ? 'border-[#2743d6] bg-[#2743d6]/10 text-[#2743d6] dark:border-[#7d96ff] dark:text-[#9cb1ff]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <span
              className="h-3.5 w-3.5 rounded-sm border border-black/15"
              style={{
                background:
                  savedColors.length >= 2
                    ? `linear-gradient(135deg, ${savedColors[0]} 50%, ${savedColors[1]} 50%)`
                    : savedColors[0],
              }}
            />
          </button>
        )}
      </div>

      {/* Compact popover for non-expanded color pickers */}
      {!showSavedRow && open && (
        <div
          className={`absolute bottom-full z-40 mb-2 w-52 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#1b2231] ${
            popoverAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Saved colors ({savedColors.length})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close saved colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {savedColors.map((hex) => {
              const active = value.toLowerCase() === hex.toLowerCase();
              return (
                <div key={hex} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(hex);
                      setOpen(false);
                    }}
                    title={hex.toUpperCase()}
                    aria-label={`Apply saved color ${hex}`}
                    className={`h-6 w-full rounded border transition-transform hover:scale-105 ${
                      active
                        ? 'border-[#2743d6] ring-2 ring-[#2743d6]/30 dark:border-[#7d96ff]'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeColor(hex);
                    }}
                    title="Remove saved color"
                    aria-label={`Remove saved color ${hex}`}
                    className="absolute -right-1 -top-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-900 text-white group-hover:flex dark:bg-slate-100 dark:text-slate-900"
                  >
                    <X className="h-2 w-2" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface SavedColorsStripProps {
  activeColor?: string;
  onSelect: (hex: string) => void;
  title?: string;
  compact?: boolean;
}

export function SavedColorsStrip({
  activeColor,
  onSelect,
  title = 'Saved colors',
  compact = false,
}: SavedColorsStripProps) {
  const { savedColors, removeColor, clearSavedColors } = useSavedColors();
  if (savedColors.length === 0) return null;

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {title} ({savedColors.length})
        </span>
        {savedColors.length > 2 && (
          <button
            type="button"
            onClick={clearSavedColors}
            title="Clear all saved colors"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 transition-colors hover:text-rose-600 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        )}
      </div>
      <div className={`grid gap-1.5 ${compact ? 'grid-cols-7' : 'grid-cols-6'}`}>
        {savedColors.map((hex) => {
          const active = activeColor?.toLowerCase() === hex.toLowerCase();
          return (
            <div key={hex} className="group relative">
              <button
                type="button"
                onClick={() => onSelect(hex)}
                title={hex.toUpperCase()}
                aria-label={`Apply saved color ${hex}`}
                className={`block w-full rounded-md border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] ${
                  compact ? 'h-6' : 'h-7'
                } ${
                  active
                    ? 'border-[#2743d6] ring-2 ring-[#2743d6]/30 dark:border-[#7d96ff]'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: hex }}
              />
              <button
                type="button"
                onClick={() => removeColor(hex)}
                title="Remove saved color"
                aria-label={`Remove saved color ${hex}`}
                className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white shadow-xs group-hover:flex dark:bg-slate-100 dark:text-slate-900"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
