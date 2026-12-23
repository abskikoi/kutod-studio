import type {
  FadeMaskConfig,
  GarmentView,
  GradientConfig,
  LayerBlendMode,
  PartKey,
  PartsMap,
} from '../types/studio';

export const PART_ORDER: PartKey[] = ['body', 'ls', 'rs', 'col', 'lc', 'rc', 'hem'];

export const PART_HIT_ORDER: PartKey[] = ['col', 'hem', 'lc', 'rc', 'ls', 'rs', 'body'];

export const PART_NAMES: Record<PartKey, string> = {
  body: 'Body',
  ls: 'Left sleeve',
  rs: 'Right sleeve',
  col: 'Collar',
  lc: 'Left cuff',
  rc: 'Right cuff',
  hem: 'Bottom hem',
};

export const PART_SHORT_NAMES: Record<PartKey, string> = {
  body: 'Body',
  ls: 'L. Sleeve',
  rs: 'R. Sleeve',
  col: 'Collar',
  lc: 'L. Cuff',
  rc: 'R. Cuff',
  hem: 'Hem',
};

export const PART_PARENT: Partial<Record<PartKey, PartKey>> = {
  lc: 'ls',
  rc: 'rs',
  hem: 'body',
};

export const PART_BOXES: Record<PartKey, [number, number, number, number]> = {
  body: [280, 140, 440, 760],
  ls: [110, 190, 190, 265],
  rs: [700, 190, 190, 265],
  col: [390, 140, 220, 70],
  lc: [110, 342, 115, 113],
  rc: [775, 342, 115, 113],
  hem: [288, 845, 424, 50],
};

export function getPartPathStrings(view: GarmentView): Record<PartKey, string> {
  const d = view === 'front' ? 250 : 190;
  return {
    body: `M390 150Q500 ${d} 610 150L720 190L700 390L712 880Q500 900 288 880L300 390L280 190Z`,
    ls: 'M280 190L110 365L198 455L300 390Z',
    rs: 'M720 190L890 365L802 455L700 390Z',
    col: `M390 150Q500 ${d} 610 150L588 142Q500 ${d - 42} 412 142Z`,
    lc: 'M110 365L198 455L225 438L132 342Z',
    rc: 'M890 365L802 455L775 438L868 342Z',
    hem: 'M289 845Q500 865 711 845L712 880Q500 900 288 880Z',
  };
}

export function getPartPaths(view: GarmentView): Record<PartKey, Path2D> {
  const strings = getPartPathStrings(view);
  return {
    body: new Path2D(strings.body),
    ls: new Path2D(strings.ls),
    rs: new Path2D(strings.rs),
    col: new Path2D(strings.col),
    lc: new Path2D(strings.lc),
    rc: new Path2D(strings.rc),
    hem: new Path2D(strings.hem),
  };
}

export function getGarmentOutline(view: GarmentView): Path2D {
  const p = getPartPaths(view);
  const u = new Path2D();
  for (const k of PART_ORDER) {
    u.addPath(p[k]);
  }
  return u;
}

