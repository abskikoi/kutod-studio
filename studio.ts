export type GarmentView = 'front' | 'back';

export type PartKey = 'body' | 'ls' | 'rs' | 'col' | 'lc' | 'rc' | 'hem';

export type WorkspaceMode = 'editor' | 'mockup' | 'preview3d';

export type ToolTab = 'colors' | 'artwork' | 'elements' | 'layers';

export type LayerBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

export interface FadeMaskConfig {
  on: boolean;
  a: number; // angle 0-360 (direction toward transparent)
  o: number; // position/offset -100 to 100
  f: number; // softness/spread 5 to 100
  m: number; // strength 0 to 100
}

export interface GradientConfig {
  on: boolean;
  c: [string, string, string];
  a: number; // angle 0-360
  o: number; // offset/move -100 to 100
  p: number; // middle stop position 5-95
  m: number; // strength/opacity 0-100 (used for image logos)
}

export interface PartState {
  color: string | null;
  img: HTMLCanvasElement | null;
  imgName?: string;
  ax: number;
  ay: number;
  as: number;
  ar: number;
  g?: GradientConfig;
  fade?: FadeMaskConfig;
}

export type PartsMap = Record<GarmentView, Record<PartKey, PartState>>;

export type OutlineStyle = 'solid' | 'dashed' | 'dotted';
export type ShadowMode = 'drop' | 'inner' | 'perspective' | 'long';
export type ExtrudeMode = '3d' | 'echo';
export type BevelMode = 'emboss' | 'etched';
export type GlowMode = 'glow' | 'neon';
export type MetallicFinish = 'gold' | 'chrome' | 'rose' | 'copper' | 'holo' | 'custom';
export type WarpMode = 'arch' | 'bridge' | 'wave' | 'perspective';

export interface OutlineEffect {
  on: boolean;
  color: string;
  width: number; // 1-30
  style: OutlineStyle;
}

export interface HollowEffect {
  on: boolean;
  strokeWidth: number; // 1-20 (used if outline is off)
  strokeColor: string;
}

export interface BoxEffect {
  on: boolean;
  color: string;
  opacity: number; // 0-100
  padX: number; // 0-60
  padY: number; // 0-40
  radius: number; // 0-40
}

export interface SpliceEffect {
  on: boolean;
  offset: number; // 0-50
  angle: number; // 0-180
  slices: number; // 2-6
}

export interface ShadowEffect {
  on: boolean;
  mode: ShadowMode;
  color: string;
  opacity: number; // 0-100
  distance: number; // 0-60
  angle: number; // 0-360
  blur: number; // 0-40
}

export interface ExtrudeEffect {
  on: boolean;
  mode: ExtrudeMode;
  color: string;
  depth: number; // 1-30
  angle: number; // 0-360
  opacity: number; // 10-100
}

export interface BevelEffect {
  on: boolean;
  mode: BevelMode;
  strength: number; // 0-100
  depth: number; // 1-12
  angle: number; // 0-360
  highlightColor: string;
  shadowColor: string;
}

export interface GlowEffect {
  on: boolean;
  mode: GlowMode;
  color: string;
  radius: number; // 2-50
  intensity: number; // 0-100
}

export interface ReflectionEffect {
  on: boolean;
  opacity: number; // 0-100
  offset: number; // 0-40
  blur: number; // 0-20
  scale: number; // 20-100
}

export interface MetallicEffect {
  on: boolean;
  finish: MetallicFinish;
  c1: string;
  c2: string;
  c3: string;
  angle: number; // 0-360
  strength: number; // 0-100
}

export interface GlitchEffect {
  on: boolean;
  shift: number; // 0-30
  sliceAmount: number; // 0-100
  colorA: string;
  colorB: string;
  angle: number; // 0-180
}

export interface DistressEffect {
  on: boolean;
  amount: number; // 0-100
  scale: number; // 1-10
  seed: number; // 1-99
}

export interface WarpEffect {
  on: boolean;
  mode: WarpMode;
  amount: number; // -100 to 100
  frequency: number; // 1-6 (used for wave)
}

export interface LayerEffectsConfig {
  outline?: OutlineEffect;
  hollow?: HollowEffect;
  box?: BoxEffect;
  splice?: SpliceEffect;
  shadow?: ShadowEffect;
  extrude?: ExtrudeEffect;
  bevel?: BevelEffect;
  glow?: GlowEffect;
  reflection?: ReflectionEffect;
  metallic?: MetallicEffect;
  glitch?: GlitchEffect;
  distress?: DistressEffect;
  warp?: WarpEffect;
}

export interface BaseLayer {
  id: number;
  view: GarmentView;
  x: number;
  y: number;
  s: number;
  rot: number;
  vis: boolean;
  blend?: LayerBlendMode;
  opacity?: number; // 0-100
  g?: GradientConfig;
  fade?: FadeMaskConfig;
  effects?: LayerEffectsConfig;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  font: string;
  color: string;
}

export interface ImageLayer extends BaseLayer {
  type: 'img';
  img: HTMLCanvasElement;
  orig: HTMLCanvasElement;
  name: string;
  cut?: boolean;
  tol?: number;
  bgColor?: string;
  bgRemoveAll?: boolean;
}

export type DesignLayer = TextLayer | ImageLayer;

export interface StudioSnapshot {
  parts: PartsMap;
  layers: DesignLayer[];
  selectedLayerId: number | null;
}

export interface MockupSettings {
  backdrop2d: string;
  backdrop3d: string;
  angle3d: number;
  tilt3d: number;
  spinning: boolean;
}
