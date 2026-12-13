// Lantern Tide — the day itself: casting, waiting, the bite, the fight,
// the creel, the log and the shop. Painting lives in art.js, the fish in
// species.js, the sound in audio.js; this file is the state machine.

import { SPOTS, BAITS, GEAR, speciesById, spotById, baitById, pickSpecies, rollCatch, rarityLabel } from "./species.js";
import { W, H, WATER_Y, paletteAt, drawSky, drawWater, drawPierAndFisher, drawBobber, drawFish, drawSplash, drawRipple, seeded } from "./art.js";
import { ensureAudio, setMuted, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

const FLAVOUR = [
  "It eyes you, unimpressed, all the way into the creel.",
  "A honest fish. The hut will nod and pay without haggling.",
  "It fought like it had somewhere better to be.",
  "The pier goes quiet for a moment. Even the gulls approve.",
  "Old hands will swear this one glows. Tonight, it does.",
];

const state = {
  mode: "splash", // splash | idle | charging | casting | waiting | bite | fight | card | dayend
  day: 1,
  hour: 6.1,
  coins: 40,
  creel: [],
  log: [],
  soldToday: 0,
  bestEver: null,
  spotId: "pier",
  baitId: "worm",
  gear: { rod: 0, line: 0, reel: 0 },
  aim: -0.52,
  power: 0,
  powerDir: 1,
  projectile: null,
  bobber: null,
  castFrac: 0,
  wait: null,
  hooked: null,
  particles: [],
  ripples: [],
  swimmers: [],
  panel: null, // null | log | shop
  muted: false,
  shot: new URLSearchParams(location.search).get("shot"),
  t: 0,
  lastCastAt: -9,
};

let rng = Math.random;
const rand = (a, b) => a + rng() * (b - a);

// ------------------------------------------------------------------ HUD

function fmtHour(h) {
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function dayPhase(h) {
  if (h < 8) return "first light";
  if (h < 11) return "morning tide";
  if (h < 15) return "bright water";
  if (h < 17.5) return "golden hour";
  if (h < 19.2) return "dusk — lanterns lit";
  return "last light";
}

function creelValue() {
  return state.creel.reduce((sum, c) => sum + c.value, 0);
}

function dayWorth() {
  return state.soldToday + creelValue();
}

function updateHud() {
  $("clock").textContent = fmtHour(state.hour);
  $("day-label").textContent = `Day ${state.day} · ${dayPhase(state.hour)} · ${spotById(state.spotId).name}`;
  $("sun-dot").style.left = `${((state.hour - 6) / 14) * 100}%`;
  $("coins").textContent = state.coins;
  $("creel").textContent = `${state.creel.length} fish · ${creelValue()}c`;
  document.querySelectorAll("#spot-tabs button").forEach((b) => {
    b.classList.toggle("active", b.dataset.spot === state.spotId);
  });
  document.querySelectorAll("#bait-list button").forEach((b) => {
    b.classList.toggle("active", b.dataset.bait === state.baitId);
  });
}

let toastTimer = 0;
function toast(text, seconds = 2.6) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, seconds * 1000);
}

function setPrompt(text) {
  $("prompt").textContent = text;
}

// ------------------------------------------------------- spots and bait

function buildSpotTabs() {
  const nav = $("spot-tabs");
  nav.innerHTML = "";
  for (const spot of SPOTS) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.spot = spot.id;
    b.innerHTML = `<span class="spot-name">${spot.key} · ${spot.name}</span>` +
      `<span class="spot-blurb">${spot.blurb}</span>`;
    b.addEventListener("click", () => chooseSpot(spot.id));
    nav.appendChild(b);
  }
}

function buildBaitList() {
  const list = $("bait-list");
  list.innerHTML = "";
  for (const bait of BAITS) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.bait = bait.id;
    b.title = bait.blurb;
    b.innerHTML = `${bait.name}<span class="bait-cost">${bait.cost ? bait.cost + "c / cast" : "free"}</span>`;
    b.addEventListener("click", () => {
      state.baitId = bait.id;
      toast(`${bait.name} — ${bait.blurb}`);
      updateHud();
    });
    list.appendChild(b);
  }
}

function chooseSpot(spotId) {
  if (state.mode === "fight" || state.mode === "bite") {
    toast("Not with a fish on the line!");
    return;
  }
  if (state.spotId === spotId) return;
  state.spotId = spotId;
  state.bobber = null;
  state.wait = null;
  if (state.mode === "waiting" || state.mode === "charging") state.mode = "idle";
  seedSwimmers();
  toast(`${spotById(spotId).name} — ${spotById(spotId).blurb}`);
  updateHud();
  refreshPrompt();
}

// ------------------------------------------------------------ log & shop

