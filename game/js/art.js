// Lantern Tide — all of the painting: sky palettes by the hour, the bay,
// the pier and its fisher, and a procedural portrait for every species.

export const W = 1280;
export const H = 720;
export const WATER_Y = 408;

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Keyframed light for the day: first light, morning, noon, gold, dusk, dark.
const LIGHT = [
  { h: 6, skyTop: "#7d9cc4", skyLow: "#f7c489", sun: "#ffd9a0", water: "#3d7d96", deep: "#173f55", hill: "#5d7d8c", cloud: "#fbe3c2" },
  { h: 9, skyTop: "#5fa8d8", skyLow: "#cfeaf2", sun: "#fff3c4", water: "#2e8aa8", deep: "#14506e", hill: "#6d9a8c", cloud: "#ffffff" },
  { h: 13, skyTop: "#4a9fd8", skyLow: "#d8f2f4", sun: "#fffbe0", water: "#28a0b4", deep: "#0f5878", hill: "#74a88e", cloud: "#ffffff" },
  { h: 17, skyTop: "#6d94c4", skyLow: "#f9d9a0", sun: "#ffdf9e", water: "#357d96", deep: "#17455e", hill: "#5d8577", cloud: "#ffe8c8" },
  { h: 19, skyTop: "#4a5a94", skyLow: "#f79d65", sun: "#ffb066", water: "#2c5f7d", deep: "#122f47", hill: "#46586e", cloud: "#f7b98a" },
  { h: 20, skyTop: "#232c52", skyLow: "#8a5a7d", sun: "#ff9d5c", water: "#1d4258", deep: "#0a2236", hill: "#2c3850", cloud: "#6d5a7d" },
];

export function paletteAt(hour) {
  const h = Math.max(6, Math.min(20, hour));
  let i = 0;
  while (i < LIGHT.length - 2 && LIGHT[i + 1].h < h) i++;
  const a = LIGHT[i], b = LIGHT[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  const out = {};
  for (const k of Object.keys(a)) if (k !== "h") out[k] = mix(a[k], b[k], t);
  out.dusk = Math.max(0, (h - 17.5) / 2.5); // lanterns come on
  out.hour = h;
  return out;
}

export function drawSky(ctx, t, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // The sun rides an arc from the left headland to the right.
  const frac = (pal.hour - 6) / 14;
  const sunX = 140 + frac * 1000;
  const sunY = WATER_Y - 40 - Math.sin(frac * Math.PI) * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, pal.sun);
  glow.addColorStop(0.18, pal.sun);
  glow.addColorStop(1, "rgba(255,220,150,0)");
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds, seeded so they keep their shapes.
  const rng = seeded(1234);
  ctx.fillStyle = pal.cloud;
  for (let i = 0; i < 8; i++) {
    const cx = ((rng() * 1500 + t * (4 + i)) % 1500) - 110;
    const cy = 30 + rng() * 118;
    const s = 0.42 + rng() * 0.62;
    ctx.globalAlpha = 0.34 + rng() * 0.3;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Two ridges of hills and the lighthouse headland on the right.
  ridge(ctx, 300, 46, pal.hill, 0.45, 77);
  ridge(ctx, 348, 34, pal.hill, 0.75, 31);
  drawLighthouse(ctx, t, pal);

  // Gulls wheeling over the water.
  ctx.strokeStyle = "rgba(40,50,60,0.65)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const gx = ((i * 263 + t * 22) % 1400) - 60;
    const gy = 110 + Math.sin(t * 0.7 + i * 2.1) * 22 + i * 14;
    const flap = Math.sin(t * 6 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap);
    ctx.quadraticCurveTo(gx - 4, gy - 5, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 5, gx + 13, gy + flap);
    ctx.stroke();
  }
}

