import type {
  DesignLayer,
  FadeMaskConfig,
  GarmentView,
  GradientConfig,
  PartKey,
  PartState,
  PartsMap,
} from '../types/studio';
import {
  PART_BOXES,
  PART_ORDER,
  getGarmentOutline,
  getPartPaths,
  getResolvedColor,
} from './shirtGeometry';
import { hasActiveEffects, renderLayerWithEffects } from './layerEffects';

export function makeCanvas(width = 1000, height = 1000): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function createLinearGrad(
  ctx: CanvasRenderingContext2D,
  g: GradientConfig,
  cx: number,
  cy: number,
  w: number,
  h: number
): CanvasGradient {
  const rad = (g.a * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const r = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
  const o = ((g.o || 0) / 100) * 2 * r;
  const grad = ctx.createLinearGradient(
    cx + dx * (o - r),
    cy + dy * (o - r),
    cx + dx * (o + r),
    cy + dy * (o + r)
  );
  const stops = [0, Math.min(0.95, Math.max(0.05, (g.p || 50) / 100)), 1];
  g.c.forEach((color, idx) => grad.addColorStop(stops[idx], color));
  return grad;
}

export function getPartFill(
  ctx: CanvasRenderingContext2D,
  part: PartState,
  box: [number, number, number, number]
): string | CanvasGradient | null {
  if (part.g?.on) {
    const [a, b, w, h] = box;
    return createLinearGrad(ctx, part.g, a + w / 2, b + h / 2, w, h);
  }
  return part.color;
}

export function applyFadeMaskToCanvas(
  source: HTMLCanvasElement,
  fade: FadeMaskConfig
): HTMLCanvasElement {
  if (!fade.on || (fade.m ?? 100) <= 0) return source;
  const w = source.width || 1;
  const h = source.height || 1;
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d');
  if (!ctx) return source;
  ctx.drawImage(source, 0, 0);

  const rad = (fade.a * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const r = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
  const centerOffset = ((fade.o || 0) / 100) * r;
  const halfSpread = Math.max(0.02 * r, ((fade.f ?? 55) / 100) * r);

  const grad = ctx.createLinearGradient(
    w / 2 + dx * (centerOffset - halfSpread),
    h / 2 + dy * (centerOffset - halfSpread),
    w / 2 + dx * (centerOffset + halfSpread),
    h / 2 + dy * (centerOffset + halfSpread)
  );
  const endAlpha = Math.max(0, Math.min(1, 1 - (fade.m ?? 100) / 100));
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, `rgba(0,0,0,${endAlpha})`);

  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return out;
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  part: PartState,
  box: [number, number, number, number]
): void {
  let img = part.img;
  if (!img) return;
  if (part.fade?.on && (part.fade.m ?? 100) > 0) {
    img = applyFadeMaskToCanvas(img, part.fade);
  }
  const [a, b, w, h] = box;
  const s = Math.max(w / img.width, h / img.height) * part.as;
  ctx.save();
  ctx.translate(a + w / 2 + part.ax, b + h / 2 + part.ay);
  ctx.rotate(((part.ar || 0) * Math.PI) / 180);
  ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
}

export function drawShirtParts(
  ctx: CanvasRenderingContext2D,
  parts: PartsMap,
  view: GarmentView,
  options?: { skipCollar?: boolean }
): void {
  const p = getPartPaths(view);
  for (const k of PART_ORDER) {
    if (options?.skipCollar && k === 'col') continue;
    const q = parts[view][k];
    ctx.save();
    const fill = getPartFill(ctx, q, PART_BOXES[k]);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p[k]);
    }
    if (q.img) {
      ctx.clip(p[k]);
      drawCoverImage(ctx, q, PART_BOXES[k]);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.20)';
    ctx.lineWidth = 2.5;
    ctx.stroke(p[k]);
  }
}

const COLLAR_3D_RX_OUT = 122;
const COLLAR_3D_RZ_OUT = 68;
const collarOuterCache: Partial<Record<GarmentView, Array<[number, number]>>> = {};

