import type { GarmentView, PartKey, PartsMap } from '../types/studio';
import {
  PART_NAMES,
  PART_ORDER,
  getPartPathStrings,
  getResolvedColor,
} from '../lib/shirtGeometry';

interface GarmentMiniMapProps {
  view: GarmentView;
  parts: PartsMap;
  selectedPart: PartKey;
  onSelectPart: (part: PartKey) => void;
}

export function GarmentMiniMap({
  view,
  parts,
  selectedPart,
  onSelectPart,
}: GarmentMiniMapProps) {
  const pathStrings = getPartPathStrings(view);

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
      <svg
        viewBox="80 120 840 800"
        className="h-36 w-full max-w-[200px] select-none"
        role="img"
        aria-label={`Interactive ${view} garment part selector`}
      >
        {PART_ORDER.map((key) => {
          const isSelected = selectedPart === key;
          const fillHex = getResolvedColor(parts, view, key);
          const hasGrad = !!parts[view][key].g?.on;
          const hasArt = !!parts[view][key].img;
          const gradId = `mini-grad-${view}-${key}`;

          return (
            <g key={key}>
              {hasGrad && parts[view][key].g && (
                <defs>
                  <linearGradient
                    id={gradId}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                    gradientTransform={`rotate(${parts[view][key].g!.a} 0.5 0.5)`}
                  >
                    <stop offset="0%" stopColor={parts[view][key].g!.c[0]} />
                    <stop
                      offset={`${parts[view][key].g!.p || 50}%`}
                      stopColor={parts[view][key].g!.c[1]}
                    />
                    <stop offset="100%" stopColor={parts[view][key].g!.c[2]} />
                  </linearGradient>
                </defs>
              )}
              <path
                d={pathStrings[key]}
                fill={hasGrad ? `url(#${gradId})` : fillHex}
                stroke={isSelected ? '#2743d6' : 'rgba(15,23,42,0.28)'}
                strokeWidth={isSelected ? 18 : 6}
                strokeLinejoin="round"
                onClick={() => onSelectPart(key)}
                className="cursor-pointer transition-opacity hover:opacity-85"
              >
                <title>
                  {PART_NAMES[key]}
                  {hasArt ? ' (Has artwork)' : ''}
                </title>
              </path>
            </g>
          );
        })}
      </svg>
      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        Tap a part on the shirt to edit{' '}
        <span className="font-medium text-slate-800 dark:text-slate-200">
          {PART_NAMES[selectedPart]}
        </span>
      </p>
    </div>
  );
}