function ridge(ctx, baseY, amp, color, alpha, seed) {
  const rng = seeded(seed);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  let y = baseY;
  for (let x = 0; x <= W; x += 80) {
    y = baseY - rng() * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawLighthouse(ctx, t, pal) {
  const x = 1152, base = WATER_Y;
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(x - 120, base);
  ctx.quadraticCurveTo(x - 30, base - 74, x + 26, base - 66);
  ctx.quadraticCurveTo(x + 90, base - 40, x + 128, base);
  ctx.closePath();
  ctx.fill();
  // Tower with bands, a lit lamp, and a slow beam after dusk.
  const top = base - 196;
  ctx.fillStyle = "#f2ede2";
  ctx.beginPath();
  ctx.moveTo(x - 17, base - 58);
  ctx.lineTo(x - 12, top + 26);
  ctx.lineTo(x + 12, top + 26);
  ctx.lineTo(x + 17, base - 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c8503c";
  for (const yy of [top + 52, top + 92]) {
    ctx.beginPath();
    ctx.moveTo(x - 15, yy + 18);
    ctx.lineTo(x - 14, yy);
    ctx.lineTo(x + 14, yy);
    ctx.lineTo(x + 15, yy + 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#33404e";
  ctx.fillRect(x - 13, top + 8, 26, 20);
  ctx.beginPath();
  ctx.moveTo(x - 16, top + 10);
  ctx.lineTo(x, top - 12);
  ctx.lineTo(x + 16, top + 10);
  ctx.closePath();
  ctx.fill();
  const lamp = 0.35 + pal.dusk * 0.65;
  ctx.fillStyle = `rgba(255,214,120,${lamp})`;
  ctx.beginPath();
  ctx.arc(x, top + 18, 6.5, 0, Math.PI * 2);
  ctx.fill();
  if (pal.dusk > 0.05) {
    const ang = Math.sin(t * 0.35) * 0.5 + 2.75;
    const beam = ctx.createLinearGradient(x, top + 18, x + Math.cos(ang) * 420, top + 18 + Math.sin(ang) * 420);
    beam.addColorStop(0, `rgba(255,224,150,${0.34 * pal.dusk})`);
    beam.addColorStop(1, "rgba(255,224,150,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x, top + 18);
    ctx.lineTo(x + Math.cos(ang - 0.07) * 440, top + 18 + Math.sin(ang - 0.07) * 440);
    ctx.lineTo(x + Math.cos(ang + 0.07) * 440, top + 18 + Math.sin(ang + 0.07) * 440);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawWater(ctx, t, pal, spot) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, pal.water);
  g.addColorStop(0.35, mix(pal.water, pal.deep, 0.55));
  g.addColorStop(1, pal.deep);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path.
  const frac = (pal.hour - 6) / 14;
  const sunX = 140 + frac * 1000;
  const rng = seeded(555);
  ctx.fillStyle = pal.sun;
  for (let i = 0; i < 70; i++) {
    const yy = WATER_Y + 6 + rng() * 150;
    const spread = 26 + (yy - WATER_Y) * 0.9;
    const xx = sunX + (rng() - 0.5) * 2 * spread + Math.sin(t * 2 + i) * 6;
    ctx.globalAlpha = 0.1 + rng() * 0.3 * (1 - (yy - WATER_Y) / 170);
    ctx.fillRect(xx, yy, 8 + rng() * 22, 2);
  }
  ctx.globalAlpha = 1;

  // Light rays slanting into the depths.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER_Y, W, H - WATER_Y);
  ctx.clip();
  ctx.fillStyle = "rgba(255,244,200,0.05)";
  for (let i = 0; i < 6; i++) {
    const x = 180 + i * 190 + Math.sin(t * 0.3 + i) * 24;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 60, WATER_Y);
    ctx.lineTo(x + 170, H);
    ctx.lineTo(x + 60, H);
    ctx.closePath();
    ctx.fill();
  }
  // Sandy floor, rocks and swaying weed.
  ctx.fillStyle = mix(pal.deep, "#8a7a52", 0.45);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - Math.sin(x * 0.011 + 2) * 14);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  const rocks = seeded(99);
  ctx.fillStyle = mix(pal.deep, "#5a6068", 0.5);
  for (let i = 0; i < 12; i++) {
    const rx = rocks() * W, ry = H - 18 - rocks() * 26, rr = 14 + rocks() * 38;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rr, rr * 0.55, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(70,150,110,0.55)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const weed = seeded(4242);
  for (let i = 0; i < 26; i++) {
    const wx = weed() * W;
    const wh = 44 + weed() * 96 * (spot.id === "cove" ? 1.5 : 1);
    const sway = Math.sin(t * 1.1 + i * 1.3) * 12;
    ctx.beginPath();
    ctx.moveTo(wx, H - 14);
    ctx.quadraticCurveTo(wx + sway * 0.4, H - 14 - wh * 0.6, wx + sway, H - 14 - wh);
    ctx.stroke();
  }
  // Rising bubbles.
  ctx.strokeStyle = "rgba(220,245,255,0.5)";
  ctx.lineWidth = 1.4;
  const bub = seeded(808);
  for (let i = 0; i < 24; i++) {
    const bx = bub() * W;
    const by = H - ((t * (14 + bub() * 20) + bub() * 400) % 300);
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 2 + i) * 4, by, 1.6 + bub() * 2.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // The bright skin of the surface, two sine swells crossing.
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = WATER_Y + Math.sin(x * 0.02 + t * 1.7) * 2.4 + Math.sin(x * 0.007 - t) * 2;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.6;
  for (const off of [16, 34, 58]) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = WATER_Y + off + Math.sin(x * 0.016 + t * 1.3 + off) * 2;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  if (spot.id === "deep") drawBuoy(ctx, t, pal);
  if (spot.id === "cove") drawReeds(ctx, t, pal);
}

function drawBuoy(ctx, t, pal) {
  const x = 1010, y = WATER_Y + Math.sin(t * 1.6) * 4;
  ctx.fillStyle = "#c8503c";
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 8);
  ctx.lineTo(x - 12, y - 26);
  ctx.lineTo(x + 12, y - 26);
  ctx.lineTo(x + 26, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f2ede2";
  ctx.fillRect(x - 19, y - 12, 38, 9);
  ctx.strokeStyle = "#33404e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x, y - 46);
  ctx.stroke();
  const blink = (Math.sin(t * 2.4) > 0.55 ? 1 : 0.15) * (0.4 + pal.dusk);
  ctx.fillStyle = `rgba(255,120,90,${Math.min(1, blink)})`;
  ctx.beginPath();
  ctx.arc(x, y - 50, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 44 + Math.sin(t * 1.6) * 6, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawReeds(ctx, t, pal) {
  const rng = seeded(2024);
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const side = i < 20 ? 1 : -1;
    const x = side > 0 ? 1060 + rng() * 220 : 330 + rng() * 90;
    const hgt = 90 + rng() * 130;
    const sway = Math.sin(t * 1.2 + i * 0.9) * 7;
    ctx.strokeStyle = i % 3 ? "rgba(74,124,74,0.9)" : "rgba(104,152,84,0.9)";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 26);
    ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y + 26 - hgt * 0.6, x + sway, WATER_Y + 26 - hgt);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = "#7a4a2a";
      ctx.beginPath();
      ctx.ellipse(x + sway, WATER_Y + 18 - hgt, 5, 17, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The pier, its lantern post, a bucket, and the fisher holding the rod.
// pose: { rodAngle, bend, lean, reelSpin } — returns the rod tip point.
export function drawPierAndFisher(ctx, t, pal, pose) {
  const deckY = WATER_Y - 64;
  // Pilings down into the water.
  ctx.fillStyle = "#5d4630";
  for (const px of [36, 128, 224, 318]) {
    ctx.fillRect(px, deckY, 17, WATER_Y - deckY + 66);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(px + 11, deckY, 6, WATER_Y - deckY + 66);
    ctx.fillStyle = "#5d4630";
  }
  // Planks.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? "#8a6a44" : "#96754c";
    ctx.fillRect(i * 31 - 4, deckY, 29, 13);
  }
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(0, deckY + 13, 368, 5);

  // Lantern post at the end of the pier.
  ctx.fillStyle = "#4c3a28";
  ctx.fillRect(338, deckY - 118, 9, 118);
  ctx.fillRect(322, deckY - 126, 42, 8);
  const lx = 330, ly = deckY - 104;
  const flicker = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23) * 0.05;
  if (pal.dusk > 0.03) {
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 120);
    glow.addColorStop(0, `rgba(255,196,96,${0.55 * pal.dusk * flicker})`);
    glow.addColorStop(1, "rgba(255,196,96,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 120, ly - 120, 240, 240);
  }
  ctx.strokeStyle = "#2e2a24";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(lx - 10, ly - 14, 20, 28);
  ctx.fillStyle = `rgba(255,205,110,${0.35 + 0.65 * pal.dusk * flicker})`;
  ctx.fillRect(lx - 7, ly - 11, 14, 22);

  // Bucket and a coiled rope.
  ctx.fillStyle = "#7d8a94";
  ctx.beginPath();
  ctx.moveTo(96, deckY - 30);
  ctx.lineTo(132, deckY - 30);
  ctx.lineTo(127, deckY);
  ctx.lineTo(101, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a9bcc4";
  ctx.fillRect(94, deckY - 34, 40, 6);
  ctx.strokeStyle = "#c9b083";
  ctx.lineWidth = 4;
  for (const r of [17, 12, 7]) {
    ctx.beginPath();
    ctx.ellipse(286, deckY - 3, r + 6, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The fisher: boots, coat, hat, arms to the rod grip.
  const fx = 196, fy = deckY;
  const lean = pose.lean || 0;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(lean);
  ctx.fillStyle = "#33404e"; // legs
  ctx.fillRect(-13, -52, 11, 52);
  ctx.fillRect(3, -52, 11, 52);
  ctx.fillStyle = "#22282e"; // boots
  ctx.fillRect(-15, -8, 17, 8);
  ctx.fillRect(2, -8, 19, 8);
  ctx.fillStyle = "#c96f35"; // oilskin coat
  ctx.beginPath();
  ctx.moveTo(-17, -52);
  ctx.quadraticCurveTo(-20, -102, -8, -116);
  ctx.lineTo(13, -116);
  ctx.quadraticCurveTo(21, -88, 17, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.15)";
  ctx.fillRect(-2, -116, 4, 64);
  ctx.fillStyle = "#e8b48c"; // head
  ctx.beginPath();
  ctx.arc(3, -130, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5d4630"; // beard
  ctx.beginPath();
  ctx.arc(8, -121, 9, 0.2, Math.PI - 0.4);
  ctx.fill();
  ctx.fillStyle = "#e0b83a"; // sou'wester hat
  ctx.beginPath();
  ctx.ellipse(2, -141, 24, 6.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, -142, 14, Math.PI, 0);
  ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from the grip, bending under load.
  const grip = { x: fx + 26 + lean * 90, y: fy - 96 };
  const ang = pose.rodAngle;
  const len = 300;
  const tip = { x: grip.x + Math.cos(ang) * len, y: grip.y + Math.sin(ang) * len };
  const bend = pose.bend || 0;
  const mid = {
    x: grip.x + Math.cos(ang) * len * 0.55,
    y: grip.y + Math.sin(ang) * len * 0.55 + bend * 46,
  };
  const tipBent = { x: tip.x - bend * 26, y: tip.y + bend * 88 };
  // Arms reaching to the grip.
  ctx.strokeStyle = "#c96f35";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fx + 10, fy - 104);
  ctx.quadraticCurveTo(fx + 26, fy - 92, grip.x, grip.y);
  ctx.stroke();
  ctx.strokeStyle = "#b25f2c";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(fx + 4, fy - 96);
  ctx.quadraticCurveTo(fx + 20, fy - 82, grip.x - 14, grip.y + 8);
  ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(grip.x, grip.y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Reel with a spinning handle while winding.
  ctx.fillStyle = "#33404e";
  ctx.beginPath();
  ctx.arc(grip.x - 8, grip.y + 13, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c9d4da";
  ctx.lineWidth = 2.6;
  const spin = pose.reelSpin || 0;
  ctx.beginPath();
  ctx.moveTo(grip.x - 8, grip.y + 13);
  ctx.lineTo(grip.x - 8 + Math.cos(spin) * 15, grip.y + 13 + Math.sin(spin) * 15);
  ctx.stroke();
  // Blank in two passes for taper.
  ctx.strokeStyle = "#4c3a28";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(grip.x - Math.cos(ang) * 34, grip.y - Math.sin(ang) * 34);
  ctx.quadraticCurveTo(mid.x, mid.y, tipBent.x, tipBent.y);
  ctx.stroke();
  ctx.strokeStyle = "#7a5c38";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y);
  ctx.quadraticCurveTo(
    mid.x + (tipBent.x - mid.x) * 0.6, mid.y + (tipBent.y - mid.y) * 0.6 + bend * 16,
    tipBent.x, tipBent.y,
  );
  ctx.stroke();
  return tipBent;
}

export function drawBobber(ctx, x, y, t, dipped) {
  const bob = Math.sin(t * 2.6 + x * 0.01) * 2.2;
  const yy = y + bob + (dipped ? 9 : 0);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 3, 17 + Math.sin(t * 3) * 3, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f2ede2";
  ctx.beginPath();
  ctx.arc(x, yy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d84a35";
  ctx.beginPath();
  ctx.arc(x, yy, 8, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "#33404e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, yy - 7);
  ctx.lineTo(x, yy - 17);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(x, yy - 19, 3.4, 0, Math.PI * 2);
  ctx.fill();
  return { x, y: yy - 17 };
}

// A procedural portrait of one species. dir 1 faces right, -1 faces left.
// opts: { silhouette, alpha, glow } for shadows under the surface.
export function drawFish(ctx, species, x, y, len, dir, phase, opts = {}) {
  const eel = species.pattern === "eel";
  const hgt = len * (eel ? 0.13 : species.pattern === "spot" ? 0.52 : 0.36);
  const wag = Math.sin(phase) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(Math.sin(phase * 0.5) * 0.04);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const body = opts.silhouette ? "rgba(10,34,48,0.85)" : species.body;
  const belly = opts.silhouette ? "rgba(10,34,48,0.85)" : species.belly;
  const fin = opts.silhouette ? "rgba(10,34,48,0.85)" : species.fin;

  // Tail fin, wagging.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * (0.85 + wag), -len * 0.66, -hgt * 0.95 + wag * len * 0.1);
  ctx.quadraticCurveTo(-len * 0.56, 0, -len * 0.66, hgt * 0.95 + wag * len * 0.1);
  ctx.quadraticCurveTo(-len * 0.62, hgt * (0.85 - wag), -len * 0.42, 0);
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.95, len * 0.22, -hgt * 0.4);
  ctx.quadraticCurveTo(0, -hgt * 0.3, -len * 0.18, -hgt * 0.42);
  ctx.fill();

  // Body: nose at +len/2, tail root at -len*0.45.
  const bodyPath = new Path2D();
  bodyPath.moveTo(len * 0.5, 0);
  bodyPath.bezierCurveTo(len * 0.34, -hgt * 0.62, -len * 0.1, -hgt * 0.58, -len * 0.45, -hgt * 0.14);
  bodyPath.bezierCurveTo(-len * 0.5, 0, -len * 0.5, 0, -len * 0.45, hgt * 0.14);
  bodyPath.bezierCurveTo(-len * 0.1, hgt * 0.58, len * 0.34, hgt * 0.62, len * 0.5, 0);
  const grad = ctx.createLinearGradient(0, -hgt * 0.6, 0, hgt * 0.6);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill(bodyPath);

  if (!opts.silhouette) {
    ctx.save();
    ctx.clip(bodyPath);
    drawPattern(ctx, species, len, hgt);
    // Sheen along the flank.
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.beginPath();
    ctx.ellipse(len * 0.05, -hgt * 0.28, len * 0.34, hgt * 0.16, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pectoral fin, gill curve, eye, mouth.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, hgt * 0.16);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.62 + wag * len * 0.06, -len * 0.06, hgt * 0.6);
  ctx.quadraticCurveTo(len * 0.06, hgt * 0.3, len * 0.16, hgt * 0.16);
  ctx.fill();
  if (!opts.silhouette) {
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = Math.max(1.4, len * 0.012);
    ctx.beginPath();
    ctx.arc(len * 0.24, 0, hgt * 0.42, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(len * 0.36, -hgt * 0.14, Math.min(7, Math.max(2.4, len * 0.04)), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18222a";
    ctx.beginPath();
    ctx.arc(len * 0.375, -hgt * 0.14, Math.min(3.8, Math.max(1.3, len * 0.022)), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = Math.max(1.2, len * 0.01);
    ctx.beginPath();
    ctx.arc(len * 0.47, hgt * 0.06, len * 0.045, 0.4, 2.2);
    ctx.stroke();
    if (species.id === "catfish" || species.pattern === "glow") drawWhiskers(ctx, len, hgt, phase);
  }
  ctx.restore();
}

function drawWhiskers(ctx, len, hgt, phase) {
  ctx.strokeStyle = "rgba(240,240,230,0.8)";
  ctx.lineWidth = Math.max(1.2, len * 0.012);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(len * 0.47, hgt * 0.08 * s);
    ctx.quadraticCurveTo(len * 0.62, hgt * 0.3 * s + Math.sin(phase + s) * 3, len * 0.72, hgt * 0.42 * s);
    ctx.stroke();
  }
}

function drawPattern(ctx, species, len, hgt) {
  const rng = seeded(species.id.length * 977 + species.stars * 131);
  if (species.pattern === "bars") {
    ctx.fillStyle = "rgba(30,40,40,0.30)";
    for (let i = 0; i < 6; i++) {
      const bx = len * (0.3 - i * 0.13);
      ctx.beginPath();
      ctx.ellipse(bx, 0, len * 0.035, hgt * 0.58, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "speckles") {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = i % 3 ? "rgba(30,40,30,0.4)" : "rgba(240,200,120,0.55)";
      ctx.beginPath();
      ctx.arc((rng() - 0.42) * len * 0.85, (rng() - 0.5) * hgt * 0.85, 1.6 + rng() * len * 0.014, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "patches") {
    ctx.fillStyle = species.fin;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse((rng() - 0.4) * len * 0.8, (rng() - 0.5) * hgt * 0.7, len * (0.07 + rng() * 0.09), hgt * (0.2 + rng() * 0.22), rng(), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "scales") {
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 9; col++) {
        ctx.beginPath();
        ctx.arc(len * (0.32 - col * 0.09) + (row % 2) * 6, -hgt * 0.3 + row * hgt * 0.2, len * 0.045, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }
    }
  } else if (species.pattern === "plates") {
    // Rows of pale scutes along the back and flank, like armour rivets.
    ctx.fillStyle = "rgba(240,235,210,0.55)";
    for (let i = 0; i < 8; i++) {
      const px = len * (0.36 - i * 0.105);
      for (const py of [-hgt * 0.3, -hgt * 0.02, hgt * 0.26]) {
        ctx.beginPath();
        ctx.ellipse(px, py, len * 0.028, hgt * 0.085, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "rgba(30,30,24,0.35)";
    ctx.lineWidth = Math.max(1.4, len * 0.012);
    ctx.beginPath();
    ctx.moveTo(len * 0.42, -hgt * 0.16);
    ctx.quadraticCurveTo(0, -hgt * 0.3, -len * 0.44, -hgt * 0.08);
    ctx.stroke();
  } else if (species.pattern === "spot") {
    ctx.fillStyle = "rgba(40,40,60,0.75)";
    ctx.beginPath();
    ctx.arc(-len * 0.08, -hgt * 0.05, len * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff2c8";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "rgba(200,110,40,0.5)";
    ctx.beginPath();
    ctx.ellipse(len * 0.3, hgt * 0.22, len * 0.12, hgt * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === "glow") {
    for (let i = 0; i < 9; i++) {
      const gx = len * (0.36 - i * 0.1);
      const gy = Math.sin(i * 1.4) * hgt * 0.16;
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, len * 0.07);
      glow.addColorStop(0, "rgba(255,214,120,0.95)");
      glow.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, len * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "eel") {
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len * 0.45, 0);
    ctx.quadraticCurveTo(0, -hgt * 0.3, -len * 0.48, 0);
    ctx.stroke();
  }
}

export function drawSplash(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.foam ? "#f4fbff" : "#cfeaf4";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawRipple(ctx, x, y, radius, alpha) {
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
}

export { mix, rgba };
