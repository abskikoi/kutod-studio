import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FilePlus2,
  FolderOpen,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectSummary } from '../lib/projectStore';

export const BRAND_LOGO_SRC =
  '/assets/aistudio/Gemini_Generated_Image_09721436a5be957a_98da7abd.png';

interface ProjectsModalProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectSummary[];
  currentProjectId: string | null;
  currentProjectName: string;
  suggestedName: string;
  isDirty: boolean;
  saving: boolean;
  loadingId: string | null;
  onSaveNew: (name: string) => Promise<void>;
  onUpdateCurrent: (name?: string) => Promise<void>;
  onOpenProject: (id: string) => Promise<void>;
  onRenameProject: (id: string, name: string) => Promise<void>;
  onDuplicateProject: (id: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onNewBlank: () => void;
}

function formatUpdatedAt(timestamp: number): string {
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

export function ProjectsModal({
  open,
  onClose,
  projects,
  currentProjectId,
  currentProjectName,
  suggestedName,
  isDirty,
  saving,
  loadingId,
  onSaveNew,
  onUpdateCurrent,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onNewBlank,
}: ProjectsModalProps) {
  const [newName, setNewName] = useState(currentProjectName || '');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmNewBlank, setConfirmNewBlank] = useState(false);

  useEffect(() => {
    if (open) {
      setNewName(currentProjectId ? currentProjectName : currentProjectName || '');
      setEditingId(null);
      setConfirmDeleteId(null);
      setConfirmNewBlank(false);
    }
  }, [open, currentProjectId, currentProjectName]);

  if (!open) return null;

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentProjectId) {
      await onUpdateCurrent(newName.trim() || currentProjectName || suggestedName);
    } else {
      await onSaveNew(newName.trim() || suggestedName);
    }
  };

  const handleSaveCopy = async () => {
    const label = newName.trim() || currentProjectName || suggestedName;
    await onSaveNew(
      currentProjectId && label === currentProjectName ? `${label} (Copy)` : label
    );
  };

  const startRename = (proj: ProjectSummary) => {
    setEditingId(proj.id);
    setEditingName(proj.name);
    setConfirmDeleteId(null);
  };

  const commitRename = async () => {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (trimmed) await onRenameProject(editingId, trimmed);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Saved projects"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#171c28]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Brand Logo */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={BRAND_LOGO_SRC}
              alt="Kutod Studio"
              className="h-9 w-auto shrink-0 object-contain mix-blend-multiply dark:invert dark:mix-blend-screen"
            />
            <div className="hidden h-6 w-px bg-slate-200 sm:block dark:bg-slate-700" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                Projects
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Save, edit, rename, or delete designs on this device.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close projects"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save current workspace bar */}
        <form
          onSubmit={handleSaveSubmit}
          className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 dark:border-slate-800 dark:bg-[#131823]"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`Project name (default: ${suggestedName})`}
            maxLength={48}
            className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2743d6] focus:outline-none focus:ring-2 focus:ring-[#2743d6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2743d6] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1f36b0] disabled:opacity-50 sm:flex-initial dark:bg-[#5c78ff] dark:hover:bg-[#4c69f0]"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving…' : currentProjectId ? 'Save changes' : 'Save project'}</span>
            </button>

            {currentProjectId && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCopy}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Save as new</span>
              </button>
            )}

            {confirmNewBlank ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmNewBlank(false);
                    onNewBlank();
                  }}
                  className="inline-flex h-10 items-center rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
                >
                  Discard &amp; New
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNewBlank(false)}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isDirty) setConfirmNewBlank(true);
                  else onNewBlank();
                }}
                title="Start a blank shirt design"
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>New blank</span>
              </button>
            )}
          </div>
        </form>

        {/* Saved projects grid */}
        <div className="studio-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <img
                src={BRAND_LOGO_SRC}
                alt="Kutod Studio"
                className="h-16 w-auto opacity-80 mix-blend-multiply dark:invert dark:mix-blend-screen"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  No saved projects yet
                </p>
                <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Enter a name above and press Save project to keep your shirt colors, artwork, logos, effects, and backdrops saved for later.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((proj) => {
                const isActive = proj.id === currentProjectId;
                const isEditing = editingId === proj.id;
                const isConfirmDelete = confirmDeleteId === proj.id;
                const isLoading = loadingId === proj.id;

                return (
                  <div
                    key={proj.id}
                    className={`flex flex-col overflow-hidden rounded-xl border transition-shadow hover:shadow-md ${
                      isActive
                        ? 'border-[#2743d6] ring-2 ring-[#2743d6]/20 dark:border-[#7d96ff] dark:ring-[#7d96ff]/20'
                        : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/60'
                    }`}
                  >
                    {/* Thumbnail */}
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      disabled={isLoading}
                      className="group relative aspect-[11/6] w-full overflow-hidden bg-slate-100 text-left dark:bg-slate-800"
                    >
                      {proj.thumbnail ? (
                        <img
                          src={proj.thumbnail}
                          alt={proj.name}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                          No preview
                        </div>
                      )}
                      {isActive && (
                        <span className="absolute left-2 top-2 rounded-md bg-[#2743d6] px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs dark:bg-[#5c78ff]">
                          Active{isDirty ? ' · Unsaved' : ''}
                        </span>
                      )}
                    </button>

                    {/* Title & Meta */}
                    <div className="flex flex-1 flex-col gap-2.5 p-3">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitRename();
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={editingName}
                            autoFocus
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="h-7 min-w-0 flex-1 rounded-md border border-[#2743d6] bg-white px-2 text-xs font-medium text-slate-900 focus:outline-none dark:border-[#7d96ff] dark:bg-slate-800 dark:text-slate-100"
                          />
                          <button
                            type="submit"
                            aria-label="Save name"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#2743d6] text-white hover:bg-[#1f36b0] dark:bg-[#5c78ff]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel rename"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {proj.name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {formatUpdatedAt(proj.updatedAt)} · {proj.layerCount}{' '}
                            {proj.layerCount === 1 ? 'layer' : 'layers'}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="mt-auto flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => onOpenProject(proj.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                        >
                          <FolderOpen className="h-3 w-3" />
                          <span>{isLoading ? 'Loading…' : isActive ? 'Continue' : 'Edit'}</span>
                        </button>

                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => startRename(proj)}
                            title="Rename project"
                            aria-label={`Rename ${proj.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateProject(proj.id)}
                            title="Duplicate project"
                            aria-label={`Duplicate ${proj.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>

                          {isConfirmDelete ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteProject(proj.id);
                                setConfirmDeleteId(null);
                              }}
                              className="inline-flex h-7 items-center rounded-md bg-rose-600 px-2 text-[11px] font-medium text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              title="Delete project"
                              aria-label={`Delete ${proj.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
