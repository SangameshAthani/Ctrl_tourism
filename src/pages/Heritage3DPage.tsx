import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, ChevronDown, ChevronUp, Compass, Eye, RotateCcw, Sun } from 'lucide-react';
import { createProceduralTextures, type ProceduralTextureSet } from '../three/textures';
import {
  buildLandmarkScene,
  LANDMARKS,
  type BuiltLandmarkScene,
  type CameraPreset,
  type LandmarkId,
  type TimeOfDayId,
} from '../three/landmarks';

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

const LIGHTING_PRESETS: Record<
  TimeOfDayId,
  {
    label: string;
    skyHex: string;
    fogDensity: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    exposure: number;
    diyaIntensity: number;
  }
> = {
  dawn: {
    label: 'Dawn Mist',
    skyHex: '#c6d5db',
    fogDensity: 0.015,
    sunColor: '#ffe3c4',
    sunIntensity: 2.35,
    sunPos: [-16, 11, 14],
    hemiSky: '#c7ddf0',
    hemiGround: '#594e43',
    hemiIntensity: 0.9,
    exposure: 1.0,
    diyaIntensity: 1.4,
  },
  golden: {
    label: 'Golden Hour',
    skyHex: '#dfd3c0',
    fogDensity: 0.012,
    sunColor: '#ffd199',
    sunIntensity: 3.1,
    sunPos: [18, 14, 15],
    hemiSky: '#cde2f2',
    hemiGround: '#6b5947',
    hemiIntensity: 0.85,
    exposure: 1.08,
    diyaIntensity: 1.6,
  },
  twilight: {
    label: 'Twilight Lamps',
    skyHex: '#182433',
    fogDensity: 0.016,
    sunColor: '#7ea2d6',
    sunIntensity: 1.05,
    sunPos: [-14, 15, -10],
    hemiSky: '#4f6d94',
    hemiGround: '#26211c',
    hemiIntensity: 0.55,
    exposure: 1.12,
    diyaIntensity: 5.5,
  },
};

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|software|angle.*swiftshader/.test(renderer);
  } catch {
    return false;
  }
}

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export function Heritage3DPage() {
  const mountRef = useRef<HTMLDivElement>(null);

  const [activeLandmarkId, setActiveLandmarkId] = useState<LandmarkId>('hampi_chariot');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayId>('golden');
  const [activePresetId, setActivePresetId] = useState<CameraPreset['id']>('overview');
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const fogRef = useRef<THREE.FogExp2 | null>(null);
  const texturesRef = useRef<ProceduralTextureSet | null>(null);
  const builtRef = useRef<BuiltLandmarkScene | null>(null);

  const transitionActiveRef = useRef(false);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const activeLandmark = LANDMARKS.find((l) => l.id === activeLandmarkId) || LANDMARKS[0];

  // Keyboard shortcut: 'H' toggles HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initialize WebGL renderer, Scene, RoomEnvironment PMREM, Lights & Animation Loop once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_PRESETS.golden.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    const initialPreset = LIGHTING_PRESETS.golden;
    const bgColor = new THREE.Color(initialPreset.skyHex);
    scene.background = bgColor;
    const fog = new THREE.FogExp2(bgColor.getHex(), initialPreset.fogDensity);
    scene.fog = fog;
    sceneRef.current = scene;
    fogRef.current = fog;

    // RoomEnvironment PMREM always active on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 180);
    const defaultCam = LANDMARKS[0].presets[0];
    camera.position.set(...defaultCam.position);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(...defaultCam.target);
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.7;
    controls.update();
    controlsRef.current = controls;

    // Cancel camera preset transition immediately if user drags/zooms
    const onControlStart = () => {
      transitionActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Key Sun DirectionalLight + Hemisphere fill
    const sun = new THREE.DirectionalLight(initialPreset.sunColor, initialPreset.sunIntensity);
    sun.position.set(...initialPreset.sunPos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 65;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    sunLightRef.current = sun;

    const hemi = new THREE.HemisphereLight(
      initialPreset.hemiSky,
      initialPreset.hemiGround,
      initialPreset.hemiIntensity
    );
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    texturesRef.current = textures;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (tick: () => void) => {
      if (isSoftwareGl) {
        setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 32);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (transitionActiveRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 6, dt);

        if (
          camera.position.distanceTo(_desiredPos) < 0.04 &&
          controls.target.distanceTo(_desiredTarget) < 0.04
        ) {
          transitionActiveRef.current = false;
        }
      }

      // Gentle ambient motion (drifting Ghats mist / temple lamp shimmer)
      const built = builtRef.current;
      if (built?.animatedNodes.mistGroup) {
        built.animatedNodes.mistGroup.rotation.y = elapsed * 0.035;
      }
      if (built?.ambientLightTargets.length) {
        const base = LIGHTING_PRESETS[timeOfDayRef.current].diyaIntensity;
        for (const pt of built.ambientLightTargets) {
          pt.intensity = base + Math.sin(elapsed * 5.2) * 0.18;
        }
      }

      controls.autoRotate = autoRotateRef.current && !transitionActiveRef.current;
      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      if (builtRef.current) {
        scene.remove(builtRef.current.root);
        disposeObjectTree(builtRef.current.root);
        builtRef.current = null;
      }
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const timeOfDayRef = useRef(timeOfDay);
  timeOfDayRef.current = timeOfDay;

  // Swap landmark procedural group cleanly when user changes landmark
  useEffect(() => {
    const scene = sceneRef.current;
    const textures = texturesRef.current;
    if (!scene || !textures) return;

    if (builtRef.current) {
      scene.remove(builtRef.current.root);
      disposeObjectTree(builtRef.current.root);
      builtRef.current = null;
    }

    const built = buildLandmarkScene(activeLandmarkId, textures);
    scene.add(built.root);
    builtRef.current = built;

    const overview = activeLandmark.presets[0];
    _desiredPos.set(...overview.position);
    _desiredTarget.set(...overview.target);
    transitionActiveRef.current = true;
    setActivePresetId('overview');
  }, [activeLandmarkId, activeLandmark]);

  // Apply Time-of-Day lighting & sky updates
  useEffect(() => {
    const preset = LIGHTING_PRESETS[timeOfDay];
    const scene = sceneRef.current;
    const fog = fogRef.current;
    const sun = sunLightRef.current;
    const hemi = hemiLightRef.current;
    const renderer = rendererRef.current;

    if (scene && fog) {
      const c = new THREE.Color(preset.skyHex);
      scene.background = c;
      fog.color.copy(c);
      fog.density = preset.fogDensity;
    }
    if (sun) {
      sun.color.set(preset.sunColor);
      sun.intensity = preset.sunIntensity;
      sun.position.set(...preset.sunPos);
    }
    if (hemi) {
      hemi.color.set(preset.hemiSky);
      hemi.groundColor.set(preset.hemiGround);
      hemi.intensity = preset.hemiIntensity;
    }
    if (renderer) {
      renderer.toneMappingExposure = preset.exposure;
    }
  }, [timeOfDay]);

  const applyCameraPreset = (preset: CameraPreset) => {
    setActivePresetId(preset.id);
    _desiredPos.set(...preset.position);
    _desiredTarget.set(...preset.target);
    transitionActiveRef.current = true;
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0F241D] select-none">
      {/* Isolated WebGL mount node */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top-Left Minimal Navigation & Landmark Title (Solid surfaces, zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F241D] border border-white/20 rounded-lg hover:bg-[#163329] transition-colors shadow-md"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Portal
          </Link>
          <div className="px-4 py-2 bg-[#0F241D] border border-white/20 rounded-lg shadow-md">
            <p className="text-[11px] font-medium text-emerald-300">{activeLandmark.regionLabel}</p>
            <h1 className="font-editorial text-sm sm:text-base font-semibold text-white leading-tight">
              {activeLandmark.title}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          title="Toggle controls dock (H)"
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-200 bg-[#0F241D] border border-white/20 rounded-lg hover:text-white hover:bg-[#163329] shadow-md"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{dockCollapsed ? 'Show Controls (H)' : 'Hide Dock (H)'}</span>
        </button>
      </div>

      {/* Collapsible Bottom Control Dock (Solid surface, <= 15% height, zero backdrop-blur) */}
      {!dockCollapsed && (
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-10 flex justify-center">
          <div className="pointer-events-auto w-full max-w-6xl bg-[#0F241D] border border-white/20 rounded-xl px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3">
            {/* Landmark Selector */}
            <div className="flex flex-wrap items-center gap-1.5">
              {LANDMARKS.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  onClick={() => setActiveLandmarkId(lm.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                    activeLandmarkId === lm.id
                      ? 'bg-[#134E3A] text-white border-emerald-400'
                      : 'bg-[#163329] text-stone-200 border-white/10 hover:border-white/30'
                  }`}
                >
                  {lm.title.split(' ')[0]} {lm.title.split(' ')[1]}
                </button>
              ))}
            </div>

            {/* Camera Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-stone-400 mr-1 hidden md:inline-flex items-center gap-1">
                <Eye className="w-3 h-3" /> Camera:
              </span>
              {activeLandmark.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCameraPreset(preset)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    activePresetId === preset.id
                      ? 'bg-amber-700 text-white border-amber-400'
                      : 'bg-[#163329] text-stone-200 border-white/10 hover:border-white/30'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Lighting & Auto-Orbit & Book CTA */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#163329] border border-white/10 rounded-md p-0.5">
                <Sun className="w-3.5 h-3.5 text-amber-300 ml-1.5 mr-0.5 shrink-0" />
                {(['dawn', 'golden', 'twilight'] as TimeOfDayId[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => setTimeOfDay(tod)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors ${
                      timeOfDay === tod ? 'bg-white text-[#0F241D]' : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {LIGHTING_PRESETS[tod].label.split(' ')[0]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                  autoRotate
                    ? 'bg-emerald-900 text-emerald-100 border-emerald-500/60'
                    : 'bg-[#163329] text-stone-300 border-white/10'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                Orbit
              </button>

              <Link
                to={`/explore?destination=${encodeURIComponent(activeLandmark.searchQuery)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-[#0F241D] rounded-md hover:bg-stone-100 transition-colors"
              >
                <Compass className="w-3.5 h-3.5" />
                Book Stays in {activeLandmark.searchQuery}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
