import type {
  DesignLayer,
  FadeMaskConfig,
  GradientConfig,
  LayerEffectsConfig,
  MetallicEffect,
  MetallicFinish,
} from '../types/studio';

function makeOffscreen(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(width));
  c.height = Math.max(1, Math.ceil(height));
  return c;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return `rgba(0,0,0,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return `rgba(0,0,0,${alpha})`;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

export const METALLIC_PRESETS: Record<
  Exclude<MetallicFinish, 'custom'>,
  { label: string; stops: Array<[number, string]>; c: [string, string, string] }
> = {
  gold: {
    label: 'Gold',
    c: ['#7a5200', '#ffe88a', '#b37400'],
    stops: [
      [0, '#5e3b00'],
      [0.2, '#f5c542'],
      [0.36, '#fff4b8'],
      [0.52, '#c88b12'],
      [0.72, '#ffe07d'],
      [0.88, '#8a5700'],
      [1, '#e8b93b'],
    ],
  },
  chrome: {
    label: 'Chrome',
    c: ['#374151', '#f8fafc', '#1e293b'],
    stops: [
      [0, '#334155'],
      [0.18, '#e2e8f0'],
      [0.35, '#ffffff'],
      [0.5, '#64748b'],
      [0.65, '#f1f5f9'],
      [0.82, '#1e293b'],
      [1, '#cbd5e1'],
    ],
  },
  rose: {
    label: 'Rose Gold',
    c: ['#8b4c47', '#ffd6cc', '#b76e79'],
    stops: [
      [0, '#6e3633'],
      [0.22, '#e2a39b'],
      [0.4, '#ffe7e2'],
      [0.58, '#b76e79'],
      [0.78, '#f4c2ba'],
      [1, '#7d3e3a'],
    ],
  },
  copper: {
    label: 'Copper',
    c: ['#5c2810', '#f4a261', '#9c4221'],
    stops: [
      [0, '#4a1d0b'],
      [0.25, '#d97736'],
      [0.42, '#ffc999'],
      [0.6, '#8c3718'],
      [0.8, '#e89352'],
      [1, '#5e250e'],
    ],
  },
  holo: {
    label: 'Holo',
    c: ['#22d3ee', '#f472b6', '#a78bfa'],
    stops: [
      [0, '#22d3ee'],
      [0.22, '#a3e635'],
      [0.45, '#fde047'],
      [0.66, '#f472b6'],
      [0.85, '#818cf8'],
      [1, '#22d3ee'],
    ],
  },
};

export function defaultEffects(): LayerEffectsConfig {
  return {
    outline: { on: false, color: '#0f172a', width: 6, style: 'solid' },
    hollow: { on: false, strokeWidth: 4, strokeColor: '#0f172a' },
    box: { on: false, color: '#0f172a', opacity: 88, padX: 24, padY: 14, radius: 10 },
    splice: { on: false, offset: 12, angle: 0, slices: 2 },
    shadow: { on: false, mode: 'drop', color: '#0f172a', opacity: 60, distance: 12, angle: 45, blur: 10 },
    extrude: { on: false, mode: '3d', color: '#1e293b', depth: 10, angle: 45, opacity: 100 },
    bevel: {
      on: false,
      mode: 'emboss',
      strength: 70,
      depth: 3,
      angle: 135,
      highlightColor: '#ffffff',
      shadowColor: '#0f172a',
    },
    glow: { on: false, mode: 'neon', color: '#22d3ee', radius: 18, intensity: 85 },
    reflection: { on: false, opacity: 50, offset: 6, blur: 2, scale: 65 },
    metallic: {
      on: false,
      finish: 'gold',
      c1: '#7a5200',
      c2: '#ffe88a',
      c3: '#b37400',
      angle: 120,
      strength: 100,
    },
    glitch: { on: false, shift: 8, sliceAmount: 45, colorA: '#00f0ff', colorB: '#ff007f', angle: 0 },
    distress: { on: false, amount: 45, scale: 4, seed: 17 },
    warp: { on: false, mode: 'arch', amount: 45, frequency: 2 },
  };
}

export function cloneEffects(effects?: LayerEffectsConfig): LayerEffectsConfig | undefined {
  if (!effects) return undefined;
  return {
    outline: effects.outline ? { ...effects.outline } : undefined,
    hollow: effects.hollow ? { ...effects.hollow } : undefined,
    box: effects.box ? { ...effects.box } : undefined,
    splice: effects.splice ? { ...effects.splice } : undefined,
    shadow: effects.shadow ? { ...effects.shadow } : undefined,
    extrude: effects.extrude ? { ...effects.extrude } : undefined,
    bevel: effects.bevel ? { ...effects.bevel } : undefined,
    glow: effects.glow ? { ...effects.glow } : undefined,
    reflection: effects.reflection ? { ...effects.reflection } : undefined,
    metallic: effects.metallic ? { ...effects.metallic } : undefined,
    glitch: effects.glitch ? { ...effects.glitch } : undefined,
    distress: effects.distress ? { ...effects.distress } : undefined,
    warp: effects.warp ? { ...effects.warp } : undefined,
  };
}

export function countActiveEffects(effects?: LayerEffectsConfig): number {
  if (!effects) return 0;
  let count = 0;
  if (effects.outline?.on) count++;
  if (effects.hollow?.on) count++;
  if (effects.box?.on) count++;
  if (effects.splice?.on) count++;
  if (effects.shadow?.on) count++;
  if (effects.extrude?.on) count++;
  if (effects.bevel?.on) count++;
  if (effects.glow?.on) count++;
  if (effects.reflection?.on) count++;
  if (effects.metallic?.on) count++;
  if (effects.glitch?.on) count++;
  if (effects.distress?.on) count++;
  if (effects.warp?.on) count++;
  return count;
}

export function hasActiveEffects(effects?: LayerEffectsConfig): boolean {
  return countActiveEffects(effects) > 0;
}

function makeSeededRandom(seed: number): () => number {
  let s = (Math.floor(seed) * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function buildMetallicGradient(
  ctx: CanvasRenderingContext2D,
  m: MetallicEffect,
  cx: number,
  cy: number,
  w: number,
  h: number
): CanvasGradient {
  const rad = ((m.angle ?? 120) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const r = Math.max(10, (Math.abs(dx) * w + Math.abs(dy) * h) / 2);
  const grad = ctx.createLinearGradient(cx - dx * r, cy - dy * r, cx + dx * r, cy + dy * r);
  if (m.finish !== 'custom') {
    const preset = METALLIC_PRESETS[m.finish];
    for (const [stop, color] of preset.stops) grad.addColorStop(stop, color);
  } else {
    grad.addColorStop(0, m.c1);
    grad.addColorStop(0.28, m.c2);
    grad.addColorStop(0.5, m.c3);
    grad.addColorStop(0.75, m.c2);
    grad.addColorStop(1, m.c1);
  }
  return grad;
}

function buildLayerGradient(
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
  const r = Math.max(1, (Math.abs(dx) * w + Math.abs(dy) * h) / 2);
  const o = ((g.o || 0) / 100) * 2 * r;
  const grad = ctx.createLinearGradient(
    cx + dx * (o - r),
    cy + dy * (o - r),
    cx + dx * (o + r),
    cy + dy * (o + r)
  );
  const stops = [0, Math.min(0.95, Math.max(0.05, (g.p || 50) / 100)), 1];
  g.c.forEach((c, i) => grad.addColorStop(stops[i], c));
  return grad;
}

function tintCanvas(
  source: HTMLCanvasElement,
  color: string,
  alpha = 1
): HTMLCanvasElement {
  const out = makeOffscreen(source.width, source.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, out.width, out.height);
  return out;
}

function applyFadeToCanvas(source: HTMLCanvasElement, fade: FadeMaskConfig): HTMLCanvasElement {
  const w = source.width || 1;
  const h = source.height || 1;
  const out = makeOffscreen(w, h);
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

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  cx: number,
  cy: number,
  warp: NonNullable<LayerEffectsConfig['warp']>,
  mode: 'fill' | 'stroke',
  fillOrStroke: string | CanvasGradient,
  strokeWidth = 0,
  dash?: number[]
): void {
  const chars = Array.from(text || ' ');
  const widths = chars.map((ch) => Math.max(1, ctx.measureText(ch).width));
  const totalW = widths.reduce((sum, w) => sum + w, 0);
  const amt = warp.amount / 100; // -1..1

  ctx.save();
  if (mode === 'fill') {
    ctx.fillStyle = fillOrStroke;
  } else {
    ctx.strokeStyle = fillOrStroke;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(dash ?? []);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let cursorX = -totalW / 2;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = widths[i];
    const localX = cursorX + cw / 2;
    cursorX += cw;
    const t = totalW > 0 ? localX / (totalW / 2) : 0; // -1..1

    let x = cx + localX;
    let y = cy;
    let rot = 0;
    let sx = 1;
    let sy = 1;

    if (warp.mode === 'arch') {
      const curveHeight = amt * fontSize * 1.15;
      y = cy + curveHeight * (t * t - 0.35);
      const slope = (2 * curveHeight * t) / Math.max(20, totalW / 2);
      rot = Math.atan(slope);
    } else if (warp.mode === 'bridge') {
      const curveHeight = amt * fontSize * 0.9;
      y = cy + curveHeight * (t * t - 0.35);
      sy = Math.max(0.35, 1 - Math.abs(amt) * 0.45 * (1 - t * t));
    } else if (warp.mode === 'wave') {
      const freq = Math.max(1, warp.frequency || 2);
      const amp = amt * fontSize * 0.45;
      const phase = ((t + 1) / 2) * Math.PI * 2 * (freq / 2);
      y = cy + Math.sin(phase) * amp;
      const slope = (Math.cos(phase) * amp * Math.PI * freq) / Math.max(20, totalW);
      rot = Math.atan(slope * 0.65);
    } else if (warp.mode === 'perspective') {
      sy = Math.max(0.42, 1 + amt * 0.55 * t);
      sx = Math.max(0.65, 1 + amt * 0.18 * t);
      y = cy - amt * fontSize * 0.18 * t;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    if (mode === 'fill') ctx.fillText(ch, 0, 0);
    else ctx.strokeText(ch, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function warpRasterCanvas(
  source: HTMLCanvasElement,
  warp: NonNullable<LayerEffectsConfig['warp']>
): HTMLCanvasElement {
  const sw = source.width;
  const sh = source.height;
  const amt = warp.amount / 100;
  const padY = Math.ceil(Math.abs(amt) * sh * 0.65) + 12;
  const out = makeOffscreen(sw, sh + padY * 2);
  const ctx = out.getContext('2d');
  if (!ctx) return source;

  const strips = Math.min(180, Math.max(48, Math.round(sw / 3)));
  const stripW = sw / strips;
  const baseY = padY;

  for (let i = 0; i < strips; i++) {
    const sx = i * stripW;
    const t = ((sx + stripW / 2) / sw) * 2 - 1; // -1..1
    let dy = 0;
    let drawH = sh;

    if (warp.mode === 'arch') {
      dy = amt * sh * 0.45 * (t * t - 0.35);
    } else if (warp.mode === 'bridge') {
      const squeeze = 1 - Math.abs(amt) * 0.4 * (1 - t * t);
      drawH = Math.max(8, sh * squeeze);
      dy = amt * sh * 0.28 * (t * t - 0.35) + (sh - drawH) / 2;
    } else if (warp.mode === 'wave') {
      const freq = Math.max(1, warp.frequency || 2);
      const phase = ((t + 1) / 2) * Math.PI * 2 * (freq / 2);
      dy = Math.sin(phase) * amt * sh * 0.26;
    } else if (warp.mode === 'perspective') {
      const factor = Math.max(0.35, 1 + amt * 0.55 * t);
      drawH = sh * factor;
      dy = (sh - drawH) / 2;
    }

    ctx.drawImage(source, sx, 0, stripW + 0.6, sh, sx, baseY + dy, stripW + 0.6, drawH);
  }
  return out;
}

function buildDilatedSilhouette(
  source: HTMLCanvasElement,
  radius: number,
  color: string,
  dashStyle: 'solid' | 'dashed' | 'dotted'
): HTMLCanvasElement {
  const r = Math.max(1, Math.round(radius));
  const out = makeOffscreen(source.width, source.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  const tinted = tintCanvas(source, color, 1);
  const ringSteps = Math.max(12, Math.min(36, Math.round(r * 2.6)));
  for (let i = 0; i < ringSteps; i++) {
    const a = (i / ringSteps) * Math.PI * 2;
    ctx.drawImage(tinted, Math.cos(a) * r, Math.sin(a) * r);
  }
  // Fill intermediate ring if outline is thick so there are no gaps
  if (r > 4) {
    const innerR = r * 0.55;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.drawImage(tinted, Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
  }

  // Hollow out the interior behind the original logo so dashed/dotted/solid outlines wrap cleanly
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(source, 0, 0);

  if (dashStyle === 'dashed' || dashStyle === 'dotted') {
    const mask = makeOffscreen(out.width, out.height);
    const mctx = mask.getContext('2d');
    if (mctx) {
      const step = dashStyle === 'dotted' ? Math.max(8, r * 2.2) : Math.max(14, r * 3.4);
      mctx.strokeStyle = '#000';
      mctx.lineWidth = Math.max(3, r * 1.4);
      for (let x = -out.height; x < out.width + out.height; x += step) {
        mctx.beginPath();
        mctx.moveTo(x, 0);
        mctx.lineTo(x + out.height * 0.35, out.height);
        mctx.stroke();
      }
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0);
    }
  }

  return out;
}

function applySplice(
  source: HTMLCanvasElement,
  splice: NonNullable<LayerEffectsConfig['splice']>
): HTMLCanvasElement {
  const slices = Math.max(2, Math.min(6, Math.round(splice.slices || 2)));
  const offset = splice.offset || 0;
  if (offset <= 0) return source;

  const out = makeOffscreen(source.width, source.height);
  const ctx = out.getContext('2d');
  if (!ctx) return source;

  const cx = source.width / 2;
  const cy = source.height / 2;
  const rad = ((splice.angle || 0) * Math.PI) / 180;
  const diag = Math.hypot(source.width, source.height);

  for (let i = 0; i < slices; i++) {
    const shift = (i % 2 === 0 ? -1 : 1) * offset * 0.7;
    const bandH = diag / slices;
    const yStart = -diag / 2 + i * bandH;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    ctx.beginPath();
    ctx.rect(-diag, yStart, diag * 2, bandH + 0.5);
    ctx.clip();
    ctx.translate(shift, 0);
    ctx.rotate(-rad);
    ctx.drawImage(source, -cx, -cy);
    ctx.restore();
  }
  return out;
}

function applyDistress(
  source: HTMLCanvasElement,
  distress: NonNullable<LayerEffectsConfig['distress']>
): HTMLCanvasElement {
  const amt = Math.max(0, Math.min(100, distress.amount));
  if (amt <= 0) return source;

  const out = makeOffscreen(source.width, source.height);
  const ctx = out.getContext('2d');
  if (!ctx) return source;
  ctx.drawImage(source, 0, 0);

  const w = source.width;
  const h = source.height;
  const scale = Math.max(1, distress.scale || 4);
  const rand = makeSeededRandom(distress.seed || 17);

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';

  // Fine worn ink grain speckles
  const speckCount = Math.round(((w * h) / (180 + scale * 40)) * (amt / 100));
  for (let i = 0; i < Math.min(3500, speckCount); i++) {
    const rx = rand() * w;
    const ry = rand() * h;
    const size = 0.8 + rand() * (scale * 0.9);
    const alpha = 0.4 + rand() * 0.6;
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.fillRect(rx, ry, size, size * (0.6 + rand() * 0.8));
  }

  // Stamp scratches across the graphic
  const scratchCount = Math.round(amt * 0.16);
  for (let i = 0; i < scratchCount; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.35 + rand() * 0.55})`;
    ctx.lineWidth = 0.8 + rand() * (scale * 0.5);
    const x1 = rand() * w;
    const y1 = rand() * h;
    const len = 18 + rand() * Math.min(w, h) * 0.45;
    const a = (rand() - 0.5) * 0.45;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + Math.cos(a) * len, y1 + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  return out;
}