export function createInitialParts(): PartsMap {
  const makeView = (): Record<PartKey, PartsMap['front']['body']> => ({
    body: { color: '#f4f4f2', img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    ls: { color: '#f4f4f2', img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    rs: { color: '#f4f4f2', img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    col: { color: '#2743d6', img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    lc: { color: null, img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    rc: { color: null, img: null, ax: 0, ay: 0, as: 1, ar: 0 },
    hem: { color: null, img: null, ax: 0, ay: 0, as: 1, ar: 0 },
  });

  return {
    front: makeView(),
    back: makeView(),
  };
}

export function cloneParts(parts: PartsMap): PartsMap {
  const cloneSide = (side: Record<PartKey, PartsMap['front']['body']>) => {
    const out = {} as Record<PartKey, PartsMap['front']['body']>;
    for (const k of PART_ORDER) {
      const p = side[k];
      out[k] = {
        ...p,
        g: p.g ? { ...p.g, c: [...p.g.c] as [string, string, string] } : undefined,
        fade: p.fade ? { ...p.fade } : undefined,
      };
    }
    return out;
  };
  return {
    front: cloneSide(parts.front),
    back: cloneSide(parts.back),
  };
}

export function getResolvedColor(parts: PartsMap, view: GarmentView, part: PartKey): string {
  const q = parts[view][part];
  if (q.color) return q.color;
  const parent = PART_PARENT[part];
  if (parent && parts[view][parent].color) return parts[view][parent].color!;
  return '#f4f4f2';
}

export const SHIRT_SWATCHES = [
  { name: 'Off White', hex: '#f4f4f2' },
  { name: 'Ink Black', hex: '#181b22' },
  { name: 'Cobalt', hex: '#2743d6' },
  { name: 'Navy', hex: '#1b2845' },
  { name: 'Forest', hex: '#1e4d3b' },
  { name: 'Sage', hex: '#8fa695' },
  { name: 'Crimson', hex: '#b81d38' },
  { name: 'Sand', hex: '#d8ccb8' },
  { name: 'Heather', hex: '#b5bac4' },
  { name: 'Slate', hex: '#4a5568' },
  { name: 'Ochre', hex: '#c68b2c' },
  { name: 'Plum', hex: '#4f2848' },
];

export const BACKDROP_SWATCHES_2D = [
  { name: 'Studio Gray', hex: '#c9cdd6' },
  { name: 'Soft Mist', hex: '#e8ebf0' },
  { name: 'Warm Sand', hex: '#ddd5c7' },
  { name: 'Charcoal', hex: '#1f2430' },
  { name: 'Pure White', hex: '#ffffff' },
  { name: 'Deep Navy', hex: '#141d33' },
];

export const BACKDROP_SWATCHES_3D = [
  { name: 'Studio Red', hex: '#e4063c' },
  { name: 'Studio Gray', hex: '#d6dae2' },
  { name: 'Charcoal', hex: '#171c28' },
  { name: 'Cobalt', hex: '#2743d6' },
  { name: 'Warm Sand', hex: '#d9cfc0' },
  { name: 'Sage', hex: '#4d6459' },
];

export const GRADIENT_PRESETS: Array<{ name: string; colors: [string, string, string]; angle: number }> = [
  { name: 'Sunset', colors: ['#ff5f6d', '#ffc371', '#2743d6'], angle: 90 },
  { name: 'Ocean', colors: ['#0ea5e9', '#2563eb', '#1e1b4b'], angle: 135 },
  { name: 'Ember', colors: ['#fb923c', '#e11d48', '#4c0519'], angle: 120 },
  { name: 'Forest', colors: ['#a7f3d0', '#10b981', '#064e3b'], angle: 180 },
  { name: 'Mono', colors: ['#f8fafc', '#64748b', '#0f172a'], angle: 90 },
];

export const FONT_OPTIONS = [
  { value: 'Anton', label: 'Anton (Bold Display)' },
  { value: 'Pacifico', label: 'Pacifico (Script)' },
  { value: 'Bricolage Grotesque', label: 'Bricolage Grotesque' },
  { value: 'Georgia', label: 'Georgia (Serif)' },
  { value: 'Courier New', label: 'Courier New (Mono)' },
];

export function defaultGradient(): GradientConfig {
  return {
    on: false,
    c: ['#ff5f6d', '#ffc371', '#2743d6'],
    a: 90,
    o: 0,
    p: 50,
    m: 100,
  };
}

export const BLEND_MODE_OPTIONS: Array<{ value: LayerBlendMode; label: string; psdKey: string }> = [
  { value: 'source-over', label: 'Normal', psdKey: 'norm' },
  { value: 'multiply', label: 'Multiply', psdKey: 'mul ' },
  { value: 'screen', label: 'Screen', psdKey: 'scrn' },
  { value: 'overlay', label: 'Overlay', psdKey: 'over' },
  { value: 'darken', label: 'Darken', psdKey: 'dark' },
  { value: 'lighten', label: 'Lighten', psdKey: 'lite' },
  { value: 'color-dodge', label: 'Color Dodge', psdKey: 'div ' },
  { value: 'color-burn', label: 'Color Burn', psdKey: 'idiv' },
  { value: 'hard-light', label: 'Hard Light', psdKey: 'hLit' },
  { value: 'soft-light', label: 'Soft Light', psdKey: 'sLit' },
  { value: 'difference', label: 'Difference', psdKey: 'diff' },
  { value: 'exclusion', label: 'Exclusion', psdKey: 'smud' },
];

export function defaultFadeMask(): FadeMaskConfig {
  return {
    on: false,
    a: 90,
    o: 0,
    f: 55,
    m: 100,
  };
}

export const normalizeAngle = (angle: number): number => ((angle % 360) + 540) % 360 - 180;
