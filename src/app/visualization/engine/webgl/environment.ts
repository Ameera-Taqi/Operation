import * as THREE from 'three';

import { CAMERA_DISTANCE } from '../config/camera-presets';
import { viewDirection, type ContentBounds } from '../framing';
import { DisposalRegistry } from './disposal';

/** Environment and lighting values (THREEJS §6, §7). */
export const ENVIRONMENT = {
  background: { centre: '#0d2b46', edge: '#02070f' },
  fog: { color: '#040d18', near: CAMERA_DISTANCE + 6, far: CAMERA_DISTANCE + 34 },
  floor: { size: 60, color: '#06111e', roughness: 0.85, metalness: 0.2 },
  grid: {
    color: '#4096d2',
    minor: 0.5,
    major: 2.5,
    minorAlpha: 0.03,
    majorAlpha: 0.085,
    fadeStart: 9,
    fadeEnd: 22,
    /**
     * Localized illumination around the assets (Design 02): grid strength far from every asset,
     * next to one, and the reach as a multiple of the asset radius.
     */
    spots: { far: 0.4, near: 1.9, reach: 2.4, tint: 0.03, max: 12 },
  },
  key: { color: '#f2f7ff', intensity: 2.6, azimuthDeg: -35, elevationDeg: 55, mapSize: 2048 },
  fill: { color: '#27c5ff', intensity: 0.55, azimuthDeg: 145, elevationDeg: 35 },
  rim: { color: '#6fc8ff', intensity: 1.1, azimuthDeg: 180, elevationDeg: 25 },
  hemisphere: { sky: '#8eb6d8', ground: '#050c16', intensity: 0.6 },
  spot: { color: '#087fd8', intensity: 1.6, height: 9, angle: 0.42, penumbra: 0.85 },
} as const;

const LIGHT_DISTANCE = 24;

/**
 * Procedural studio environment for PBR reflections (THREEJS §7): dark room, three soft emissive
 * panels (cool top, cyan side, warm-neutral back). Generated once; no downloaded HDRI.
 */
function studioScene(registry: DisposalRegistry): THREE.Scene {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(20, 12, 20)),
    registry.trackMaterial(new THREE.MeshBasicMaterial({ color: 0x03070d, side: THREE.BackSide })),
  );
  room.position.y = 4;
  scene.add(room);
  const panel = (
    color: string,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(
      registry.track(new THREE.PlaneGeometry(w, h)),
      registry.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(color).multiplyScalar(intensity),
          side: THREE.DoubleSide,
        }),
      ),
    );
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    scene.add(mesh);
  };
  panel('#dce9ff', 3.2, 10, 6, [0, 9.8, 0], [Math.PI / 2, 0, 0]);
  panel('#27c5ff', 1.6, 8, 5, [-9.8, 4, 0], [0, Math.PI / 2, 0]);
  panel('#ffe9d2', 1.2, 10, 4, [0, 4, -9.8], [0, 0, 0]);
  // Thin front strip: crisp edge highlights on metal facing the camera.
  panel('#f4f9ff', 2.4, 16, 0.8, [0, 5, 9.8], [0, Math.PI, 0]);
  return scene;
}

function backgroundTexture(registry: DisposalRegistry): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(256, 282, 0, 256, 282, 380);
  g.addColorStop(0, ENVIRONMENT.background.centre);
  g.addColorStop(1, ENVIRONMENT.background.edge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return registry.track(texture);
}

/** Floor: one PBR plane with the grid and radial fade drawn in its shader (THREEJS §7). */
interface FloorUniforms {
  readonly grid: { value: number };
  readonly spots: { value: THREE.Vector3[] };
  readonly spotCount: { value: number };
}