function applyBevel(
  fg: HTMLCanvasElement,
  bevel: NonNullable<LayerEffectsConfig['bevel']>
): HTMLCanvasElement {
  const strength = Math.max(0, Math.min(1, (bevel.strength ?? 70) / 100));
  if (strength <= 0) return fg;
  const depth = Math.max(1, bevel.depth || 3);
  const rad = ((bevel.angle ?? 135) * Math.PI) / 180;
  const isEtched = bevel.mode === 'etched';
  const sign = isEtched ? -1 : 1;
  const dx = Math.cos(rad) * depth * sign;
  const dy = Math.sin(rad) * depth * sign;

  const out = makeOffscreen(fg.width, fg.height);
  const ctx = out.getContext('2d');
  if (!ctx) return fg;
  ctx.drawImage(fg, 0, 0);

  const buildEdgeOverlay = (offsetX: number, offsetY: number, color: string) => {
    const mask = makeOffscreen(fg.width, fg.height);
    const mctx = mask.getContext('2d');
    if (!mctx) return mask;
    mctx.drawImage(fg, 0, 0);
    mctx.globalCompositeOperation = 'destination-out';
    mctx.drawImage(fg, offsetX, offsetY);
    mctx.globalCompositeOperation = 'source-in';
    mctx.fillStyle = color;
    mctx.fillRect(0, 0, mask.width, mask.height);
    return mask;
  };

  const hiMask = buildEdgeOverlay(-dx, -dy, bevel.highlightColor || '#ffffff');
  const shMask = buildEdgeOverlay(dx, dy, bevel.shadowColor || '#0f172a');

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  if (isEtched) {
    ctx.globalAlpha = strength * 0.18;
    ctx.fillStyle = bevel.shadowColor || '#0f172a';
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.globalAlpha = strength * 0.78;
  ctx.drawImage(hiMask, 0, 0);
  ctx.globalAlpha = strength * 0.78;
  ctx.drawImage(shMask, 0, 0);
  ctx.restore();
  return out;
}

function getStrokeDash(style: 'solid' | 'dashed' | 'dotted', width: number): number[] {
  if (style === 'dashed') return [Math.max(8, width * 2.4), Math.max(6, width * 1.4)];
  if (style === 'dotted') return [Math.max(1, width * 0.15), Math.max(6, width * 1.85)];
  return [];
}

export function renderLayerWithEffects(
  ctx: CanvasRenderingContext2D,
  layer: DesignLayer,
  baseW: number,
  baseH: number
): void {
  const fx = layer.effects ?? {};
  const outline = fx.outline?.on ? fx.outline : null;
  const hollow = fx.hollow?.on ? fx.hollow : null;
  const box = fx.box?.on ? fx.box : null;
  const splice = fx.splice?.on ? fx.splice : null;
  const shadow = fx.shadow?.on ? fx.shadow : null;
  const extrude = fx.extrude?.on ? fx.extrude : null;
  const bevel = fx.bevel?.on ? fx.bevel : null;
  const glow = fx.glow?.on ? fx.glow : null;
  const reflection = fx.reflection?.on ? fx.reflection : null;
  const metallic = fx.metallic?.on ? fx.metallic : null;
  const glitch = fx.glitch?.on ? fx.glitch : null;
  const distress = fx.distress?.on ? fx.distress : null;
  const warp = fx.warp?.on ? fx.warp : null;
  const g = layer.g?.on ? layer.g : null;
  const fade = layer.fade?.on && (layer.fade.m ?? 100) > 0 ? layer.fade : null;

  // Compute generous padding around the base bounds so no effect ever clips
  const outlinePad = Math.max(
    outline ? outline.width * 2 : 0,
    hollow ? hollow.strokeWidth * 2 : 0
  );
  const shadowPad = shadow ? shadow.distance + shadow.blur * 2 + 12 : 0;
  const extrudePad = extrude ? extrude.depth * (extrude.mode === 'echo' ? 7 : 1.5) + 8 : 0;
  const glowPad = glow ? glow.radius * 2.4 + 12 : 0;
  const splicePad = splice ? splice.offset + 10 : 0;
  const glitchPad = glitch ? glitch.shift * 2 + 14 : 0;
  const warpPad = warp ? Math.ceil((Math.abs(warp.amount) / 100) * Math.max(baseW, baseH) * 0.75) + 20 : 0;
  const boxPad = box ? Math.max(box.padX, box.padY) + 12 : 0;
  const reflPad = reflection ? Math.ceil(baseH * (reflection.scale / 100)) + reflection.offset + reflection.blur + 20 : 0;

  const pad = Math.min(
    260,
    Math.ceil(
      24 +
        Math.max(
          outlinePad,
          shadowPad,
          extrudePad,
          glowPad,
          splicePad,
          glitchPad,
          warpPad,
          boxPad
        )
    )
  );

  const cw = Math.ceil(baseW + pad * 2);
  const ch = Math.ceil(baseH + pad * 2 + reflPad);
  const cx = cw / 2;
  const cy = pad + baseH / 2;

  // 1. Build core fill & outline canvases on a shared coordinate space (cw x (baseH + pad*2))
  const fgH = Math.ceil(baseH + pad * 2);
  const fillCanvas = makeOffscreen(cw, fgH);
  const fctx = fillCanvas.getContext('2d');
  const outlineCanvas = makeOffscreen(cw, fgH);
  const octx = outlineCanvas.getContext('2d');

  if (!fctx || !octx) return;

  if (layer.type === 'text') {
    fctx.font = `${layer.s}px "${layer.font}"`;
    fctx.textAlign = 'center';
    fctx.textBaseline = 'middle';
    octx.font = `${layer.s}px "${layer.font}"`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    const fillStyle = metallic
      ? buildMetallicGradient(fctx, metallic, cx, cy, baseW, baseH)
      : g
        ? buildLayerGradient(fctx, g, cx, cy, baseW, baseH)
        : layer.color;

    if (!hollow) {
      if (warp) {
        drawCurvedText(fctx, layer.text, layer.s, cx, cy, warp, 'fill', fillStyle);
      } else {
        fctx.fillStyle = fillStyle;
        fctx.fillText(layer.text, cx, cy);
      }
      // Subtle metallic blend if strength < 100
      if (metallic && (metallic.strength ?? 100) < 100) {
        const baseColorCanvas = makeOffscreen(cw, fgH);
        const bctx = baseColorCanvas.getContext('2d');
        if (bctx) {
          bctx.font = `${layer.s}px "${layer.font}"`;
          bctx.textAlign = 'center';
          bctx.textBaseline = 'middle';
          if (warp) {
            drawCurvedText(bctx, layer.text, layer.s, cx, cy, warp, 'fill', layer.color);
          } else {
            bctx.fillStyle = layer.color;
            bctx.fillText(layer.text, cx, cy);
          }
          const mixed = makeOffscreen(cw, fgH);
          const mctx = mixed.getContext('2d');
          if (mctx) {
            mctx.drawImage(baseColorCanvas, 0, 0);
            mctx.globalAlpha = Math.max(0, Math.min(1, metallic.strength / 100));
            mctx.drawImage(fillCanvas, 0, 0);
            fctx.clearRect(0, 0, cw, fgH);
            fctx.drawImage(mixed, 0, 0);
          }
        }
      }
    }

    // Determine stroke for outline and/or hollow cutout
    const activeStrokeColor = outline ? outline.color : hollow ? hollow.strokeColor : null;
    const activeStrokeWidth = outline
      ? outline.width * 2
      : hollow
        ? hollow.strokeWidth * 2
        : 0;
    const activeDash = outline ? getStrokeDash(outline.style, outline.width) : [];

    if (activeStrokeColor && activeStrokeWidth > 0) {
      if (warp) {
        drawCurvedText(
          octx,
          layer.text,
          layer.s,
          cx,
          cy,
          warp,
          'stroke',
          activeStrokeColor,
          activeStrokeWidth,
          activeDash
        );
      } else {
        octx.strokeStyle = activeStrokeColor;
        octx.lineWidth = activeStrokeWidth;
        octx.lineJoin = 'round';
        octx.lineCap = 'round';
        octx.setLineDash(activeDash);
        octx.strokeText(layer.text, cx, cy);
      }
    }
  } else {
    // Logo / Image layer
    let rawImg: HTMLCanvasElement = layer.img;
    if (warp) {
      rawImg = warpRasterCanvas(rawImg, warp);
    }
    const aspect = rawImg.height / (rawImg.width || 1);
    const drawW = baseW;
    const drawH = warp ? baseW * aspect : baseH;
    const dx = cx - drawW / 2;
    const dy = cy - drawH / 2;

    if (!hollow) {
      fctx.drawImage(rawImg, dx, dy, drawW, drawH);
      if (metallic) {
        fctx.save();
        fctx.globalCompositeOperation = 'source-atop';
        fctx.globalAlpha = Math.max(0, Math.min(1, (metallic.strength ?? 100) / 100));
        fctx.fillStyle = buildMetallicGradient(fctx, metallic, cx, cy, drawW, drawH);
        fctx.fillRect(dx, dy, drawW, drawH);
        fctx.restore();
      } else if (g) {
        fctx.save();
        fctx.globalCompositeOperation = 'source-atop';
        fctx.globalAlpha = (g.m ?? 100) / 100;
        fctx.fillStyle = buildLayerGradient(fctx, g, cx, cy, drawW, drawH);
        fctx.fillRect(dx, dy, drawW, drawH);
        fctx.restore();
      }
    }

    if (outline || hollow) {
      const srcMask = makeOffscreen(cw, fgH);
      const sctx = srcMask.getContext('2d');
      if (sctx) {
        sctx.drawImage(rawImg, dx, dy, drawW, drawH);
        const rad = outline ? outline.width : hollow!.strokeWidth;
        const col = outline ? outline.color : hollow!.strokeColor;
        const st = outline ? outline.style : 'solid';
        const contour = buildDilatedSilhouette(srcMask, rad, col, st);
        octx.drawImage(contour, 0, 0);
      }
    }
  }

  // Combine outline behind fill into a clean foreground layer
  let fg = makeOffscreen(cw, fgH);
  const fgCtx = fg.getContext('2d');
  if (!fgCtx) return;

  if (outline || hollow) fgCtx.drawImage(outlineCanvas, 0, 0);
  if (!hollow) {
    if (bevel) {
      fgCtx.drawImage(applyBevel(fillCanvas, bevel), 0, 0);
    } else {
      fgCtx.drawImage(fillCanvas, 0, 0);
    }
  }

  // Inner shadow applies directly inside foreground alpha
  if (shadow && shadow.mode === 'inner') {
    const rad = ((shadow.angle ?? 45) * Math.PI) / 180;
    const ox = Math.cos(rad) * shadow.distance * 0.5;
    const oy = Math.sin(rad) * shadow.distance * 0.5;
    const inner = makeOffscreen(cw, fgH);
    const inCtx = inner.getContext('2d');
    if (inCtx) {
      inCtx.fillStyle = hexToRgba(shadow.color, shadow.opacity / 100);
      inCtx.fillRect(0, 0, cw, fgH);
      inCtx.globalCompositeOperation = 'destination-out';
      if (shadow.blur > 0) inCtx.filter = `blur(${shadow.blur * 0.5}px)`;
      inCtx.drawImage(fg, ox, oy);
      fgCtx.save();
      fgCtx.globalCompositeOperation = 'source-atop';
      fgCtx.drawImage(inner, 0, 0);
      fgCtx.restore();
    }
  }

  // 2. Apply Splice / Sliced displacement
  if (splice) {
    fg = applySplice(fg, splice);
  }

  // 3. Apply Distressed / Grunge mask
  if (distress) {
    fg = applyDistress(fg, distress);
  }

  // 4. Composite full stack onto final canvas (cw x ch)
  const finalCanvas = makeOffscreen(cw, ch);
  const out = finalCanvas.getContext('2d');
  if (!out) return;

  // Background Box / Highlight (behind everything)
  if (box) {
    const bw = baseW + box.padX * 2;
    const bh = baseH + box.padY * 2;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    out.save();
    out.globalAlpha = Math.max(0, Math.min(1, box.opacity / 100));
    out.fillStyle = box.color;
    out.beginPath();
    out.roundRect(bx, by, bw, bh, Math.max(0, Math.min(box.radius, Math.min(bw, bh) / 2)));
    out.fill();
    out.restore();
  }

  // Reflection (underneath baseline)
  if (reflection) {
    const rScale = Math.max(0.2, Math.min(1, reflection.scale / 100));
    const refl = makeOffscreen(cw, fgH);
    const rctx = refl.getContext('2d');
    if (rctx) {
      rctx.save();
      if (reflection.blur > 0) rctx.filter = `blur(${reflection.blur * 0.7}px)`;
      rctx.translate(0, fgH);
      rctx.scale(1, -1);
      rctx.drawImage(fg, 0, 0);
      rctx.restore();

      const grad = rctx.createLinearGradient(0, pad, 0, pad + baseH * rScale);
      grad.addColorStop(0, `rgba(0,0,0,${Math.max(0, Math.min(1, reflection.opacity / 100))})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      rctx.globalCompositeOperation = 'destination-in';
      rctx.fillStyle = grad;
      rctx.fillRect(0, 0, cw, fgH);

      // Baseline of original fg sits at (pad + baseH); flipped baseline starts at y=pad in refl
      out.drawImage(refl, 0, baseH + reflection.offset);
    }
  }

  // Shadow (drop / perspective / long)
  if (shadow && shadow.mode !== 'inner') {
    const rad = ((shadow.angle ?? 45) * Math.PI) / 180;
    const alpha = Math.max(0, Math.min(1, shadow.opacity / 100));
    const sImg = tintCanvas(fg, shadow.color, 1);

    if (shadow.mode === 'drop') {
      out.save();
      out.globalAlpha = alpha;
      if (shadow.blur > 0) out.filter = `blur(${shadow.blur * 0.65}px)`;
      out.drawImage(sImg, Math.cos(rad) * shadow.distance, Math.sin(rad) * shadow.distance);
      out.restore();
    } else if (shadow.mode === 'long') {
      const steps = Math.max(4, Math.min(80, Math.round(shadow.distance * 1.3)));
      const longLayer = makeOffscreen(cw, fgH);
      const lctx = longLayer.getContext('2d');
      if (lctx) {
        const dx = Math.cos(rad);
        const dy = Math.sin(rad);
        for (let i = steps; i >= 1; i--) {
          lctx.drawImage(sImg, dx * i * 0.9, dy * i * 0.9);
        }
        out.save();
        out.globalAlpha = alpha;
        if (shadow.blur > 0) out.filter = `blur(${shadow.blur * 0.25}px)`;
        out.drawImage(longLayer, 0, 0);
        out.restore();
      }
    } else if (shadow.mode === 'perspective') {
      const skewX = -Math.cos(rad) * Math.max(0.2, shadow.distance / 28);
      const scaleY = 0.42;
      const anchorY = pad + baseH * 0.92;
      out.save();
      out.globalAlpha = alpha;
      if (shadow.blur > 0) out.filter = `blur(${shadow.blur * 0.6}px)`;
      out.translate(cx, anchorY);
      out.transform(1, 0, skewX, scaleY, 0, 0);
      out.drawImage(sImg, -cx, -anchorY);
      out.restore();
    }
  }

  // 3D Extrude / Echo
  if (extrude) {
    const rad = ((extrude.angle ?? 45) * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const steps = Math.max(1, Math.min(30, Math.round(extrude.depth)));
    const baseOpacity = Math.max(0.1, Math.min(1, extrude.opacity / 100));
    const extImg = tintCanvas(fg, extrude.color, 1);

    if (extrude.mode === '3d') {
      const stack = makeOffscreen(cw, fgH);
      const sctx = stack.getContext('2d');
      if (sctx) {
        for (let i = steps; i >= 1; i--) {
          sctx.drawImage(extImg, dx * i, dy * i);
        }
        out.save();
        out.globalAlpha = baseOpacity;
        out.drawImage(stack, 0, 0);
        out.restore();
      }
    } else {
      const echoCopies = Math.min(8, Math.max(2, Math.round(steps / 2)));
      const gap = Math.max(5, steps * 0.85);
      for (let i = echoCopies; i >= 1; i--) {
        const fadeFactor = 1 - i / (echoCopies + 1.2);
        out.save();
        out.globalAlpha = baseOpacity * fadeFactor * 0.72;
        out.drawImage(extImg, dx * gap * i, dy * gap * i);
        out.restore();
      }
    }
  }

  // Glow & Neon
  if (glow) {
    const intensity = Math.max(0, Math.min(1, glow.intensity / 100));
    const radius = Math.max(2, glow.radius);
    const gImg = tintCanvas(fg, glow.color, 1);

    if (glow.mode === 'neon') {
      const passes: Array<[number, number]> = [
        [radius * 1.15, 0.55],
        [radius * 0.65, 0.8],
        [radius * 0.28, 0.95],
      ];
      for (const [blur, a] of passes) {
        out.save();
        out.globalAlpha = intensity * a;
        out.filter = `blur(${blur}px)`;
        out.drawImage(gImg, 0, 0);
        out.restore();
      }
    } else {
      out.save();
      out.globalAlpha = intensity * 0.95;
      out.filter = `blur(${radius * 0.8}px)`;
      out.drawImage(gImg, 0, 0);
      out.drawImage(gImg, 0, 0);
      out.restore();
    }
  }

  // Glitch / RGB Split
  if (glitch) {
    const rad = ((glitch.angle || 0) * Math.PI) / 180;
    const gx = Math.cos(rad) * glitch.shift;
    const gy = Math.sin(rad) * glitch.shift;
    const chanA = tintCanvas(fg, glitch.colorA || '#00f0ff', 0.85);
    const chanB = tintCanvas(fg, glitch.colorB || '#ff007f', 0.85);

    out.save();
    out.globalAlpha = 0.82;
    out.drawImage(chanA, -gx, -gy);
    out.drawImage(chanB, gx, gy);
    out.restore();
  }

  // Draw crisp foreground on top
  if (glitch && glitch.sliceAmount > 0) {
    const rand = makeSeededRandom(42 + Math.round(glitch.shift));
    const bandCount = 12;
    const bandH = fgH / bandCount;
    for (let i = 0; i < bandCount; i++) {
      const y = i * bandH;
      const shouldGlitch = rand() < glitch.sliceAmount / 100;
      const shiftX = shouldGlitch ? (rand() - 0.5) * glitch.shift * 2.6 : 0;
      out.drawImage(fg, 0, y, cw, bandH + 0.5, shiftX, y, cw, bandH + 0.5);
    }
  } else {
    out.drawImage(fg, 0, 0);
  }

  // Neon white hot inner tube sheen
  if (glow && glow.mode === 'neon') {
    const core = makeOffscreen(cw, fgH);
    const cctx = core.getContext('2d');
    if (cctx) {
      cctx.drawImage(fg, 0, 0);
      cctx.globalCompositeOperation = 'source-atop';
      cctx.fillStyle = `rgba(255,255,255,${0.32 * (glow.intensity / 100)})`;
      cctx.fillRect(0, 0, cw, fgH);
      out.drawImage(core, 0, 0);
    }
  }

  // Apply final fade-to-transparent mask over entire composited effect stack
  const finalOut = fade ? applyFadeToCanvas(finalCanvas, fade) : finalCanvas;

  // Position canvas so (cx, cy) aligns cleanly with local (0, 0)
  ctx.drawImage(finalOut, -cx, -cy);
}
