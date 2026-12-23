import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, Rotate3d, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { DesignLayer, GarmentView, PartsMap } from '../types/studio';
import { BACKDROP_SWATCHES_3D, normalizeAngle } from '../lib/shirtGeometry';
import { composeSkinCanvas } from '../lib/shirtRenderer';
import { ColorPickerField } from './ColorPickerField';

export interface ThreeDStageHandle {
  capturePng: () => Promise<Blob>;
}

interface ThreeDStageProps {
  active: boolean;
  parts: PartsMap;
  layers: DesignLayer[];
  backdrop: string;
  onBackdropChange: (hex: string) => void;
  fontsVersion: number;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function buildSheet(
  nx: number,
  ny: number,
  fn: (u: number, v: number) => [number, number, number, number, number]
): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let p = 0; p < pos.count; p++) {
    const [x, y, z, tx, ty] = fn((p % (nx + 1)) / nx, Math.floor(p / (nx + 1)) / ny);
    pos.setXYZ(p, x - 500, 515 - y, z);
    uv.setXY(p, tx / 1000, 1 - ty / 1000);
  }
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  for (let p = 0; p < pos.count; p++) {
    if (Math.abs(pos.getZ(p)) < 0.5) {
      const nxv = nr.getX(p);
      const nyv = nr.getY(p);
      const len = Math.hypot(nxv, nyv);
      if (len > 0.01) nr.setXYZ(p, nxv / len, nyv / len, 0);
    }
  }
  return g;
}

function buildTorsoGeometry(v: GarmentView): THREE.PlaneGeometry {
  const neckDip = v === 'front' ? 29 : 6;
  return buildSheet(160, 100, (u, t) => {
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

    // Exact round neck ellipse at t = 0 that spreads smoothly across the chest/shoulders
    // with zero vertical fold or crumble running down from the collar sides
    const rx = Math.abs(xn) * 2;
    const neckAtRim = rx < 1 ? 58 * Math.sqrt(1 - rx * rx) : 0;
    const cb = Math.min(1, t * 22);
    const csm = cb * cb * (3 - 2 * cb);
    const softChest = 58 * (1 - xn * xn);
    const neck = neckAtRim * (1 - csm) + softChest * csm;

    const D = neck + (95 - neck) * Math.sqrt(sm * (2 - sm));
    const z = D * Math.pow(S, 0.7);

    // Exact 1:1 undistorted UV projection so chest & back logos never bend or warp
    const tx = 500 + xn * w;
    const ty = Math.min(885, y);
    return [500 + xn * w, y, z, tx, ty];
  });
}

function buildSleeveGeometry(right: boolean, end?: number): THREE.PlaneGeometry {
  return buildSheet(40, 30, (u, v) => {
    const cap = end !== undefined;
    const s = cap ? end : right ? u : 1 - u;
    const t = cap ? u : v;
    const c = Math.cos(t * Math.PI);
    const mix = (a: number, b: number) => a + (b - a) * s;
    const tx = mix(282, 112);
    const ty = mix(190, 385);
    const bx = mix(345, 200);
    const by = mix(390, 475);
    const m1 = Math.min(1, (1 - c) * 0.58);
    const k = Math.min(1, s * 2.5);
    const x = (tx + bx) / 2 + ((tx - bx) / 2) * c;
    const y = (ty + by) / 2 + ((ty - by) / 2) * c;
    const S = Math.max(0, Math.sin(t * Math.PI));
    const q = Math.max(0.03, Math.min(0.97, s));
    const ax = 280 - 170 * q;
    const ay = 190 + 175 * q;
    const cx = 300 - 102 * q;
    const cy = 390 + 65 * q;
    const m = 0.94 * (1 - 2 * t);
    const ux = (ax + cx) / 2 + ((ax - cx) / 2) * m;
    const uy = (ay + cy) / 2 + ((ay - cy) / 2) * m;
    return [
      right ? 1000 - x : x,
      y,
      Math.pow(S, 0.8) * (60 * Math.sqrt(m1 * (2 - m1)) * (1 - k) + (55 - 9 * s) * k) * (cap ? 1 - v : 1),
      right ? 1000 - ux : ux,
      uy,
    ];
  });
}

function createCottonBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const checker = ((x + y) / 2) % 2 === 0;
        const n = checker ? 138 : 118;
        ctx.fillStyle = `rgb(${n},${n},${n})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0,0,0,0.42)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ThreeDStage = forwardRef<ThreeDStageHandle, ThreeDStageProps>(
  function ThreeDStage({ active, parts, layers, backdrop, onBackdropChange, fontsVersion }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglError, setWebglError] = useState(false);
    const [dockCollapsed, setDockCollapsed] = useState(false);
    const [spinning, setSpinning] = useState(false);
    const [angleDeg, setAngleDeg] = useState(335);
    const [tiltDeg, setTiltDeg] = useState(0);
    const [zoom, setZoom] = useState(1);
    const [isPanning, setIsPanning] = useState(false);
    const [isPanned, setIsPanned] = useState(false);

    const stateRef = useRef({
      parts,
      layers,
      backdrop,
      spinning: false,
      active,
      targetYaw: (335 * Math.PI) / 180,
      targetPitch: 0,
      currentYaw: (335 * Math.PI) / 180,
      currentPitch: 0,
      zoom: 1,
      baseCameraZ: 1680,
      basePanY: 20,
      panX: 0,
      panY: 0,
      transitioning: false,
    });

    const threeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      group: THREE.Group;
      textures: [THREE.CanvasTexture, THREE.CanvasTexture];
      materials: THREE.MeshPhysicalMaterial[];
      requestRender: () => void;
      resizeRenderer: () => void;
      updateTextures: () => void;
      setSpin: (on: boolean) => void;
      applyZoom: (nextZoom: number) => void;
      resetView: () => void;
    } | null>(null);

    // Keep ref synced with props
    stateRef.current.parts = parts;
    stateRef.current.layers = layers;
    stateRef.current.backdrop = backdrop;
    stateRef.current.active = active;

    // Keyboard shortcut 'H' to toggle dock collapse
    useEffect(() => {
      if (!active) return;
      const onKey = (e: KeyboardEvent) => {
        if (
          e.key.toLowerCase() === 'h' &&
          !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
        ) {
          setDockCollapsed((prev) => !prev);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [active]);

    // Initialize Three.js once
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
      } catch {
        setWebglError(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.position = 'absolute';
      renderer.domElement.style.inset = '0';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.cursor = 'grab';
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(stateRef.current.backdrop);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(34, 1, 10, 6000);
      camera.position.set(0, 20, 1750);

      // Balanced studio 3-point lighting rig
      const hemi = new THREE.HemisphereLight(0xf6f8ff, 0x3b4254, 0.9);
      const key = new THREE.DirectionalLight(0xfff6eb, 1.35);
      key.position.set(-600, 700, 950);
      const rim = new THREE.DirectionalLight(0xd9e4ff, 0.55);
      rim.position.set(700, 400, -700);
      scene.add(hemi, key, rim);

      const group = new THREE.Group();
      group.rotation.y = stateRef.current.currentYaw;
      scene.add(group);

      // Soft contact shadow directly underneath shirt
      const shadowTex = createContactShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(760, 320);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -430;
      scene.add(shadowPlane);

      // Subtle cotton fabric bump map
      const bumpTex = createCottonBumpTexture();
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const geometries: THREE.BufferGeometry[] = [shadowGeo];
      const materials: THREE.MeshPhysicalMaterial[] = [];
      const textures: THREE.CanvasTexture[] = [];

      (['front', 'back'] as GarmentView[]).forEach((v, idx) => {
        const skin = composeSkinCanvas(stateRef.current.parts, stateRef.current.layers, v);
        const tex = new THREE.CanvasTexture(skin);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        textures.push(tex);

        const mat = new THREE.MeshPhysicalMaterial({
          map: tex,
          bumpMap: bumpTex,
          bumpScale: 0.6,
          roughness: 0.9,
          metalness: 0.0,
          sheen: 0.42,
          sheenRoughness: 0.85,
          sheenColor: new THREE.Color(0xffffff),
          side: THREE.DoubleSide,
        });
        materials.push(mat);

        const half = new THREE.Group();
        const meshes = [
          buildTorsoGeometry(v),
          buildSleeveGeometry(false),
          buildSleeveGeometry(false, 1),
          buildSleeveGeometry(true),
          buildSleeveGeometry(true, 1),
        ];
        meshes.forEach((geo) => {
          geometries.push(geo);
          half.add(new THREE.Mesh(geo, mat));
        });
        half.rotation.y = idx * Math.PI;
        group.add(half);
      });

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();
      let disposed = false;

      let lastW = 0;
      let lastH = 0;
      let resizeRafId = 0;

      const syncCamera = () => {
        const st = stateRef.current;
        const cx = st.panX;
        const cy = st.basePanY + st.panY;
        camera.position.set(cx, cy, st.baseCameraZ / st.zoom);
        camera.lookAt(cx, cy, 0);
        camera.updateProjectionMatrix();
      };

      const resizeRenderer = (force = false) => {
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        if (w <= 0 || h <= 0) return;
        if (!force && w === lastW && h === lastH) return;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        // Adjust camera distance and vertical framing so shirt sits cleanly above the dock on mobile
        const isNarrow = w < 640;
        const baseZ = w / h < 0.85 ? 1950 / Math.max(0.55, w / h) : 1680;
        stateRef.current.baseCameraZ = baseZ;
        stateRef.current.basePanY = isNarrow ? -220 : 20;
        syncCamera();
        renderer.setSize(w, h, false);
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const drawFrame = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const st = stateRef.current;
        scene.background = new THREE.Color(st.backdrop);

        let keepAnimating = false;
        if (st.spinning && st.active) {
          st.currentYaw = (st.currentYaw + dt * 0.72) % (Math.PI * 2);
          st.targetYaw = st.currentYaw;
          setAngleDeg(Math.round(((st.currentYaw * 180) / Math.PI + 360) % 360));
          keepAnimating = true;
        } else if (st.transitioning) {
          const dy = Math.atan2(
            Math.sin(st.targetYaw - st.currentYaw),
            Math.cos(st.targetYaw - st.currentYaw)
          );
          const nextYaw = st.currentYaw + dy * (1 - Math.exp(-9 * dt));
          const nextPitch = THREE.MathUtils.damp(st.currentPitch, st.targetPitch, 9, dt);
          st.currentYaw = nextYaw;
          st.currentPitch = nextPitch;
          setAngleDeg(Math.round(((nextYaw * 180) / Math.PI + 360) % 360));
          setTiltDeg(Math.round(normalizeAngle((nextPitch * 180) / Math.PI)));
          if (Math.abs(dy) > 0.004 || Math.abs(st.targetPitch - nextPitch) > 0.004) {
            keepAnimating = true;
          } else {
            st.currentYaw = st.targetYaw;
            st.currentPitch = st.targetPitch;
            st.transitioning = false;
          }
        }

        group.rotation.y = st.currentYaw;
        group.rotation.x = st.currentPitch;

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || keepAnimating) {
            renderDirty = false;
            requestRender();
          }
        };

        if (isSoftwareGl && keepAnimating) afterDraw(done);
        else done();
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(drawFrame);
      };

      const updateTextures = () => {
        (['front', 'back'] as GarmentView[]).forEach((v, idx) => {
          textures[idx].image = composeSkinCanvas(stateRef.current.parts, stateRef.current.layers, v);
          textures[idx].needsUpdate = true;
        });
        requestRender();
      };

      const applyZoom = (nextZoom: number) => {
        const z = Math.max(0.55, Math.min(2.8, Math.round(nextZoom * 100) / 100));
        stateRef.current.zoom = z;
        syncCamera();
        setZoom(z);
        requestRender();
      };

      const resetView = () => {
        stateRef.current.zoom = 1;
        stateRef.current.panX = 0;
        stateRef.current.panY = 0;
        syncCamera();
        setZoom(1);
        setIsPanned(false);
        requestRender();
      };

      const setSpin = (on: boolean) => {
        stateRef.current.spinning = on;
        stateRef.current.transitioning = false;
        setSpinning(on);
        if (on) {
          lastTime = performance.now();
          requestRender();
        }
      };

      // Drag to orbit · Double-click/double-tap & drag (or Shift/right-click drag) to pan anywhere · Pinch/wheel to zoom
      const activePointers = new Map<number, { x: number; y: number }>();
      let pinchStartDist = 0;
      let pinchStartZoom = 1;
      let dragging = false;
      let dragMode: 'orbit' | 'pan' = 'orbit';
      let lastX = 0;
      let lastY = 0;
      let lastDownTime = 0;
      let lastDownX = 0;
      let lastDownY = 0;
      const dom = renderer.domElement;

      const onPointerDown = (e: PointerEvent) => {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dom.setPointerCapture(e.pointerId);

        if (activePointers.size === 2) {
          const [a, b] = [...activePointers.values()];
          pinchStartDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          pinchStartZoom = stateRef.current.zoom;
          dragging = false;
          setIsPanning(false);
          return;
        }

        const now = performance.now();
        const isDoublePress =
          now - lastDownTime < 340 && Math.hypot(e.clientX - lastDownX, e.clientY - lastDownY) < 32;
        lastDownTime = isDoublePress ? 0 : now;
        lastDownX = e.clientX;
        lastDownY = e.clientY;

        setSpin(false);
        stateRef.current.transitioning = false;
        dragging = true;
        dragMode = isDoublePress || e.shiftKey || e.button === 1 || e.button === 2 ? 'pan' : 'orbit';
        lastX = e.clientX;
        lastY = e.clientY;
        dom.style.cursor = dragMode === 'pan' ? 'move' : 'grabbing';
        setIsPanning(dragMode === 'pan');
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 2 && pinchStartDist > 0) {
          const [a, b] = [...activePointers.values()];
          const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          applyZoom((pinchStartZoom * dist) / pinchStartDist);
          return;
        }

        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        if (dragMode === 'pan') {
          const h = Math.max(1, mount.clientHeight);
          const dist = stateRef.current.baseCameraZ / stateRef.current.zoom;
          const worldPerPx =
            (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / h;
          stateRef.current.panX = THREE.MathUtils.clamp(
            stateRef.current.panX - dx * worldPerPx,
            -700,
            700
          );
          stateRef.current.panY = THREE.MathUtils.clamp(
            stateRef.current.panY + dy * worldPerPx,
            -700,
            700
          );
          syncCamera();
          setIsPanned(
            Math.abs(stateRef.current.panX) > 2 || Math.abs(stateRef.current.panY) > 2
          );
          requestRender();
          return;
        }

        stateRef.current.currentYaw += dx * 0.01;
        stateRef.current.currentPitch = THREE.MathUtils.clamp(
          stateRef.current.currentPitch + dy * 0.01,
          -Math.PI / 2,
          Math.PI / 2
        );
        stateRef.current.targetYaw = stateRef.current.currentYaw;
        stateRef.current.targetPitch = stateRef.current.currentPitch;
        setAngleDeg(Math.round(((stateRef.current.currentYaw * 180) / Math.PI + 360) % 360));
        setTiltDeg(Math.round(normalizeAngle((stateRef.current.currentPitch * 180) / Math.PI)));
        requestRender();
      };

      const onPointerUp = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2) pinchStartDist = 0;
        if (activePointers.size === 0) {
          dragging = false;
          dragMode = 'orbit';
          dom.style.cursor = 'grab';
          setIsPanning(false);
        }
      };

      const onContextMenu = (e: MouseEvent) => e.preventDefault();

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        applyZoom(stateRef.current.zoom * factor);
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);
      dom.addEventListener('contextmenu', onContextMenu);
      dom.addEventListener('wheel', onWheel, { passive: false });

      const resizeObserver = new ResizeObserver(() => {
        if (disposed) return;
        cancelAnimationFrame(resizeRafId);
        resizeRafId = requestAnimationFrame(() => {
          if (disposed) return;
          resizeRenderer();
          requestRender();
        });
      });
      resizeObserver.observe(mount);

      threeRef.current = {
        renderer,
        scene,
        camera,
        group,
        textures: textures as [THREE.CanvasTexture, THREE.CanvasTexture],
        materials,
        requestRender,
        resizeRenderer: () => resizeRenderer(true),
        updateTextures,
        setSpin,
        applyZoom,
        resetView,
      };

      resizeRenderer(true);
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        cancelAnimationFrame(resizeRafId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('contextmenu', onContextMenu);
        dom.removeEventListener('wheel', onWheel);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
        bumpTex.dispose();
        shadowTex.dispose();
        shadowMat.dispose();
        envTex.dispose();
        renderer.dispose();
        threeRef.current = null;
      };
    }, []);

    // Update textures & backdrop whenever design changes
    useEffect(() => {
      if (!threeRef.current) return;
      threeRef.current.updateTextures();
    }, [parts, layers, backdrop, fontsVersion]);

    // Pause spinning when switching away from 3D mode, resize cleanly when shown
    useEffect(() => {
      if (!threeRef.current) return;
      if (!active) {
        threeRef.current.setSpin(false);
      } else {
        threeRef.current.resizeRenderer();
        threeRef.current.requestRender();
      }
    }, [active]);

    useImperativeHandle(ref, () => ({
      capturePng: async () => {
        const api = threeRef.current;
        if (!api) throw new Error('3D preview is not available on this device.');
        api.updateTextures();

        api.camera.aspect = 1080 / 1350;
        api.camera.position.set(0, 20, 1750);
        api.camera.lookAt(0, 20, 0);
        api.camera.updateProjectionMatrix();
        api.renderer.setSize(1080, 1350, false);
        api.scene.background = new THREE.Color(stateRef.current.backdrop);
        api.renderer.render(api.scene, api.camera);

        const blob = await new Promise<Blob>((resolve, reject) => {
          api.renderer.domElement.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('Could not capture 3D render.'));
          }, 'image/png');
        });

        // Restore live viewport dimensions
        api.resizeRenderer();
        api.requestRender();
        return blob;
      },
    }));

    const goToPreset = (yawDeg: number, pitchDeg = 0) => {
      const api = threeRef.current;
      if (!api) return;
      api.setSpin(false);
      stateRef.current.targetYaw = (yawDeg * Math.PI) / 180;
      stateRef.current.targetPitch = (pitchDeg * Math.PI) / 180;
      stateRef.current.transitioning = true;
      api.requestRender();
    };

    const handleAngleSlider = (val: number) => {
      const api = threeRef.current;
      if (!api) return;
      api.setSpin(false);
      stateRef.current.transitioning = false;
      stateRef.current.currentYaw = (val * Math.PI) / 180;
      stateRef.current.targetYaw = stateRef.current.currentYaw;
      setAngleDeg(val);
      api.requestRender();
    };

    const handleTiltSlider = (val: number) => {
      const api = threeRef.current;
      if (!api) return;
      api.setSpin(false);
      stateRef.current.transitioning = false;
      stateRef.current.currentPitch = (val * Math.PI) / 180;
      stateRef.current.targetPitch = stateRef.current.currentPitch;
      setTiltDeg(val);
      api.requestRender();
    };

    const toggleSpin = () => {
      const api = threeRef.current;
      if (!api) return;
      api.setSpin(!spinning);
    };

    if (webglError) {
      return (
        <section className="studio-mat flex flex-1 flex-col items-center justify-center p-8 text-center">
          <Rotate3d className="mb-3 h-10 w-10 text-slate-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            3D preview unavailable
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            WebGL is disabled or unsupported in this browser. You can still edit and export 2D
            mockups and layered PSD files.
          </p>
        </section>
      );
    }

    return (
      <section className="relative flex min-h-[calc(100dvh-105px)] flex-1 overflow-hidden lg:min-h-0">
        {/* Isolated full-bleed WebGL container */}
        <div ref={mountRef} className="relative h-full min-h-[calc(100dvh-105px)] w-full overflow-hidden lg:min-h-0" />

        {/* Quiet top-left instruction hint & compact zoom controls */}
        <div className="absolute left-3 right-3 top-3 z-10 flex items-center justify-between gap-2 sm:left-4 sm:right-4 sm:top-4">
          <div className="pointer-events-none truncate rounded-lg bg-white/92 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs sm:px-3 dark:bg-[#171c28]/92 dark:text-slate-200">
            {isPanning ? (
              'Moving view'
            ) : (
              <>
                Drag to rotate
                <span className="hidden sm:inline"> · Double-click &amp; drag to move</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-xs dark:border-slate-700 dark:bg-[#171c28]/95">
            <button
              type="button"
              disabled={zoom <= 0.55}
              onClick={() => threeRef.current?.applyZoom(zoom - 0.25)}
              aria-label="Zoom out 3D view"
              title="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[42px] text-center font-mono text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              disabled={zoom >= 2.8}
              onClick={() => threeRef.current?.applyZoom(zoom + 0.25)}
              aria-label="Zoom in 3D view"
              title="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            {(Math.abs(zoom - 1) > 0.02 || isPanned) && (
              <button
                type="button"
                onClick={() => threeRef.current?.resetView()}
                aria-label="Reset 3D view"
                title="Reset zoom and position"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Collapsible bottom control dock (solid/rgba surface — no backdrop-blur over WebGL) */}
        <div
          className="inset-x-3 absolute bottom-3 z-20 mx-auto flex max-w-[860px] flex-col items-center transition-transform duration-200 sm:inset-x-4 sm:bottom-5"
          style={{
            transform: dockCollapsed ? 'translateY(calc(100% - 34px))' : 'translateY(0)',
          }}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="mb-1 inline-flex h-7 items-center gap-1 rounded-t-lg border border-b-0 border-slate-200 bg-white/95 px-3 text-xs font-medium text-slate-600 shadow-xs hover:text-slate-900 dark:border-slate-700 dark:bg-[#171c28]/95 dark:text-slate-300 dark:hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide controls</span>
              </>
            )}
          </button>

          <div className="w-full rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-lg sm:p-3 dark:border-slate-700 dark:bg-[#171c28]/95">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
              {/* Spin & View Presets (horizontally scrollable on narrow phones) */}
              <div className="studio-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0">
                <button
                  type="button"
                  onClick={toggleSpin}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors sm:h-8 ${
                    spinning
                      ? 'bg-[#2743d6] text-white dark:bg-[#5c78ff]'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900'
                  }`}
                >
                  {spinning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{spinning ? 'Stop' : 'Spin 360'}</span>
                </button>

                <div className="mx-0.5 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

                {[
                  { label: 'Front', yaw: 0, pitch: 0 },
                  { label: '3/4', yaw: 335, pitch: 0 },
                  { label: 'Side', yaw: 90, pitch: 0 },
                  { label: 'Back', yaw: 180, pitch: 0 },
                  { label: 'Top', yaw: angleDeg, pitch: 90 },
                  { label: 'Bottom', yaw: angleDeg, pitch: -90 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => goToPreset(preset.yaw, preset.pitch)}
                    className="h-9 shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 sm:h-8 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Studio Backdrop Swatches */}
              <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end lg:gap-1.5">
                <span className="text-xs text-slate-500 lg:mr-0.5 dark:text-slate-400">
                  Backdrop
                </span>
                <div className="flex items-center gap-1.5">
                  {BACKDROP_SWATCHES_3D.map((swatch) => {
                    const isActive = backdrop.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => onBackdropChange(swatch.hex)}
                        title={swatch.name}
                        aria-label={`Set 3D backdrop to ${swatch.name}`}
                        className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 sm:h-6 sm:w-6 ${
                          isActive
                            ? 'border-[#2743d6] ring-2 ring-[#2743d6]/40 dark:border-[#7d96ff]'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                  <ColorPickerField
                    value={backdrop}
                    onChange={onBackdropChange}
                    size="xs"
                    ariaLabel="Custom 3D backdrop color"
                  />
                </div>
              </div>
            </div>

            {/* Angle & Tilt sliders */}
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-2.5 sm:mt-3 sm:grid-cols-2 sm:gap-3 dark:border-slate-800">
              <label className="flex items-center gap-3 text-xs">
                <span className="w-10 shrink-0 text-slate-600 dark:text-slate-400">Angle</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={angleDeg}
                  onChange={(e) => handleAngleSlider(Number(e.target.value))}
                  className="studio-slider"
                />
                <span className="w-10 shrink-0 text-right font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {angleDeg}°
                </span>
              </label>

              <label className="flex items-center gap-3 text-xs">
                <span className="w-10 shrink-0 text-slate-600 dark:text-slate-400">Tilt</span>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={tiltDeg}
                  onChange={(e) => handleTiltSlider(Number(e.target.value))}
                  className="studio-slider"
                />
                <span className="w-10 shrink-0 text-right font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {tiltDeg}°
                </span>
              </label>
            </div>
          </div>
        </div>
      </section>
    );
  }
);
