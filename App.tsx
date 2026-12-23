import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DesignLayer,
  FadeMaskConfig,
  GarmentView,
  GradientConfig,
  PartKey,
  PartsMap,
  ToolTab,
  WorkspaceMode,
} from './types/studio';
import {
  PART_ORDER,
  cloneParts,
  createInitialParts,
  getResolvedColor,
  normalizeAngle,
} from './lib/shirtGeometry';
import { StudioHeader } from './components/StudioHeader';
import { ToolRail } from './components/ToolRail';
import { CanvasStage } from './components/CanvasStage';
import { MockupStage } from './components/MockupStage';
import { ThreeDStage, type ThreeDStageHandle } from './components/ThreeDStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { ProjectsModal } from './components/ProjectsModal';
import { StartupProjectModal } from './components/StartupProjectModal';
import { SavedColorsProvider } from './components/SavedColorsContext';
import { cloneEffects } from './lib/layerEffects';
import {
  computeNextProjectName,
  deleteProject,
  duplicateProject,
  listProjects,
  loadProject,
  renameProject,
  saveProject,
  type ProjectSummary,
} from './lib/projectStore';

interface HistoryEntry {
  parts: PartsMap;
  layers: DesignLayer[];
}

function cloneLayers(list: DesignLayer[]): DesignLayer[] {
  return list.map((l) => ({
    ...l,
    g: l.g ? { ...l.g, c: [...l.g.c] as [string, string, string] } : undefined,
    fade: l.fade ? { ...l.fade } : undefined,
    effects: cloneEffects(l.effects),
  }));
}

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tee-studio-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const [mode, setMode] = useState<WorkspaceMode>('editor');
  const [activeTool, setActiveTool] = useState<ToolTab>('colors');
  const [view, setView] = useState<GarmentView>('front');
  const [selectedPart, setSelectedPart] = useState<PartKey>('body');

  const [parts, setParts] = useState<PartsMap>(() => createInitialParts());
  const [layers, setLayers] = useState<DesignLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<number | null>(null);

  const [backdrop2d, setBackdrop2d] = useState('#c9cdd6');
  const [backdrop3d, setBackdrop3d] = useState('#e4063c');
  const [exportOpen, setExportOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [startupOpen, setStartupOpen] = useState(true);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentProjectName, setCurrentProjectName] = useState<string>('');
  const [isDirty, setIsDirty] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [loadingProjectId, setLoadingProjectId] = useState<string | null>(null);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const nextIdRef = useRef(1);
  const threeRef = useRef<ThreeDStageHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const skipDirtyRef = useRef(true);
  const autoSaveInFlightRef = useRef(false);
  const latestRef = useRef({
    parts,
    layers,
    backdrop2d,
    backdrop3d,
    currentProjectId,
    currentProjectName,
    isDirty,
    projects,
  });

  // Undo / Redo stacks
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [future, setFuture] = useState<HistoryEntry[]>([]);

  const pushHistory = useCallback(
    (prevParts: PartsMap, prevLayers: DesignLayer[]) => {
      setPast((stack) => [...stack.slice(-29), { parts: cloneParts(prevParts), layers: cloneLayers(prevLayers) }]);
      setFuture([]);
    },
    []
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const items = await listProjects();
      setProjects(items);
    } catch {
      // ignore if IndexedDB is unavailable
    }
  }, []);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  useEffect(() => {
    if (skipDirtyRef.current) {
      skipDirtyRef.current = false;
      return;
    }
    setIsDirty(true);
  }, [parts, layers, backdrop2d, backdrop3d]);

  const suggestedProjectName = computeNextProjectName(projects.map((p) => p.name));

  // Keep latest state in a ref so 5-min auto-save and close handlers never use stale closures
  useEffect(() => {
    latestRef.current = {
      parts,
      layers,
      backdrop2d,
      backdrop3d,
      currentProjectId,
      currentProjectName,
      isDirty,
      projects,
    };
  }, [parts, layers, backdrop2d, backdrop3d, currentProjectId, currentProjectName, isDirty, projects]);

  const performAutoSave = useCallback(
    async (reason: 'interval' | 'close') => {
      const snap = latestRef.current;
      if (!snap.isDirty || autoSaveInFlightRef.current) return;
      autoSaveInFlightRef.current = true;
      try {
        const autoName =
          snap.currentProjectName.trim() ||
          computeNextProjectName(snap.projects.map((p) => p.name));
        const saved = await saveProject({
          id: snap.currentProjectId,
          name: autoName,
          parts: snap.parts,
          layers: snap.layers,
          backdrop2d: snap.backdrop2d,
          backdrop3d: snap.backdrop3d,
        });
        setCurrentProjectId(saved.id);
        setCurrentProjectName(saved.name);
        setIsDirty(false);
        await refreshProjects();
        if (reason === 'interval') {
          notify(`Auto-saved "${saved.name}"`);
        }
      } catch {
        // ignore background auto-save failures silently
      } finally {
        autoSaveInFlightRef.current = false;
      }
    },
    [refreshProjects, notify]
  );

  // Auto-save every 5 minutes
  useEffect(() => {
    const timer = window.setInterval(() => {
      void performAutoSave('interval');
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [performAutoSave]);

  // Auto-save automatically when app/tab is closed or sent to background
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void performAutoSave('close');
      }
    };
    const onPageHide = () => {
      void performAutoSave('close');
    };
    const onBeforeUnload = () => {
      void performAutoSave('close');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [performAutoSave]);

  const handleSaveNewProject = useCallback(
    async (name: string) => {
      setSavingProject(true);
      try {
        const finalName = name.trim() || computeNextProjectName(projects.map((p) => p.name));
        const saved = await saveProject({
          id: null,
          name: finalName,
          parts,
          layers,
          backdrop2d,
          backdrop3d,
        });
        setCurrentProjectId(saved.id);
        setCurrentProjectName(saved.name);
        setIsDirty(false);
        await refreshProjects();
        notify(`Saved "${saved.name}"`);
      } catch {
        notify('Could not save project on this device.');
      } finally {
        setSavingProject(false);
      }
    },
    [parts, layers, backdrop2d, backdrop3d, projects, refreshProjects, notify]
  );

  const handleUpdateCurrentProject = useCallback(
    async (nameOverride?: string) => {
      setSavingProject(true);
      try {
        const finalName =
          nameOverride?.trim() ||
          currentProjectName.trim() ||
          computeNextProjectName(projects.map((p) => p.name));
        const saved = await saveProject({
          id: currentProjectId,
          name: finalName,
          parts,
          layers,
          backdrop2d,
          backdrop3d,
        });
        setCurrentProjectId(saved.id);
        setCurrentProjectName(saved.name);
        setIsDirty(false);
        await refreshProjects();
        notify(`Saved "${saved.name}"`);
      } catch {
        notify('Could not update saved project.');
      } finally {
        setSavingProject(false);
      }
    },
    [currentProjectId, currentProjectName, parts, layers, backdrop2d, backdrop3d, projects, refreshProjects, notify]
  );

  const handleQuickSave = useCallback(() => {
    void handleUpdateCurrentProject();
  }, [handleUpdateCurrentProject]);

  const handleOpenProject = useCallback(
    async (id: string) => {
      setLoadingProjectId(id);
      try {
        const data = await loadProject(id);
        if (!data) {
          notify('Saved project not found.');
          await refreshProjects();
          return;
        }
        skipDirtyRef.current = true;
        setParts(data.parts);
        setLayers(data.layers);
        setBackdrop2d(data.backdrop2d);
        setBackdrop3d(data.backdrop3d);
        setSelectedLayerId(null);
        setPast([]);
        setFuture([]);
        const maxId = data.layers.reduce((m, l) => Math.max(m, l.id), 0);
        nextIdRef.current = maxId + 1;
        setCurrentProjectId(data.id);
        setCurrentProjectName(data.name);
        setIsDirty(false);
        setMode('editor');
        setProjectsOpen(false);
        setStartupOpen(false);
        notify(`Opened "${data.name}"`);
      } catch {
        notify('Could not load saved project.');
      } finally {
        setLoadingProjectId(null);
      }
    },
    [notify, refreshProjects]
  );

  const handleRenameProject = useCallback(
    async (id: string, name: string) => {
      try {
        const updatedName = await renameProject(id, name);
        if (id === currentProjectId) setCurrentProjectName(updatedName);
        await refreshProjects();
        notify(`Renamed to "${updatedName}"`);
      } catch {
        notify('Could not rename project.');
      }
    },
    [currentProjectId, refreshProjects, notify]
  );

  const handleDuplicateProject = useCallback(
    async (id: string) => {
      try {
        const copy = await duplicateProject(id);
        if (copy) {
          await refreshProjects();
          notify(`Duplicated "${copy.name}"`);
        }
      } catch {
        notify('Could not duplicate project.');
      }
    },
    [refreshProjects, notify]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      try {
        await deleteProject(id);
        if (id === currentProjectId) {
          setCurrentProjectId(null);
          setCurrentProjectName('');
          setIsDirty(true);
        }
        await refreshProjects();
        notify('Deleted project');
      } catch {
        notify('Could not delete project.');
      }
    },
    [currentProjectId, refreshProjects, notify]
  );

  const startBlankWorkspace = useCallback(
    (name?: string) => {
      skipDirtyRef.current = true;
      setParts(createInitialParts());
      setLayers([]);
      setSelectedLayerId(null);
      setBackdrop2d('#c9cdd6');
      setBackdrop3d('#e4063c');
      setPast([]);
      setFuture([]);
      setCurrentProjectId(null);
      setCurrentProjectName(name?.trim() || '');
      setIsDirty(false);
      nextIdRef.current = 1;
      setMode('editor');
      setProjectsOpen(false);
      setStartupOpen(false);
    },
    []
  );

  const handleNewProjectFromHeader = useCallback(async () => {
    let savedMsg = '';
    if (isDirty) {
      try {
        const saveName =
          currentProjectName.trim() || computeNextProjectName(projects.map((p) => p.name));
        const saved = await saveProject({
          id: currentProjectId,
          name: saveName,
          parts,
          layers,
          backdrop2d,
          backdrop3d,
        });
        savedMsg = `Saved "${saved.name}" · `;
        await refreshProjects();
      } catch {
        // continue starting new project even if save fails
      }
    }
    const freshList = await listProjects().catch(() => projects);
    const nextName = computeNextProjectName(freshList.map((p) => p.name));
    startBlankWorkspace(nextName);
    notify(`${savedMsg}Started "${nextName}"`);
  }, [isDirty, currentProjectId, currentProjectName, parts, layers, backdrop2d, backdrop3d, projects, refreshProjects, startBlankWorkspace, notify]);

  const handleNewBlankProject = useCallback(() => {
    const nextName = computeNextProjectName(projects.map((p) => p.name));
    startBlankWorkspace(nextName);
    notify(`Started "${nextName}"`);
  }, [projects, startBlankWorkspace, notify]);

  const handleCreateFromStartup = useCallback(
    (name: string) => {
      const nextName = name.trim() || computeNextProjectName(projects.map((p) => p.name));
      startBlankWorkspace(nextName);
      notify(`Created "${nextName}"`);
    },
    [projects, startBlankWorkspace, notify]
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('tee-studio-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  // Preload canvas display fonts
  useEffect(() => {
    let alive = true;
    const bump = () => {
      if (alive) setFontsVersion((v) => v + 1);
    };
    Promise.all([
      document.fonts.load('40px Anton'),
      document.fonts.load('40px Pacifico'),
      document.fonts.load('600 28px "Bricolage Grotesque"'),
    ])
      .then(bump)
      .catch(() => undefined);
    document.fonts.ready.then(bump);
    return () => {
      alive = false;
    };
  }, []);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? null;

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const entry = prevPast[prevPast.length - 1];
      setFuture((prevFuture) => [
        { parts: cloneParts(parts), layers: cloneLayers(layers) },
        ...prevFuture.slice(0, 29),
      ]);
      setParts(cloneParts(entry.parts));
      setLayers(cloneLayers(entry.layers));
      setSelectedLayerId((id) => (entry.layers.some((l) => l.id === id) ? id : null));
      return prevPast.slice(0, -1);
    });
  }, [parts, layers]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const entry = prevFuture[0];
      setPast((prevPast) => [
        ...prevPast.slice(-29),
        { parts: cloneParts(parts), layers: cloneLayers(layers) },
      ]);
      setParts(cloneParts(entry.parts));
      setLayers(cloneLayers(entry.layers));
      setSelectedLayerId((id) => (entry.layers.some((l) => l.id === id) ? id : null));
      return prevFuture.slice(1);
    });
  }, [parts, layers]);

  const handleViewChange = (nextView: GarmentView) => {
    setView(nextView);
    if (selectedLayer && selectedLayer.view !== nextView) {
      setSelectedLayerId(null);
    }
  };

  const handleSelectLayer = (id: number | null, switchView?: GarmentView) => {
    setSelectedLayerId(id);
    if (switchView) setView(switchView);
    if (id !== null && activeTool !== 'elements' && activeTool !== 'layers') {
      setActiveTool('elements');
    }
  };

  const handleSelectPart = (part: PartKey, fromCanvas = false) => {
    setSelectedPart(part);
    if (fromCanvas && (activeTool === 'elements' || activeTool === 'layers')) {
      setActiveTool(parts[view][part].img ? 'artwork' : 'colors');
    }
  };

  const handleSetPartColor = (part: PartKey, hex: string) => {
    pushHistory(parts, layers);
    setParts((prev) => {
      const next = cloneParts(prev);
      next[view][part].color = hex;
      if (next[view][part].g?.on) {
        next[view][part].g = { ...next[view][part].g!, on: false };
      }
      return next;
    });
  };

  const handleSetPartGradient = (part: PartKey, g: GradientConfig) => {
    setParts((prev) => {
      const next = cloneParts(prev);
      next[view][part].g = g;
      return next;
    });
  };

  const handleSetPartFade = (part: PartKey, fade: FadeMaskConfig) => {
    setParts((prev) => {
      const next = cloneParts(prev);
      next[view][part].fade = fade;
      return next;
    });
  };

  const handleApplyPartStyleToAll = () => {
    pushHistory(parts, layers);
    const src = parts[view][selectedPart];
    const resolved = getResolvedColor(parts, view, selectedPart);
    const copiedGrad = src.g
      ? { ...src.g, c: [...src.g.c] as [string, string, string] }
      : undefined;

    setParts((prev) => {
      const next = cloneParts(prev);
      (['front', 'back'] as GarmentView[]).forEach((v) => {
        PART_ORDER.forEach((k) => {
          next[v][k].color = resolved;
          next[v][k].g = copiedGrad
            ? { ...copiedGrad, c: [...copiedGrad.c] as [string, string, string] }
            : undefined;
        });
      });
      return next;
    });
    notify('Applied style to all garment parts');
  };

  const handleUploadPartArtwork = (part: PartKey, canvas: HTMLCanvasElement, name: string) => {
    pushHistory(parts, layers);
    setSelectedLayerId(null);
    setParts((prev) => {
      const next = cloneParts(prev);
      Object.assign(next[view][part], {
        img: canvas,
        imgName: name,
        ax: 0,
        ay: 0,
        as: 1,
        ar: 0,
      });
      return next;
    });
  };

  const handleUpdatePartArtwork = (
    part: PartKey,
    patch: Partial<{ ax: number; ay: number; as: number; ar: number }>,
    commit = false
  ) => {
    if (commit) pushHistory(parts, layers);
    setParts((prev) => {
      const next = cloneParts(prev);
      Object.assign(next[view][part], patch);
      return next;
    });
  };

  const handleResetPartArtwork = (part: PartKey) => {
    pushHistory(parts, layers);
    setParts((prev) => {
      const next = cloneParts(prev);
      Object.assign(next[view][part], { ax: 0, ay: 0, as: 1, ar: 0 });
      return next;
    });
  };

  const handleRemovePartArtwork = (part: PartKey) => {
    pushHistory(parts, layers);
    setParts((prev) => {
      const next = cloneParts(prev);
      next[view][part].img = null;
      next[view][part].imgName = undefined;
      return next;
    });
  };

  const handleAddText = () => {
    pushHistory(parts, layers);
    const id = nextIdRef.current++;
    const newLayer: DesignLayer = {
      id,
      type: 'text',
      view,
      text: 'Your text',
      font: 'Anton',
      color: '#17203a',
      s: 96,
      x: 500,
      y: 420,
      rot: 0,
      vis: true,
    };
    setLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(id);
    setActiveTool('elements');
  };

  const handleAddLogo = (canvas: HTMLCanvasElement, name: string) => {
    pushHistory(parts, layers);
    const id = nextIdRef.current++;
    const newLayer: DesignLayer = {
      id,
      type: 'img',
      view,
      img: canvas,
      orig: canvas,
      name,
      s: 260,
      x: 500,
      y: 420,
      rot: 0,
      vis: true,
      tol: 40,
    };
    setLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(id);
    setActiveTool('elements');
  };

  const handleUpdateLayer = (
    id: number,
    patch: Partial<DesignLayer>,
    commit = false
  ) => {
    if (commit) pushHistory(parts, layers);
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? ({ ...l, ...patch } as DesignLayer) : l))
    );
  };

  const handleMoveLayer = (id: number, direction: 1 | -1) => {
    pushHistory(parts, layers);
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleDuplicateLayer = useCallback(
    (id: number) => {
      const orig = layers.find((l) => l.id === id);
      if (!orig) return;
      pushHistory(parts, layers);
      const copyId = nextIdRef.current++;
      const copy: DesignLayer = {
        ...orig,
        id: copyId,
        x: Math.min(880, orig.x + 28),
        y: Math.min(880, orig.y + 28),
        g: orig.g ? { ...orig.g, c: [...orig.g.c] as [string, string, string] } : undefined,
        fade: orig.fade ? { ...orig.fade } : undefined,
        effects: cloneEffects(orig.effects),
      };
      setLayers((prev) => [...prev, copy]);
      setSelectedLayerId(copyId);
      notify('Duplicated layer');
    },
    [layers, parts, pushHistory, notify]
  );

  const handleDeleteLayer = useCallback(
    (id: number) => {
      pushHistory(parts, layers);
      setLayers((prev) => prev.filter((l) => l.id !== id));
      setSelectedLayerId((curr) => (curr === id ? null : curr));
    },
    [layers, parts, pushHistory]
  );

  const handleRotateStep = (delta: number) => {
    if (selectedLayer && selectedLayer.view === view) {
      handleUpdateLayer(selectedLayer.id, { rot: normalizeAngle(selectedLayer.rot + delta) }, true);
    } else if (parts[view][selectedPart].img) {
      handleUpdatePartArtwork(
        selectedPart,
        { ar: normalizeAngle((parts[view][selectedPart].ar || 0) + delta) },
        true
      );
    }
  };

  const handleCenterSelected = () => {
    if (!selectedLayer) return;
    handleUpdateLayer(selectedLayer.id, { x: 500, y: 420 }, true);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;

      if (e.key === 'Escape' && (exportOpen || projectsOpen)) {
        setExportOpen(false);
        setProjectsOpen(false);
        return;
      }

      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleQuickSave();
        return;
      }

      if (typing || exportOpen || projectsOpen || startupOpen) return;

      if (meta && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((meta && e.key.toLowerCase() === 'z' && e.shiftKey) || (meta && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (selectedLayerId !== null && mode === 'editor') {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          handleDeleteLayer(selectedLayerId);
          return;
        }
        const step = e.shiftKey ? 10 : 2;
        const curr = layers.find((l) => l.id === selectedLayerId);
        if (!curr) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleUpdateLayer(curr.id, { x: Math.max(100, curr.x - step) }, false);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleUpdateLayer(curr.id, { x: Math.min(900, curr.x + step) }, false);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          handleUpdateLayer(curr.id, { y: Math.max(100, curr.y - step) }, false);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          handleUpdateLayer(curr.id, { y: Math.min(900, curr.y + step) }, false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, projectsOpen, startupOpen, handleQuickSave, handleUndo, handleRedo, selectedLayerId, mode, layers, handleDeleteLayer]);

  return (
    <SavedColorsProvider>
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#f4f5f7] text-slate-900 dark:bg-[#0e121b] dark:text-slate-100 lg:h-screen lg:overflow-hidden">
      <StudioHeader
        mode={mode}
        onModeChange={setMode}
        onOpenExport={() => setExportOpen(true)}
        onOpenProjects={() => {
          void refreshProjects();
          setProjectsOpen(true);
        }}
        onNewProject={() => {
          void handleNewProjectFromHeader();
        }}
        onQuickSave={handleQuickSave}
        projectCount={projects.length}
        currentProjectName={currentProjectName || null}
        isDirty={isDirty}
        saving={savingProject}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
      />

      <main className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden">
        {mode === 'editor' && (
          <>
            <ToolRail
              activeTool={activeTool}
              onSelectTool={setActiveTool}
              layerCount={layers.length}
            />

            <CanvasStage
              view={view}
              onViewChange={handleViewChange}
              parts={parts}
              layers={layers}
              selectedLayer={selectedLayer}
              selectedPart={selectedPart}
              onSelectLayer={(id) => handleSelectLayer(id)}
              onSelectPart={handleSelectPart}
              onUpdateLayer={handleUpdateLayer}
              onUpdatePartArtworkOffset={(part, ax, ay, as, ar, commit) => {
                const patch: Partial<{ ax: number; ay: number; as: number; ar: number }> = { ax, ay };
                if (as !== undefined) patch.as = as;
                if (ar !== undefined) patch.ar = ar;
                handleUpdatePartArtwork(part, patch, commit);
              }}
              onDuplicateSelected={() => {
                if (selectedLayerId !== null) handleDuplicateLayer(selectedLayerId);
              }}
              onDeleteSelected={() => {
                if (selectedLayerId !== null) handleDeleteLayer(selectedLayerId);
              }}
              onCenterSelected={handleCenterSelected}
              onRotateStep={handleRotateStep}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              fontsVersion={fontsVersion}
            />

            <InspectorPanel
              activeTool={activeTool}
              view={view}
              parts={parts}
              selectedPart={selectedPart}
              layers={layers}
              selectedLayer={selectedLayer}
              onSelectPart={(p) => handleSelectPart(p, false)}
              onSetPartColor={handleSetPartColor}
              onSetPartGradient={handleSetPartGradient}
              onSetPartFade={handleSetPartFade}
              onApplyPartStyleToAll={handleApplyPartStyleToAll}
              onUploadPartArtwork={handleUploadPartArtwork}
              onUpdatePartArtwork={handleUpdatePartArtwork}
              onResetPartArtwork={handleResetPartArtwork}
              onRemovePartArtwork={handleRemovePartArtwork}
              onAddText={handleAddText}
              onAddLogo={handleAddLogo}
              onSelectLayer={handleSelectLayer}
              onUpdateLayer={handleUpdateLayer}
              onMoveLayer={handleMoveLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onSwitchTool={setActiveTool}
              onNotify={notify}
            />
          </>
        )}

        {mode === 'mockup' && (
          <MockupStage
            parts={parts}
            layers={layers}
            backdrop={backdrop2d}
            onBackdropChange={setBackdrop2d}
            fontsVersion={fontsVersion}
            onNotify={notify}
          />
        )}

        {/* Keep ThreeDStage mounted so switching to 3D and exporting 3D PNGs are instant */}
        <div className={mode === 'preview3d' ? 'flex flex-1 overflow-hidden' : 'hidden'}>
          <ThreeDStage
            ref={threeRef}
            active={mode === 'preview3d'}
            parts={parts}
            layers={layers}
            backdrop={backdrop3d}
            onBackdropChange={setBackdrop3d}
            fontsVersion={fontsVersion}
          />
        </div>
      </main>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        parts={parts}
        layers={layers}
        backdrop2d={backdrop2d}
        capture3dPng={async () => {
          if (!threeRef.current) throw new Error('3D preview is not available on this device.');
          return threeRef.current.capturePng();
        }}
        onNotify={notify}
      />

      <ProjectsModal
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        projects={projects}
        currentProjectId={currentProjectId}
        currentProjectName={currentProjectName}
        suggestedName={suggestedProjectName}
        isDirty={isDirty}
        saving={savingProject}
        loadingId={loadingProjectId}
        onSaveNew={handleSaveNewProject}
        onUpdateCurrent={handleUpdateCurrentProject}
        onOpenProject={handleOpenProject}
        onRenameProject={handleRenameProject}
        onDuplicateProject={handleDuplicateProject}
        onDeleteProject={handleDeleteProject}
        onNewBlank={handleNewBlankProject}
      />

      <StartupProjectModal
        open={startupOpen}
        projects={projects}
        suggestedName={suggestedProjectName}
        loadingId={loadingProjectId}
        onCreateNew={handleCreateFromStartup}
        onEditProject={(id) => {
          void handleOpenProject(id);
        }}
        onOpenLibrary={() => {
          setStartupOpen(false);
          void refreshProjects();
          setProjectsOpen(true);
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
      </div>
    </SavedColorsProvider>
  );
}