function sampleTorsoCollarUV(
  view: GarmentView,
  u: number,
  t: number
): { x: number; z: number; tx: number; ty: number } {
  const neckDip = view === 'front' ? 29 : 6;
  const th = u * Math.PI;
  const cs = Math.cos(th);
  const xn = -Math.sign(cs) * Math.pow(Math.abs(cs), 0.6);
  const S = Math.max(0, Math.sin(th));
  const ex = 500 + xn * 220;
  const dx = Math.abs(ex - 500);
  const top =
    dx < 110
      ? 150 + neckDip * Math.max(0, 1 - (dx / 110) ** 2)
      : 150 + ((dx - 110) * 40) / 110;
  const y = top + (880 + 14 * S - top) * t;
  const w = y < 190 ? 220 : y < 390 ? 220 - (y - 190) * 0.1 : 200 + (y - 390) * 0.035;
  const m = Math.min(1, t * 4);
  const sm = m * m * (3 - 2 * m);
  const rx = Math.abs(xn) * 2;
  const neckAtRim = rx < 1 ? 58 * Math.sqrt(1 - rx * rx) : 0;
  const cb = Math.min(1, t * 22);
  const csm = cb * cb * (3 - 2 * cb);
  const softChest = 58 * (1 - xn * xn);
  const neck = neckAtRim * (1 - csm) + softChest * csm;
  const D = neck + (95 - neck) * Math.sqrt(sm * (2 - sm));
  const z = D * Math.pow(S, 0.7);
  return { x: xn * w, z, tx: 500 + xn * w, ty: Math.min(885, y) };
}

function getCollar3DOuterPoints(view: GarmentView): Array<[number, number]> {
  const cached = collarOuterCache[view];
  if (cached) return cached;

  const pts: Array<[number, number]> = [[500 - COLLAR_3D_RX_OUT, 150 + ((COLLAR_3D_RX_OUT - 110) * 40) / 110]];
  const steps = 200;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p0 = sampleTorsoCollarUV(view, u, 0);
    if (Math.hypot(p0.x / COLLAR_3D_RX_OUT, p0.z / COLLAR_3D_RZ_OUT) > 1) continue;
    let found = p0;
    for (let t = 0; t <= 0.12; t += 0.0008) {
      const p = sampleTorsoCollarUV(view, u, t);
      if (Math.hypot(p.x / COLLAR_3D_RX_OUT, p.z / COLLAR_3D_RZ_OUT) >= 1) {
        found = p;
        break;
      }
    }
    pts.push([found.tx, found.ty]);
  }
  pts.push([500 + COLLAR_3D_RX_OUT, 150 + ((COLLAR_3D_RX_OUT - 110) * 40) / 110]);
  collarOuterCache[view] = pts;
  return pts;
}

function drawContinuousCollar3D(
  ctx: CanvasRenderingContext2D,
  parts: PartsMap,
  view: GarmentView
): void {
  const q = parts[view].col;
  const pts = getCollar3DOuterPoints(view);

  const seamPath = new Path2D();
  seamPath.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    seamPath.lineTo(pts[i][0], pts[i][1]);
  }

  const bandPath = new Path2D();
  bandPath.moveTo(pts[0][0], 125);
  for (let i = 0; i < pts.length; i++) {
    bandPath.lineTo(pts[i][0], pts[i][1]);
  }
  bandPath.lineTo(pts[pts.length - 1][0], 125);
  bandPath.closePath();

  ctx.save();
  const fill = getPartFill(ctx, q, [500 - COLLAR_3D_RX_OUT, 140, COLLAR_3D_RX_OUT * 2, 65]);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(bandPath);
  }
  if (q.img) {
    ctx.clip(bandPath);
    drawCoverImage(ctx, q, [500 - COLLAR_3D_RX_OUT, 140, COLLAR_3D_RX_OUT * 2, 65]);
  }
  ctx.restore();

  // Subtle flat stitched seam along the outer edge of the collar
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke(seamPath);
  ctx.restore();
}

