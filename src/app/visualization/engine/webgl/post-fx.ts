import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Bloom parameters (THREEJS §8): luminance-selective, only linear values above 1.0 bloom. */
export const BLOOM = { threshold: 1.0, strength: 0.45, radius: 0.4 } as const;

/**
 * Render pass that records the scene's own draw calls and triangles (VA-3D3). The on-demand
 * shadow-map pass (rebuilds and selection only) is counted separately, so the published figures
 * describe a steady-state frame.
 */
class CountingRenderPass extends RenderPass {
  sceneCalls = 0;
  sceneTriangles = 0;
  shadowCalls = 0;
  private shadowFrameCalls = 0;
  private shadowFrameTriangles = 0;
  private wrapped = false;

  private wrapShadowMap(renderer: THREE.WebGLRenderer): void {
    if (this.wrapped) return;
    this.wrapped = true;
    const shadowMap = renderer.shadowMap;
    const render = shadowMap.render.bind(shadowMap);
    shadowMap.render = (...args: Parameters<typeof render>) => {
      const calls = renderer.info.render.calls;
      const triangles = renderer.info.render.triangles;
      render(...args);
      this.shadowFrameCalls += renderer.info.render.calls - calls;
      this.shadowFrameTriangles += renderer.info.render.triangles - triangles;
    };
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    this.wrapShadowMap(renderer);
    this.shadowFrameCalls = this.shadowFrameTriangles = 0;
    const calls = renderer.info.render.calls;
    const triangles = renderer.info.render.triangles;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    if (this.shadowFrameCalls) this.shadowCalls = this.shadowFrameCalls;
    this.sceneCalls = renderer.info.render.calls - calls - this.shadowFrameCalls;
    this.sceneTriangles = renderer.info.render.triangles - triangles - this.shadowFrameTriangles;
  }
}

/**
 * HDR chain: HalfFloat target → RenderPass → UnrealBloomPass → OutputPass (tone mapping + sRGB).
 * Bloom resolution follows the quality tier; scale 0 removes the pass.
 */
export class PostFxPipeline {
  readonly composer: EffectComposer;
  private readonly renderPass: CountingRenderPass;
  private readonly bloom: UnrealBloomPass;
  private readonly output = new OutputPass();
  private bloomScale = 0.5;
  private width = 1;
  private height = 1;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: Math.min(4, renderer.capabilities.maxSamples),
    });
    this.composer = new EffectComposer(renderer, target);
    this.renderPass = new CountingRenderPass(scene, camera);
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(1, 1),
      BLOOM.strength,
      BLOOM.radius,
      BLOOM.threshold,
    );
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.output);
  }

  get sceneCalls(): number {
    return this.renderPass.sceneCalls;
  }

  get sceneTriangles(): number {
    return this.renderPass.sceneTriangles;
  }

  /** Draw calls of the last shadow-map update. */
  get shadowCalls(): number {
    return this.renderPass.shadowCalls;
  }

  setCamera(camera: THREE.Camera): void {
    this.renderPass.camera = camera;
  }

  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(width, height);
    this.applyBloomSize();
  }

  /** Fraction of the drawing buffer used for bloom (0.5 = half, 0.25 = quarter, 0 = off). */
  setBloomScale(scale: number): void {
    this.bloomScale = scale;
    this.bloom.enabled = scale > 0;
    this.applyBloomSize();
  }

  render(dt: number): void {
    this.composer.render(dt);
  }

  dispose(): void {
    this.bloom.dispose();
    this.output.dispose();
    this.renderPass.dispose();
    this.composer.dispose();
  }

  private applyBloomSize(): void {
    if (!this.bloom.enabled) return;
    // UnrealBloomPass halves the size it is given; pass twice the wanted bloom resolution.
    const pr = this.renderer.getPixelRatio();
    this.bloom.setSize(
      Math.max(2, Math.round(this.width * pr * this.bloomScale * 2)),
      Math.max(2, Math.round(this.height * pr * this.bloomScale * 2)),
    );
  }
}
