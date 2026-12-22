// M6.1 technical spike (THREEJS §8, §6, §10, §13). Read-only; uses the copied library GLBs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const W = 1920, H = 1080;
const result = { gpu: null, variants: {}, highlights: {}, toneMapping: {}, lines: {} };
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.appendChild(renderer.domElement);
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
result.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

// —— Scene equivalent to the M6.1 foundation ——
const AREAS = [
  ['data_center', 0, 0, 1.22], ['internet', 0, -4.7], ['firewall', -3.1, -3.1], ['ids_ips', 3.1, -3.1],
  ['vpn', 6.3, -2.3], ['core_systems', -6.3, -0.4], ['corporate_network', 6.3, 0.5], ['databases', -4.3, 2.7],
  ['branches', 4.7, 3.0], ['applications', -1.6, 4.0], ['user_services', 1.9, 4.0],
];
const EMISSIVE = { OMC_PlatformEdge: 1.1, OMC_PlatformEdgeSoft: 0.1, OMC_AccentSoft: 0.45, OMC_CyanEmit: 0.9, OMC_BlueEmit: 0.9, OMC_RedEmit: 0.9, OMC_MortarRed: 0.3, OMC_Screen: 0.5, OMC_ScreenUI: 0.9, OMC_ScreenUI2: 0.9, OMC_Window: 0.3, OMC_WindowLit: 0.65, OMC_CloudGlass: 0.2, OMC_CloudCore: 0.7 };
const scene = new THREE.Scene();
scene.background = new THREE.Color('#02070f');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#06111e', roughness: 0.85, metalness: 0.2 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const key = new THREE.DirectionalLight('#f2f7ff', 1.6);
key.position.set(-0.47 * 24, 0.82 * 24, 0.33 * 24);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 48 });
key.shadow.camera.updateProjectionMatrix();
scene.add(key, new THREE.DirectionalLight('#27c5ff', 0.3), new THREE.DirectionalLight('#6fc8ff', 0.6));
scene.add(new THREE.HemisphereLight('#8eb6d8', '#050c16', 0.35));

const loader = new GLTFLoader();
const emissiveMeshes = [];
await Promise.all(
  AREAS.map(async ([id, x, z, s = 1.04]) => {
    const gltf = await loader.loadAsync(`/models/${id}_v01.glb`);
    const root = gltf.scene;
    root.scale.setScalar(s * 1.16);
    root.position.set(x, 0, z);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      if (m.emissive && m.emissive.getHex() !== 0) {
        m.emissiveIntensity = m.name.startsWith('OMC_LED_') ? 1.6 : EMISSIVE[m.name] ?? Math.min(1, m.emissiveIntensity * 0.32);
        emissiveMeshes.push(o);
      }
      if ('envMapIntensity' in m) m.envMapIntensity = 0.3;
      if (m.transparent) m.depthWrite = false;
    });
    scene.add(root);
  }),
);
renderer.shadowMap.needsUpdate = true;

const camera = new THREE.OrthographicCamera(-6.4 * W / H, 6.4 * W / H, 6.4, -6.4, 0.1, 120);
camera.position.set(0, 0.6 + Math.sin(35 * Math.PI / 180) * 40, Math.cos(35 * Math.PI / 180) * 40);
camera.lookAt(0, 0.6, 0);

// —— Timing helpers: readPixels forces the GPU to finish each frame ——
const px = new Uint8Array(4);
function time(label, renderFrame, frames = 90) {
  for (let i = 0; i < 10; i++) renderFrame();
  const samples = [];
  for (let i = 0; i < frames; i++) {
    const t0 = performance.now();
    renderFrame();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  renderer.info.reset();
  renderFrame();
  result.variants[label] = {
    meanMs: +(samples.reduce((a, b) => a + b, 0) / frames).toFixed(2),
    p95Ms: +samples[Math.floor(frames * 0.95)].toFixed(2),
    drawCalls: renderer.info.render.calls,
  };
}
renderer.info.autoReset = false;

function hdrTarget() {
  return new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
}
function composer(bloomScale) {
  const c = new EffectComposer(renderer, hdrTarget());
  c.addPass(new RenderPass(scene, camera));
  if (bloomScale) {
    const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.45, 0.4, 1.0);
    bloom.setSize(W * bloomScale * 2, H * bloomScale * 2);
    c.addPass(bloom);
  }
  c.addPass(new OutputPass());
  return c;
}

// A: direct render (tone mapping in the material shaders, no HDR chain)
time('A-direct-no-post', () => { renderer.info.reset(); renderer.render(scene, camera); });
// B: HDR chain without bloom
const cB = composer(0);
time('B-hdr-no-bloom', () => { renderer.info.reset(); cB.render(); });
// C: luminance-selective bloom, half resolution (THREEJS §8 plan)
const cC = composer(0.5);
time('C-luminance-bloom-half', () => { renderer.info.reset(); cC.render(); });
// D: luminance-selective bloom, quarter resolution (Low tier)
const cD = composer(0.25);
time('D-luminance-bloom-quarter', () => { renderer.info.reset(); cD.render(); });