export function measureLayer(
  ctx: CanvasRenderingContext2D,
  layer: DesignLayer
): [number, number] {
  if (layer.type === 'img') {
    return [layer.s, (layer.s * layer.img.height) / (layer.img.width || 1)];
  }
  ctx.font = `${layer.s}px "${layer.font}"`;
  const width = Math.max(24, ctx.measureText(layer.text || ' ').width);
  return [width, layer.s * 1.15];
}

export function drawLayerContent(ctx: CanvasRenderingContext2D, layer: DesignLayer): void {
  ctx.save();
  const [w, h] = measureLayer(ctx, layer);
  const g = layer.g?.on ? layer.g : null;
  const fade = layer.fade?.on && (layer.fade.m ?? 100) > 0 ? layer.fade : null;

  ctx.globalCompositeOperation = layer.blend || 'source-over';
  ctx.globalAlpha = Math.max(0, Math.min(1, (layer.opacity ?? 100) / 100));
  ctx.translate(layer.x, layer.y);
  ctx.rotate((layer.rot * Math.PI) / 180);

  if (hasActiveEffects(layer.effects)) {
    renderLayerWithEffects(ctx, layer, w, h);
    ctx.restore();
    return;
  }

  if (layer.type === 'img') {
    let img: HTMLCanvasElement = layer.img;
    if (g) {
      const tinted = makeCanvas(layer.img.width, layer.img.height);
      const tctx = tinted.getContext('2d');
      if (tctx) {
        tctx.drawImage(layer.img, 0, 0);
        tctx.globalCompositeOperation = 'source-atop';
        tctx.globalAlpha = (g.m ?? 100) / 100;
        tctx.fillStyle = createLinearGrad(tctx, g, tinted.width / 2, tinted.height / 2, tinted.width, tinted.height);
        tctx.fillRect(0, 0, tinted.width, tinted.height);
        img = tinted;
      }
    }
    if (fade) {
      img = applyFadeMaskToCanvas(img, fade);
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else if (fade) {
    const pad = 16;
    const off = makeCanvas(Math.max(1, Math.ceil(w + pad * 2)), Math.max(1, Math.ceil(h + pad * 2)));
    const octx = off.getContext('2d');
    if (octx) {
      octx.fillStyle = g ? createLinearGrad(octx, g, off.width / 2, off.height / 2, w, h) : layer.color;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `${layer.s}px "${layer.font}"`;
      octx.fillText(layer.text, off.width / 2, off.height / 2);
      const masked = applyFadeMaskToCanvas(off, fade);
      ctx.drawImage(masked, -off.width / 2, -off.height / 2);
    }
  } else {
    ctx.fillStyle = g ? createLinearGrad(ctx, g, 0, 0, w, h) : layer.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${layer.s}px "${layer.font}"`;
    ctx.fillText(layer.text, 0, 0);
  }
  ctx.restore();
}

export function drawClippedLayer(
  ctx: CanvasRenderingContext2D,
  view: GarmentView,
  layer: DesignLayer
): void {
  ctx.save();
  ctx.clip(getGarmentOutline(view));
  drawLayerContent(ctx, layer);
  ctx.restore();
}

export function composeGarmentCanvas(
  parts: PartsMap,
  layers: DesignLayer[],
  view: GarmentView,
  withShading = true
): HTMLCanvasElement {
  const canvas = makeCanvas(1000, 1000);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  drawShirtParts(ctx, parts, view);
  layers
    .filter((l) => l.view === view && l.vis)
    .forEach((l) => drawClippedLayer(ctx, view, l));

  if (withShading) {
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(110, 0, 890, 0);
    const stops: [number, number][] = [
      [0, 0.22],
      [0.28, 0],
      [0.4, 0.06],
      [0.55, 0],
      [0.74, 0.07],
      [1, 0.24],
    ];
    stops.forEach(([s, a]) => g.addColorStop(s, `rgba(0,0,0,${a})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1000, 1000);
  }

  return canvas;
}

export function composeSkinCanvas(
  parts: PartsMap,
  layers: DesignLayer[],
  view: GarmentView
): HTMLCanvasElement {
  const canvas = makeCanvas(1000, 1000);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.fillStyle = getResolvedColor(parts, view, 'body');
  ctx.fillRect(0, 0, 1000, 1000);
  drawShirtParts(ctx, parts, view, { skipCollar: true });
  drawContinuousCollar3D(ctx, parts, view);
  layers
    .filter((l) => l.view === view && l.vis)
    .forEach((l) => drawClippedLayer(ctx, view, l));
  return canvas;
}

export function composeCollarCanvas(parts: PartsMap): HTMLCanvasElement {
  const canvas = makeCanvas(512, 64);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const paintHalf = (xStart: number, width: number, view: GarmentView) => {
    const q = parts[view].col;
    ctx.save();
    ctx.beginPath();
    ctx.rect(xStart, 0, width, 64);
    ctx.clip();

    if (q.g?.on) {
      ctx.fillStyle = createLinearGrad(ctx, q.g, xStart + width / 2, 32, width, 64);
      ctx.fillRect(xStart, 0, width, 64);
    } else {
      ctx.fillStyle = q.color || getResolvedColor(parts, view, 'col');
      ctx.fillRect(xStart, 0, width, 64);
    }

    if (q.img) {
      drawCoverImage(ctx, q, [xStart, 0, width, 64]);
    }
    ctx.restore();
  };

  // Front covers u in [0, 0.5], Back covers u in [0.5, 1.0]
  paintHalf(0, 256, 'front');
  paintHalf(256, 256, 'back');

  // Soft vertical rib-knit texture shading along top & bottom edges
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 64);

  return canvas;
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 135;
}