function openPanel(kind) {
  state.panel = state.panel === kind ? null : kind;
  renderPanel();
}

function renderPanel() {
  const panel = $("panel");
  if (!state.panel) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  $("panel-title").textContent = state.panel === "log" ? "Catch log" : "The hut shop";
  $("panel-body").innerHTML = state.panel === "log" ? logHtml() : shopHtml();
  const sell = $("btn-sell");
  if (sell) sell.addEventListener("click", sellCreel);
  document.querySelectorAll("[data-buy]").forEach((b) => {
    b.addEventListener("click", () => buyGear(b.dataset.buy));
  });
}

function stars(n) {
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function logHtml() {
  const rows = state.log.length
    ? state.log.map((c) => {
        const s = speciesById(c.speciesId);
        return `<div class="log-row"><span><span class="log-fish">${s.name}</span> ` +
          `<span class="log-meta">${c.kg.toFixed(2)} kg · ${c.cm} cm · ${fmtHour(c.hour)}${c.sold ? " · sold" : ""}</span></span>` +
          `<span class="log-value">${c.value}c</span></div>`;
      }).join("")
    : `<p class="panel-note">Nothing yet. The bay is patient, and so are you — cast out and wait for the dip.</p>`;
  const best = state.log.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  return `<h3>Day ${state.day} at ${spotById(state.spotId).name}</h3>${rows}` +
    (best ? `<p class="panel-note" style="margin-top:.6em">Best of the day: <strong>${speciesById(best.speciesId).name}</strong>, ${best.kg.toFixed(2)} kg.</p>` : "") +
    `<div class="log-total"><span>What the day is worth</span><strong>${dayWorth()}c</strong></div>` +
    `<p class="panel-note" style="margin-top:.5em">Sold so far ${state.soldToday}c · still in the creel ${creelValue()}c (${state.creel.length} fish).</p>` +
    `<button id="btn-sell" class="wide-btn gold" type="button" ${state.creel.length ? "" : "disabled"}>` +
    `Sell the creel for ${creelValue()}c</button>`;
}

function shopHtml() {
  const rows = GEAR.map((g) => {
    const tier = state.gear[g.id];
    const next = tier + 1;
    const pips = "●".repeat(tier + 1) + "○".repeat(2 - tier);
    const action = next < g.tiers.length
      ? `<button type="button" data-buy="${g.id}" ${state.coins >= g.prices[next] ? "" : "disabled"}>Buy · ${g.prices[next]}c</button>`
      : `<button type="button" disabled>Finest made</button>`;
    return `<div class="shop-row"><span><span class="shop-name">${g.name}: ${g.tiers[tier]}</span> ` +
      `<span class="pips">${pips}</span><br><span class="shop-blurb">${g.blurb}` +
      (next < g.tiers.length ? ` Next: ${g.tiers[next]}.` : "") +
      `</span></span>${action}</div>`;
  }).join("");
  return `<p class="panel-note">Coins in pocket: <strong style="color:#ffd166">${state.coins}c</strong>. ` +
    `Bait is paid per cast — worms free, shrimp 4c, glow lure 9c.</p>` +
    `<h3>Gear</h3>${rows}` +
    `<button id="btn-sell" class="wide-btn gold" type="button" ${state.creel.length ? "" : "disabled"}>` +
    `Sell the creel (${state.creel.length} fish) for ${creelValue()}c</button>` +
    `<p class="panel-note" style="margin-top:.6em">Dusk fish pay best and fight hardest. ` +
    `A glow lure past the Deep Buoy after 18:00 is how legends start.</p>`;
}

function sellCreel() {
  if (!state.creel.length) return;
  const total = creelValue();
  state.coins += total;
  state.soldToday += total;
  for (const c of state.log) if (!c.sold) c.sold = true;
  state.creel = [];
  sfx.coin();
  toast(`The hut pays ${total}c and wishes you fair water.`);
  updateHud();
  renderPanel();
}

function buyGear(id) {
  const g = GEAR.find((x) => x.id === id);
  const next = state.gear[id] + 1;
  if (next >= g.tiers.length) return;
  if (state.coins < g.prices[next]) {
    sfx.denied();
    toast("Not enough coins — the creel first, then the gear.");
    return;
  }
  state.coins -= g.prices[next];
  state.gear[id] = next;
  sfx.buy();
  toast(`${g.tiers[next]} — feel the difference on the next cast.`);
  updateHud();
  renderPanel();
}

// ------------------------------------------------------------ the cast

function rodTipApprox() {
  const ang = state.aim;
  return { x: 222 + Math.cos(ang) * 300, y: WATER_Y - 160 + Math.sin(ang) * 300 };
}

function beginCharge() {
  if (state.mode !== "idle") return;
  const bait = baitById(state.baitId);
  if (state.coins < bait.cost) {
    toast(`No coins for ${bait.name} — back to honest worms.`);
    state.baitId = "worm";
    updateHud();
  }
  state.mode = "charging";
  state.power = 0;
  state.powerDir = 1;
  sfx.castCharge();
  showMeter("Cast power", "Release in the green for the deep, wary water");
}

function releaseCast() {
  if (state.mode !== "charging") return;
  hideMeter();
  const bait = baitById(state.baitId);
  state.coins -= bait.cost;
  state.hour = Math.min(20, state.hour + 0.28);
  state.lastCastAt = state.t;
  const tip = rodTipApprox();
  const speed = 330 + state.power * 560 + state.gear.rod * 55;
  state.projectile = {
    x: tip.x, y: tip.y,
    vx: Math.cos(state.aim) * speed,
    vy: Math.sin(state.aim) * speed,
    power: state.power,
  };
  state.mode = "casting";
  sfx.castThrow();
  setPrompt("");
  updateHud();
}

function landCast(x) {
  const bx = Math.max(440, Math.min(1175, x));
  state.bobber = { x: bx, y: WATER_Y };
  state.castFrac = (bx - 440) / 735;
  state.mode = "waiting";
  const bait = baitById(state.baitId);
  const spot = spotById(state.spotId);
  const waitSecs = rand(1.6, 4.6) / (bait.pull * (0.75 + spot.clarity * 0.4));
  state.wait = {
    biteAt: state.t + waitSecs,
    nibbles: [state.t + waitSecs * rand(0.3, 0.55), state.t + waitSecs * rand(0.65, 0.85)],
    dippedUntil: 0,
    species: pickSpecies(rng, state.spotId, state.hour, state.baitId, state.castFrac, bait.rare),
  };
  splashAt(bx, WATER_Y, 14, 0.7);
  ripple(bx, WATER_Y + 3);
  sfx.plop();
  setPrompt(state.castFrac > 0.72 ? "A long cast, into the deep green…" : "The bobber settles. Watch it like it owes you money.");
}

// ------------------------------------------------------- bite and fight

function startBite() {
  state.mode = "bite";
  state.wait.biteEnds = state.t + 0.95;
  state.wait.dippedUntil = state.t + 0.95;
  splashAt(state.bobber.x, WATER_Y, 10, 0.6);
  sfx.bite();
  setPrompt("STRIKE! Click or Space — now!");
}

function strike() {
  if (state.mode !== "bite") return;
  const elapsed = 0.95 - (state.wait.biteEnds - state.t);
  const perfect = elapsed < 0.38;
  const species = state.wait.species;
  const caught = rollCatch(rng, species);
  state.hooked = {
    species, caught,
    dist: 0.5 + state.castFrac * 0.42,
    tension: perfect ? 0.42 : 0.3,
    overTension: 0,
    slack: 0,
    surge: 0,
    surgeTimer: rand(1.1, 2.2),
    x: state.bobber.x,
    y: WATER_Y + 90,
    phase: rand(0, 6),
    perfect,
    reeling: false,
    reelSpin: 0,
    leap: 0,
  };
  state.mode = "fight";
  state.wait = null;
  splashAt(state.bobber.x, WATER_Y, perfect ? 30 : 20, 1.1);
  if (perfect) sfx.hookPerfect(); else sfx.hookGood();
  sfx.splash(true);
  toast(perfect ? "Perfect hook! It never saw the strike coming." : "Hooked! Mind the tension needle.");
  $("fight-box").hidden = false;
  $("fight-name").textContent = species.stars >= 4 ? "Something heavy is on…" : "Fish on!";
  showMeter("Line tension", "Hold to reel · release on the surge · keep the needle green");
  setPrompt("");
}

function missBite() {
  state.mode = "idle";
  state.bobber = null;
  state.wait = null;
  sfx.escape();
  toast("Too slow — it spits the bait and tells the others.");
  refreshPrompt();
}

function updateFight(dt) {
  const f = state.hooked;
  const holding = input.held;
  f.reeling = holding;
  f.phase += dt * (6 + f.species.fight * 7);

  // Surge cycle: calm, a telegraphed run, then tired.
  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0) {
    f.surge = f.surge > 0 ? 0 : 1;
    f.surgeTimer = f.surge ? rand(0.7, 1.4) * (0.6 + f.species.fight) : rand(1.2, 2.6) - f.species.fight * 0.7;
    if (f.surge) {
      splashAt(f.x, WATER_Y, 16, 0.9);
      sfx.splash();
    }
  }
  const surgePower = f.surge ? 1 + f.species.fight * 1.5 : 1;

  if (holding) {
    const gain = (0.34 + f.species.fight * 0.3) * surgePower * (1 - state.gear.line * 0.16);
    f.tension += gain * dt;
    const reelRate = (0.085 + state.gear.reel * 0.028) * (f.surge ? 0.35 : 1) * (1.15 - f.species.fight * 0.55);
    if (f.tension < 0.96) f.dist -= reelRate * dt;
    f.reelSpin += dt * 14;
    if (rng() < dt * 9) sfx.reelClick();
    if (f.tension > 0.85 && rng() < dt * 5) sfx.strain();
  } else {
    f.tension -= 0.55 * dt;
    if (f.surge) f.dist += 0.03 * f.species.fight * dt; // it takes line back
  }
  f.tension = Math.max(0, Math.min(1.12, f.tension));

  if (f.tension >= 1) {
    f.overTension += dt;
    if (f.overTension > 0.32 + state.gear.line * 0.22) return snapLine();
  } else {
    f.overTension = Math.max(0, f.overTension - dt * 2);
  }
  if (!holding && f.tension < 0.07 && f.dist > 0.16) {
    f.slack += dt;
    if (f.slack > 2.4) return fishEscapes();
  } else {
    f.slack = Math.max(0, f.slack - dt * 1.5);
  }

  // The fish rides the line: far and deep at first, up and thrashing late.
  const targetX = 400 + f.dist * (state.bobber.x - 400);
  const depth = spotById(state.spotId).depth * 150 * (0.35 + f.dist * 0.65);
  const targetY = WATER_Y + depth - (f.surge ? 46 : 0) - (1 - f.dist) * 30;
  f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
  f.y += (targetY - f.y) * Math.min(1, dt * 2.6);
  if (f.y < WATER_Y + 26 && rng() < dt * 7) splashAt(f.x, WATER_Y, 6, 0.55);

  $("fight-progress").style.width = `${Math.round((1 - f.dist) * 100)}%`;
  updateMeter(f.tension, f.surge ? "It surges — ease off!" : holding ? "Reeling… watch the needle" : "Hold to reel it in");

  if (f.dist <= 0.03) landFish();
}

