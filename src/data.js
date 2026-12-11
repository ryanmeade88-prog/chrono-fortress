// Game Data: Map Grid, 6 Units, Enemy Archetypes, and 5 Waves

export const GRID_SIZE = 12;

// Waypoints on the 12x12 grid (x, y) forming the ancient Roman stone road
export const PATH_WAYPOINTS = [
  { x: 0, y: 3 },
  { x: 3, y: 3 },
  { x: 3, y: 1 },
  { x: 6, y: 1 },
  { x: 6, y: 5 },
  { x: 2, y: 5 },
  { x: 2, y: 8 },
  { x: 6, y: 8 },
  { x: 6, y: 10 },
  { x: 10, y: 10 },
  { x: 10, y: 7 },
  { x: 11, y: 7 }
];

// Build set of road tile keys "x,y"
export const ROAD_TILES = new Set();
for (let i = 0; i < PATH_WAYPOINTS.length - 1; i++) {
  const a = PATH_WAYPOINTS[i];
  const b = PATH_WAYPOINTS[i + 1];
  const dx = Math.sign(b.x - a.x);
  const dy = Math.sign(b.y - a.y);
  let cx = a.x;
  let cy = a.y;
  ROAD_TILES.add(`${cx},${cy}`);
  while (cx !== b.x || cy !== b.y) {
    cx += dx;
    cy += dy;
    ROAD_TILES.add(`${cx},${cy}`);
  }
}

// Decorative forest groves / boulders / torch posts (non-buildable)
export const FOREST_PROPS = [
  { x: 0, y: 0, type: 'pine' },
  { x: 1, y: 0, type: 'cypress' },
  { x: 2, y: 0, type: 'pine' },
  { x: 8, y: 0, type: 'pine' },
  { x: 9, y: 0, type: 'cypress' },
  { x: 10, y: 0, type: 'pine' },
  { x: 11, y: 0, type: 'pine' },
  { x: 0, y: 1, type: 'cypress' },
  { x: 1, y: 1, type: 'ruin' },
  { x: 10, y: 1, type: 'pine' },
  { x: 11, y: 1, type: 'cypress' },
  { x: 0, y: 2, type: 'pine' },
  { x: 11, y: 2, type: 'pine' },
  { x: 0, y: 5, type: 'pine' },
  { x: 0, y: 6, type: 'cypress' },
  { x: 0, y: 9, type: 'pine' },
  { x: 0, y: 10, type: 'pine' },
  { x: 0, y: 11, type: 'cypress' },
  { x: 1, y: 11, type: 'pine' },
  { x: 2, y: 11, type: 'ruin' },
  { x: 11, y: 11, type: 'pine' },
  { x: 8, y: 3, type: 'ruin' },
  { x: 9, y: 4, type: 'cypress' },
  { x: 4, y: 3, type: 'torch' },
  { x: 5, y: 6, type: 'torch' },
  { x: 8, y: 9, type: 'torch' },
  { x: 1, y: 4, type: 'torch' }
];

export const PROP_TILES = new Set(FOREST_PROPS.map((p) => `${p.x},${p.y}`));

export function isBuildableTile(gx, gy) {
  if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return false;
  const key = `${gx},${gy}`;
  if (ROAD_TILES.has(key) || PROP_TILES.has(key)) return false;
  // Keep fortress gate tile & adjacent buffer clear
  if (gx === 11 && (gy === 6 || gy === 7 || gy === 8)) return false;
  return true;
}

