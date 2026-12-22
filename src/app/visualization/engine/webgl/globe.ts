import * as THREE from 'three';

import { GLOBE, GLOBE_TIER } from '../config/network-style';
import { hash01 } from '../layout';
import type { QualityTier } from '../quality-governor';
import { DisposalRegistry } from './disposal';

const DEG = Math.PI / 180;

/**
 * View-space normal and view direction (+Z for orthographic cameras, towards the eye for
 * perspective ones); `vFacing` is their dot product.
 */
const NORMAL_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying float vFacing;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vec3 view = projectionMatrix[3][3] == 1.0 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
  vFacing = dot(vNormal, view);
  gl_Position = projectionMatrix * mv;
}`;

const SHELL_FRAGMENT = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uRim;
uniform float uCoreAlpha;
uniform float uRimAlpha;
uniform float uRimPower;
varying vec3 vNormal;
varying float vFacing;
void main() {
  float f = pow(max(1.0 - abs(vFacing), 0.0), uRimPower);
  gl_FragColor = vec4(mix(uCore, uRim, f), uCoreAlpha + uRimAlpha * f);
}`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uEdge;
varying vec3 vNormal;
varying float vFacing;
void main() {
  // Back faces: facing runs from uEdge (globe silhouette) to 0 (outer edge of the halo).
  float t = clamp((vFacing - uEdge) / -uEdge, 0.0, 1.0);
  float inside = smoothstep(uEdge - 0.1, uEdge, vFacing);
  float glow = pow(1.0 - t, 2.2) * inside;
  gl_FragColor = vec4(uColor * glow, glow);
}`;

const FACING_LINE_VERTEX = /* glsl */ `
attribute float aAlpha;
uniform vec3 uCentre;
varying float vAlpha;
void main() {
  vec3 n = normalize(normalMatrix * (position - uCentre));
  vAlpha = aAlpha * mix(${GLOBE.graticule.backAlpha.toFixed(2)}, 1.0, smoothstep(-0.25, 0.3, n.z));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LINE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(uColor, vAlpha);
}`;

const LATTICE_VERTEX = /* glsl */ `
attribute float aPhase;
attribute float aPeriod;
attribute float aSize;
uniform vec3 uCentre;
uniform float uTime;
uniform float uPixelRatio;
uniform float uFront;
uniform float uBack;
varying float vAlpha;
void main() {
  vec3 n = normalize(normalMatrix * (position - uCentre));
  float facing = smoothstep(-0.2, 0.35, n.z);
  float twinkle = 0.72 + 0.28 * sin(6.2831853 * (uTime / aPeriod + aPhase));
  vAlpha = mix(uBack, uFront, facing) * twinkle;
  gl_PointSize = aSize * uPixelRatio * mix(0.8, 1.0, facing);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LATTICE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = vAlpha * pow(1.0 - d, 1.6);
  gl_FragColor = vec4(uColor * a, a);
}`;

const FLOOR_VERTEX = /* glsl */ `
varying vec2 vXY;
void main() {
  vXY = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
uniform float uRadius;
uniform float uTime;
uniform float uSweep;
uniform float uBase;
varying vec2 vXY;
void main() {
  float r = length(vXY) / uRadius;
  if (r > 1.0) discard;
  float rings = smoothstep(0.035, 0.0, abs(fract(r * 9.0) - 0.5) - 0.46);
  float edge = smoothstep(0.012, 0.0, abs(r - 0.985)) * 1.4;
  float angle = atan(vXY.y, vXY.x);
  float sweep = fract((angle / 6.2831853) + uTime / uSweep);
  float wedge = pow(smoothstep(0.82, 1.0, sweep), 3.0) * 0.9;
  float fade = 1.0 - smoothstep(0.55, 1.0, r);
  float centre = (1.0 - smoothstep(0.0, 0.42, r)) * 0.55;
  // Projection base: three bright rings under the globe foot.
  float base = smoothstep(0.012, 0.0, abs(r - uBase)) * 2.2
    + smoothstep(0.008, 0.0, abs(r - uBase * 0.72)) * 1.4
    + smoothstep(0.006, 0.0, abs(r - uBase * 1.22)) * 0.9;
  float a = uAlpha * ((rings * 0.6 + wedge) * fade + edge + centre + base);
  gl_FragColor = vec4(uColor * a, a);
}`;

const COLUMN_VERTEX = /* glsl */ `
varying float vY;
varying float vFacing;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vec3 view = projectionMatrix[3][3] == 1.0 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
  vFacing = abs(dot(n, view));
  vY = position.y;
  gl_Position = projectionMatrix * mv;
}`;

const COLUMN_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uHeight;
varying float vY;
varying float vFacing;
void main() {
  float h = clamp(vY / uHeight, 0.0, 1.0);
  float a = pow(1.0 - h, 1.4) * vFacing * vFacing;
  gl_FragColor = vec4(uColor * a, a);
}`;