function endFight() {
  state.hooked = null;
  state.bobber = null;
  $("fight-box").hidden = true;
  hideMeter();
}

function snapLine() {
  const name = state.hooked.species.name;
  endFight();
  state.mode = "idle";
  sfx.snap();
  toast(`The line snaps! The ${name} keeps the lure and the story.`);
  refreshPrompt();
}

function fishEscapes() {
  const name = state.hooked.species.name;
  endFight();
  state.mode = "idle";
  sfx.escape();
  toast(`Slack line — the ${name} shakes free at the last moment.`);
  refreshPrompt();
}

function landFish() {
  const f = state.hooked;
  const entry = { ...f.caught, hour: state.hour, spotId: state.spotId, sold: false };
  state.creel.push(entry);
  state.log.push(entry);
  if (!state.bestEver || entry.value > state.bestEver.value) state.bestEver = entry;
  splashAt(392, WATER_Y, 42, 1.5);
  endFight();
  state.mode = "card";
  sfx.splash(true);
  sfx.caught(f.species.stars);
  showCatchCard(f.species, entry, f.perfect);
  updateHud();
  if (state.panel) renderPanel();
}

function showCatchCard(species, entry, perfect) {
  $("catch-stars").textContent = stars(species.stars);
  $("catch-name").textContent = species.name;
  $("catch-stats").innerHTML =
    `${entry.kg.toFixed(2)} kg · ${entry.cm} cm · worth <strong>${entry.value}c</strong>` +
    (entry.trophy ? " · <strong>trophy size!</strong>" : "") +
    `<br>Creel: ${state.creel.length} fish · ${creelValue()}c — the day is worth ${dayWorth()}c`;
  $("catch-flavour").textContent =
    (perfect ? "Struck clean on the dip. " : "") +
    `Rarity: ${rarityLabel(species.stars)}. ` + FLAVOUR[species.stars - 1];
  const portrait = $("catch-portrait").getContext("2d");
  portrait.clearRect(0, 0, 340, 150);
  const len = Math.min(300, 120 + entry.kg * 26);
  drawFish(portrait, species, 170, 78, len, 1, 1.2, {});
  $("catch-card").hidden = false;
}

