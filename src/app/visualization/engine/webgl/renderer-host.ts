import * as THREE from 'three';

/**
 * Neutral tone mapping keeps rendered status hues within ± 6° of their tokens; ACES filmic shifted
 * the healthy green by up to 23° (M6.1 spike, THREEJS §6 adoption rule, D-M6.1-03).
 */
export const TONE_MAPPING = THREE.NeutralToneMapping;

/**
 * The single `WebGLRenderer` for both visualization modes (THREEJS §2, VA-3D12): Neutral tone
 * mapping, exposure 1.0, sRGB output, PCF soft shadows rendered on demand, adaptive pixel ratio,
 * resize and context-loss handling.
 */
export class RendererHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  width = 1;
  height = 1;

  private readonly onLost = (event: Event) => {
    event.preventDefault();
    this.handlers.lost();
  };
  private readonly onRestored = () => this.handlers.restored();

  constructor(
    host: HTMLElement,
    private readonly handlers: { lost: () => void; restored: () => void },
  ) {
    this.canvas = host.ownerDocument.createElement('canvas');
    this.canvas.className = 'omc-scene-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.dataset['testid'] = 'scene-canvas';
    host.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Tone mapping is applied once, by the OutputPass at the end of the HDR chain.
    this.renderer.toneMapping = TONE_MAPPING;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;

    this.canvas.addEventListener('webglcontextlost', this.onLost);
    this.canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  /** Resizes to the host box; returns true when the size or pixel ratio changed. */
  resize(width: number, height: number, pixelRatio: number): boolean {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (w === this.width && h === this.height && pixelRatio === this.pixelRatio) return false;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h, true);
    return true;
  }

  setShadows(enabled: boolean): void {
    this.renderer.shadowMap.enabled = enabled;
    this.renderer.shadowMap.needsUpdate = enabled;
  }

  invalidateShadows(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
