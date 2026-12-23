import { useState } from 'react';
import { FilePlus2, FolderOpen, ArrowRight } from 'lucide-react';
import type { ProjectSummary } from '../lib/projectStore';
import { BRAND_LOGO_SRC } from './ProjectsModal';

interface StartupProjectModalProps {
  open: boolean;
  projects: ProjectSummary[];
  suggestedName: string;
  loadingId: string | null;
  onCreateNew: (name: string) => void;
  onEditProject: (id: string) => void;
  onOpenLibrary: () => void;
}

function formatShortDate(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function StartupProjectModal({
  open,
  projects,
  suggestedName,
  loadingId,
  onCreateNew,
  onEditProject,
  onOpenLibrary,
}: StartupProjectModalProps) {
  const [name, setName] = useState('');
  const [view, setView] = useState<'choice' | 'list'>('choice');

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateNew(name.trim() || suggestedName);
    setName('');
    setView('choice');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Kutod Studio"
    >
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#171c28]">
        {/* Brand header */}
        <div className="flex flex-col items-center gap-2 border-b border-slate-100 px-6 pb-5 pt-7 text-center dark:border-slate-800">
          <img
            src={BRAND_LOGO_SRC}
            alt="Kutod Studio"
            className="h-20 w-auto object-contain mix-blend-multiply sm:h-24 dark:invert dark:mix-blend-screen"
          />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Start a new shirt design or continue editing a saved project.
          </p>
        </div>

        {view === 'choice' ? (
          <div className="space-y-4 p-5 sm:p-6">
            {/* Create new project */}
            <form
              onSubmit={handleCreate}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-900/50"
            >
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Create new project
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`Leave blank for "${suggestedName}"`}
                  maxLength={48}
                  className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2743d6] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1f36b0] dark:bg-[#5c78ff] dark:hover:bg-[#4c69f0]"
                >
                  <FilePlus2 className="h-4 w-4" />
                  <span>Create new</span>
                </button>
              </div>
            </form>

            {/* Edit saved project */}
            <button
              type="button"
              disabled={projects.length === 0}
              onClick={() => setView('list')}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-[#2743d6] hover:bg-[#2743d6]/[0.03] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-[#7d96ff]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  <FolderOpen className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Edit saved project
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {projects.length === 0
                      ? 'No saved projects yet'
                      : `${projects.length} saved ${projects.length === 1 ? 'project' : 'projects'} ready to open`}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
              Auto-saves every 5 minutes and automatically when you close the app.
            </p>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setView('choice')}
                className="text-xs font-medium text-[#2743d6] hover:underline dark:text-[#7d96ff]"
              >
                ← Back
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Choose a project to edit
              </span>
              <button
                type="button"
                onClick={() => {
                  setView('choice');
                  onOpenLibrary();
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Manage all
              </button>
            </div>

            <div className="studio-scroll flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
              {projects.map((proj) => {
                const isLoading = loadingId === proj.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => onEditProject(proj.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition-colors hover:border-[#2743d6] hover:bg-[#2743d6]/[0.03] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-[#7d96ff]"
                  >
                    <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                      {proj.thumbnail && (
                        <img
                          src={proj.thumbnail}
                          alt={proj.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {proj.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(proj.updatedAt)} · {proj.layerCount}{' '}
                        {proj.layerCount === 1 ? 'layer' : 'layers'}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                      {isLoading ? 'Opening…' : 'Edit'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