function dismissCard() {
  if (state.mode !== "card") return;
  $("catch-card").hidden = true;
  if (state.hour >= 19.85) return endDay();
  state.mode = "idle";
  refreshPrompt();
}

// ------------------------------------------------------------- day cycle

function endDay() {
  state.mode = "dayend";
  state.panel = null;
  renderPanel();
  const best = state.log.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  const verdict = dayWorth() >= 400 ? "A day the hut will talk about all winter."
    : dayWorth() >= 200 ? "A fine day's fishing by any measure."
    : dayWorth() >= 80 ? "An honest day. The lanterns approve."
    : "A quiet day — the fish were reading the same book you were.";
  $("day-end-title").textContent = `Day ${state.day}, weighed in`;
  $("day-end-body").innerHTML =
    `${state.log.length} fish caught` +
    (best ? ` · best was a <strong>${speciesById(best.speciesId).name}</strong> at ${best.kg.toFixed(2)} kg` : "") +
    `<br>The day was worth <strong>${dayWorth()}c</strong> ` +
    `(${state.soldToday}c sold, ${creelValue()}c still in the creel, auto-sold at dawn).<br>${verdict}`;
  $("day-end").hidden = false;
  sfx.dayEnd();
}

function nextDay() {
  if (state.creel.length) {
    state.coins += creelValue();
    state.creel = [];
  }
  state.day += 1;
  state.hour = 6.1;
  state.log = [];
  state.soldToday = 0;
  state.mode = "idle";
  state.bobber = null;
  $("day-end").hidden = true;
  seedSwimmers();
  toast(`Day ${state.day}. First light, flat water, full creel of hope.`);
  updateHud();
  refreshPrompt();
}

