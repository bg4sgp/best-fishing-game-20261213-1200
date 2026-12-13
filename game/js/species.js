// Lantern Tide — the fish of the bay, the spots, the baits and the gear.
// Every species knows where it lives, when it feeds, what tempts it, how
// hard it fights, and what the hut will pay for it by weight.

export const SPOTS = [
  {
    id: "pier", name: "The Pier", key: "1",
    blurb: "Shallow, friendly water under the planks. Best at dawn.",
    depth: 0.35, clarity: 0.85, hue: 0,
  },
  {
    id: "cove", name: "Reed Cove", key: "2",
    blurb: "Weedy margins and shy, pretty fish. Shrimp country.",
    depth: 0.55, clarity: 0.6, hue: 18,
  },
  {
    id: "deep", name: "Deep Buoy", key: "3",
    blurb: "Cold green water past the marker. Big mouths, thin line.",
    depth: 0.9, clarity: 0.45, hue: -14,
  },
];

export const BAITS = [
  { id: "worm", name: "Garden Worm", cost: 0, blurb: "Free, honest, shallow-water fare.", pull: 1.0, rare: 0 },
  { id: "shrimp", name: "Brine Shrimp", cost: 4, blurb: "The cove fish cannot leave it alone.", pull: 1.35, rare: 0.12 },
  { id: "glow", name: "Glow Lure", cost: 9, blurb: "A lantern in miniature. Dusk magic.", pull: 1.15, rare: 0.3 },
];

// body / belly / fin colours, pattern kind, size in kg, fight 0..1,
// spots it haunts, hours it feeds [from,to], bait it loves, coins per kg.
export const SPECIES = [
  { id: "minnow", name: "Silver Minnow", stars: 1, body: "#b9cdd6", belly: "#eef4f2", fin: "#8fb2bd", pattern: "plain",
    kg: [0.05, 0.3], fight: 0.08, spots: ["pier", "cove"], hours: [6, 20], loves: "worm", price: 14 },
  { id: "perch", name: "Amber Perch", stars: 1, body: "#d99a3d", belly: "#f6dfae", fin: "#b96f24", pattern: "bars",
    kg: [0.2, 0.9], fight: 0.22, spots: ["pier", "cove"], hours: [6, 18], loves: "worm", price: 22 },
  { id: "bream", name: "Moon Bream", stars: 2, body: "#9db8c9", belly: "#e8eef0", fin: "#6d8ea3", pattern: "scales",
    kg: [0.4, 1.6], fight: 0.3, spots: ["pier", "deep"], hours: [7, 20], loves: "shrimp", price: 30 },
  { id: "koi", name: "Ember Koi", stars: 3, body: "#e8e2d4", belly: "#fbf6ea", fin: "#d96b3a", pattern: "patches",
    kg: [0.6, 2.2], fight: 0.38, spots: ["cove"], hours: [6, 12], loves: "shrimp", price: 58 },
  { id: "trout", name: "Speckled Trout", stars: 2, body: "#7d9b76", belly: "#e9e4c8", fin: "#5d7d58", pattern: "speckles",
    kg: [0.3, 1.8], fight: 0.45, spots: ["cove", "pier"], hours: [6, 11], loves: "worm", price: 44 },
  { id: "pike", name: "Reed Pike", stars: 3, body: "#5f7d4a", belly: "#d8ddb4", fin: "#42592f", pattern: "speckles",
    kg: [0.8, 3.6], fight: 0.62, spots: ["cove"], hours: [8, 19], loves: "shrimp", price: 52 },
  { id: "catfish", name: "Lantern Catfish", stars: 3, body: "#5a5f7d", belly: "#c9c4d8", fin: "#3f4360", pattern: "plain",
    kg: [1.0, 4.5], fight: 0.58, spots: ["deep", "cove"], hours: [15, 20], loves: "glow", price: 48 },
  { id: "mackerel", name: "Storm Mackerel", stars: 2, body: "#4a7d9b", belly: "#dcebf0", fin: "#2f5a75", pattern: "bars",
    kg: [0.3, 1.4], fight: 0.5, spots: ["deep", "pier"], hours: [9, 17], loves: "shrimp", price: 40 },
  { id: "eel", name: "Glass Eel", stars: 4, body: "#a8c8b8", belly: "#eef6ee", fin: "#7ba893", pattern: "eel",
    kg: [0.4, 1.9], fight: 0.55, spots: ["deep"], hours: [17, 20], loves: "glow", price: 95 },
  { id: "sturgeon", name: "Old Sturgeon", stars: 4, body: "#6d6a5e", belly: "#cfc9b4", fin: "#4c4a3f", pattern: "plates",
    kg: [2.5, 8.0], fight: 0.8, spots: ["deep"], hours: [6, 20], loves: "shrimp", price: 72 },
  { id: "sunfish", name: "Sunspot", stars: 3, body: "#e0b83a", belly: "#fbeec0", fin: "#c47f1e", pattern: "spot",
    kg: [0.2, 0.8], fight: 0.34, spots: ["cove", "pier"], hours: [10, 16], loves: "worm", price: 66 },
  { id: "leviathan", name: "The Lantern Leviathan", stars: 5, body: "#2e4a63", belly: "#9fc4d8", fin: "#e8a33a", pattern: "glow",
    kg: [6.0, 14.0], fight: 0.97, spots: ["deep"], hours: [18, 20], loves: "glow", price: 160 },
];