// 6 Playable Roman & Chrono-Tech Units
export const UNIT_DEFS = [
  {
    id: 'hastatus',
    name: 'Hastatus',
    icon: '⚔️',
    role: 'Vanguard Blade',
    cost: 70,
    range: 1.75,
    damage: 24,
    fireRate: 1.25,
    color: '#c43138',
    accent: '#f4d58d',
    projectile: 'slash',
    splash: 0.75,
    slow: 0,
    aura: false,
    desc: 'Frontline legionary. Strikes nearby ghosts with cleaving gladius arcs.'
  },
  {
    id: 'sagittarius',
    name: 'Sagittarius',
    icon: '🏹',
    role: 'Night Archer',
    cost: 90,
    range: 3.5,
    damage: 19,
    fireRate: 1.75,
    color: '#3f7d58',
    accent: '#e2c16b',
    projectile: 'arrow',
    splash: 0,
    slow: 0,
    aura: false,
    desc: 'Long-range Roman archer firing rapid moonlit arrows across clearings.'
  },
  {
    id: 'ballista',
    name: 'Ballista',
    icon: '🎯',
    role: 'Siege Bolt',
    cost: 140,
    range: 4.6,
    damage: 78,
    fireRate: 0.48,
    color: '#8f5f32',
    accent: '#f4d58d',
    projectile: 'bolt',
    splash: 0,
    slow: 0,
    aura: false,
    armorPiercing: true,
    desc: 'Heavy torsion siege engine. Pierces spectral armor with massive damage.'
  },
  {
    id: 'vestal',
    name: 'Ignis Vestal',
    icon: '🔥',
    role: 'Sacred Flame',
    cost: 125,
    range: 2.75,
    damage: 26,
    fireRate: 0.85,
    color: '#e86a24',
    accent: '#ffd166',
    projectile: 'fire',
    splash: 1.3,
    burnDps: 8,
    slow: 0,
    aura: false,
    desc: 'Hurls Greek-fire orbs that explode in area splash and scorch ghosts over time.'
  },
  {
    id: 'chronomancer',
    name: 'Chronomancer',
    icon: '⏳',
    role: 'Temporal Adept',
    cost: 135,
    range: 2.85,
    damage: 15,
    fireRate: 1.05,
    color: '#1b6b7a',
    accent: '#4deeea',
    projectile: 'chrono',
    splash: 0.95,
    slow: 0.44,
    aura: false,
    desc: 'Channels temporal rifts that slow ghostly legions by 44% and fracture their form.'
  },
  {
    id: 'praetorian',
    name: 'Aquilifer',
    icon: '🦅',
    role: 'War Banner',
    cost: 150,
    range: 2.6,
    damage: 18,
    fireRate: 1.0,
    color: '#6e2594',
    accent: '#f4d58d',
    projectile: 'pulse',
    splash: 0,
    slow: 0,
    aura: true,
    auraRadius: 2.5,
    desc: 'Imperial standard-bearer. Boosts nearby allies (+25% speed, +20% DMG) while fighting.'
  }
];

export const UNIT_MAP = Object.fromEntries(UNIT_DEFS.map((u) => [u.id, u]));

// Enemy Ghost Archetypes
export const ENEMY_TYPES = {
  umbra: {
    id: 'umbra',
    name: 'Umbra Legionary',
    hp: 75,
    speed: 1.25,
    armor: 0,
    reward: 14,
    livesCost: 1,
    radius: 0.28,
    color: '#7ef9ff',
    glow: 'rgba(126, 249, 255, 0.55)'
  },
  equites: {
    id: 'equites',
    name: 'Phantom Equites',
    hp: 65,
    speed: 2.15,
    armor: 0,
    reward: 16,
    livesCost: 1,
    radius: 0.3,
    color: '#a8ffcb',
    glow: 'rgba(168, 255, 203, 0.55)'
  },
  centurion: {
    id: 'centurion',
    name: 'Spectral Centurion',
    hp: 210,
    speed: 0.92,
    armor: 0.3,
    reward: 26,
    livesCost: 2,
    radius: 0.34,
    color: '#c792ea',
    glow: 'rgba(199, 146, 234, 0.6)'
  },
  praetorian_wraith: {
    id: 'praetorian_wraith',
    name: 'Wraith Praetorian',
    hp: 165,
    speed: 1.62,
    armor: 0.15,
    reward: 24,
    livesCost: 2,
    radius: 0.32,
    color: '#ff7eb6',
    glow: 'rgba(255, 126, 182, 0.6)'
  },
  emperor: {
    id: 'emperor',
    name: "Emperor's Shade",
    hp: 1150,
    speed: 0.72,
    armor: 0.35,
    reward: 120,
    livesCost: 5,
    radius: 0.48,
    isBoss: true,
    color: '#ffd166',
    glow: 'rgba(255, 209, 102, 0.75)'
  }
};

// 5 Handcrafted Waves
export const WAVES = [
  {
    title: 'WAVE I',
    subtitle: 'Scouts of the Mist',
    bonus: 25,
    groups: [
      { type: 'umbra', count: 10, interval: 1.05 }
    ]
  },
  {
    title: 'WAVE II',
    subtitle: 'Midnight Cavalry',
    bonus: 35,
    groups: [
      { type: 'umbra', count: 8, interval: 0.9 },
      { type: 'equites', count: 6, interval: 0.85 }
    ]
  },
  {
    title: 'WAVE III',
    subtitle: 'The Iron Phalanx',
    bonus: 45,
    groups: [
      { type: 'umbra', count: 10, interval: 0.75 },
      { type: 'centurion', count: 4, interval: 1.35 },
      { type: 'equites', count: 6, interval: 0.75 }
    ]
  },
  {
    title: 'WAVE IV',
    subtitle: 'Praetorian Haunting',
    bonus: 60,
    groups: [
      { type: 'centurion', count: 6, interval: 1.15 },
      { type: 'praetorian_wraith', count: 8, interval: 0.8 },
      { type: 'equites', count: 8, interval: 0.65 }
    ]
  },
  {
    title: 'WAVE V',
    subtitle: "Emperor's Reckoning",
    bonus: 100,
    groups: [
      { type: 'praetorian_wraith', count: 8, interval: 0.75 },
      { type: 'centurion', count: 6, interval: 1.0 },
      { type: 'emperor', count: 1, interval: 2.0 },
      { type: 'umbra', count: 8, interval: 0.6 }
    ]
  }
];