// ------------------------------------------------------------ particles

function splashAt(x, y, count, power) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + rand(-16, 16), y,
      vx: rand(-70, 70) * power, vy: rand(-230, -60) * power,
      r: rand(1.6, 4.2), life: rand(0.5, 1), foam: rng() < 0.4,
    });
  }
}

function ripple(x, y) {
  state.ripples.push({ x, y, r: 8, alpha: 0.55 });
}

function seedSwimmers() {
  const spot = spotById(state.spotId);
  state.swimmers = [];
  for (let i = 0; i < 6; i++) {
    const species = pickSpecies(rng, state.spotId, state.hour, "worm", rng(), 0);
    state.swimmers.push({
      species,
      x: rand(420, 1220),
      y: WATER_Y + 40 + rng() * spot.depth * 190,
      dir: rng() < 0.5 ? 1 : -1,
      speed: rand(14, 42),
      len: rand(46, 110) * (0.7 + species.stars * 0.16),
      phase: rand(0, 6),
    });
  }
}

// ---------------------------------------------------------------- meter

function showMeter(label, hint) {
  $("meter-box").hidden = false;
  $("meter-label").textContent = label;
  $("meter-hint").textContent = hint;
  const zone = $("meter-zone");
  if (label === "Cast power") {
    zone.style.left = "68%"; zone.style.width = "32%";
    zone.style.background = "rgba(110,210,130,0.4)";
  } else {
    zone.style.left = "38%"; zone.style.width = "42%";
    zone.style.background = "rgba(110,210,130,0.55)";
  }
}

function updateMeter(frac, hint) {
  const clamped = Math.max(0, Math.min(1, frac));
  $("meter-fill").style.width = `${clamped * 100}%`;
  $("meter-needle").style.left = `calc(${clamped * 100}% - 2px)`;
  $("meter-fill").style.background = frac > 0.92
    ? "#e4572e" : frac > 0.8 ? "linear-gradient(90deg,#7fc8a9,#ffd166,#e4572e)" : "";
  if (hint) $("meter-hint").textContent = hint;
}

function hideMeter() {
  $("meter-box").hidden = true;
}

function refreshPrompt() {
  if (state.mode !== "idle") return;
  if (state.hour >= 19.85) return endDay();
  setPrompt("Aim with the mouse · hold to charge the cast · release to throw");
}

// ---------------------------------------------------------------- input

const input = { held: false, mouseX: 900, mouseY: 200 };

function press() {
  ensureAudio();
  if (state.mode === "splash" || state.mode === "dayend") return;
  if (state.mode === "card") return dismissCard();
  if (state.mode === "bite") return strike();
  if (state.mode === "idle") return beginCharge();
}

function release() {
  if (state.mode === "charging") releaseCast();
}

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = ((e.clientX - rect.left) / rect.width) * W;
  input.mouseY = ((e.clientY - rect.top) / rect.height) * H;
  const grip = { x: 222, y: WATER_Y - 160 };
  const ang = Math.atan2(input.mouseY - grip.y, Math.max(60, input.mouseX - grip.x));
  state.aim = Math.max(-1.25, Math.min(-0.18, ang));
});
canvas.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  input.held = true;
  press();
});
window.addEventListener("mouseup", () => {
  input.held = false;
  release();
});
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space") {
    e.preventDefault();
    input.held = true;
    press();
  } else if (e.key === "1" || e.key === "2" || e.key === "3") {
    chooseSpot(SPOTS[Number(e.key) - 1].id);
  } else if (e.key === "l" || e.key === "L") openPanel("log");
  else if (e.key === "b" || e.key === "B") openPanel("shop");
  else if (e.key === "m" || e.key === "M") toggleMute();
  else if (e.key === "Escape") { state.panel = null; renderPanel(); }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    input.held = false;
    release();
  }
});