export function renderMockupCanvas(
  canvas: HTMLCanvasElement,
  parts: PartsMap,
  layers: DesignLayer[],
  backdrop: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 2000, 1100);

  const labelColor = isColorLight(backdrop) ? '#17203a' : '#eef1f8';

  (['front', 'back'] as GarmentView[]).forEach((v, idx) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 26;
    ctx.drawImage(composeGarmentCanvas(parts, layers, v, true), idx * 1000, 36);
    ctx.restore();

    ctx.fillStyle = labelColor;
    ctx.font = '600 28px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(v === 'front' ? 'Front' : 'Back', idx * 1000 + 500, 1038);
  });
}

export function pointToLayerLocal(
  layer: DesignLayer,
  [x, y]: [number, number]
): [number, number] {
  const rad = (-layer.rot * Math.PI) / 180;
  const dx = x - layer.x;
  const dy = y - layer.y;
  return [
    dx * Math.cos(rad) - dy * Math.sin(rad),
    dx * Math.sin(rad) + dy * Math.cos(rad),
  ];
}

export function drawPartHighlight(
  ctx: CanvasRenderingContext2D,
  view: GarmentView,
  partKey: PartKey,
  style: 'hover' | 'selected'
): void {
  const paths = getPartPaths(view);
  ctx.save();
  ctx.strokeStyle = style === 'selected' ? '#2743d6' : 'rgba(39, 67, 214, 0.55)';
  ctx.lineWidth = style === 'selected' ? 5 : 4;
  ctx.setLineDash(style === 'selected' ? [10, 8] : [6, 6]);
  ctx.stroke(paths[partKey]);
  ctx.restore();
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return [r, g, b];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function sampleDominantColor(
  samples: Array<[number, number, number]>
): { rgb: [number, number, number]; ratio: number } | null {
  if (samples.length === 0) return null;
  const bins = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (const [r, g, b] of samples) {
    const key = `${r >> 4},${g >> 4},${b >> 4}`;
    const entry = bins.get(key);
    if (entry) {
      entry.count++;
      entry.r += r;
      entry.g += g;
      entry.b += b;
    } else {
      bins.set(key, { count: 1, r, g, b });
    }
  }
  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const entry of bins.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  if (!best) return null;
  return {
    rgb: [
      Math.round(best.r / best.count),
      Math.round(best.g / best.count),
      Math.round(best.b / best.count),
    ],
    ratio: best.count / samples.length,
  };
}

function sampleRing(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  insetRatio: number
): Array<[number, number, number]> {
  const samples: Array<[number, number, number]> = [];
  const ix = Math.min(Math.floor(w / 4), Math.round(w * insetRatio));
  const iy = Math.min(Math.floor(h / 4), Math.round(h * insetRatio));
  const stepX = Math.max(1, Math.floor((w - ix * 2) / 48));
  const stepY = Math.max(1, Math.floor((h - iy * 2) / 48));

  const pushIfOpaque = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    if (d[i + 3] > 180) {
      samples.push([d[i], d[i + 1], d[i + 2]]);
    }
  };

  for (let x = ix; x < w - ix; x += stepX) {
    pushIfOpaque(x, iy);
    pushIfOpaque(x, h - 1 - iy);
  }
  for (let y = iy; y < h - iy; y += stepY) {
    pushIfOpaque(ix, y);
    pushIfOpaque(w - 1 - ix, y);
  }
  return samples;
}

function perceptualDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.73;
}

function detectBackgroundColor(
  d: Uint8ClampedArray,
  w: number,
  h: number
): [number, number, number] | null {
  // Prefer an inset ring (4% / 6% / 2%) so thin 1-4px white/gray framing borders never fool detection
  for (const inset of [0.04, 0.06, 0.02, 0]) {
    const dom = sampleDominantColor(sampleRing(d, w, h, inset));
    if (dom && dom.ratio >= 0.45) return dom.rgb;
  }

  // Fallback for images with wide transparent padding around an opaque box
  const inwardSamples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 48));
  for (let x = 0; x < w; x += stepX) {
    for (let y = 0; y < h; y += 1) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 180) {
        inwardSamples.push([d[i], d[i + 1], d[i + 2]]);
        break;
      }
    }
    for (let y = h - 1; y >= 0; y -= 1) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 180) {
        inwardSamples.push([d[i], d[i + 1], d[i + 2]]);
        break;
      }
    }
  }
  const dom = sampleDominantColor(inwardSamples);
  return dom ? dom.rgb : null;
}

export interface RemoveBgOptions {
  targetColor?: string;
  removeAll?: boolean;
}

export function removeImageBackgroundWithStats(
  source: HTMLCanvasElement,
  tolerance: number,
  options?: RemoveBgOptions
): { canvas: HTMLCanvasElement; removedCount: number; detectedHex: string | null } {
  const { width: w, height: h } = source;
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d');
  if (!ctx) return { canvas: source, removedCount: 0, detectedHex: null };
  ctx.drawImage(source, 0, 0);

  const im = ctx.getImageData(0, 0, w, h);
  const d = im.data;

  const manualRgb = options?.targetColor ? hexToRgb(options.targetColor) : null;
  const bg = manualRgb ?? detectBackgroundColor(d, w, h);
  if (!bg) return { canvas: out, removedCount: 0, detectedHex: null };

  const detectedHex = rgbToHex(bg[0], bg[1], bg[2]);
  const hardCut = tolerance * 0.78;
  const softCut = Math.max(tolerance, hardCut + 14);
  let removedCount = 0;

  if (options?.removeAll) {
    for (let p = 0; p < w * h; p++) {
      const i = p * 4;
      const a = d[i + 3];
      if (a === 0) continue;
      const dist = perceptualDist(d[i], d[i + 1], d[i + 2], bg[0], bg[1], bg[2]);
      if (dist > softCut) continue;
      if (dist > hardCut) {
        const ratio = (dist - hardCut) / (softCut - hardCut);
        d[i + 3] = Math.min(a, Math.round(a * ratio * ratio));
      } else {
        d[i + 3] = 0;
      }
      removedCount++;
    }
    ctx.putImageData(im, 0, 0);
    return { canvas: out, removedCount, detectedHex };
  }

  const seen = new Uint8Array(w * h);
  const stack: number[] = [];

  const push = (p: number) => {
    if (!seen[p]) {
      seen[p] = 1;
      stack.push(p);
    }
  };

  // Seed from outer edges AND thin inset rings so a 1-4px border frame cannot block flood-fill
  const seedInsets = [0, 0.02, 0.04, 0.06];
  for (const inset of seedInsets) {
    const ix = inset === 0 ? 0 : Math.min(Math.floor(w / 4), Math.round(w * inset));
    const iy = inset === 0 ? 0 : Math.min(Math.floor(h / 4), Math.round(h * inset));
    for (let x = ix; x < w - ix; x++) {
      const top = iy * w + x;
      const bot = (h - 1 - iy) * w + x;
      if (inset === 0) {
        push(top);
        push(bot);
      } else {
        const ti = top * 4;
        const bi = bot * 4;
        if (d[ti + 3] === 0 || perceptualDist(d[ti], d[ti + 1], d[ti + 2], bg[0], bg[1], bg[2]) <= softCut) push(top);
        if (d[bi + 3] === 0 || perceptualDist(d[bi], d[bi + 1], d[bi + 2], bg[0], bg[1], bg[2]) <= softCut) push(bot);
      }
    }
    for (let y = iy; y < h - iy; y++) {
      const left = y * w + ix;
      const right = y * w + (w - 1 - ix);
      if (inset === 0) {
        push(left);
        push(right);
      } else {
        const li = left * 4;
        const ri = right * 4;
        if (d[li + 3] === 0 || perceptualDist(d[li], d[li + 1], d[li + 2], bg[0], bg[1], bg[2]) <= softCut) push(left);
        if (d[ri + 3] === 0 || perceptualDist(d[ri], d[ri + 1], d[ri + 2], bg[0], bg[1], bg[2]) <= softCut) push(right);
      }
    }
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const i = p * 4;
    const a = d[i + 3];
    if (a > 0) {
      const dist = perceptualDist(d[i], d[i + 1], d[i + 2], bg[0], bg[1], bg[2]);
      if (dist > softCut) continue;
      if (dist > hardCut) {
        const ratio = (dist - hardCut) / (softCut - hardCut);
        d[i + 3] = Math.min(a, Math.round(a * ratio * ratio));
        removedCount++;
        continue;
      }
      d[i + 3] = 0;
      removedCount++;
    }

    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }

  // Strip any thin uniform outer framing border (1-3px white/gray line around an image box)
  const outerRingDom = sampleDominantColor(sampleRing(d, w, h, 0));
  if (
    outerRingDom &&
    outerRingDom.ratio >= 0.72 &&
    perceptualDist(
      outerRingDom.rgb[0],
      outerRingDom.rgb[1],
      outerRingDom.rgb[2],
      bg[0],
      bg[1],
      bg[2]
    ) > 28
  ) {
    const [fr, fg, fb] = outerRingDom.rgb;
    const maxFrame = Math.min(6, Math.max(2, Math.floor(Math.min(w, h) * 0.025)));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x >= maxFrame && x < w - maxFrame && y >= maxFrame && y < h - maxFrame) continue;
        const i = (y * w + x) * 4;
        if (d[i + 3] > 0 && perceptualDist(d[i], d[i + 1], d[i + 2], fr, fg, fb) <= 65) {
          d[i + 3] = 0;
          removedCount++;
        }
      }
    }
  }

  ctx.putImageData(im, 0, 0);
  return { canvas: out, removedCount, detectedHex };
}

export function removeImageBackground(
  source: HTMLCanvasElement,
  tolerance: number,
  options?: RemoveBgOptions
): HTMLCanvasElement {
  return removeImageBackgroundWithStats(source, tolerance, options).canvas;
}

export function loadFileAsCanvas(
  file: File
): Promise<{ canvas: HTMLCanvasElement; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
        const cw = Math.max(1, Math.round(img.width * scale));
        const ch = Math.max(1, Math.round(img.height * scale));
        const canvas = makeCanvas(cw, ch);
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.drawImage(img, 0, 0, cw, ch);
        resolve({ canvas, name: file.name.replace(/\.[^/.]+$/, '').slice(0, 24) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
