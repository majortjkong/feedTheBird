// Gezeichneter Vogel (Bügelmeisen-Look) + Ast – reine Canvas-Vektorgrafik.
// Lokales Koordinatensystem: Ursprung = Fussposition auf dem Ast, +x rechts, +y unten,
// Vogel schaut nach links (wie im Foto). Alle Massen in "Vogel-Pixeln",
// werden vom Aufrufer via translate()+scale() platziert.

export const HEAD_C = [-14, -68]; // Kopfzentrum in Vogel-Raum
const HEAD_R = 16;

// Schnabelspitze im Kopf-Raum (geschlossen); haengt von beakOpen ab.
function billTipHeadSpace(beakOpen) {
  return [-28 - beakOpen * 1.5, 4 + beakOpen * 4];
}

/** Schnabelspitze in Vogel-Raum (ohne Platzierung). */
export function beakTipLocal(pose = {}) {
  const open = pose.beakOpen || 0;
  const rot = pose.headRot || 0;
  const [tx, ty] = billTipHeadSpace(open);
  const c = Math.cos(rot), s = Math.sin(rot);
  return [HEAD_C[0] + tx * c - ty * s, HEAD_C[1] + tx * s + ty * c];
}

/** Schnabelspitze in Bildschirm-Px. origin = Fusspunkt, bs = Vogel-Skalierung. */
export function beakTipWorld(origin, bs, pose = {}) {
  const [lx, ly] = beakTipLocal(pose);
  return { x: origin.x + lx * bs, y: origin.y + ly * bs };
}

// ------------------------------------------------------------------- Ast -----

function cubicPts(p0, c1, c2, p1, n) {
  const a = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    a.push({
      x: u*u*u*p0.x + 3*u*u*t*c1.x + 3*u*t*t*c2.x + t*t*t*p1.x,
      y: u*u*u*p0.y + 3*u*u*t*c1.y + 3*u*t*t*c2.y + t*t*t*p1.y,
    });
  }
  return a;
}

/**
 * Ast als laengsbewustes Band uber einer Achsen-Kurve (keine Eck-Polygone,
 * dadurch keineue Kreuzeffekte). Die Oberkante wird am Fusspunkt automatic
 * auf feetY+2 ausgerichtet, damit der Vogel truly draufsitzt.
 */
