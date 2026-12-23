import type { DesignLayer, GarmentView, LayerBlendMode, PartsMap } from '../types/studio';
import { BLEND_MODE_OPTIONS, PART_BOXES, PART_NAMES, PART_ORDER, getPartPaths } from './shirtGeometry';
import {
  drawClippedLayer,
  drawCoverImage,
  drawShirtParts,
  getPartFill,
  makeCanvas,
} from './shirtRenderer';

export function buildProjectPsdBlob(parts: PartsMap, layers: DesignLayer[]): Blob {
  const W = 2000;
  const H = 1000;
  const items: Array<{
    name: string;
    vis: boolean;
    blendKey: string;
    opacity: number;
    c: HTMLCanvasElement;
    l: number;
    t: number;
    w: number;
    h: number;
  }> = [];

  const getPsdBlendKey = (blend?: LayerBlendMode): string =>
    BLEND_MODE_OPTIONS.find((opt) => opt.value === blend)?.psdKey ?? 'norm';

  const makeItem = (
    name: string,
    offsetX: number,
    fn: (ctx: CanvasRenderingContext2D) => void,
    vis = true,
    blend?: LayerBlendMode,
    opacity = 100
  ) => {
    const c = makeCanvas(W, H);
    const x = c.getContext('2d');
    if (!x) return;
    x.translate(offsetX, 0);
    fn(x);
    const d = x.getImageData(0, 0, W, H).data;
    let l = W;
    let t = H;
    let r = 0;
    let b = 0;
    for (let y = 0; y < H; y++) {
      for (let i = 0; i < W; i++) {
        if (d[(y * W + i) * 4 + 3]) {
          l = Math.min(l, i);
          r = Math.max(r, i + 1);
          t = Math.min(t, y);
          b = Math.max(b, y + 1);
        }
      }
    }
    if (r > 0) {
      items.push({
        name,
        vis,
        blendKey: getPsdBlendKey(blend),
        opacity: Math.max(0, Math.min(255, Math.round((opacity / 100) * 255))),
        c,
        l,
        t,
        w: r - l,
        h: b - t,
      });
    }
  };

  (['front', 'back'] as GarmentView[]).forEach((v, idx) => {
    const paths = getPartPaths(v);
    for (const k of PART_ORDER) {
      makeItem(`${v} ${PART_NAMES[k]}`, idx * 1000, (x) => {
        const q = parts[v][k];
        const f = getPartFill(x, q, PART_BOXES[k]);
        if (f) {
          x.fillStyle = f;
          x.fill(paths[k]);
        }
        if (q.img) {
          x.clip(paths[k]);
          drawCoverImage(x, q, PART_BOXES[k]);
        }
      });
    }
  });

  layers.forEach((l) => {
    makeItem(
      `${l.view} ${l.type === 'text' ? l.text : l.name}`,
      l.view === 'front' ? 0 : 1000,
      (x) => drawClippedLayer(x, l.view, { ...l, blend: 'source-over', opacity: 100 }),
      l.vis,
      l.blend,
      l.opacity ?? 100
    );
  });

  const u8 = (...a: number[]) => new Uint8Array(a);
  const u16 = (v: number) => u8((v >> 8) & 255, v & 255);
  const u32 = (v: number) => u8(v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255);
  const enc = (s: string) => new TextEncoder().encode(s);
  const totalLen = (arr: Uint8Array[]) => arr.reduce((sum, p) => sum + p.length, 0);

  const rec: Uint8Array[] = [u16(items.length)];
  const data: Uint8Array[] = [];

  for (const it of items) {
    const ctx = it.c.getContext('2d');
    if (!ctx) continue;
    const d = ctx.getImageData(it.l, it.t, it.w, it.h).data;
    const np = it.w * it.h;
    rec.push(u32(it.t), u32(it.l), u32(it.t + it.h), u32(it.l + it.w), u16(4));

    const channels: Array<[number, number]> = [
      [65535, 3],
      [0, 0],
      [1, 1],
      [2, 2],
    ];
    for (const [id, offset] of channels) {
      rec.push(u16(id), u32(np + 2));
      const ch = new Uint8Array(np);
      for (let i = 0; i < np; i++) ch[i] = d[i * 4 + offset];
      data.push(u16(0), ch);
    }

    const cleanName = enc(it.name.replace(/[^\x20-\x7e]/g, '?').slice(0, 60));
    const pad = new Uint8Array(Math.ceil((cleanName.length + 1) / 4) * 4);
    pad[0] = cleanName.length;
    pad.set(cleanName, 1);

    rec.push(
      enc(`8BIM${it.blendKey}`),
      u8(it.opacity, 0, it.vis ? 0 : 2, 0),
      u32(8 + pad.length),
      u32(0),
      u32(0),
      pad
    );
  }

  const info: Uint8Array[] = [...rec, ...data];
  if (totalLen(info) % 2) info.push(u8(0));

  const flatCanvas = makeCanvas(W, H);
  const fctx = flatCanvas.getContext('2d');
  const flat = new Uint8Array(W * H * 3);
  if (fctx) {
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, W, H);
    (['front', 'back'] as GarmentView[]).forEach((v, i) => {
      fctx.save();
      fctx.translate(i * 1000, 0);
      drawShirtParts(fctx, parts, v);
      layers
        .filter((l) => l.view === v && l.vis)
        .forEach((l) => drawClippedLayer(fctx, v, l));
      fctx.restore();
    });
    const d = fctx.getImageData(0, 0, W, H).data;
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < W * H; i++) {
        flat[k * W * H + i] = d[i * 4 + k];
      }
    }
  }

  const infoLength = totalLen(info);
  const blobParts: BlobPart[] = [
    enc('8BPS'),
    u16(1),
    new Uint8Array(6),
    u16(3),
    u32(H),
    u32(W),
    u16(8),
    u16(3),
    u32(0),
    u32(0),
    u32(infoLength + 8),
    u32(infoLength),
    ...info,
    u32(0),
    u16(0),
    flat,
  ] as BlobPart[];

  return new Blob(blobParts, { type: 'image/vnd.adobe.photoshop' });
}

export function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate PNG file.'));
    }, 'image/png');
  });
}
