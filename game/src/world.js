// 雾岛地形生成：草地 / 树林 / 岩石 / 湖泊 / 沙滩，全部由 seed 决定
import { CFG } from './config.js';
import { makeRng, hash2, clamp } from './random.js';

const TILE = CFG.TILE;
const COLS = Math.floor(CFG.WORLD_W / TILE);
const ROWS = Math.floor(CFG.WORLD_H / TILE);

// 湖泊椭圆（以格子为单位）
function lakeBlobs(rng) {
  const blobs = [];
  const n = 3;
  for (let i = 0; i < n; i++) {
    blobs.push({
      cx: rng.range(6, COLS - 7),
      cy: rng.range(5, ROWS - 6),
      rx: rng.range(2.6, 4.2),
      ry: rng.range(2.0, 3.4),
    });
  }
  return blobs;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push('grass');
    tiles.push(row);
  }

  // 外圈一格是海水
  for (let x = 0; x < COLS; x++) { tiles[0][x] = 'water'; tiles[ROWS - 1][x] = 'water'; }
  for (let y = 0; y < ROWS; y++) { tiles[y][0] = 'water'; tiles[y][COLS - 1] = 'water'; }

  // 湖泊
  const lakes = lakeBlobs(rng);
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      for (const L of lakes) {
        const dx = (x - L.cx) / L.rx, dy = (y - L.cy) / L.ry;
        if (dx * dx + dy * dy < 1) tiles[y][x] = 'water';
      }
    }
  }
  // 湖岸沙滩
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[y][x] !== 'grass') continue;
      let nearWater = false;
      for (let dy = -1; dy <= 1 && !nearWater; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (tiles[y + dy][x + dx] === 'water') nearWater = true;
      if (nearWater) tiles[y][x] = 'sand';
    }
  }
  // 树林斑块：用哈希噪声决定
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[y][x] !== 'grass') continue;
      const n = hash2(x * 3 + 11, y * 3 + 7) * 0.6 + hash2(x + 40, y + 9) * 0.4;
      if (n > 0.62) tiles[y][x] = 'forest';
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return 'water';
    return tiles[ty][tx];
  };
  const tileAtPx = (px, py) => tileAt(Math.floor(px / TILE), Math.floor(py / TILE));
  const isWaterPx = (px, py) => tileAtPx(px, py) === 'water';

  // 灯塔固定在北岸中央的石台上
  const lighthouse = { x: CFG.WORLD_W / 2, y: 150, lit: false, beamAngle: 0 };
  // 出生点：岛中央偏南的空地
  const spawn = { x: CFG.WORLD_W / 2, y: CFG.WORLD_H * 0.62 };

  const trees = [];
  const rocks = [];
  const bushes = [];
  const reeds = [];
  const flowers = [];

  function clearOf(px, py, r) {
    if (Math.hypot(px - spawn.x, py - spawn.y) < r + 130) return false;
    if (Math.hypot(px - lighthouse.x, py - lighthouse.y) < r + 170) return false;
    return true;
  }
  function scatter(list, count, minGap, okTile, mk) {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = rng.range(2 * TILE, CFG.WORLD_W - 2 * TILE);
      const y = rng.range(2 * TILE, CFG.WORLD_H - 2 * TILE);
      if (!okTile(tileAtPx(x, y))) continue;
      if (!clearOf(x, y, 0)) continue;
      let ok = true;
      for (const o of list) if (Math.hypot(o.x - x, o.y - y) < minGap) { ok = false; break; }
      if (!ok) continue;
      list.push(mk(x, y));
      placed++;
    }
  }

  scatter(trees, 130, 74, (t) => t === 'grass' || t === 'forest', (x, y) => ({
    x, y, hp: 3, maxHp: 3, kind: rng.pick(['pine', 'pine', 'oak']),
    phase: rng.range(0, Math.PI * 2), fallen: false, shade: rng.range(0.85, 1.1),
  }));
  scatter(rocks, 55, 90, (t) => t === 'grass' || t === 'forest' || t === 'sand', (x, y) => ({
    x, y, hp: 3, maxHp: 3, r: rng.range(15, 24), shade: rng.range(0.85, 1.1),
  }));
  scatter(bushes, 26, 110, (t) => t === 'grass' || t === 'forest', (x, y) => ({
    x, y, berries: 2, regrow: 0,
  }));
  // 湖边芦苇与野花装饰
  for (let i = 0; i < 90; i++) {
    const x = rng.range(2 * TILE, CFG.WORLD_W - 2 * TILE);
    const y = rng.range(2 * TILE, CFG.WORLD_H - 2 * TILE);
    if (tileAtPx(x, y) === 'sand') reeds.push({ x, y, phase: rng.range(0, 6) });
  }
  for (let i = 0; i < 70; i++) {
    const x = rng.range(2 * TILE, CFG.WORLD_W - 2 * TILE);
    const y = rng.range(2 * TILE, CFG.WORLD_H - 2 * TILE);
    const t = tileAtPx(x, y);
    if (t === 'grass' || t === 'forest') flowers.push({ x, y, color: rng.pick(['#e8e36a', '#e89ac0', '#f2f2f2']) });
  }

  // 钓鱼点：湖岸边的沙滩点
  const fishSpots = [];
  for (let y = 2; y < ROWS - 2; y++) {
    for (let x = 2; x < COLS - 2; x++) {
      if (tiles[y][x] === 'sand') {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (tiles[y + dy][x + dx] === 'water') {
            fishSpots.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
            break;
          }
        }
      }
    }
  }

  const world = {
    seed, tiles, cols: COLS, rows: ROWS, tileAt, tileAtPx, isWaterPx,
    trees, rocks, bushes, reeds, flowers, fishSpots,
    lighthouse, spawn,
    structures: [], // { kind: 'campfire'|'wall'|'hut', x, y, hp, lit, fuel }
    wolves: [],
    boars: [],
    particles: [],
    floaters: [], // { x, y, text, color, life }
  };
  return world;
}

// 圆形是否能站立：不在水里、不撞树/石/建筑
export function walkable(world, x, y, r) {
  if (world.isWaterPx(x - r, y) || world.isWaterPx(x + r, y) ||
      world.isWaterPx(x, y - r) || world.isWaterPx(x, y + r)) return false;
  for (const t of world.trees) {
    if (!t.fallen && Math.hypot(t.x - x, t.y - y) < r + 15) return false;
  }
  for (const rk of world.rocks) {
    if (Math.hypot(rk.x - x, rk.y - y) < r + rk.r * 0.8) return false;
  }
  for (const s of world.structures) {
    const sr = s.kind === 'hut' ? 52 : s.kind === 'wall' ? 30 : 20;
    if (Math.hypot(s.x - x, s.y - y) < r + sr * 0.8) return false;
  }
  // 灯塔石台
  if (Math.hypot(world.lighthouse.x - x, world.lighthouse.y - y) < r + 34) return false;
  return true;
}

export function clampToWorld(x, y) {
  return {
    x: clamp(x, TILE + 20, CFG.WORLD_W - TILE - 20),
    y: clamp(y, TILE + 20, CFG.WORLD_H - TILE - 20),
  };
}
