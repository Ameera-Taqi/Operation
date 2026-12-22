import * as THREE from 'three';

import { LINK_COLOR, PARTICLE } from '../config/scene-style';
import type { Vec3 } from '../framing';
import type { ParticleSpec } from '../layout';
import { DisposalRegistry } from './disposal';

const VERTEX = /* glsl */ `
uniform sampler2D uCurves;
uniform vec2 uCurveSize;
uniform float uTime;
uniform float uSize;
uniform float uViewportHeight;
attribute float aLink;
attribute float aPhase;
attribute float aSpeed;
attribute vec3 aColor;
varying vec3 vColor;
varying float vFade;
vec3 curvePoint(float i) {
  return texture2D(uCurves, vec2((i + 0.5) / uCurveSize.x, (aLink + 0.5) / uCurveSize.y)).xyz;
}
void main() {
  float t = fract(aPhase + uTime * aSpeed);
  float f = t * (uCurveSize.x - 1.0);
  float i0 = floor(f);
  vec3 p = mix(curvePoint(i0), curvePoint(min(i0 + 1.0, uCurveSize.x - 1.0)), f - i0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  // World size -> pixels (orthographic: projectionMatrix[1][1] = zoom / halfHeight, w = 1;
  // perspective: divided by the view depth w).
  gl_PointSize = uSize * projectionMatrix[1][1] * uViewportHeight * 0.5 / gl_Position.w;
  vColor = aColor;
  vFade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.94, 1.0, t));
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float glow = pow(1.0 - d, 2.4);
  float hot = pow(1.0 - d, 8.0);
  gl_FragColor = vec4((vColor * glow + vec3(hot) * 1.6) * vFade, glow * vFade);
}`;

/**
 * Traffic pulses (THREEJS §11): one `Points` draw for every pulse. Link curves are sampled into a
 * float `DataTexture` (samples × links) and the vertex shader interpolates each pulse from
 * `uTime`, so the CPU only advances one uniform per frame. Phases are deterministic.
 */
export class ParticleLayer {
  readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private material: THREE.ShaderMaterial | null = null;
  private readonly viewport = new THREE.Vector4();

  constructor(private readonly size: number = PARTICLE.size) {
    this.root.name = 'particles';
  }

  get count(): number {
    return (
      (this.root.children[0] as THREE.Points | undefined)?.geometry.attributes['position']!.count ??
      0
    );
  }

  build(curves: readonly (readonly Vec3[])[], specs: readonly ParticleSpec[], time: number): void {
    this.clear();
    if (!specs.length || !curves.length) return;
    const samples = curves[0]!.length;
    const data = new Float32Array(samples * curves.length * 4);
    curves.forEach((points, row) =>
      points.forEach((p, i) => data.set([p[0], p[1], p[2], 1], (row * samples + i) * 4)),
    );
    const texture = this.registry.track(
      new THREE.DataTexture(data, samples, curves.length, THREE.RGBAFormat, THREE.FloatType),
    );
    texture.needsUpdate = true;

    const n = specs.length;
    const link = new Float32Array(n);
    const phase = new Float32Array(n);
    const speed = new Float32Array(n);
    const color = new Float32Array(n * 3);
    const c = new THREE.Color();
    specs.forEach((s, i) => {
      link[i] = s.linkIndex;
      phase[i] = s.phase;
      speed[i] = s.speed;
      c.set(LINK_COLOR[s.color]).multiplyScalar(PARTICLE.intensity * (s.dim ?? 1));
      color.set([c.r, c.g, c.b], i * 3);
    });
    const geometry = this.registry.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geometry.setAttribute('aLink', new THREE.BufferAttribute(link, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));

    this.material = this.registry.trackMaterial(
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uCurves: { value: texture },
          uCurveSize: { value: new THREE.Vector2(samples, curves.length) },
          uTime: { value: time },
          uSize: { value: this.size },
          uViewportHeight: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const points = new THREE.Points(geometry, this.material);
    points.name = 'traffic-particles';
    points.frustumCulled = false;
    points.renderOrder = 3;
    points.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(this.viewport);
      this.material!.uniforms['uViewportHeight']!.value = this.viewport.w;
    };
    this.root.add(points);
  }

  /** Advances the pulses; frozen (static intensities) with reduced motion. */
  frame(time: number, reducedMotion: boolean): boolean {
    if (!this.material || reducedMotion) return false;
    this.material.uniforms['uTime']!.value = time;
    return true;
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }

  private clear(): void {
    for (const child of [...this.root.children]) this.root.remove(child);
    this.registry.disposeAll();
    this.material = null;
  }
}