/**
 * Decorative holographic globe (NETWORK §3): fresnel shell, back-side atmosphere, graticule,
 * Fibonacci dot lattice, orbit rings and the scanner floor. Purely decorative geometry: no
 * continents, no locations, no auto-rotation; operational nodes and arcs are drawn separately.
 * Six draws; lattice and shell density follow the quality tier.
 */
export class GlobeLayer {
  readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private readonly tierRegistry = new DisposalRegistry();
  private readonly tierRoot = new THREE.Group();
  private lattice: THREE.ShaderMaterial | null = null;
  private floor: THREE.ShaderMaterial | null = null;
  private tier: QualityTier | null = null;
  private readonly centre = new THREE.Vector3(0, GLOBE.centerY, 0);

  constructor() {
    this.root.name = 'globe';
    this.tierRoot.name = 'globe-tiered';
    this.root.add(this.tierRoot);
    this.build();
  }

  /** Rebuilds the density-dependent parts (shell segments, lattice points). */
  setTier(tier: QualityTier, pixelRatio: number): void {
    if (tier === this.tier) {
      if (this.lattice) this.lattice.uniforms['uPixelRatio']!.value = pixelRatio;
      return;
    }
    this.tier = tier;
    for (const child of [...this.tierRoot.children]) this.tierRoot.remove(child);
    this.tierRegistry.disposeAll();
    const t = GLOBE_TIER[tier];
    const r = this.tierRegistry;
    const R = GLOBE.radius;

    const shell = new THREE.Mesh(
      r.track(new THREE.SphereGeometry(R, t.shell[0], t.shell[1])),
      r.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: NORMAL_VERTEX,
          fragmentShader: SHELL_FRAGMENT,
          uniforms: {
            uCore: { value: new THREE.Color(GLOBE.shell.core) },
            uRim: {
              value: new THREE.Color(GLOBE.shell.rim).multiplyScalar(GLOBE.shell.rimIntensity),
            },
            uCoreAlpha: { value: GLOBE.shell.coreAlpha },
            uRimAlpha: { value: GLOBE.shell.rimAlpha },
            uRimPower: { value: GLOBE.shell.rimPower },
          },
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    shell.position.copy(this.centre);
    shell.name = 'globe-shell';
    shell.renderOrder = -2;

    const n = t.lattice;
    const positions = new Float32Array(n * 3);
    const phase = new Float32Array(n);
    const period = new Float32Array(n);
    const size = new Float32Array(n);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const [p0, p1] = GLOBE.lattice.twinkleS;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const ring = Math.sqrt(1 - y * y);
      const a = golden * i;
      positions.set(
        [
          Math.cos(a) * ring * R * 1.002,
          GLOBE.centerY + y * R * 1.002,
          Math.sin(a) * ring * R * 1.002,
        ],
        i * 3,
      );
      phase[i] = hash01(`p${i}`);
      period[i] = p0 + hash01(`t${i}`) * (p1 - p0);
      size[i] = GLOBE.lattice.sizePx * (hash01(`s${i}`) > 0.93 ? 1.7 : 1);
    }
    const geometry = r.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geometry.setAttribute('aPeriod', new THREE.BufferAttribute(period, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.lattice = r.trackMaterial(
      new THREE.ShaderMaterial({
        vertexShader: LATTICE_VERTEX,
        fragmentShader: LATTICE_FRAGMENT,
        uniforms: {
          uCentre: { value: this.centre },
          uTime: { value: 0 },
          uPixelRatio: { value: pixelRatio },
          uFront: { value: GLOBE.lattice.frontAlpha },
          uBack: { value: GLOBE.lattice.backAlpha },
          uColor: { value: new THREE.Color(GLOBE.lattice.color) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const lattice = new THREE.Points(geometry, this.lattice);
    lattice.name = 'globe-lattice';
    lattice.frustumCulled = false;
    lattice.renderOrder = -1;
    this.tierRoot.add(shell, lattice);
  }

  /** Lattice twinkle and floor sweep; static with reduced motion. */
  frame(time: number, reducedMotion: boolean): boolean {
    if (reducedMotion) return false;
    if (this.lattice) this.lattice.uniforms['uTime']!.value = time;
    if (this.floor) this.floor.uniforms['uTime']!.value = time;
    return true;
  }

  dispose(): void {
    for (const child of [...this.tierRoot.children]) this.tierRoot.remove(child);
    this.tierRegistry.disposeAll();
    this.registry.disposeAll();
    this.root.removeFromParent();
    this.lattice = this.floor = null;
  }

  private build(): void {
    const r = this.registry;
    const R = GLOBE.radius;
    const a = GLOBE.atmosphere;
    const atmosphere = new THREE.Mesh(
      r.track(new THREE.SphereGeometry(R * a.scale, 64, 48)),
      r.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: NORMAL_VERTEX,
          fragmentShader: ATMOSPHERE_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color(a.color).multiplyScalar(a.intensity) },
            uEdge: { value: -Math.sqrt(1 - 1 / (a.scale * a.scale)) },
          },
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    atmosphere.position.copy(this.centre);
    atmosphere.name = 'globe-atmosphere';
    atmosphere.renderOrder = -3;

    this.root.add(
      atmosphere,
      this.graticule(),
      this.orbits(),
      this.scannerFloor(),
      this.projectionColumn(),
    );
  }

  private graticule(): THREE.LineSegments {
    const g = GLOBE.graticule;
    const R = GLOBE.radius * 1.001;
    const positions: number[] = [];
    const alphas: number[] = [];
    const point = (lon: number, lat: number) => [
      R * Math.sin(lon * DEG) * Math.cos(lat * DEG),
      GLOBE.centerY + R * Math.sin(lat * DEG),
      R * Math.cos(lon * DEG) * Math.cos(lat * DEG),
    ];
    const segment = (p: number[], q: number[], alpha: number) => {
      positions.push(...p, ...q);
      alphas.push(alpha, alpha);
    };
    for (let lat = -90 + g.stepDeg; lat < 90; lat += g.stepDeg) {
      const alpha = lat === 0 ? g.axisAlpha : g.alpha;
      for (let i = 0; i < 128; i++)
        segment(point((i / 128) * 360, lat), point(((i + 1) / 128) * 360, lat), alpha);
    }
    for (let lon = 0; lon < 360; lon += g.stepDeg) {
      const alpha = lon === 0 ? g.axisAlpha : g.alpha;
      for (let i = 0; i < 64; i++)
        segment(point(lon, -90 + (i / 64) * 180), point(lon, -90 + ((i + 1) / 64) * 180), alpha);
    }
    const geometry = this.registry.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alphas, 1));
    const lines = new THREE.LineSegments(
      geometry,
      this.registry.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: FACING_LINE_VERTEX,
          fragmentShader: LINE_FRAGMENT,
          uniforms: {
            uCentre: { value: this.centre },
            uColor: { value: new THREE.Color(g.color) },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    lines.name = 'globe-graticule';
    lines.frustumCulled = false;
    return lines;
  }

  private orbits(): THREE.LineSegments {
    const positions: number[] = [];
    const alphas: number[] = [];
    const v = new THREE.Vector3();
    for (const o of GLOBE.orbits) {
      const rot = new THREE.Euler(o.tiltX * DEG, 0, o.tiltZ * DEG);
      const r = GLOBE.radius * o.scale;
      for (let i = 0; i < 192; i++) {
        for (const k of [i, i + 1]) {
          const a = (k / 192) * Math.PI * 2;
          v.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyEuler(rot);
          positions.push(v.x, v.y + GLOBE.centerY, v.z);
          alphas.push(o.alpha);
        }
      }
    }
    const geometry = this.registry.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alphas, 1));
    const lines = new THREE.LineSegments(
      geometry,
      this.registry.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: FACING_LINE_VERTEX,
          fragmentShader: LINE_FRAGMENT,
          uniforms: {
            uCentre: { value: this.centre },
            uColor: { value: new THREE.Color(GLOBE.graticule.color) },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    lines.name = 'globe-orbits';
    lines.frustumCulled = false;
    return lines;
  }

  /**
   * Light column from the projection base up into the globe (Design 03): an open cone with a
   * vertical gradient and soft edges, additive, below the bloom threshold. One draw.
   */
  private projectionColumn(): THREE.Mesh {
    const p = GLOBE.projection;
    const R = GLOBE.radius;
    const height = GLOBE.centerY;
    const geometry = this.registry.track(
      new THREE.CylinderGeometry(R * p.topRadius, R * p.baseRadius, height, 64, 1, true).translate(
        0,
        height / 2,
        0,
      ),
    );
    const column = new THREE.Mesh(
      geometry,
      this.registry.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: COLUMN_VERTEX,
          fragmentShader: COLUMN_FRAGMENT,
          uniforms: {
            uColor: { value: new THREE.Color(p.color).multiplyScalar(p.intensity) },
            uHeight: { value: height },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    column.name = 'globe-projection';
    column.renderOrder = -3;
    return column;
  }

  private scannerFloor(): THREE.Mesh {
    const f = GLOBE.floor;
    const radius = GLOBE.radius * f.radiusFactor;
    this.floor = this.registry.trackMaterial(
      new THREE.ShaderMaterial({
        vertexShader: FLOOR_VERTEX,
        fragmentShader: FLOOR_FRAGMENT,
        uniforms: {
          uColor: { value: new THREE.Color(f.color) },
          uAlpha: { value: f.alpha },
          uRadius: { value: radius },
          uTime: { value: 0 },
          uSweep: { value: f.sweepS },
          uBase: { value: GLOBE.projection.baseRadius / f.radiusFactor },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const floor = new THREE.Mesh(
      this.registry.track(new THREE.CircleGeometry(radius, 128)),
      this.floor,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.008;
    floor.name = 'globe-scanner-floor';
    floor.renderOrder = -4;
    return floor;
  }
}
