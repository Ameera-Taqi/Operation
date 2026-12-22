import * as THREE from 'three';

import type { DisposalRegistry } from './disposal';

function canvasTexture(
  registry: DisposalRegistry,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 4;
  return registry.track(texture);
}

/**
 * Plinth top face (DS-14): dark glass with a bright inner edge, a fine tick ring and faint
 * concentric guides — detail where the eye looks; white so the instance colour tints it.
 */
export function plinthFaceTexture(registry: DisposalRegistry): THREE.CanvasTexture {
  return canvasTexture(registry, 512, (ctx, s) => {
    const c = s / 2;
    const edge = ctx.createRadialGradient(c, c, c * 0.55, c, c, c);
    edge.addColorStop(0, 'rgba(255,255,255,0)');
    edge.addColorStop(0.82, 'rgba(255,255,255,0.10)');
    edge.addColorStop(0.97, 'rgba(255,255,255,0.55)');
    edge.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (const r of [0.5, 0.74]) {
      ctx.beginPath();
      ctx.arc(c, c, c * r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r0 = c * (i % 6 === 0 ? 0.85 : 0.88);
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * c * 0.91, c + Math.sin(a) * c * 0.91);
      ctx.stroke();
    }
  });
}

/** Soft radial falloff (glow pools, contact shadows), white → transparent. */
export function radialTexture(registry: DisposalRegistry, stops: readonly [number, number][]) {
  return canvasTexture(registry, 256, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Vertical gradient for the critical beacon column: bright at the base, fading upwards. */
export function beaconTexture(registry: DisposalRegistry): THREE.CanvasTexture {
  return canvasTexture(registry, 128, (ctx, s) => {
    const g = ctx.createLinearGradient(0, s, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}