export function drawBranch(ctx, W, H, feetX, feetY) {
  const s = H / 844; // Massstab relativ zur referenzierten Handyhoehe
  const N = 42;

  // --- Achse + Halbbreiten aufbauen
  const A0 = { x: feetX - 0.16 * W, y: feetY + 0.06 * H };       // Spitzenmitte
  const A1 = { x: W * 1.07, y: H * 0.97 };                        //Ausserhalb rechts-unten
  const C1 = { x: A0.x + 0.34 * W, y: A0.y - 0.015 * H };
  const C2 = { x: A1.x - 0.30 * W, y: A1.y - 0.10 * H };
  const axis = cubicPts(A0, C1, C2, A1, N);
  const half = t => s * (13 + 44 * Math.pow(t, 1.25));            // 13px -> 57px

  // Oberkante am Fuss ausrichten: vertikale Verschiebung ueber alle Punkte
  let footIdx = 0, bestDx = 1e9;
  axis.forEach((p, i) => {
    const dx = Math.abs(p.x - feetX);
    if (dx < bestDx) { bestDx = dx; footIdx = i; }
  });
  const dyShift = (feetY + 2) - (axis[footIdx].y - half(footIdx / N));
  for (const p of axis) p.y += dyShift;

  // Normale je Punkt (senkrecht zur lokalen Richtung)
  const pts = axis.map((p, i) => {
    const a = axis[Math.max(0, i - 1)], b = axis[Math.min(N, i + 1)];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const m = Math.hypot(nx, ny) || 1;
    return { x: p.x, y: p.y, nx: nx / m, ny: ny / m, t: i / N };
  });
  const edge = (f) => pts.map(p => ({
    x: p.x + p.nx * f * half(p.t), y: p.y + p.ny * f * half(p.t),
  }));
  const topE = edge(1), botE = edge(-1);

  ctx.save();

  // Flaeche
  ctx.beginPath();
  ctx.moveTo(topE[0].x, topE[0].y);
  for (const p of topE.slice(1)) ctx.lineTo(p.x, p.y);
  for (let i = botE.length - 1; i >= 0; i--) ctx.lineTo(botE[i].x, botE[i].y);
  ctx.closePath();
  const grad = ctx.createLinearGradient(A0.x, A0.y, A1.x, A1.y);
  grad.addColorStop(0, '#7d5f42');
  grad.addColorStop(1, '#43301f');
  ctx.fillStyle = grad;
  ctx.fill();

  // Rinde: parallele Laengslinien mit leichtem Wellgang
  for (const [f, wdt, al] of [[-0.5, 1.8, 0.38], [-0.1, 2.4, 0.45], [0.3, 1.6, 0.32], [0.65, 1.4, 0.25]]) {
    ctx.strokeStyle = `rgba(48,32,19,${al})`;
    ctx.lineWidth = wdt * s;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const wob = Math.sin(p.t * 22 + f * 9) * 1.6 * s;
      const x = p.x + p.nx * (f * half(p.t) + wob);
      const y = p.y + p.ny * (f * half(p.t) + wob);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  // Astloch auf der Achse
  {
    const p = pts[Math.round(0.62 * N)];
    const ang = Math.atan2(A1.y - A0.y, A1.x - A0.x);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4 * s, 8 * s, 4.5 * s, ang, 0, Math.PI * 2);
    ctx.fillStyle = '#33241687';
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,184,142,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Lichtkante oben / Schatten unten ( folgt der echten Kurve)
  ctx.beginPath();
  topE.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = 'rgba(228,198,152,0.26)';
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  ctx.beginPath();
  botE.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = 'rgba(20,13,7,0.4)';
  ctx.lineWidth = 3.5 * s;
  ctx.stroke();

  // Angebrochene Holzfasern an der Splitzenspitze
  const tipP = pts[0];
  ctx.strokeStyle = 'rgba(198,162,118,0.55)';
  ctx.lineWidth = 1.3 * s;
  for (const [dx, dyy] of [[16, -4], [22, 2], [13, 8], [25, 10]]) {
    ctx.beginPath();
    ctx.moveTo(tipP.x + 2 * s, tipP.y - 2 * s);
    ctx.lineTo(tipP.x + dx * s, tipP.y + (dyy + 2) * s);
    ctx.stroke();
  }
  ctx.restore();
}

// ----------------------------------------------------------------- Vogel -----

function polar(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }

function drawCrest(ctx) {
  // Drei nach hinten gekraemmte Kampffedern – lang und markant wie am Original
  const spikes = [
    { base: 1.50 * Math.PI, len: 22 },
    { base: 1.62 * Math.PI, len: 27 },
    { base: 1.74 * Math.PI, len: 18 },
  ];
  for (const sp of spikes) {
    const [bx, by] = polar(HEAD_R - 2, sp.base);
    const tipX = bx + sp.len * 0.30, tipY = by - sp.len;
    ctx.beginPath();
    ctx.moveTo(bx - 3.2, by + 1);
    ctx.quadraticCurveTo(bx + 0.5, by - sp.len * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(bx + 3.4, by - sp.len * 0.38, bx + 3.2, by + 1);
    ctx.closePath();
    ctx.fillStyle = '#a2b2c2';
    ctx.fill();
    // helle Innensaum-Feder
    ctx.beginPath();
    ctx.moveTo(bx - 1.0, by);
    ctx.quadraticCurveTo(bx + 1.6, by - sp.len * 0.5, tipX, tipY);
    ctx.strokeStyle = 'rgba(209,220,229,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawBeak(ctx, pose) {
  const open = pose.beakOpen || 0;
  const hx = -12, hy = 2; // Scharnier im Kopf-Raum

  // Mundinneres bei geoeffnetem Schnabel
  if (open > 0.04) {
    const dvx = -11.5, dvy = 3.5;
    const d = -open * 0.55;
    const c = Math.cos(d), s = Math.sin(d);
    const tipO = [hx + dvx * c - dvy * s, hy + dvx * s + dvy * c];
    ctx.beginPath();
    ctx.moveTo(hx, hy - 1);
    ctx.lineTo(-22, 3 + open * 1.5);
    ctx.lineTo(tipO[0], tipO[1]);
    ctx.closePath();
    ctx.fillStyle = `rgba(69,34,42,${Math.min(1, open * 1.6)})`;
    ctx.fill();
  }

  // Unterkiefer (rotiert nach unten beim Oeffnen)
  {
    const dvx = -14.5, dvy = 3.5;
    const d = -open * 0.55;
    const c = Math.cos(d), s = Math.sin(d);
    const tipO = [hx + dvx * c - dvy * s, hy + dvx * s + dvy * c];
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tipO[0], tipO[1]);
    ctx.lineTo(hx + 0.5, hy + 4);
    ctx.closePath();
    ctx.fillStyle = '#24272d';
    ctx.fill();
  }

  // Oberkiefer (etwas heller als die Gesichtsmaske -> gute Lesbarkeit)
  ctx.beginPath();
  ctx.moveTo(hx, hy - 3.5);
  ctx.quadraticCurveTo(hx - 9, hy - 3, -28, 3.5);
  ctx.lineTo(-27, 5.2);
  ctx.quadraticCurveTo(hx - 6, hy + 1.5, hx, hy - 0.5);
  ctx.closePath();
  ctx.fillStyle = '#2b2f35';
  ctx.fill();
}

function drawEye(ctx, pose) {
  const ex = (pose.pupilX || 0) * 0.8, ey = (pose.pupilY || 0) * 0.8;
  const cx = 2 + ex, cy = -2.5 + ey;
  const blink = pose.blink || 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, Math.max(0.08, 1 - blink));
  ctx.beginPath();
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
  ctx.fillStyle = '#15171b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-1.4, -1.6, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();
}

function drawHead(ctx, pose) {
  ctx.save();
  ctx.translate(HEAD_C[0], HEAD_C[1]);
  ctx.rotate(pose.headRot || 0);

  // Kopfbasis
  ctx.beginPath();
  ctx.arc(0, 0, HEAD_R, 0, Math.PI * 2);
  ctx.fillStyle = '#a6b6c6';
  ctx.fill();

  // weisse Wange / Gesicht
  ctx.beginPath();
  ctx.ellipse(-5, 4, 10, 8.5, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#f3efe6';
  ctx.fill();

  // schwarze Stirn-/Schnabelmaske (Frontal-Bereich)
  ctx.beginPath();
  ctx.arc(0, 0, HEAD_R, 0.95 * Math.PI, 1.42 * Math.PI);
  ctx.quadraticCurveTo(-2, -2, ...polar(HEAD_R, 0.95 * Math.PI));
  ctx.closePath();
  ctx.fillStyle = '#1f2329';
  ctx.fill();

  drawCrest(ctx);
  drawEye(ctx, pose);
  drawBeak(ctx, pose);
  ctx.restore();
}

function drawWing(ctx, pose) {
  const flick = pose.wingFlick || 0;
  ctx.save();
  ctx.translate(4, -50);
  ctx.rotate(-0.5 * flick);
  ctx.translate(-4, 50);
  ctx.beginPath();
  ctx.moveTo(4, -50);
  ctx.bezierCurveTo(16, -48, 26, -40, 29, -28);
  // ausgezaehnte Spitzen unten
  ctx.lineTo(33, -16); ctx.lineTo(26, -20);
  ctx.lineTo(29, -12); ctx.lineTo(21, -17);
  ctx.lineTo(22, -10); ctx.lineTo(12, -16);
  ctx.bezierCurveTo(4, -24, 0, -38, 4, -50);
  ctx.closePath();
  ctx.fillStyle = '#5f7387';
  ctx.fill();
  // Federdetails
  ctx.strokeStyle = 'rgba(143,160,176,0.8)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(10, -42); ctx.quadraticCurveTo(20, -34, 24, -22);
  ctx.moveTo(6, -44); ctx.quadraticCurveTo(14, -36, 17, -26);
  ctx.stroke();
  // Lichtkante
  ctx.beginPath();
  ctx.moveTo(4, -50);
  ctx.bezierCurveTo(16, -48, 24, -42, 28, -30);
  ctx.strokeStyle = 'rgba(199,210,219,0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawTail(ctx) {
  ctx.beginPath();
  ctx.moveTo(14, -40);
  ctx.lineTo(70, 2);
  ctx.lineTo(73, 12);
  ctx.lineTo(20, -26);
  ctx.closePath();
  ctx.fillStyle = '#46525e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(17, -35); ctx.lineTo(69, 6);
  ctx.moveTo(19, -30); ctx.lineTo(66, 9);
  ctx.stroke();
}

function drawFeet(ctx) {
  ctx.strokeStyle = '#7e90a2';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  // linke Fuss
  ctx.beginPath();
  ctx.moveTo(-6, -13); ctx.lineTo(-7, -2);
  ctx.moveTo(-7, -2); ctx.lineTo(-12, 2);
  ctx.moveTo(-7, -2); ctx.lineTo(-7, 3.5);
  ctx.moveTo(-7, -2); ctx.lineTo(-2, 2);
  // rechter Fuss
  ctx.moveTo(6, -12); ctx.lineTo(7, -2);
  ctx.moveTo(7, -2); ctx.lineTo(3, 2);
  ctx.moveTo(7, -2); ctx.lineTo(7, 3.5);
  ctx.moveTo(7, -2); ctx.lineTo(12, 2);
  ctx.stroke();
}

function drawGulp(ctx, u) {
  // Wulst wandert von Kehle zur Brust
  const p0 = [-28, -56], p1 = [-14, -38], p2 = [-4, -20];
  const t = Math.min(1, Math.max(0, u));
  const mt = 1 - t;
  const x = mt*mt*p0[0] + 2*mt*t*p1[0] + t*t*p2[0];
  const y = mt*mt*p0[1] + 2*mt*t*p1[1] + t*t*p2[1];
  const shrink = 1 - Math.max(0, (t - 0.75) / 0.25) * 0.75;
  const r = (3.5 + 2.5 * t) * shrink;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(240,234,220,${Math.min(1, (1 - t) * 3 + 0.35)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Vogel im lokalen Masstab zeichnen (Ursprung = Fuesse).
 * pose: { beakOpen, headRot, pupilX, pupilY, blink, wingFlick, gulp (0..1|null) }
 */
export function drawBird(ctx, pose = {}) {
  // Schwanz
  drawTail(ctx);

  // Koerper
  const grad = ctx.createLinearGradient(-26, -58, 10, -8);
  grad.addColorStop(0, '#a6b6c6');
  grad.addColorStop(1, '#ece6d9');
  ctx.beginPath();
  ctx.moveTo(-20, -28);
  ctx.bezierCurveTo(-26, -44, -14, -58, 2, -58);
  ctx.bezierCurveTo(18, -58, 28, -46, 26, -32);
  ctx.bezierCurveTo(24, -18, 12, -10, -2, -10);
  ctx.bezierCurveTo(-12, -10, -16, -18, -20, -28);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Bauchfleck + warmes Flankenhauch
  ctx.beginPath();
  ctx.ellipse(-6, -24, 14, 13, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f0eadc';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(3, -20, 8, 9, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(214,190,140,0.22)';
  ctx.fill();

  // Fluessel
  drawWing(ctx, pose);

  // Kopf (mit Schnabel/Auge/Kamm)
  drawHead(ctx, pose);

  // Schluck-Wulst
  if (pose.gulp != null) drawGulp(ctx, pose.gulp);

  // Fuessse obenauf ( greifen den Ast)
  drawFeet(ctx);
}