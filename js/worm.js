// Wurm-Sprite: Rendern + Geometrie (Knoten = Aufhängepunkt, untere Spitze = Fangziel).
// Alle Laengen werden mit Uebergabe von H (Viewport-Hoehe in px) berechnet.
import { CONFIG } from './config.js';

const SPRITE_ASPECT = 0.5956; // assets/wurm.png: 897 x 1506

let img = null;

export async function loadWormImage() {
  if (img) return img;
  img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('wurm.png konnte nicht geladen werden'));
    image.src = 'assets/wurm.png';
  });
  return img;
}

// Sprite-Masse in px fuer Viewport-Hoehe H.
function geom(H) {
  const { lenFrac, knot, tip } = CONFIG.worm;
  const hPx = lenFrac * H;          // Sprite-Hoehe in px
  const wPx = hPx * SPRITE_ASPECT;  // Sprite-Breite in px
  return {
    hPx, wPx,
    knotOff: { x: (knot.x - 0.5) * wPx, y: (knot.y - 0.5) * hPx },
    tipOff:  { x: (tip.x  - 0.5) * wPx, y: (tip.y  - 0.5) * hPx },
  };
}

/**
 * Wurm an einem Pivot zeichnen: Der Knoten sitzt genau auf pivot {x,y},
 * das Sprite ist um spriteAngle [rad] rotiert, optional mit Alpha/Scale.
 */
export function drawWorm(ctx, image, pivot, spriteAngle, H, { alpha = 1, scale = 1 } = {}) {
  if (!image || alpha <= 0.01) return;
  const g = geom(H);
  // Ankerpoint: DER KNOTEN sitzt auf dem Pivot. Dafür wird die Sprite-
  // Eckposition gebraucht (Bruchteile x Gesamtmass), nicht der mittebezogen
  // Vector aus geom() – der ist nur fuer wormTip (Differenz) richtig.
  const kx = CONFIG.worm.knot.x * g.wPx;
  const ky = CONFIG.worm.knot.y * g.hPx;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(spriteAngle);
  ctx.scale(scale, scale);
  ctx.drawImage(image, -kx, -ky, g.wPx, g.hPx);
  ctx.restore();
}

// Weltposition (px) der unteren Wurm-Spitze bei gegebenem Pivot + Winkel.
// Wichtig: Vektoren sind RELATIV zum Knoten (Pivot), nicht zur Sprite-Mitte.
export function wormTip(pivot, spriteAngle, H) {
  const g = geom(H);
  const dx = g.tipOff.x - g.knotOff.x;
  const dy = g.tipOff.y - g.knotOff.y;
  const c = Math.cos(spriteAngle);
  const s = Math.sin(spriteAngle);
  return {
    x: pivot.x + dx * c - dy * s,
    y: pivot.y + dx * s + dy * c,
  };
}