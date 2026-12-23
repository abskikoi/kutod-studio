import { Download, FilePlus2, FolderOpen, Moon, Save, Sun } from 'lucide-react';
import type { WorkspaceMode } from '../types/studio';
import { BRAND_LOGO_SRC } from './ProjectsModal';

interface StudioHeaderProps {
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  onOpenExport: () => void;
  onOpenProjects: () => void;
  onNewProject: () => void;
  onQuickSave: () => void;
  projectCount: number;
  currentProjectName: string | null;
  isDirty: boolean;
  saving: boolean;
  dark: boolean;
  onToggleDark: () => void;
}

const MODES: Array<{ id: WorkspaceMode; label: string }> = [
  { id: 'editor', label: 'Editor' },
  { id: 'mockup', label: 'Mockup' },
  { id: 'preview3d', label: '3D Preview' },
];

export function StudioHeader({
  mode,
  onModeChange,
  onOpenExport,
  onOpenProjects,
  onNewProject,
  onQuickSave,
  projectCount,
  currentProjectName,
  isDirty,
  saving,
  dark,
  onToggleDark,
}: StudioHeaderProps) {
  return (
    <header className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#171c28]">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Zone 1: Brand logo & active project indicator */}
        <button
          type="button"
          onClick={onOpenProjects}
          title={currentProjectName ? `Active project: ${currentProjectName}` : 'Kutod Studio — Open Projects'}
          className="flex min-w-0 shrink-0 items-center gap-2 rounded-lg py-1 pr-1 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6]"
        >
          <img
            src={BRAND_LOGO_SRC}
            alt="Kutod Studio"
            className="h-10 w-auto shrink-0 object-contain mix-blend-multiply sm:h-11 dark:invert dark:mix-blend-screen"
          />
          {currentProjectName && (
            <span className="hidden max-w-[140px] truncate border-l border-slate-200 pl-2 text-xs font-medium text-slate-500 xl:inline-block dark:border-slate-700 dark:text-slate-400">
              {currentProjectName}
              {isDirty ? ' *' : ''}
            </span>
          )}
        </button>

        {/* Zone 2: Desktop/tablet inline workspace mode navigation */}
        <nav
          aria-label="Workspace views"
          className="hidden items-center gap-1 rounded-lg bg-slate-100 p-1 sm:flex dark:bg-slate-800/80"
        >
          {MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onModeChange(item.id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:focus-visible:ring-[#7d96ff] ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#171c28] dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Projects, Save, Theme & primary Export action */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenProjects}
            aria-label="Open saved projects"
            title="Saved projects"
            className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] sm:px-3 sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">Projects</span>
            {projectCount > 0 && (
              <span className="hidden font-mono text-[11px] text-slate-400 md:inline dark:text-slate-500">
                {projectCount}
              </span>
            )}
            {isDirty && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                title="Unsaved changes"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onNewProject}
            aria-label="New project"
            title="New project"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] sm:px-3 sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">New project</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={onQuickSave}
            aria-label={currentProjectName ? `Save ${currentProjectName}` : 'Save project'}
            title={currentProjectName ? `Save ${currentProjectName} (Ctrl+S)` : 'Save project (Ctrl+S)'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Save className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:focus-visible:ring-[#7d96ff]"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2743d6] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1f36b0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] focus-visible:ring-offset-2 sm:gap-2 sm:px-4 sm:text-sm dark:bg-[#5c78ff] dark:text-white dark:hover:bg-[#4c69f0] dark:focus-visible:ring-offset-[#171c28]"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Mobile full-width workspace switcher */}
      <nav
        aria-label="Workspace views"
        className="grid grid-cols-3 gap-1 border-t border-slate-100 bg-slate-50 px-3 py-1.5 sm:hidden dark:border-slate-800/80 dark:bg-[#131823]"
      >
        {MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onModeChange(item.id)}
              className={`flex h-9 items-center justify-center whitespace-nowrap rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2743d6] dark:focus-visible:ring-[#7d96ff] ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1f2636] dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
