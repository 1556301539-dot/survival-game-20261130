// 雾岛求生 — 全局常量与配方（原创设定）
export const CFG = {
  VIEW_W: 1280,
  VIEW_H: 800,
  WORLD_W: 2560,
  WORLD_H: 1920,
  TILE: 64,
  DAY_SECONDS: 90, // 一昼夜 90 秒
  PLAYER_R: 16,
  WALK_SPEED: 178,
  RUN_SPEED: 268,
  INTERACT_RANGE: 210, // 点击采集的最远距离
  ACTION_COOLDOWN: 0.34,
  CAMPFIRE_LIGHT: 270,
  PLAYER_LIGHT: 170,
  LIGHTHOUSE_LIGHT: 520,
  HUNGER_DRAIN: 100 / 300, // 饥饿每秒下降
  STAMINA_RUN_DRAIN: 13,
  STAMINA_REGEN: 16,
  CHOP_STAMINA: 4,
  WOLF_SPAWN_INTERVAL: 11,
  WOLF_DAMAGE: 8,
  BOAR_DAMAGE: 6,
};

// 物品定义：id -> { name, edible, hunger, hp, color }
export const ITEMS = {
  wood: { name: '木头', color: '#8a5a2b' },
  stone: { name: '石头', color: '#8d8d94' },
  berry: { name: '浆果', edible: true, hunger: 14, hp: 3, color: '#c0392b' },
  fish: { name: '生鱼', color: '#5b8fb9' },
  meat: { name: '生肉', color: '#d98a8a' },
  cookedFish: { name: '烤鱼', edible: true, hunger: 34, hp: 10, color: '#e67e22' },
  cookedMeat: { name: '烤肉', edible: true, hunger: 30, hp: 8, color: '#a0522d' },
};

// 工具定义：id -> { name, key }
export const TOOLS = {
  hand: { name: '空手', key: '1' },
  axe: { name: '石斧', key: '2' },
  pick: { name: '石镐', key: '3' },
  spear: { name: '长矛', key: '4' },
};

// 建造 / 合成配方
export const RECIPES = [
  { id: 'campfire', name: '篝火', cost: { wood: 5, stone: 3 }, place: true, desc: '夜晚回血，雾狼不敢靠近' },
  { id: 'wall', name: '木墙', cost: { wood: 3 }, place: true, desc: '挡住雾狼和野猪' },
  { id: 'hut', name: '木屋', cost: { wood: 10, stone: 5 }, place: true, desc: '夜里在屋内缓慢回血' },
  { id: 'spear', name: '长矛', cost: { wood: 2, stone: 1 }, place: false, desc: '攻击更远、伤害更高' },
];

export const LIGHTHOUSE_COST = { wood: 8, stone: 4 };
export const WIN_DAY = 3;

export const DAY_PHASES = [
  { from: 0.0, to: 0.5, name: '白天', light: 1.0 },
  { from: 0.5, to: 0.62, name: '黄昏', light: 0.62 },
  { from: 0.62, to: 0.92, name: '夜晚', light: 0.22 },
  { from: 0.92, to: 1.0, name: '黎明', light: 0.6 },
];

export function phaseAt(t) {
  for (const p of DAY_PHASES) if (t >= p.from && t < p.to) return p;
  return DAY_PHASES[0];
}

// 在两个昼夜亮度之间平滑插值
export function lightAt(t) {
  const points = [
    [0.0, 0.85], [0.08, 1.0], [0.42, 1.0], [0.55, 0.7],
    [0.66, 0.3], [0.8, 0.2], [0.9, 0.28], [0.96, 0.55], [1.0, 0.85],
  ];
  for (let i = 0; i < points.length - 1; i++) {
    const [t0, l0] = points[i];
    const [t1, l1] = points[i + 1];
    if (t >= t0 && t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return l0 + (l1 - l0) * k;
    }
  }
  return 1;
}
