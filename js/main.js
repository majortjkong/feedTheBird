// Hauptmodul: Spielschleife, Eingaben (Neigung/Tastatur), Physik-Orchestrierung,
// Fress-Zustandsmaschine und Rendering.
import { CONFIG as C } from './config.js';
import { Pendulum } from './pendulum.js';
import { loadWormImage, drawWorm, wormTip } from './worm.js';
import { drawBird, drawBranch, beakTipWorld, HEAD_C } from './bird.js';
import { initAudio, toggleMute, isMuted, sfx } from './audio.js';

const DEBUG = new URLSearchParams(location.search).has('debug');

// ---------------------------------------------------------------- Canvas -----
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const hintEl = document.getElementById('hint');
const overlayEl = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const muteBtn = document.getElementById('muteBtn');

let W = 0, H = 0, dpr = 1, effW = 0, offX = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Auf sehr breiten Screens (Desktop) ein zentriertes "Portrait-Letterbox"-Layout,
  // damit sich das Gefuehl nicht aendert.
  effW = Math.min(W, 560);
  offX = (W - effW) / 2;
}
window.addEventListener('resize', resize);
resize();

// Hintergrund-Bearbeitung per CSS-Variablen (eine Quelle der Wahrheit: config.js)
{
  const r = document.documentElement.style;
  r.setProperty('--bg-blur', C.bg.blurPx + 'px');
  r.setProperty('--bg-brightness', String(C.bg.brightness));
  r.setProperty('--bg-saturate', String(C.bg.saturate));
}

// ------------------------------------------------------------ Hil functions --
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = u => u * u * (3 - 2 * u);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const vX = frac => offX + frac * effW; // x-Bruch -> Pixel (Letterbox-bewusst)
const birdScale = () => clamp(W / C.bird.scaleRef, 0.72, 1.6);

// ------------------------------------------------------------------ Zustand --
const pend = new Pendulum();
const wormImg = await loadWormImage();

const S = {
  mode: 'menu',            // 'menu' | 'play'
  time: 0,
  feedCount: 0,
  level: 1,
  rawGamma: null,          // letzter Gamma-Wert des Gyroskops [Grad]
  keyAxis: 0,              // Tastatur-Ersatz [-1..1]
  tilt: 0,                 // geglaettete Gesamtnahme [-1..1]
  eat: null,               // Fress-Sequenz {t, pivot0, ang0, snapped, chirped, sx}
  spawnT: 99,              // Zeit seit Respawn fuer Einblend-Fade
  wobAng: 0.15, wobVel: 0, // Sekundaerfeder des Wurms
  blinkTimer: rand(2, 5),
  blinkPhase: -1,
  surgeWait: rand(C.physics.surgeGapMin, C.physics.surgeGapMax),
  surgeT: -1,
  surgeDir: 1,
  ph: Array.from({ length: 6 }, () => rand(0, Math.PI * 2)), // Phasen fuer Wind/Drift
  // Seil-Zustand: Der Greifpunkt wird zur echten Umlenkung (Knick) an der
  // Schnur. Reale Laenge konstant: d1(Aufhaengung->Knick) + d2(Knick->Wurm) = L0.
  reel: { pointerHeld: false, keyDir: 0, cx: 0, cy: 0,   // Cursor/Finger in px
          bx: 0, by: 0, bvx: 0, bvy: 0,                  // Knickpunkt (px, gefedert)
          Le: C.physics.ropeLen, Vel: 0, tickAcc: 0 },
  fps: 60,
};
// Knick startet kollinear zur Aufhaengung (= gerade基础 Pendelbahn)
S.reel.bx = offX + C.physics.anchorXFrac * effW;
S.reel.by = C.physics.anchorYFrac * H;

// ------------------------------------------------------------------ Eingaben -
window.addEventListener('deviceorientation', e => {
  if (e.gamma != null) S.rawGamma = e.gamma;
});