function toggleMute() {
  state.muted = setMuted(!state.muted);
  $("btn-mute").textContent = state.muted ? "Sound off" : "Sound on";
}

$("btn-play").addEventListener("click", () => {
  ensureAudio();
  $("splash").style.display = "none";
  state.mode = "idle";
  toast("Dawn on the pier. The perch are already gossiping.");
  refreshPrompt();
});
$("btn-next-day").addEventListener("click", nextDay);
$("btn-log").addEventListener("click", () => openPanel("log"));
$("btn-shop").addEventListener("click", () => openPanel("shop"));
$("btn-mute").addEventListener("click", toggleMute);
$("panel-close").addEventListener("click", () => { state.panel = null; renderPanel(); });
$("catch-ok").addEventListener("click", dismissCard);

// ------------------------------------------------------------- rendering

function rodPose() {
  const f = state.hooked;
  if (state.mode === "charging") {
    return { rodAngle: state.aim - state.power * 0.55, bend: state.power * 0.5, lean: -0.04, reelSpin: 0 };
  }
  if (state.mode === "casting") {
    const since = state.t - state.lastCastAt;
    const swing = Math.max(0, 1 - since * 3.2);
    return { rodAngle: state.aim + swing * 0.5, bend: swing * 0.3, lean: 0.05, reelSpin: 0 };
  }
  if (f) {
    const ang = Math.atan2(f.y - (WATER_Y - 160), f.x - 222);
    return {
      rodAngle: Math.max(-1.15, Math.min(-0.22, ang - 0.95)),
      bend: 0.25 + f.tension * 0.75,
      lean: 0.03 + f.tension * 0.05,
      reelSpin: f.reelSpin,
    };
  }
  if (state.mode === "waiting" || state.mode === "bite") {
    return { rodAngle: -0.4 + Math.sin(state.t * 1.4) * 0.02, bend: 0.12, lean: 0.01, reelSpin: 0 };
  }
  return { rodAngle: state.aim, bend: 0.05, lean: 0, reelSpin: 0 };
}

