import type {
  DesignLayer,
  GarmentView,
  ImageLayer,
  LayerEffectsConfig,
  PartKey,
  PartsMap,
} from '../types/studio';
import { PART_ORDER } from './shirtGeometry';
import { cloneEffects } from './layerEffects';
import { composeGarmentCanvas, makeCanvas } from './shirtRenderer';

const DB_NAME = 'kutod-studio-db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

interface SerializedPartState {
  color: string | null;
  imgDataUrl: string | null;
  imgName?: string;
  ax: number;
  ay: number;
  as: number;
  ar: number;
  g?: PartsMap['front']['body']['g'];
  fade?: PartsMap['front']['body']['fade'];
}

type SerializedPartsMap = Record<GarmentView, Record<PartKey, SerializedPartState>>;

interface SerializedTextLayer {
  id: number;
  type: 'text';
  view: GarmentView;
  text: string;
  font: string;
  color: string;
  x: number;
  y: number;
  s: number;
  rot: number;
  vis: boolean;
  blend?: DesignLayer['blend'];
  opacity?: number;
  g?: DesignLayer['g'];
  fade?: DesignLayer['fade'];
  effects?: LayerEffectsConfig;
}

interface SerializedImageLayer {
  id: number;
  type: 'img';
  view: GarmentView;
  imgDataUrl: string;
  origDataUrl: string;
  name: string;
  cut?: boolean;
  tol?: number;
  bgColor?: string;
  bgRemoveAll?: boolean;
  x: number;
  y: number;
  s: number;
  rot: number;
  vis: boolean;
  blend?: DesignLayer['blend'];
  opacity?: number;
  g?: DesignLayer['g'];
  fade?: DesignLayer['fade'];
  effects?: LayerEffectsConfig;
}

type SerializedLayer = SerializedTextLayer | SerializedImageLayer;

export interface SavedProjectRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  thumbnail: string;
  backdrop2d: string;
  backdrop3d: string;
  parts: SerializedPartsMap;
  layers: SerializedLayer[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  thumbnail: string;
  layerCount: number;
}

export interface LoadedProjectData {
  id: string;
  name: string;
  backdrop2d: string;
  backdrop3d: string;
  parts: PartsMap;
  layers: DesignLayer[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open project storage.'));
  });
}

function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

function dataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = makeCanvas(img.naturalWidth || img.width || 1, img.naturalHeight || img.height || 1);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('Could not restore saved image.'));
    img.src = dataUrl;
  });
}

function serializeParts(parts: PartsMap): SerializedPartsMap {
  const serializeSide = (side: Record<PartKey, PartsMap['front']['body']>) => {
    const out = {} as Record<PartKey, SerializedPartState>;
    for (const key of PART_ORDER) {
      const p = side[key];
      out[key] = {
        color: p.color,
        imgDataUrl: p.img ? canvasToDataUrl(p.img) : null,
        imgName: p.imgName,
        ax: p.ax,
        ay: p.ay,
        as: p.as,
        ar: p.ar,
        g: p.g ? { ...p.g, c: [...p.g.c] as [string, string, string] } : undefined,
        fade: p.fade ? { ...p.fade } : undefined,
      };
    }
    return out;
  };
  return {
    front: serializeSide(parts.front),
    back: serializeSide(parts.back),
  };
}

async function deserializeParts(parts: SerializedPartsMap): Promise<PartsMap> {
  const deserializeSide = async (side: Record<PartKey, SerializedPartState>) => {
    const out = {} as Record<PartKey, PartsMap['front']['body']>;
    for (const key of PART_ORDER) {
      const p = side[key];
      out[key] = {
        color: p.color,
        img: p.imgDataUrl ? await dataUrlToCanvas(p.imgDataUrl) : null,
        imgName: p.imgName,
        ax: p.ax,
        ay: p.ay,
        as: p.as,
        ar: p.ar,
        g: p.g ? { ...p.g, c: [...p.g.c] as [string, string, string] } : undefined,
        fade: p.fade ? { ...p.fade } : undefined,
      };
    }
    return out;
  };
  return {
    front: await deserializeSide(parts.front),
    back: await deserializeSide(parts.back),
  };
}

function serializeLayers(layers: DesignLayer[]): SerializedLayer[] {
  return layers.map((layer) => {
    const base = {
      id: layer.id,
      view: layer.view,
      x: layer.x,
      y: layer.y,
      s: layer.s,
      rot: layer.rot,
      vis: layer.vis,
      blend: layer.blend,
      opacity: layer.opacity,
      g: layer.g ? { ...layer.g, c: [...layer.g.c] as [string, string, string] } : undefined,
      fade: layer.fade ? { ...layer.fade } : undefined,
      effects: cloneEffects(layer.effects),
    };
    if (layer.type === 'text') {
      return {
        ...base,
        type: 'text',
        text: layer.text,
        font: layer.font,
        color: layer.color,
      };
    }
    const imgDataUrl = canvasToDataUrl(layer.img);
    const origDataUrl = layer.img === layer.orig ? imgDataUrl : canvasToDataUrl(layer.orig);
    return {
      ...base,
      type: 'img',
      imgDataUrl,
      origDataUrl,
      name: layer.name,
      cut: layer.cut,
      tol: layer.tol,
      bgColor: layer.bgColor,
      bgRemoveAll: layer.bgRemoveAll,
    };
  });
}