// E: legacy layer bloom — darken every non-emissive material, render bloom, restore, composite
const dark = new THREE.MeshBasicMaterial({ color: 0x000000 });
const saved = new Map();
const bloomComposer = new EffectComposer(renderer, hdrTarget());
bloomComposer.renderToScreen = false;
bloomComposer.addPass(new RenderPass(scene, camera));
const layerBloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.45, 0.4, 0);
bloomComposer.addPass(layerBloom);
const mix = new ShaderPass(
  new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComposer.renderTarget2.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv; void main(){ gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv); }',
  }),
  'baseTexture',
);
const finalComposer = new EffectComposer(renderer, hdrTarget());
finalComposer.addPass(new RenderPass(scene, camera));
finalComposer.addPass(mix);
finalComposer.addPass(new OutputPass());
const emissiveSet = new Set(emissiveMeshes);
time('E-layer-bloom-legacy', () => {
  renderer.info.reset();
  scene.traverse((o) => { if (o.isMesh && !emissiveSet.has(o)) { saved.set(o, o.material); o.material = dark; } });
  const bg = scene.background; scene.background = null;
  bloomComposer.render();
  scene.background = bg;
  for (const [o, m] of saved) o.material = m;
  saved.clear();
  finalComposer.render();
});

// —— Do non-emissive surfaces exceed the bloom threshold? (HDR read-back) ——
function brightFraction() {
  const rt = new THREE.WebGLRenderTarget(W / 4, H / 4, { type: THREE.FloatType });
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  const buf = new Float32Array((W / 4) * (H / 4) * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W / 4, H / 4, buf);
  renderer.setRenderTarget(null);
  rt.dispose();
  let bright = 0;
  for (let i = 0; i < buf.length; i += 4) {
    const l = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
    if (l > 1.0) bright++;
  }
  return +((bright / (buf.length / 4)) * 100).toFixed(3);
}
result.highlights.allSurfacesAboveThresholdPct = brightFraction();
const savedEmissive = emissiveMeshes.map((m) => [m, m.material.emissiveIntensity]);
for (const [m] of savedEmissive) m.material.emissiveIntensity = 0;
result.highlights.nonEmissiveAboveThresholdPct = brightFraction();
for (const [m, v] of savedEmissive) m.material.emissiveIntensity = v;

// —— Fat lines (Line2) cost on top of plan C ——
function addLines(count) {
  const group = new THREE.Group();
  const mat = new LineMaterial({ color: 0x27c5ff, linewidth: 3, resolution: new THREE.Vector2(W, H) });
  for (let i = 0; i < count; i++) {
    const a = AREAS[i % AREAS.length], b = AREAS[(i * 7 + 3) % AREAS.length];
    const g = new LineGeometry();
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      pts.push(a[1] + (b[1] - a[1]) * t, 0.15 + Math.sin(t * Math.PI) * 0.6, a[2] + (b[2] - a[2]) * t);
    }
    g.setPositions(pts);
    group.add(new Line2(g, mat));
  }
  scene.add(group);
  return group;
}
for (const n of [24, 120]) {
  const g = addLines(n);
  time(`C+lines-${n}`, () => { renderer.info.reset(); cC.render(); });
  result.lines[n] = result.variants[`C+lines-${n}`];
  scene.remove(g);
}

// —— Tone mapping hue accuracy for status colours (±6° target) ——
const STATUS = { healthy: '#35db65', warning: '#ffad32', critical: '#ff414d', unavailable: '#6d8096', accent: '#27c5ff' };
const hue = (r, g, b) => {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const hexHue = (hex) => hue(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));
const tmScene = new THREE.Scene();
tmScene.background = new THREE.Color(0);
const tmCam = new THREE.OrthographicCamera(0, 5, 3, 0, -1, 1);
const quads = {};
Object.entries(STATUS).forEach(([name, hex], i) => {
  for (const [row, k] of [[0, 1], [1, 1.6], [2, 3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }));
    m.position.set(i + 0.5, row + 0.5, 0);
    tmScene.add(m);
    quads[`${name}@${k}`] = [i, row];
  }
});
for (const [label, mode] of [['ACES', THREE.ACESFilmicToneMapping], ['Neutral', THREE.NeutralToneMapping], ['AgX', THREE.AgXToneMapping]]) {
  renderer.toneMapping = mode;
  renderer.setSize(500, 300);
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(500, 300, { type: THREE.HalfFloatType }));
  c.addPass(new RenderPass(tmScene, tmCam));
  c.addPass(new OutputPass());
  c.render();
  const out = {};
  let worst = 0;
  for (const [keyName, [col, row]] of Object.entries(quads)) {
    const p = new Uint8Array(4);
    gl.readPixels(col * 100 + 50, row * 100 + 50, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
    const name = keyName.split('@')[0];
    let dh = Math.abs(hue(p[0], p[1], p[2]) - hexHue(STATUS[name]));
    dh = Math.min(dh, 360 - dh);
    if (name !== 'unavailable') worst = Math.max(worst, dh);
    out[keyName] = { rgb: `#${[...p.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('')}`, dHue: +dh.toFixed(1) };
  }
  result.toneMapping[label] = { worstChromaticDeltaHue: +worst.toFixed(1), samples: out };
  c.dispose();
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
window.__spike = result;