function drawLine(tip) {
  ctx.strokeStyle = "rgba(240,246,250,0.85)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  if (state.projectile) {
    ctx.quadraticCurveTo(
      (tip.x + state.projectile.x) / 2, Math.min(tip.y, state.projectile.y) - 30,
      state.projectile.x, state.projectile.y,
    );
  } else if (state.hooked) {
    const f = state.hooked;
    const sag = (1 - f.tension) * 60;
    ctx.quadraticCurveTo((tip.x + f.x) / 2, (tip.y + f.y) / 2 + sag, f.x - 6, f.y - 4);
  } else if (state.bobber) {
    const dipped = state.wait && state.t < state.wait.dippedUntil;
    ctx.quadraticCurveTo(
      (tip.x + state.bobber.x) / 2, (tip.y + WATER_Y) / 2 + 46,
      state.bobber.x, WATER_Y - (dipped ? 4 : 14),
    );
  } else {
    // Idle: the lure dangles from the tip, swaying.
    const sway = Math.sin(state.t * 1.8) * 7;
    ctx.lineTo(tip.x + sway, tip.y + 64);
    ctx.stroke();
    ctx.fillStyle = state.baitId === "glow" ? "#ffd166" : "#c8503c";
    ctx.beginPath();
    ctx.arc(tip.x + sway, tip.y + 70, 5, 0, Math.PI * 2);
    ctx.fill();
    if (state.baitId === "glow") {
      const glow = ctx.createRadialGradient(tip.x + sway, tip.y + 70, 0, tip.x + sway, tip.y + 70, 26);
      glow.addColorStop(0, "rgba(255,209,102,0.7)");
      glow.addColorStop(1, "rgba(255,209,102,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tip.x + sway, tip.y + 70, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.stroke();
}

function drawAimGuide(tip) {
  if (state.mode !== "idle" && state.mode !== "charging") return;
  const power = state.mode === "charging" ? state.power : 0.55;
  const speed = 330 + power * 560 + state.gear.rod * 55;
  let x = tip.x, y = tip.y;
  let vx = Math.cos(state.aim) * speed;
  let vy = Math.sin(state.aim) * speed;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 26; i++) {
    const dt = 0.055;
    vy += 620 * dt;
    x += vx * dt;
    y += vy * dt;
    if (y > WATER_Y) break;
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 3 - i * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (y >= WATER_Y && x > 400) {
    ctx.strokeStyle = "rgba(255,209,102,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.min(1175, x), WATER_Y + 3, 26, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render() {
  const pal = paletteAt(state.hour);
  const spot = spotById(state.spotId);
  drawSky(ctx, state.t, pal);
  drawWater(ctx, state.t, pal, spot);

  // Ambient swimmers, dimmer the deeper and murkier the spot.
  for (const s of state.swimmers) {
    drawFish(ctx, s.species, s.x, s.y, s.len, s.dir, s.phase, {
      silhouette: true, alpha: 0.16 + spot.clarity * 0.3,
    });
  }

  // The hooked fish, full colour, on the end of the line.
  if (state.hooked) {
    const f = state.hooked;
    const len = Math.min(300, 110 + f.caught.kg * 30);
    const leapY = f.leap > 0 ? Math.sin(f.leap * Math.PI) * -86 : 0;
    drawFish(ctx, f.species, f.x, f.y + leapY, len, f.surge ? 1 : -1, f.phase, {});
    if (f.y + leapY < WATER_Y + 30) {
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(f.x, WATER_Y + 4, len * 0.42, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tip = drawPierAndFisher(ctx, state.t, pal, rodPose());
  drawAimGuide(tip);
  drawLine(tip);

  if (state.projectile) {
    ctx.fillStyle = "#d84a35";
    ctx.beginPath();
    ctx.arc(state.projectile.x, state.projectile.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2ede2";
    ctx.beginPath();
    ctx.arc(state.projectile.x, state.projectile.y + 3, 7, 0, Math.PI);
    ctx.fill();
  }
  if (state.bobber && !state.hooked) {
    const dipped = state.wait && state.t < state.wait.dippedUntil;
    drawBobber(ctx, state.bobber.x, WATER_Y, state.t, dipped);
    if (state.mode === "bite") {
      const pulse = 1 + Math.sin(state.t * 16) * 0.14;
      ctx.save();
      ctx.translate(state.bobber.x, WATER_Y - 74);
      ctx.scale(pulse, pulse);
      ctx.font = "bold 64px Georgia, serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(90,30,10,0.85)";
      ctx.strokeText("!", 0, 0);
      ctx.fillStyle = "#ffd166";
      ctx.fillText("!", 0, 0);
      ctx.restore();
    }
  }

  for (const r of state.ripples) drawRipple(ctx, r.x, r.y, r.r, r.alpha);
  drawSplash(ctx, state.particles);
}

// ---------------------------------------------------------------- update

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  state.t += dt;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  // Swimmers patrol their water.
  for (const s of state.swimmers) {
    s.phase += dt * 5;
    s.x += s.dir * s.speed * dt;
    s.y += Math.sin(state.t * 0.9 + s.phase) * 6 * dt;
    if (s.x > 1260) s.dir = -1;
    if (s.x < 400) s.dir = 1;
  }
  // Particles and ripples.
  for (const p of state.particles) {
    p.vy += 640 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < WATER_Y + 26);
  for (const r of state.ripples) {
    r.r += dt * 46;
    r.alpha -= dt * 0.5;
  }
  state.ripples = state.ripples.filter((r) => r.alpha > 0);
  if (state.bobber && rng() < dt * 0.7) ripple(state.bobber.x, WATER_Y + 3);
  if (rng() < dt * 0.03) sfx.gull();

  if (state.shot) return; // staged screenshots hold their pose

  if (state.mode === "charging") {
    state.power += state.powerDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    updateMeter(state.power, state.power > 0.68 ? "Deep water — release!" : "Release in the green for the deep, wary water");
  } else if (state.mode === "casting" && state.projectile) {
    const p = state.projectile;
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y >= WATER_Y) {
      state.projectile = null;
      landCast(p.x);
    }
  } else if (state.mode === "waiting" && state.wait) {
    // A curious fish rises toward the bobber before it commits.
    const near = state.swimmers[0];
    if (near && state.bobber) {
      near.x += (state.bobber.x - 60 - near.x) * dt * 0.7;
      near.y += (WATER_Y + 52 - near.y) * dt * 0.7;
      near.dir = near.x < state.bobber.x ? 1 : -1;
    }
    for (const nibbleAt of state.wait.nibbles) {
      if (Math.abs(state.t - nibbleAt) < dt) {
        state.wait.dippedUntil = state.t + 0.22;
        ripple(state.bobber.x, WATER_Y + 3);
        sfx.nibble();
      }
    }
    if (state.t >= state.wait.biteAt) startBite();
  } else if (state.mode === "bite" && state.wait) {
    if (state.t >= state.wait.biteEnds) missBite();
  } else if (state.mode === "fight" && state.hooked) {
    updateFight(dt);
  }
}

// ------------------------------------------------- staged screenshot poses
// ?shot=1..4 arranges real game states for the maker's screenshots: the
// same rendering and HUD a player sees, posed at the good moments.

function stageShot(n) {
  rng = seeded(20261214);
  $("splash").style.display = "none";
  const presetLog = [
    { speciesId: "perch", kg: 0.62, cm: 31, value: 18, trophy: false, hour: 7.2, spotId: "pier", sold: true },
    { speciesId: "trout", kg: 1.24, cm: 44, value: 55, trophy: false, hour: 9.6, spotId: "cove", sold: true },
    { speciesId: "bream", kg: 1.48, cm: 47, value: 44, trophy: false, hour: 12.4, spotId: "pier", sold: false },
    { speciesId: "pike", kg: 2.87, cm: 68, value: 149, trophy: false, hour: 15.8, spotId: "cove", sold: false },
  ];
  if (n === 1) {
    // Cover: golden hour at the Deep Buoy, a sturgeon leaping on the line,
    // tension needle in the green, log open showing the day's worth.
    state.spotId = "deep";
    state.baitId = "shrimp";
    state.hour = 17.7;
    state.coins = 128;
    state.log = presetLog;
    state.soldToday = 73;
    state.creel = presetLog.filter((c) => !c.sold);
    seedSwimmers();
    state.mode = "fight";
    state.bobber = { x: 1020, y: WATER_Y };
    state.castFrac = 0.79;
    const species = speciesById("sturgeon");
    state.hooked = {
      species, caught: { speciesId: "sturgeon", kg: 5.4, cm: 96, value: 389, trophy: false },
      dist: 0.42, tension: 0.66, overTension: 0, slack: 0, surge: 1, surgeTimer: 9,
      x: 668, y: WATER_Y + 8, phase: 2.1, perfect: true, reeling: true, reelSpin: 2.4, leap: 0.42,
    };
    splashAt(668, WATER_Y, 46, 1.5);
    ripple(668, WATER_Y + 4);
    $("fight-box").hidden = false;
    $("fight-name").textContent = "Something heavy is on…";
    $("fight-progress").style.width = "58%";
    showMeter("Line tension", "It surges — ease off, then reel it home");
    updateMeter(0.66);
    state.panel = "log";
    renderPanel();
    toast("Perfect hook!", 30);
  } else if (n === 2) {
    // Morning in Reed Cove: the catch card for an Ember Koi, log beside it.
    state.spotId = "cove";
    state.baitId = "shrimp";
    state.hour = 9.4;
    state.coins = 86;
    state.log = [...presetLog.slice(0, 2),
      { speciesId: "koi", kg: 1.86, cm: 57, value: 128, trophy: true, hour: 9.4, spotId: "cove", sold: false }];
    state.soldToday = 73;
    state.creel = [state.log[2]];
    seedSwimmers();
    state.mode = "card";
    showCatchCard(speciesById("koi"), state.log[2], true);
  } else if (n === 3) {
    // Dusk at the buoy: glow lure down, bobber dipped, the strike moment.
    state.spotId = "deep";
    state.baitId = "glow";
    state.hour = 19.25;
    state.coins = 214;
    state.log = presetLog;
    state.soldToday = 73;
    state.creel = presetLog.filter((c) => !c.sold);
    seedSwimmers();
    state.mode = "bite";
    state.bobber = { x: 884, y: WATER_Y };
    state.castFrac = 0.6;
    state.wait = { biteAt: 0, biteEnds: 1e9, nibbles: [], dippedUntil: 1e9, species: speciesById("catfish") };
    const near = state.swimmers[0];
    near.species = speciesById("catfish");
    near.x = 806; near.y = WATER_Y + 54; near.dir = 1; near.len = 150;
    splashAt(884, WATER_Y, 18, 0.8);
    ripple(884, WATER_Y + 3);
    setPrompt("STRIKE! Click or Space — now!");
  } else if (n === 4) {
    // Lantern-light: the hut shop open, creel full, gear to spend on.
    state.spotId = "pier";
    state.baitId = "glow";
    state.hour = 18.9;
    state.coins = 342;
    state.gear = { rod: 1, line: 1, reel: 0 };
    state.log = presetLog;
    state.soldToday = 73;
    state.creel = presetLog.filter((c) => !c.sold);
    seedSwimmers();
    state.mode = "idle";
    state.aim = -0.52;
    state.panel = "shop";
    renderPanel();
    setPrompt("One last cast into the dusk");
  }
  updateHud();
}

// ------------------------------------------------------------------ boot

buildSpotTabs();
buildBaitList();
seedSwimmers();
updateHud();
if (state.shot) stageShot(Number(state.shot));
requestAnimationFrame(frame);