const keys = new Set();
function keyAxisFor(key) {
  if (key === 'ArrowLeft' || key === 'a' || key === 'A') return -1;
  if (key === 'ArrowRight' || key === 'd' || key === 'D') return 1;
  return null;
}
// Gedueckt halten + ziehen: das freie Seilende wandert mit Cursor/Finger.
// Runterziehen = einstecken (Wurm hoch), hochschieben = lassen (Wurm runter).
// Desktop-Tasten: Leertaste hebt, Pfeil-runter senkt.
const reelKeysDown = new Set();
const REEL_KEYS = { ' ': 1, 'ArrowDown': -1 };
const syncReelHeld = () => {
  S.reel.keyDir = [...reelKeysDown].pop() || 0;
};
window.addEventListener('keydown', e => {
  const k = keyAxisFor(e.key);
  if (k !== null) { keys.add(k); syncKeys(); }
  else if ((e.key === ' ' || e.key === 'Enter') && S.mode === 'menu') startGame();
  else if (REEL_KEYS[e.key] && S.mode === 'play') {
    e.preventDefault();
    reelKeysDown.add(REEL_KEYS[e.key]);
    syncReelHeld();
  }
});
window.addEventListener('keyup', e => {
  const k = keyAxisFor(e.key);
  if (k !== null) { keys.delete(k); syncKeys(); }
  else if (REEL_KEYS[e.key]) { reelKeysDown.delete(REEL_KEYS[e.key]); syncReelHeld(); }
});
window.addEventListener('blur', () => {
  keys.clear(); syncKeys();
  reelKeysDown.clear(); syncReelHeld();
  S.reel.pointerHeld = false;
});
function syncKeys() { S.keyAxis = [...keys].pop() || 0; }

document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());