function floorMesh(registry: DisposalRegistry): { mesh: THREE.Mesh; uniforms: FloorUniforms } {
  const f = ENVIRONMENT.floor;
  const g = ENVIRONMENT.grid;
  const material = new THREE.MeshStandardMaterial({
    color: f.color,
    roughness: f.roughness,
    metalness: f.metalness,
  });
  const uniforms = {
    uGrid: { value: 1 },
    uGridColor: { value: new THREE.Color(g.color) },
    uGridSize: { value: new THREE.Vector2(g.minor, g.major) },
    uGridAlpha: { value: new THREE.Vector2(g.minorAlpha, g.majorAlpha) },
    uFade: { value: new THREE.Vector2(g.fadeStart, g.fadeEnd) },
    uFadeColor: { value: new THREE.Color(ENVIRONMENT.background.edge) },
    uSpots: { value: Array.from({ length: g.spots.max }, () => new THREE.Vector3()) },
    uSpotCount: { value: 0 },
    uSpotShape: {
      value: new THREE.Vector4(g.spots.far, g.spots.near, g.spots.reach, g.spots.tint),
    },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorPos;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvFloorPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFloorPos;
uniform float uGrid;
uniform vec3 uGridColor;
uniform vec2 uGridSize;
uniform vec2 uGridAlpha;
uniform vec2 uFade;
uniform vec3 uFadeColor;
uniform vec3 uSpots[${g.spots.max}];
uniform int uSpotCount;
uniform vec4 uSpotShape;
float omcGridLine(vec2 p, float size) {
  vec2 q = p / size;
  vec2 d = abs(fract(q - 0.5) - 0.5) / fwidth(q);
  return 1.0 - min(min(d.x, d.y), 1.0);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
float omcR = length(vFloorPos.xz);
float omcLine = max(omcGridLine(vFloorPos.xz, uGridSize.x) * uGridAlpha.x, omcGridLine(vFloorPos.xz, uGridSize.y) * uGridAlpha.y);
float omcSpot = 0.0;
for (int i = 0; i < ${g.spots.max}; i++) {
  if (i >= uSpotCount) break;
  float d = length(vFloorPos.xz - uSpots[i].xy);
  omcSpot = max(omcSpot, 1.0 - smoothstep(uSpots[i].z, uSpots[i].z * uSpotShape.z, d));
}
float omcLocal = uSpotCount > 0 ? mix(uSpotShape.x, uSpotShape.y, omcSpot) : 1.0;
gl_FragColor.rgb += uGridColor * uSpotShape.w * omcSpot * uGrid;
gl_FragColor.rgb = mix(gl_FragColor.rgb, uGridColor, min(1.0, omcLine * omcLocal) * uGrid * (1.0 - smoothstep(uFade.x * 0.6, uFade.y, omcR)));
gl_FragColor.rgb = mix(gl_FragColor.rgb, uFadeColor, smoothstep(uFade.x, uFade.y, omcR));`,
      );
  };
  material.customProgramCacheKey = () => 'omc-floor-grid';
  const mesh = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(f.size, f.size)),
    registry.trackMaterial(material),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.name = 'floor';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return {
    mesh,
    uniforms: { grid: uniforms.uGrid, spots: uniforms.uSpots, spotCount: uniforms.uSpotCount },
  };
}

const directional = (
  color: string,
  intensity: number,
  azimuthDeg: number,
  elevationDeg: number,
) => {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...viewDirection(azimuthDeg, elevationDeg)).multiplyScalar(LIGHT_DISTANCE);
  return light;
};

/**
 * Shared environment of the Infrastructure view: PMREM reflections, background gradient, fog,
 * floor grid and the five-light rig. Owns and disposes all of its resources.
 */
export class SceneEnvironment {
  readonly root = new THREE.Group();
  readonly environment: THREE.Texture;
  readonly background: THREE.Texture;
  readonly fog = new THREE.Fog(ENVIRONMENT.fog.color, ENVIRONMENT.fog.near, ENVIRONMENT.fog.far);
  private readonly key: THREE.DirectionalLight;
  private readonly floor: FloorUniforms;
  private readonly registry = new DisposalRegistry();

  constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studioRegistry = new DisposalRegistry();
    const target = pmrem.fromScene(studioScene(studioRegistry), 0.04);
    studioRegistry.disposeAll();
    pmrem.dispose();
    this.registry.track(target);
    this.environment = target.texture;
    this.background = backgroundTexture(this.registry);
    this.root.name = 'environment';

    const floor = floorMesh(this.registry);
    this.floor = floor.uniforms;
    this.root.add(floor.mesh);

    const e = ENVIRONMENT;
    this.key = directional(e.key.color, e.key.intensity, e.key.azimuthDeg, e.key.elevationDeg);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(e.key.mapSize, e.key.mapSize);
    this.key.shadow.bias = -0.0002;
    this.key.shadow.normalBias = 0.02;
    this.root.add(this.key, this.key.target);
    this.root.add(
      directional(e.fill.color, e.fill.intensity, e.fill.azimuthDeg, e.fill.elevationDeg),
    );
    this.root.add(directional(e.rim.color, e.rim.intensity, e.rim.azimuthDeg, e.rim.elevationDeg));
    this.root.add(
      new THREE.HemisphereLight(e.hemisphere.sky, e.hemisphere.ground, e.hemisphere.intensity),
    );
  }

  /** Applies background, environment and fog to a scene. */
  attach(scene: THREE.Scene): void {
    scene.background = this.background;
    scene.environment = this.environment;
    scene.fog = this.fog;
    scene.add(this.root);
  }

  setGrid(visible: boolean): void {
    this.floor.grid.value = visible ? 1 : 0;
  }

  /** Asset footprints the grid is illuminated around; an empty list lights the grid evenly. */
  setGridSpots(spots: readonly { x: number; z: number; radius: number }[]): void {
    const list = spots.slice(0, ENVIRONMENT.grid.spots.max);
    list.forEach((s, i) => this.floor.spots.value[i]!.set(s.x, s.z, s.radius));
    this.floor.spotCount.value = list.length;
  }

  /** Focal spot over an area (Data Center); `null` removes it. */
  private spot: THREE.SpotLight | null = null;
  setAccent(position: { x: number; z: number } | null): void {
    if (this.spot) {
      this.root.remove(this.spot, this.spot.target);
      this.spot.dispose();
      this.spot = null;
    }
    if (!position) return;
    const s = ENVIRONMENT.spot;
    this.spot = new THREE.SpotLight(s.color, s.intensity, 0, s.angle, s.penumbra, 0);
    this.spot.position.set(position.x, s.height, position.z);
    this.spot.target.position.set(position.x, 0, position.z);
    this.root.add(this.spot, this.spot.target);
  }

  /** Fits the key light's shadow camera to the content (THREEJS §7). */
  fitShadow(bounds: ContentBounds): void {
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const radius = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + 1;
    const e = ENVIRONMENT.key;
    this.key.position
      .set(...viewDirection(e.azimuthDeg, e.elevationDeg))
      .multiplyScalar(LIGHT_DISTANCE)
      .add(new THREE.Vector3(cx, 0, cz));
    this.key.target.position.set(cx, 0, cz);
    this.key.target.updateMatrixWorld();
    const cam = this.key.shadow.camera;
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 1;
    cam.far = LIGHT_DISTANCE * 2;
    cam.updateProjectionMatrix();
  }

  dispose(): void {
    this.setAccent(null);
    this.key.shadow.map?.dispose();
    this.key.dispose();
    this.root.removeFromParent();
    this.registry.disposeAll();
  }
}