async function deserializeLayers(layers: SerializedLayer[]): Promise<DesignLayer[]> {
  const out: DesignLayer[] = [];
  for (const layer of layers) {
    if (layer.type === 'text') {
      out.push({
        ...layer,
        g: layer.g ? { ...layer.g, c: [...layer.g.c] as [string, string, string] } : undefined,
        fade: layer.fade ? { ...layer.fade } : undefined,
        effects: cloneEffects(layer.effects),
      });
    } else {
      const img = await dataUrlToCanvas(layer.imgDataUrl);
      const orig =
        layer.origDataUrl === layer.imgDataUrl ? img : await dataUrlToCanvas(layer.origDataUrl);
      const restored: ImageLayer = {
        id: layer.id,
        type: 'img',
        view: layer.view,
        x: layer.x,
        y: layer.y,
        s: layer.s,
        rot: layer.rot,
        vis: layer.vis,
        blend: layer.blend,
        opacity: layer.opacity,
        g: layer.g ? { ...layer.g, c: [...layer.g.c] as [string, string, string] } : undefined,
        fade: layer.fade ? { ...layer.fade } : undefined,
        effects: cloneEffects(layer.effects),
        img,
        orig,
        name: layer.name,
        cut: layer.cut,
        tol: layer.tol,
        bgColor: layer.bgColor,
        bgRemoveAll: layer.bgRemoveAll,
      };
      out.push(restored);
    }
  }
  return out;
}

export function createProjectThumbnail(
  parts: PartsMap,
  layers: DesignLayer[],
  backdrop = '#e8ebf0'
): string {
  const thumb = makeCanvas(440, 240);
  const ctx = thumb.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 440, 240);

  const front = composeGarmentCanvas(parts, layers, 'front', true);
  const back = composeGarmentCanvas(parts, layers, 'back', true);

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(front, 12, 10, 210, 210);
  ctx.drawImage(back, 218, 10, 210, 210);
  ctx.restore();

  return thumb.toDataURL('image/jpeg', 0.85);
}

function makeProjectId(): string {
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function computeNextProjectName(existingNames: string[]): string {
  let max = 0;
  for (const name of existingNames) {
    const match = name.trim().match(/^project\s+(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `Project ${max + 1}`;
}

export async function getNextProjectName(): Promise<string> {
  const existing = await listProjects();
  return computeNextProjectName(existing.map((p) => p.name));
}

async function getRawRecord(id: string): Promise<SavedProjectRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as SavedProjectRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Could not read project.'));
  });
}

async function putRawRecord(record: SavedProjectRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save project.'));
  });
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = (req.result as SavedProjectRecord[]) ?? [];
      const summaries = rows
        .map((r) => ({
          id: r.id,
          name: r.name,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          thumbnail: r.thumbnail,
          layerCount: r.layers?.length ?? 0,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(summaries);
    };
    req.onerror = () => reject(req.error ?? new Error('Could not list saved projects.'));
  });
}

export async function saveProject(input: {
  id?: string | null;
  name: string;
  parts: PartsMap;
  layers: DesignLayer[];
  backdrop2d: string;
  backdrop3d: string;
}): Promise<ProjectSummary> {
  const now = Date.now();
  const existing = input.id ? await getRawRecord(input.id) : null;
  const id = existing ? existing.id : makeProjectId();
  let cleanName = input.name.trim();
  if (!cleanName) {
    cleanName = existing ? existing.name : await getNextProjectName();
  }
  const record: SavedProjectRecord = {
    id,
    name: cleanName,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    thumbnail: createProjectThumbnail(input.parts, input.layers, input.backdrop2d),
    backdrop2d: input.backdrop2d,
    backdrop3d: input.backdrop3d,
    parts: serializeParts(input.parts),
    layers: serializeLayers(input.layers),
  };
  await putRawRecord(record);
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    thumbnail: record.thumbnail,
    layerCount: record.layers.length,
  };
}

export async function loadProject(id: string): Promise<LoadedProjectData | null> {
  const record = await getRawRecord(id);
  if (!record) return null;
  const [parts, layers] = await Promise.all([
    deserializeParts(record.parts),
    deserializeLayers(record.layers),
  ]);
  return {
    id: record.id,
    name: record.name,
    backdrop2d: record.backdrop2d || '#c9cdd6',
    backdrop3d: record.backdrop3d || '#e4063c',
    parts,
    layers,
  };
}

export async function renameProject(id: string, name: string): Promise<string> {
  const record = await getRawRecord(id);
  if (!record) return name;
  const trimmed = name.trim();
  record.name = trimmed || (await getNextProjectName());
  record.updatedAt = Date.now();
  await putRawRecord(record);
  return record.name;
}

export async function duplicateProject(id: string): Promise<ProjectSummary | null> {
  const record = await getRawRecord(id);
  if (!record) return null;
  const now = Date.now();
  const copy: SavedProjectRecord = {
    ...record,
    id: makeProjectId(),
    name: `${record.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  await putRawRecord(copy);
  return {
    id: copy.id,
    name: copy.name,
    createdAt: copy.createdAt,
    updatedAt: copy.updatedAt,
    thumbnail: copy.thumbnail,
    layerCount: copy.layers.length,
  };
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not delete project.'));
  });
}