export const GEAR = [
  { id: "rod", name: "Rod", tiers: ["Bamboo Pole", "Cork & Carbon", "Tournament Blank"],
    prices: [0, 90, 240], blurb: "A stiffer blank casts farther and cushions surges." },
  { id: "line", name: "Line", tiers: ["Twine 4 lb", "Braided 10 lb", "Ghostwire 20 lb"],
    prices: [0, 70, 200], blurb: "Stronger line forgives a heavy hand on the reel." },
  { id: "reel", name: "Reel", tiers: ["Hand Spool", "Smooth Drag", "Lanternworks Pro"],
    prices: [0, 80, 220], blurb: "A faster reel wins line back before the fish turns." },
];

// How the pier talks about a fish of this rarity.
export function rarityLabel(stars) {
  return ["", "common as gossip", "a fair catch", "the pier notices",
    "old hands go quiet", "a lantern-lit legend"][stars] || "";
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) || SPOTS[0];
}

export function baitById(id) {
  return BAITS.find((b) => b.id === id) || BAITS[0];
}

// Which fish is eyeing this bait, here, at this hour? Weighted by rarity,
// habitat, feeding hours, bait love and how far out the cast landed.
export function pickSpecies(rng, spotId, hour, baitId, castFrac, rareBoost) {
  const pool = [];
  for (const s of SPECIES) {
    if (!s.spots.includes(spotId)) continue;
    const inHours = hour >= s.hours[0] && hour <= s.hours[1];
    let w = Math.pow(0.42, s.stars - 1);
    if (!inHours) w *= 0.06;
    if (s.loves === baitId) w *= 2.6;
    if (s.stars >= 4) w *= 0.25 + castFrac * 1.5 + rareBoost;
    if (s.stars <= 2) w *= 1.25 - castFrac * 0.5;
    pool.push([s, w]);
  }
  let total = 0;
  for (const [, w] of pool) total += w;
  let roll = rng() * total;
  for (const [s, w] of pool) {
    roll -= w;
    if (roll <= 0) return s;
  }
  return pool[pool.length - 1][0];
}

// A caught fish: weight rolled toward the small end, length from weight,
// value from the hut's price per kilo with a trophy premium near max size.
export function rollCatch(rng, species) {
  const t = Math.pow(rng(), 1.6);
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const cm = Math.round(14 * Math.cbrt(kg * 9) + species.stars * 2);
  const trophy = t > 0.82 ? 1.6 : t > 0.6 ? 1.25 : 1;
  const value = Math.max(1, Math.round(kg * species.price * trophy));
  return { speciesId: species.id, kg: Math.round(kg * 100) / 100, cm, value, trophy: t > 0.82 };
}
