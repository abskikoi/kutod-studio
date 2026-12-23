import { Image as ImageIcon, Layers, Palette, Type } from 'lucide-react';
import type { ToolTab } from '../types/studio';

interface ToolRailProps {
  activeTool: ToolTab;
  onSelectTool: (tool: ToolTab) => void;
  layerCount: number;
}

const TOOLS: Array<{ id: ToolTab; label: string; icon: typeof Palette }> = [
  { id: 'colors', label: 'Colors', icon: Palette },
  { id: 'artwork', label: 'Artwork', icon: ImageIcon },
  { id: 'elements', label: 'Text & Logo', icon: Type },
  { id: 'layers', label: 'Layers', icon: Layers },
];

export function ToolRail({ activeTool, onSelectTool, layerCount }: ToolRailProps) {
  return (
    <aside
      aria-label="Design tools"
      className="flex shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#171c28] lg:w-[88px] lg:flex-col lg:border-b-0 lg:border-r lg:py-3"
    >
      <div className="flex w-full items-center justify-around gap-1 px-2 py-1.5 lg:flex-col lg:justify-start lg:gap-1.5 lg:px-2 lg:py-0">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              aria-pressed={active}
              className={`relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] lg:w-full lg:flex-none lg:py-2.5 dark:focus-visible:ring-[#7d96ff] ${
                active
                  ? 'bg-[#2743d6]/10 text-[#2743d6] dark:bg-[#7d96ff]/15 dark:text-[#98adff]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="whitespace-nowrap leading-none">
                {tool.label}
                {tool.id === 'layers' && layerCount > 0 ? (
                  <span className="ml-1 font-mono text-[11px] opacity-80 tabular-nums">
                    {layerCount}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