// Seil halten: Press merkt sich Cursor-/Fingerposition; der KNICK an der
// Schnur folgt ihr federnd. Seitenversatz erzeugt Mehrlangeneffekt -> Hub.
const isUIHit = t => t instanceof Element && !!t.closest('button, #overlay');
const moveGrab = (x, y) => { S.reel.cx = x; S.reel.cy = y; };
window.addEventListener('touchstart', e => {
  if (!isUIHit(e.target)) { S.reel.pointerHeld = true; moveGrab(e.touches[0].clientX, e.touches[0].clientY); }
}, { passive: true });
window.addEventListener('touchmove', e => {
  if (S.reel.pointerHeld && e.touches.length) moveGrab(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
window.addEventListener('touchend', e => { if (e.touches.length === 0) S.reel.pointerHeld = false; });
window.addEventListener('touchcancel', () => { S.reel.pointerHeld = false; });
window.addEventListener('mousedown', e => {
  if (e.button === 0 && !isUIHit(e.target)) { S.reel.pointerHeld = true; moveGrab(e.clientX, e.clientY); }
});
window.addEventListener('mousemove', e => { if (S.reel.pointerHeld) moveGrab(e.clientX, e.clientY); });
window.addEventListener('mouseup', () => { S.reel.pointerHeld = false; });

function tiltTarget() {
  let t = S.keyAxis;
  const g = S.rawGamma;
  if (g != null) {
    const dz = C.physics.tiltDeadzoneDeg;
    const full = C.physics.tiltFullDeg;
    const ag = Math.abs(g);
    if (ag > dz) t += Math.sign(g) * Math.min(1, (ag - dz) / (full - dz));
  }
  return clamp(t, -1, 1);
}

// --------------------------------------------------- Wind / Aufhaengungsdift --
function updateSurge(dt) {
  const p = C.physics;
  if (S.surgeT >= 0) {
    S.surgeT += dt;
    if (S.surgeT > p.surgeDur) {
      S.surgeT = -1;
      S.surgeWait = rand(p.surgeGapMin, p.surgeGapMax);
    }
  } else {
    S.surgeWait -= dt;
    if (S.surgeWait <= 0) {
      S.surgeT = 0;
      S.surgeDir = Math.random() < 0.5 ? -1 : 1;
    }
  }
}

function anchorAt(t) {
  const p = C.physics;
  const amp = (p.driftBase + p.driftPerLevel * (S.level - 1)) * H;
  const drift = amp * (Math.sin(0.23 * t + S.ph[0]) * 0.6 + Math.sin(0.11 * t + S.ph[1]) * 0.4);
  return { x: vX(p.anchorXFrac) + drift, y: p.anchorYFrac * H };
}

function windAt(t) {
  const p = C.physics;
  const A = (p.gustBase + p.gustPerLevel * (S.level - 1)) * H;
  let a = A * (Math.sin(0.9 * t + S.ph[2]) * 0.55
             + Math.sin(2.1 * t + S.ph[3]) * 0.30
             + Math.sin(4.3 * t + S.ph[4]) * 0.15);
  if (S.surgeT >= 0) {
    const u = clamp(S.surgeT / p.surgeDur, 0, 1);
    a += p.surgeAmp * H * Math.sin(Math.PI * u) * S.surgeDir;
  }
  return a;
}

// ------------------------------------------------------------------ Physik ---
let physAcc = 0;

function stepPhysics(h) {
  const p = C.physics;
  const rc = C.reel;
  const R = S.reel;
  const anchor0 = anchorAt(S.time);

  // Ziel des Knickpunkts: gedrueckt -> Cursor/Finger (geclamped auf sinnvollen
  // Bereich); Tastatur-Alternative: Leertaste = diagonal-anheben, ↓ = loslassen.
  // Ohne Haltigkeit kehrt der Knick zur Aufhaengung zurueck (= gerade Linie).
  let tx = anchor0.x, ty = anchor0.y;
  const heldNow = R.pointerHeld || R.keyDir !== 0;
  if (S.mode === 'play' && heldNow && !S.eat) {
    if (R.pointerHeld) { tx = R.cx; ty = R.cy; }
    else if (R.keyDir > 0) {
      tx = anchor0.x + rc.latMaxFrac * effW * 0.55;
      ty = anchor0.y + rc.dropMinFrac * H;
    }
    tx = clamp(tx, anchor0.x - rc.latMaxFrac * effW, anchor0.x + rc.latMaxFrac * effW);
    ty = clamp(ty, anchor0.y + rc.dropMinFrac * H,
                  anchor0.y + (p.ropeLen - rc.minBelowFrac) * H);
  }

  // Knickpunkt federnt dem Ziel nach (Angelspitzengefuehl: Verzug + Ausschlag)
  const cg = 2 * Math.sqrt(rc.grabStiff) * rc.grabDamp;
  R.bvx += (rc.grabStiff * (tx - R.bx) - cg * R.bvx) * h;
  R.bvy += (rc.grabStiff * (ty - R.by) - cg * R.bvy) * h;
  R.bx += R.bvx * h;
  R.by += R.bvy * h;

  // Reale Laenge fix: was oben als Weg (d1) verbraucht wird, haengt unten
  // (d2) weniger – die hangende Laenge folgt diesem Ziel mit eigener Feder.
  const d1 = Math.hypot(R.bx - anchor0.x, R.by - anchor0.y);
  const lt = Math.max(rc.minBelowFrac, p.ropeLen - d1 / H);
  const crit = 2 * Math.sqrt(rc.stiffness) * rc.dampRatio;
  const ae = rc.stiffness * (lt - R.Le) - crit * R.Vel;
  R.Vel += ae * h;
  const prevLe = R.Le;
  R.Le += R.Vel * h;

  const g = p.gravity * H;
  const L = R.Le * H;
  // Im Menue wiegt eine sanfte Demo-Toene den Wurm hin und her.
  const tiltInput = S.mode === 'menu'
    ? 0.5 * Math.sin(S.time * 0.5) + 0.18 * Math.sin(S.time * 0.17 + 1)
    : S.tilt;
  const lat = tiltInput * p.tiltAccel * H + windAt(S.time);

  if (!S.eat) pend.step(h, { g, L, damping: p.damping, latAccel: lat });

  // Drehimpuls-Effekt: kuerzeres Seil => zuegtere Rotation (anteilig koppling,
  // pro Substep begrenzt, damit es stabil bleibt)
  if (!S.eat && Math.abs(R.Le - prevLe) > 1e-7) {
    pend.omega *= clamp(Math.pow(prevLe / R.Le, rc.spinCoupling), 0.9, 1.1);
  }

  // Sekundaerfeder: der Koerper haengt dem Fadwinkel mit Verzug nach
  const acc = p.wobbleStiff * (pend.theta - S.wobAng) - p.wobbleDamp * S.wobVel;
  S.wobVel += acc * h;
  S.wobAng += S.wobVel * h;
}

// ------------------------------------------------------------- Szene bauen ---
function buildPose(bs, feet, tip) {
  const pose = {
    beakOpen: 0,
    headRot: 0,
    pupilX: 0, pupilY: 0,
    blink: S.blinkPhase < 0 ? 0 : Math.sin(Math.PI * clamp(S.blinkPhase / 0.16, 0, 1)),
    wingFlick: 0,
    gulp: null,
    _bob: Math.sin(S.time * 1.9) * 1.2 * bs,
    _hop: 0, _wing: 0, _gulp: null, _lean: 0,
  };
  // Kopf + Augen folgen dem Wurm
  const hx = feet.x + HEAD_C[0] * bs;
  const hy = feet.y + HEAD_C[1] * bs + pose._bob;
  const dv = { x: tip.x - hx, y: tip.y - hy };
  const dxn = clamp(dv.x / (0.25 * effW), -1, 1);
  const dyn = clamp(dv.y / (0.30 * H), -1, 1);
  pose.headRot = C.bird.headTrack * (-dyn * 0.16 + dxn * 0.05) + 0.03 * Math.sin(S.time * 0.8);
  const m = Math.hypot(dv.x, dv.y) || 1;
  pose.pupilX = clamp(dv.x / m, -1, 1) * 1.8;
  pose.pupilY = clamp(dv.y / m, -1, 1) * 1.8;
  return pose;
}

function computeScene() {
  const anchor = anchorAt(S.time);
  const L = S.reel.Le * H; // aktuell (gefederte) hangende Laenge unter dem Knick
  const bend = { x: S.reel.bx, y: S.reel.by };
  const pivot = {
    x: bend.x + L * Math.sin(pend.theta),
    y: bend.y + L * Math.cos(pend.theta),
  };
  const bs = birdScale();
  const feet = { x: vX(C.bird.xFrac), y: C.bird.yFrac * H };
  const tipRest = wormTip(pivot, S.wobAng, H);
  const pose = buildPose(bs, feet, tipRest);

  let wormVis;
  const eatRef = S.eat; // Frame-Lokal: applyEatPose kann S.eat wieder loeschen!
  if (eatRef) {
    applyEatPose(pose, bs, feet);
    // Wurm wird zum Schnabel gezogen und schrumpft
    const beak = beakTipWorld(originOf(feet, pose, bs), bs, pose);
    const mouth = { x: beak.x + 7 * bs, y: beak.y - 2 * bs };
    const t = eatRef.t;
    const pu = ease(clamp(t / 0.30, 0, 1));
    wormVis = {
      pivot: { x: lerp(eatRef.pivot0.x, mouth.x, pu), y: lerp(eatRef.pivot0.y, mouth.y, pu) },
      ang: eatRef.ang0,
      alpha: t < C.worm.respawnDelay - 0.18
        ? 1
        : clamp(1 - (t - (C.worm.respawnDelay - 0.18)) / 0.18, 0, 1),
      scale: 1 - 0.82 * ease(clamp((t - 0.04) / 0.26, 0, 1)),
    };
  } else {
    wormVis = { pivot, ang: S.wobAng, alpha: clamp(S.spawnT / C.worm.respawnFade, 0, 1), scale: 1 };
  }

  const origin = originOf(feet, pose, bs);
  pose.wingFlick = pose._wing;
  pose.gulp = pose._gulp;
  const beak = beakTipWorld(origin, bs, pose);
  return {
    anchor, bend, bs, feet, origin, pose, wormVis, beak,
    R: C.worm.catchRadius * H,
    tip: wormTip(wormVis.pivot, wormVis.ang, H),
  };
}

function originOf(feet, pose, bs) {
  return { x: feet.x + pose._lean, y: feet.y - pose._hop + pose._bob };
}

// ------------------------------------------------------- Fress-Sequenz -------
function startEat(scene) {
  S.eat = {
    t: 0,
    pivot0: { ...scene.wormVis.pivot },
    ang0: scene.wormVis.ang,
    snapped: false,
    chirped: false,
    sx: Math.sign(scene.tip.x - scene.origin.x) || -1,
  };
  sfx.gape();
  buzz(12);
}

function applyEatPose(pose, bs, feet) {
  const t = S.eat.t;
  const D = C.worm.respawnDelay;

  // Schnabel: schnell weit auf, dann zuckend zu
  pose.beakOpen = t < 0.05
    ? Math.max(pose.beakOpen, ease(clamp(t / 0.05, 0, 1)))
    : Math.max(0, 1 - (t - 0.05) / 0.12);

  // Biss
  if (t >= 0.16 && !S.eat.snapped) {
    S.eat.snapped = true;
    S.feedCount += 1;
    S.level = 1 + Math.floor(S.feedCount / C.game.feedsPerLevel);
    sfx.chomp();
    sfx.score();
    buzz([18, 26, 22]);
    updateScore(true);
    hintEl.classList.add('gone');
  }

  // Refrain + Schluck-Wulst
  if (t >= 0.36 && !S.eat.chirped) { S.eat.chirped = true; sfx.chirp(); }
  if (t >= 0.24 && t < 0.64) pose._gulp = (t - 0.24) / 0.40;

  // Freudiger Hopser mit Fluegelflackern
  if (t >= 0.40 && t < 0.85) {
    const u = (t - 0.40) / 0.45;
    pose._hop = Math.sin(Math.PI * u) * 13 * bs;
    pose._wing = Math.sin(Math.PI * clamp((t - 0.42) / 0.30, 0, 1));
  }
  // Leichter Ausfall in Richtung Wurm
  if (t < 0.5) {
    pose._lean = Math.sin(Math.PI * clamp((t - 0.10) / 0.40, 0, 1)) * 4 * bs * S.eat.sx;
  }

  // Respawn
  if (t >= D) {
    pend.reset(rand(-0.15, 0.15), rand(-0.5, 0.5));
    S.wobAng = pend.theta;
    S.wobVel = 0;
    S.spawnT = 0;
    S.eat = null;
  }
}

// Antizipation: Schnabel geht frueh auf, wenn der Wurm naherkommt
function anticipate(scene) {
  if (S.mode !== 'play' || S.eat) return;
  const d = dist(scene.tip, scene.beak);
  const near = d < scene.R * C.bird.anticipateDist;
  if (near) {
    scene.pose.beakOpen = Math.max(scene.pose.beakOpen, 0.55);
  }
}

// ------------------------------------------------------------------- HUD -----
function updateScore(pop = false) {
  scoreEl.textContent = `🪱 ${S.feedCount}`;
  if (pop) {
    scoreEl.classList.remove('pop');
    void scoreEl.offsetWidth; // Reflow, damit die Animation neu startet
    scoreEl.classList.add('pop');
  }
}

function syncMute() { muteBtn.textContent = isMuted() ? '🔇' : '🔊'; }

async function startGame() {
  if (S.mode !== 'menu') return;
  initAudio();
  // iOS verlangt eine User-Geste fuer die Bewegungssensoren
  try {
    if (typeof DeviceOrientationEvent !== 'undefined'
      && typeof DeviceOrientationEvent.requestPermission === 'function') {
      await DeviceOrientationEvent.requestPermission();
    }
  } catch { /* Nutzer abgelehnt -> Tastatur-Fallback bleibt */ }
  overlayEl.classList.add('hidden');
  hintEl.classList.remove('gone');
  S.mode = 'play';
  pend.reset(0.12, 0);
  S.wobAng = pend.theta;
  S.wobVel = 0;
  S.spawnT = 0;
  S.reel.pointerHeld = false;
  S.reel.keyDir = 0;
  reelKeysDown.clear();
  S.reel.bx = offX + C.physics.anchorXFrac * effW;
  S.reel.by = C.physics.anchorYFrac * H;
  S.reel.bvx = 0;
  S.reel.bvy = 0;
  S.reel.Le = C.physics.ropeLen;
  S.reel.Vel = 0;
  try {
    screen.orientation && screen.orientation.lock
      && screen.orientation.lock('portrait').catch(() => {});
  } catch { /* nicht unterstuetzt – egal */ }
}
startBtn.addEventListener('click', startGame);
muteBtn.addEventListener('click', () => { initAudio(); toggleMute(); syncMute(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });
syncMute();
updateScore();

// Test-/Screenshot-Hilfe: ?autostart startet direkt ins Spiel (ohne Overlay).
if (new URLSearchParams(location.search).has('autostart')) startGame();

// ---------------------------------------------------------------- Rendering --
function render(sc) {
  ctx.clearRect(0, 0, W, H);
  const wv = sc.wormVis;

  // Angelschnur: Aufhaengung -> KNICK (Greifpunkt, federnd am Cursor) -> Wurm.
  // Ohne Haltigkeit liegt der Knick auf der Aufhaengung (= gerade Linie).
  const sa = (wv ? wv.alpha : 1) * ((S.reel.pointerHeld || S.reel.keyDir !== 0) ? 0.5 : 0.32);
  for (const [lw, am] of [[3, 0.25], [1.3, 1]]) {
    ctx.beginPath();
    ctx.moveTo(sc.anchor.x, sc.anchor.y);
    ctx.lineTo(sc.bend.x, sc.bend.y);
    ctx.lineTo(wv.pivot.x, wv.pivot.y);
    ctx.strokeStyle = `rgba(235,242,255,${sa * am})`;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  // Markierung dort, wo das Seil gehalten wird
  if (S.reel.pointerHeld) {
    ctx.beginPath();
    ctx.arc(S.reel.cx, S.reel.cy, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Wurm hinter Vogel/Ast
  drawWorm(ctx, wormImg, wv.pivot, wv.ang, H, { alpha: wv.alpha, scale: wv.scale });

  drawBranch(ctx, W, H, sc.feet.x, sc.feet.y);

  ctx.save();
  ctx.translate(sc.origin.x, sc.origin.y);
  ctx.scale(sc.bs, sc.bs);
  drawBird(ctx, sc.pose);
  ctx.restore();

  if (DEBUG) renderDebug(sc);
}

function renderDebug(sc) {
  ctx.save();
  // Fangradius
  ctx.beginPath();
  ctx.arc(sc.beak.x, sc.beak.y, sc.R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,80,80,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Aufhaengung
  ctx.beginPath();
  ctx.moveTo(sc.anchor.x - 8, sc.anchor.y);
  ctx.lineTo(sc.anchor.x + 8, sc.anchor.y);
  ctx.moveTo(sc.anchor.x, sc.anchor.y - 8);
  ctx.lineTo(sc.anchor.x, sc.anchor.y + 8);
  ctx.strokeStyle = 'rgba(80,255,120,0.9)';
  ctx.stroke();
  // Wurm-Spitze
  ctx.beginPath();
  ctx.arc(sc.tip.x, sc.tip.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,220,60,0.95)';
  ctx.fill();
  // Werte
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '11px monospace';
  const lines = [
    `fps ${S.fps.toFixed(0)}  level ${S.level}`,
    `gamma ${S.rawGamma?.toFixed(1) ?? '-'}  tilt ${(S.tilt * 100).toFixed(0)}%`,
    `theta ${(pend.theta * 180 / Math.PI).toFixed(1)}°  omega ${pend.omega.toFixed(2)}`,
    `knick (${(S.reel.bx / H * 100).toFixed(0)},${(S.reel.by / H * 100).toFixed(0)})%  Le ${S.reel.Le.toFixed(3)}  held ${(S.reel.pointerHeld || S.reel.keyDir !== 0) ? 1 : 0}`,
    `eat ${S.eat ? S.eat.t.toFixed(2) : '-'}  feed ${S.feedCount}`,
  ];
  lines.forEach((l, i) => ctx.fillText(l, 10, 16 + i * 14));
  ctx.restore();
}

// ------------------------------------------------------------------- Loop ----
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  if (dt <= 0) return;
  S.time += dt;
  S.fps = lerp(S.fps, 1 / dt, 0.05);

  S.tilt += (tiltTarget() - S.tilt) * Math.min(1, dt * 8);
  updateSurge(dt);

  // Klackern, solange Schnur/Knick geschwind federt
  if (((S.reel.pointerHeld || S.reel.keyDir !== 0) && S.mode === 'play')
      && (Math.abs(S.reel.Vel) > 0.45 || Math.abs(S.reel.bvy) > 90)) {
    S.reel.tickAcc += dt;
    if (S.reel.tickAcc >= C.reel.tickInterval) { S.reel.tickAcc = 0; sfx.reelTick(); }
  } else {
    S.reel.tickAcc = 0;
  }

  // Blink-Timer
  if (S.blinkPhase < 0) {
    S.blinkTimer -= dt;
    if (S.blinkTimer <= 0) { S.blinkPhase = 0; S.blinkTimer = rand(2.4, 5); }
  } else {
    S.blinkPhase += dt;
    if (S.blinkPhase > 0.16) S.blinkPhase = -1;
  }

  // Physik in fixen Substeps
  const h = 1 / C.physics.stepHz;
  physAcc += dt;
  let guard = 0;
  while (physAcc >= h && guard++ < 10) { stepPhysics(h); physAcc -= h; }

  if (S.eat) S.eat.t += dt;
  S.spawnT += dt;

  const scene = computeScene();
  anticipate(scene);

  // Fang-Check
  if (S.mode === 'play' && !S.eat && dist(scene.tip, scene.beak) < scene.R) {
    startEat(scene);
  }

  render(scene);
}
requestAnimationFrame(frame);