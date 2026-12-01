// 雾岛求生 — 主循环与玩法逻辑（原创）
import { CFG, ITEMS, TOOLS, RECIPES, LIGHTHOUSE_COST, WIN_DAY, phaseAt, lightAt } from './config.js';
import { createWorld, walkable } from './world.js';
import { createPlayer, createWolf, createBoar, addParticles, addFloater, updateParticles } from './entities.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { drawWorld } from './render.js';
import { drawHUD } from './hud.js';
import { applyShot } from './shots.js';
import { dist, clamp, angleTo } from './random.js';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || '1') || 1;
const SHOT = params.get('shot') || '';
const SELFTEST = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const errorBox = document.getElementById('errors');
const testBox = document.getElementById('selftest');
window.addEventListener('error', (e) => {
  if (errorBox) errorBox.textContent = `ERROR: ${e.message} @ ${e.filename}:${e.lineno}`;
});

const sfx = new Sfx();
const input = new Input(canvas);

const g = {
  world: null,
  player: null,
  state: 'title', // title | play | over | win
  day: 1,
  timeOfDay: 0.08,
  phase: phaseAt(0.08),
  lightLevel: 1,
  cam: { x: 0, y: 0 },
  renderTime: 0,
  simTime: 0,
  buildOpen: false,
  selectedRecipe: null,
  hasSpear: false,
  toasts: [],
  stats: { wood: 0, stone: 0, wolves: 0, built: 0 },
  prompt: '',
  mouseWorld: null,
  ghostOk: false,
  frozen: false,
  shake: 0,
  wolfTimer: 8,
  dawnSpawned: false,
  testSteps: [],
  testResults: [],
  testDone: false,
};

function toast(text) {
  g.toasts.push({ text, life: 3 });
  if (g.toasts.length > 3) g.toasts.shift();
}

function resetGame() {
  g.world = createWorld(SEED);
  g.player = createPlayer(g.world.spawn);
  g.day = 1;
  g.timeOfDay = 0.08;
  g.phase = phaseAt(g.timeOfDay);
  g.lightLevel = lightAt(g.timeOfDay);
  g.buildOpen = false;
  g.selectedRecipe = null;
  g.hasSpear = false;
  g.toasts = [];
  g.stats = { wood: 0, stone: 0, wolves: 0, built: 0 };
  g.prompt = '';
  g.frozen = false;
  g.wolfTimer = 8;
  g.cam.x = g.player.x - CFG.VIEW_W / 2;
  g.cam.y = g.player.y - CFG.VIEW_H / 2;
  spawnBoars(2);
  toast('第 1 天：砍树采石，夜里点起篝火');
}

function spawnBoars(n) {
  for (let i = 0; i < n; i++) {
    if (g.world.boars.length >= 3) return;
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = 300 + Math.random() * 300;
      const x = clamp(g.player.x + Math.cos(a) * d, 150, CFG.WORLD_W - 150);
      const y = clamp(g.player.y + Math.sin(a) * d, 150, CFG.WORLD_H - 150);
      if (!g.world.isWaterPx(x, y)) { g.world.boars.push(createBoar(x, y)); break; }
    }
  }
}

function spawnWolf() {
  const a = Math.random() * Math.PI * 2;
  const d = 520 + Math.random() * 120;
  const x = clamp(g.player.x + Math.cos(a) * d, 120, CFG.WORLD_W - 120);
  const y = clamp(g.player.y + Math.sin(a) * d, 120, CFG.WORLD_H - 120);
  if (g.world.isWaterPx(x, y)) return;
  g.world.wolves.push(createWolf(x, y, g.day));
  sfx.howl();
  toast('雾中有狼嚎……');
}

function nearestFire(x, y) {
  let best = null, bd = Infinity;
  for (const s of g.world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return { fire: best, d: bd };
}

function give(id, n) {
  g.player.inv[id] = (g.player.inv[id] || 0) + n;
}

function canAfford(cost) {
  return Object.entries(cost).every(([id, n]) => (g.player.inv[id] || 0) >= n);
}

function pay(cost) {
  for (const [id, n] of Object.entries(cost)) g.player.inv[id] -= n;
}

// ---------- 采集与战斗 ----------

function doAction(act) {
  const p = g.player;
  if (p.actionCd > 0 || g.state !== 'play') return false;
  if (act.kind === 'chop') {
    const t = act.ref;
    if (t.fallen) return false;
    if (dist(p.x, p.y, t.x, t.y) > 170) { p.autoTarget = { x: t.x, y: t.y, act }; return false; }
    if (p.stamina < 3) { toast('体力不足，歇一会儿'); return false; }
    p.tool = 'axe';
    p.face = angleTo(p.x, p.y, t.x, t.y);
    p.actionCd = CFG.ACTION_COOLDOWN;
    p.swing = 0.35; p.swingKind = 'chop';
    p.stamina -= CFG.CHOP_STAMINA;
    t.hp -= 1;
    addParticles(g.world, t.x - 10, t.y - 8, '#8a5a2b', 7, 80);
    addParticles(g.world, t.x - 10, t.y - 20, '#5da24e', 4, 60);
    sfx.chop();
    if (t.hp <= 0) {
      t.fallen = true;
      const n = 2 + Math.floor(Math.random() * 2);
      give('wood', n);
      g.stats.wood += n;
      addFloater(g.world, t.x, t.y - 50, `+${n} 木头`);
      addParticles(g.world, t.x, t.y - 10, '#8a5a2b', 14, 120);
      sfx.pickup();
    }
    return true;
  }
  if (act.kind === 'mine') {
    const r = act.ref;
    if (dist(p.x, p.y, r.x, r.y) > 170) { p.autoTarget = { x: r.x, y: r.y, act }; return false; }
    if (p.stamina < 3) { toast('体力不足，歇一会儿'); return false; }
    p.tool = 'pick';
    p.face = angleTo(p.x, p.y, r.x, r.y);
    p.actionCd = CFG.ACTION_COOLDOWN;
    p.swing = 0.35; p.swingKind = 'mine';
    p.stamina -= CFG.CHOP_STAMINA;
    r.hp -= 1;
    addParticles(g.world, r.x, r.y - 6, '#9a9aa2', 7, 80);
    sfx.mine();
    if (r.hp <= 0) {
      const n = 2 + Math.floor(Math.random() * 2);
      give('stone', n);
      g.stats.stone += n;
      addFloater(g.world, r.x, r.y - 30, `+${n} 石头`);
      addParticles(g.world, r.x, r.y, '#9a9aa2', 14, 120);
      sfx.pickup();
      g.world.rocks.splice(g.world.rocks.indexOf(r), 1);
    }
    return true;
  }
  if (act.kind === 'gather') {
    const b = act.ref;
    if (b.berries <= 0) return false;
    if (dist(p.x, p.y, b.x, b.y) > 170) { p.autoTarget = { x: b.x, y: b.y, act }; return false; }
    p.tool = 'hand';
    p.face = angleTo(p.x, p.y, b.x, b.y);
    p.actionCd = CFG.ACTION_COOLDOWN;
    p.swing = 0.3; p.swingKind = 'gather';
    const n = b.berries;
    b.berries = 0;
    b.regrow = 60;
    give('berry', n);
    addFloater(g.world, b.x, b.y - 24, `+${n} 浆果`);
    addParticles(g.world, b.x, b.y - 6, '#d9382b', 8, 60);
    sfx.pickup();
    return true;
  }
  if (act.kind === 'fish') {
    if (p.fishChannel > 0) return false;
    if (dist(p.x, p.y, act.x, act.y) > 280) { p.autoTarget = { x: act.x, y: act.y, act }; return false; }
    p.tool = 'hand';
    p.face = angleTo(p.x, p.y, act.x, act.y);
    p.fishChannel = 0.001;
    p.fishSpot = { x: act.x, y: act.y };
    sfx.splash();
    return true;
  }
  if (act.kind === 'attack') {
    const a = act.ref;
    const range = p.tool === 'spear' ? 210 : 95;
    if (dist(p.x, p.y, a.x, a.y) > range) {
      p.autoTarget = { x: a.x, y: a.y, act };
      return false;
    }
    p.face = angleTo(p.x, p.y, a.x, a.y);
    p.actionCd = CFG.ACTION_COOLDOWN;
    p.swing = 0.3; p.swingKind = 'attack';
    const dmg = p.tool === 'spear' ? 15 : 5;
    a.hp -= dmg;
    a.hitFlash = 0.25;
    const ka = angleTo(p.x, p.y, a.x, a.y);
    a.x += Math.cos(ka) * 14;
    a.y += Math.sin(ka) * 14;
    addParticles(g.world, a.x, a.y - 6, '#d94f3d', 6, 90);
    addFloater(g.world, a.x, a.y - 26, `-${dmg}`, '#ff9a7a');
    sfx.chop();
    if (a.hp <= 0) {
      const meat = a.kind === 'boar' ? 2 : 1;
      give('meat', meat);
      addFloater(g.world, a.x, a.y - 30, `+${meat} 生肉`);
      addParticles(g.world, a.x, a.y, '#8a8f98', 16, 130);
      sfx.pickup();
      if (a.kind === 'wolf') {
        g.stats.wolves += 1;
        g.world.wolves.splice(g.world.wolves.indexOf(a), 1);
        toast('击退了一只雾狼！');
      } else {
        g.world.boars.splice(g.world.boars.indexOf(a), 1);
        toast('野猪倒下了，+2 生肉');
      }
    }
    return true;
  }
  return false;
}

function handleWorldClick(wx, wy) {
  const p = g.player;
  // 建造放置
  if (g.buildOpen && g.selectedRecipe && g.selectedRecipe.place) {
    tryPlace(g.selectedRecipe, wx, wy);
    return;
  }
  // 动物、树、石头、浆果：取离点击点最近的一个（避免树挡住旁边的石头）
  const cands = [];
  for (const a of [...g.world.wolves, ...g.world.boars]) {
    const d = dist(wx, wy, a.x, a.y);
    if (d < 95) cands.push({ d, kind: 'animal', ref: a });
  }
  for (const t of g.world.trees) {
    if (t.fallen) continue;
    const d = dist(wx, wy, t.x, t.y - 14);
    if (d < 70) cands.push({ d, kind: 'tree', ref: t });
  }
  for (const r of g.world.rocks) {
    const d = dist(wx, wy, r.x, r.y);
    if (d < 70) cands.push({ d, kind: 'rock', ref: r });
  }
  for (const b of g.world.bushes) {
    if (b.berries <= 0) continue;
    const d = dist(wx, wy, b.x, b.y);
    if (d < 70) cands.push({ d, kind: 'bush', ref: b });
  }
  cands.sort((a, b) => a.d - b.d);
  const hit = cands[0];
  if (hit) {
    const ref = hit.ref;
    const range = hit.kind === 'animal' ? (p.tool === 'spear' ? 210 : 95) : 170;
    const actKind = hit.kind === 'animal' ? 'attack' : hit.kind === 'tree' ? 'chop' : hit.kind === 'rock' ? 'mine' : 'gather';
    if (dist(p.x, p.y, ref.x, ref.y) > range) {
      p.autoTarget = { x: ref.x, y: ref.y, act: { kind: actKind, ref } };
    } else doAction({ kind: actKind, ref });
    return;
  }
  // 湖面钓鱼
  if (g.world.isWaterPx(wx, wy)) {
    if (dist(p.x, p.y, wx, wy) > 280) p.autoTarget = { x: wx, y: wy, act: { kind: 'fish', x: wx, y: wy } };
    else doAction({ kind: 'fish', x: wx, y: wy });
    return;
  }
  // 否则：点哪走哪
  p.autoTarget = { x: wx, y: wy, act: { kind: 'move' } };
}

function canPlaceAt(x, y, kind) {
  const r = kind === 'hut' ? 52 : kind === 'wall' ? 30 : 22;
  if (g.world.isWaterPx(x, y)) return false;
  if (dist(x, y, g.player.x, g.player.y) > 340) return false;
  if (dist(x, y, g.world.lighthouse.x, g.world.lighthouse.y) < 120) return false;
  if (!walkable(g.world, x, y, r)) return false;
  for (const s of g.world.structures) {
    if (dist(x, y, s.x, s.y) < r + 26) return false;
  }
  return true;
}

function tryPlace(recipe, x, y) {
  if (!canAfford(recipe.cost)) {
    toast(`材料不够：需要 ${Object.entries(recipe.cost).map(([id, n]) => `${ITEMS[id].name}${n}`).join(' ')}`);
    sfx.denied();
    return;
  }
  if (!canPlaceAt(x, y, recipe.id)) {
    toast('这里放不下');
    sfx.denied();
    return;
  }
  pay(recipe.cost);
  const hp = recipe.id === 'hut' ? 120 : recipe.id === 'wall' ? 60 : 100;
  g.world.structures.push({ kind: recipe.id, x, y, hp, maxHp: hp, lit: recipe.id === 'campfire' });
  g.stats.built += 1;
  addParticles(g.world, x, y, '#a87c4a', 12, 90);
  sfx.build();
  toast(recipe.id === 'campfire' ? '篝火点起来了，夜里待在火光里' : `${recipe.name}建好了`);
}

function craftRecipe(recipe) {
  if (recipe.id === 'spear') {
    if (g.hasSpear) { toast('已经有长矛了'); return; }
    if (!canAfford(recipe.cost)) { toast('材料不够：需要 2 木头 1 石头'); sfx.denied(); return; }
    pay(recipe.cost);
    g.hasSpear = true;
    g.player.tool = 'spear';
    sfx.craft();
    toast('打造出长矛！按 4 装备，攻击更远');
  }
}

function eatItem(id) {
  const p = g.player;
  const def = ITEMS[id];
  if (!def || !def.edible) return false;
  if ((p.inv[id] || 0) <= 0) return false;
  p.inv[id] -= 1;
  p.hunger = Math.min(100, p.hunger + def.hunger);
  p.hp = Math.min(100, p.hp + def.hp);
  addFloater(g.world, p.x, p.y - 34, `+${def.hunger} 饥饿`, '#7bc96f');
  sfx.eat();
  return true;
}

function eatBest() {
  if (eatItem('berry')) return;
  if (eatItem('cookedFish')) return;
  if (eatItem('cookedMeat')) return;
  toast('没有能吃的东西（浆果 / 烤鱼 / 烤肉）');
}

function interact() {
  const p = g.player;
  const L = g.world.lighthouse;
  if (dist(p.x, p.y, L.x, L.y) < 170) {
    if (L.lit) { toast('灯塔已经亮着'); return; }
    if (g.day < WIN_DAY) { toast(`还要活到第 ${WIN_DAY} 天才能点亮灯塔（现在第 ${g.day} 天）`); sfx.denied(); return; }
    if (!canAfford(LIGHTHOUSE_COST)) { toast('点亮灯塔需要 8 木头 4 石头'); sfx.denied(); return; }
    pay(LIGHTHOUSE_COST);
    L.lit = true;
    sfx.victory();
    toast('灯塔亮了！');
    g.state = 'win';
    return;
  }
  const { fire, d } = nearestFire(p.x, p.y);
  if (fire && d < 150) {
    if ((p.inv.fish || 0) > 0) {
      p.inv.fish -= 1; give('cookedFish', 1);
      addFloater(g.world, p.x, p.y - 34, '+1 烤鱼', '#e67e22');
      sfx.craft();
      return;
    }
    if ((p.inv.meat || 0) > 0) {
      p.inv.meat -= 1; give('cookedMeat', 1);
      addFloater(g.world, p.x, p.y - 34, '+1 烤肉', '#e67e22');
      sfx.craft();
      return;
    }
    toast('篝火暖洋洋的（有生鱼/生肉时按 E 烤制）');
    return;
  }
  let bestB = null, bd = 100;
  for (const b of g.world.bushes) {
    if (b.berries <= 0) continue;
    const dd = dist(p.x, p.y, b.x, b.y);
    if (dd < bd) { bd = dd; bestB = b; }
  }
  if (bestB) { doAction({ kind: 'gather', ref: bestB }); return; }
  toast('附近没什么可互动的');
}

// ---------- HUD 点击 ----------

function handleScreenClick(sx, sy) {
  const W = CFG.VIEW_W, H = CFG.VIEW_H;
  const p = g.player;
  // 建造菜单
  if (g.buildOpen) {
    const mx = W - 308, my = 126, mw = 292;
    if (sx >= mx && sx <= mx + mw) {
      for (let i = 0; i < RECIPES.length; i++) {
        const ry = my + 56 + i * 62;
        if (sy >= ry && sy <= ry + 56) {
          const r = RECIPES[i];
          g.selectedRecipe = r;
          sfx.click();
          if (!r.place) craftRecipe(r);
          return true;
        }
      }
      return true; // 点在菜单上，不穿透到世界
    }
  }
  // 工具栏
  const toolW = 4 * 40 + 3 * 6;
  const toolX = (W - toolW) / 2, toolY = H - 64 - 48;
  if (sy >= toolY && sy <= toolY + 40 && sx >= toolX && sx <= toolX + toolW) {
    const i = Math.floor((sx - toolX) / 46);
    const tid = ['hand', 'axe', 'pick', 'spear'][i];
    if (tid === 'spear' && !g.hasSpear) { toast('先在建造菜单里打造长矛'); sfx.denied(); return true; }
    p.tool = tid;
    sfx.click();
    return true;
  }
  // 背包格（点可吃的）
  const slot = 46, gap = 6;
  const invW = 8 * slot + 7 * gap;
  const invX = (W - invW) / 2, invY = H - 64;
  if (sy >= invY && sy <= invY + slot && sx >= invX && sx <= invX + invW) {
    const i = Math.floor((sx - invX) / (slot + gap));
    const order = ['wood', 'stone', 'berry', 'fish', 'meat', 'cookedFish', 'cookedMeat'];
    if (i >= 0 && i < 7) {
      const id = order[i];
      if (ITEMS[id].edible && (p.inv[id] || 0) > 0) eatItem(id);
      else if ((p.inv[id] || 0) > 0) toast(`${ITEMS[id].name}：${p.inv[id]} 个`);
    }
    return true;
  }
  return false;
}

// ---------- 生物 AI ----------

function updateWolf(w, dt) {
  const p = g.player;
  w.attackCd -= dt;
  w.hitFlash = Math.max(0, w.hitFlash - dt);
  w.howlCd -= dt;
  if (w.howlCd <= 0) { w.howlCd = 6 + Math.random() * 6; if (dist(w.x, w.y, p.x, p.y) < 700) sfx.howl(); }
  const d = dist(w.x, w.y, p.x, p.y);
  const { fire, d: fd } = nearestFire(w.x, w.y);
  const wFace = Math.atan2(p.y - w.y, p.x - w.x);
  w.face = Math.cos(wFace) >= 0 ? 1 : -1;

  if (g.phase.name === '白天' || g.phase.name === '黎明') {
    // 白天雾狼退散
    w.state = 'flee';
    const a = angleTo(p.x, p.y, w.x, w.y);
    moveAnimal(w, Math.cos(a), Math.sin(a), w.speed * 1.1, dt);
    return;
  }
  if (fire && fd < CFG.CAMPFIRE_LIGHT + 6) {
    // 在火光边缘徘徊，不敢进来
    w.state = 'prowl';
    w.strafeT -= dt;
    if (w.strafeT <= 0) { w.strafeT = 1 + Math.random(); w.strafeDir *= -1; }
    const a = angleTo(fire.x, fire.y, w.x, w.y);
    const tx = fire.x + Math.cos(a) * (CFG.CAMPFIRE_LIGHT + 14);
    const ty = fire.y + Math.sin(a) * (CFG.CAMPFIRE_LIGHT + 14);
    const mx = tx - w.x, my = ty - w.y;
    const ml = Math.hypot(mx, my) || 1;
    // 切向徘徊 + 径向修正
    const px = -Math.sin(a) * w.strafeDir, py = Math.cos(a) * w.strafeDir;
    moveAnimal(w, px * 0.8 + (mx / ml) * 0.5, py * 0.8 + (my / ml) * 0.5, w.speed * 0.55, dt);
    return;
  }
  w.state = 'hunt';
  if (d > 44) {
    moveAnimal(w, (p.x - w.x) / d, (p.y - w.y) / d, w.speed, dt);
  } else if (w.attackCd <= 0) {
    w.attackCd = 1.2;
    hurtPlayer(CFG.WOLF_DAMAGE, w);
  }
}

function moveAnimal(a, dx, dy, speed, dt) {
  const len = Math.hypot(dx, dy) || 1;
  const nx = a.x + (dx / len) * speed * dt;
  const ny = a.y + (dy / len) * speed * dt;
  if (walkable(g.world, nx, a.y, a.r)) a.x = nx;
  if (walkable(g.world, a.x, ny, a.r)) a.y = ny;
  const c = { x: clamp(a.x, 90, CFG.WORLD_W - 90), y: clamp(a.y, 90, CFG.WORLD_H - 90) };
  a.x = c.x; a.y = c.y;
}

function updateBoar(b, dt) {
  const p = g.player;
  b.attackCd -= dt;
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  b.wanderT -= dt;
  const d = dist(b.x, b.y, p.x, p.y);
  if (d < 130 || b.state === 'charge') {
    b.state = 'charge';
    b.face = p.x >= b.x ? 1 : -1;
    if (d > 42) moveAnimal(b, (p.x - b.x) / d, (p.y - b.y) / d, 150, dt);
    else if (b.attackCd <= 0) {
      b.attackCd = 1.5;
      hurtPlayer(CFG.BOAR_DAMAGE, b);
      b.state = 'wander';
      b.wanderT = 1;
    }
    if (d > 320) b.state = 'wander';
    return;
  }
  b.state = 'wander';
  if (b.wanderT <= 0) {
    b.wanderT = 2 + Math.random() * 3;
    b.wanderA = Math.random() * Math.PI * 2;
  }
  b.face = Math.cos(b.wanderA) >= 0 ? 1 : -1;
  moveAnimal(b, Math.cos(b.wanderA), Math.sin(b.wanderA), b.speed, dt);
}

function hurtPlayer(dmg, from) {
  const p = g.player;
  p.hp -= dmg;
  p.hurtFlash = 1;
  g.shake = 7;
  const a = angleTo(from.x, from.y, p.x, p.y);
  const nx = p.x + Math.cos(a) * 26, ny = p.y + Math.sin(a) * 26;
  if (walkable(g.world, nx, ny, p.r)) { p.x = nx; p.y = ny; }
  addFloater(g.world, p.x, p.y - 34, `-${dmg}`, '#ff6a5e');
  addParticles(g.world, p.x, p.y - 6, '#d94f3d', 8, 100);
  sfx.hurt();
  if (p.hp <= 0) {
    p.hp = 0;
    g.state = 'over';
    sfx.gameover();
  }
}

// ---------- 主更新 ----------

function update(dt) {
  const p = g.player;
  g.simTime += dt;

  // 昼夜推进
  const prevPhase = g.phase.name;
  g.timeOfDay += dt / CFG.DAY_SECONDS;
  if (g.timeOfDay >= 1) {
    g.timeOfDay -= 1;
    g.day += 1;
    toast(`第 ${g.day} 天${g.day === WIN_DAY ? '：最后一天，点亮灯塔！' : ''}`);
    spawnBoars(1);
  }
  g.phase = phaseAt(g.timeOfDay);
  g.lightLevel = lightAt(g.timeOfDay);
  if (prevPhase === '夜晚' && g.phase.name !== '夜晚') {
    if (g.world.wolves.length > 0) {
      g.world.wolves.length = 0;
      toast('天亮了，雾狼退去了');
    }
  }

  // 饥饿 / 体力 / 生命
  p.hunger = Math.max(0, p.hunger - CFG.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= 2 * dt;
  const { fire, d: fd } = nearestFire(p.x, p.y);
  const inHut = g.world.structures.some((s) => s.kind === 'hut' && dist(p.x, p.y, s.x, s.y) < 55);
  if (fire && fd < 200) p.hp = Math.min(100, p.hp + 1.6 * dt);
  else if (inHut && g.phase.name === '夜晚') p.hp = Math.min(100, p.hp + 1.0 * dt);
  else if (p.hunger > 70 && g.phase.name !== '夜晚') p.hp = Math.min(100, p.hp + 0.4 * dt);
  p.stamina = Math.min(100, p.stamina + (p.running ? -CFG.STAMINA_RUN_DRAIN * dt : CFG.STAMINA_REGEN * dt));
  if (p.hp <= 0) { p.hp = 0; g.state = 'over'; sfx.gameover(); return; }

  // 浆果重生
  for (const b of g.world.bushes) {
    if (b.berries < 2) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries = 2; b.regrow = 0; }
    }
  }
  // 篝火火星
  for (const s of g.world.structures) {
    if (s.kind === 'campfire' && s.lit && Math.random() < dt * 6) {
      addParticles(g.world, s.x + (Math.random() - 0.5) * 10, s.y - 12, Math.random() < 0.5 ? '#e67e22' : '#f5c542', 1, 30);
    }
  }
  if (fire && fd < 320) sfx.fireCrackle(dt);

  // 移动
  const mv = input.moveVector();
  p.autoTarget = p.autoTarget && (mv.x !== 0 || mv.y !== 0) ? null : p.autoTarget;
  let mx = mv.x, my = mv.y;
  if (p.autoTarget) {
    const at = p.autoTarget;
    if (at.act.kind === 'attack' && at.ref) { at.x = at.ref.x; at.y = at.ref.y; }
    const d = dist(p.x, p.y, at.x, at.y);
    if (d < 42) {
      const act = at.act;
      p.autoTarget = null;
      if (act.kind !== 'move') doAction(act);
    } else {
      mx = (at.x - p.x) / d;
      my = (at.y - p.y) / d;
    }
  }
  const wantRun = (input.down('ShiftLeft') || input.down('ShiftRight')) && p.stamina > 1 && (mx !== 0 || my !== 0);
  p.running = wantRun;
  const speed = wantRun ? CFG.RUN_SPEED : CFG.WALK_SPEED;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.face = Math.atan2(my, mx);
    const nx = p.x + mx * speed * dt;
    const ny = p.y + my * speed * dt;
    if (walkable(g.world, nx, p.y, p.r)) p.x = nx;
    if (walkable(g.world, p.x, ny, p.r)) p.y = ny;
    const c = { x: clamp(p.x, 80, CFG.WORLD_W - 80), y: clamp(p.y, 80, CFG.WORLD_H - 80) };
    p.x = c.x; p.y = c.y;
  }

  // 钓鱼读条
  if (p.fishChannel > 0) {
    if (p.moving || !p.fishSpot || dist(p.x, p.y, p.fishSpot.x, p.fishSpot.y) > 320) {
      p.fishChannel = 0; p.fishSpot = null;
    } else {
      p.fishChannel += dt / 1.2;
      if (p.fishChannel >= 1) {
        p.fishChannel = 0; p.fishSpot = null;
        give('fish', 1);
        addFloater(g.world, p.x, p.y - 34, '+1 生鱼');
        sfx.pickup();
      }
    }
  }

  p.actionCd = Math.max(0, p.actionCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.2);
  g.shake = Math.max(0, g.shake - dt * 22);

  // 数字键：建造菜单开着选配方，否则切工具
  const toolKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
  toolKeys.forEach((code, i) => {
    if (!input.consumePressed(code)) return;
    if (g.buildOpen) {
      const r = RECIPES[i];
      g.selectedRecipe = r;
      sfx.click();
      if (!r.place) craftRecipe(r);
    } else {
      const tid = ['hand', 'axe', 'pick', 'spear'][i];
      if (tid === 'spear' && !g.hasSpear) { toast('先在建造菜单里打造长矛（B）'); sfx.denied(); return; }
      p.tool = tid;
      sfx.click();
    }
  });
  if (input.consumePressed('KeyB') || input.consumePressed('Tab')) {
    g.buildOpen = !g.buildOpen;
    if (g.buildOpen && !g.selectedRecipe) g.selectedRecipe = RECIPES[0];
    sfx.click();
  }
  if (input.consumePressed('KeyE')) interact();
  if (input.consumePressed('KeyQ')) eatBest();
  if (input.consumePressed('KeyM')) { sfx.enabled = !sfx.enabled; toast(sfx.enabled ? '音效开' : '音效关'); }
  if (input.consumePressed('Escape')) { g.buildOpen = false; p.autoTarget = null; }

  // 鼠标点击：先 HUD，再世界
  const click = input.consumeClick();
  if (click) {
    sfx.ensure();
    if (!handleScreenClick(click.x, click.y)) {
      g.mouseWorld = { x: click.x + g.cam.x, y: click.y + g.cam.y };
      handleWorldClick(g.mouseWorld.x, g.mouseWorld.y);
    }
  }
  // 按住鼠标连续采集
  if (input.mouse.down && p.actionCd <= 0 && g.mouseWorld) {
    const wx = input.mouse.x + g.cam.x, wy = input.mouse.y + g.cam.y;
    handleWorldClick(wx, wy);
  }

  // 建造预览合法性
  if (g.buildOpen && g.selectedRecipe && g.selectedRecipe.place) {
    g.mouseWorld = { x: input.mouse.x + g.cam.x, y: input.mouse.y + g.cam.y };
    g.ghostOk = canPlaceAt(g.mouseWorld.x, g.mouseWorld.y, g.selectedRecipe.id) && canAfford(g.selectedRecipe.cost);
  }

  // 狼群生成（夜里）
  if (g.phase.name === '夜晚') {
    g.wolfTimer -= dt;
    if (g.wolfTimer <= 0) {
      g.wolfTimer = CFG.WOLF_SPAWN_INTERVAL;
      if (g.world.wolves.length < 1 + g.day) spawnWolf();
    }
  }
  // 生物更新
  for (const w of [...g.world.wolves]) updateWolf(w, dt);
  for (const b of [...g.world.boars]) updateBoar(b, dt);
  // 狼群互相推开
  for (let i = 0; i < g.world.wolves.length; i++) {
    for (let j = i + 1; j < g.world.wolves.length; j++) {
      const a = g.world.wolves[i], b = g.world.wolves[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d < 36 && d > 0.01) {
        const push = (36 - d) / 2;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }

  // 上下文提示
  const L = g.world.lighthouse;
  if (dist(p.x, p.y, L.x, L.y) < 170) {
    g.prompt = L.lit ? '灯塔亮着，回家有望' : g.day >= WIN_DAY ? '按 E 点亮灯塔（8 木头 4 石头）' : `按 E 点亮灯塔（需活到第 ${WIN_DAY} 天，现在第 ${g.day} 天）`;
  } else if (fire && fd < 150 && ((p.inv.fish || 0) > 0 || (p.inv.meat || 0) > 0)) {
    g.prompt = '按 E 在篝火上烤制食物';
  } else if (g.buildOpen) {
    g.prompt = '点地面放置建筑 · 数字键切换配方';
  } else {
    g.prompt = '';
  }

  // 吐司
  for (let i = g.toasts.length - 1; i >= 0; i--) {
    g.toasts[i].life -= dt;
    if (g.toasts[i].life <= 0) g.toasts.splice(i, 1);
  }

  updateParticles(g.world, dt);

  // 相机严格跟随玩家（不做鼠标前瞻：前瞻会让点击目标在连点时漂移）
  const tx = clamp(p.x - CFG.VIEW_W / 2, 0, CFG.WORLD_W - CFG.VIEW_W);
  const ty = clamp(p.y - CFG.VIEW_H / 2, 0, CFG.WORLD_H - CFG.VIEW_H);
  g.cam.x += (tx - g.cam.x) * Math.min(1, dt * 6);
  g.cam.y += (ty - g.cam.y) * Math.min(1, dt * 6);

  // 自测驱动
  if (SELFTEST) runSelftestSteps();
}

function render() {
  ctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.save();
  if (g.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawWorld(ctx, g);
  ctx.restore();
  drawHUD(ctx, g);
}

// ---------- 自测（?selftest=1）：用真实操作路径跑一遍 ----------

function testCheck(label, ok, detail = '') {
  g.testResults.push({ label, ok: !!ok, detail });
}

function runSelftestSteps() {
  const steps = g.testSteps;
  while (steps.length > 0 && g.simTime >= steps[0].at) {
    const s = steps.shift();
    try { s.fn(); } catch (e) { testCheck(s.label, false, `exception: ${e.message}`); }
  }
  if (steps.length === 0 && !g.testDone) {
    g.testDone = true;
    const failed = g.testResults.filter((r) => !r.ok);
    const summary = g.testResults.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.detail ? ` (${r.detail})` : ''}`).join('\n');
    const verdict = failed.length === 0 ? 'SELFTEST PASS' : `SELFTEST FAIL (${failed.length})`;
    const text = `${verdict}\n${summary}`;
    if (testBox) testBox.textContent = text;
    window.__selftest = { pass: failed.length === 0, results: g.testResults };
    document.title = verdict;
  }
}

function buildSelftest() {
  const p = g.player;
  const tree = g.world.trees[10];
  // 选一块离树足够远的石头，避免点击命中判定混淆
  let rock = g.world.rocks[0];
  let bestGap = -1;
  for (const r of g.world.rocks) {
    let gap = Infinity;
    for (const t of g.world.trees) gap = Math.min(gap, Math.hypot(r.x - t.x, r.y - t.y));
    if (gap > bestGap) { bestGap = gap; rock = r; }
  }
  g.testSteps = [
    { at: 0.3, label: 'world generated', fn: () => {
      testCheck('world generated', g.world.trees.length > 50 && g.world.rocks.length > 20 && g.world.bushes.length > 10,
        `trees=${g.world.trees.length} rocks=${g.world.rocks.length} bushes=${g.world.bushes.length}`);
      testCheck('boars spawned', g.world.boars.length >= 1, `boars=${g.world.boars.length}`);
      p.x = tree.x - 60; p.y = tree.y + 40;
    } },
    { at: 0.6, label: 'chop tree 1/3', fn: () => { handleWorldClick(tree.x, tree.y - 14); testCheck('chop tree 1/3', tree.hp === 2, `hp=${tree.hp}`); } },
    { at: 1.0, label: 'chop tree 2/3', fn: () => { handleWorldClick(tree.x, tree.y - 14); testCheck('chop tree 2/3', tree.hp === 1, `hp=${tree.hp}`); } },
    { at: 1.4, label: 'chop tree 3/3 falls', fn: () => {
      handleWorldClick(tree.x, tree.y - 14);
      testCheck('chop tree 3/3 falls', tree.fallen && (p.inv.wood || 0) >= 2, `fallen=${tree.fallen} wood=${p.inv.wood}`);
    } },
    { at: 1.8, label: 'move to rock', fn: () => { p.x = rock.x - 60; p.y = rock.y + 40; } },
    { at: 2.0, label: 'mine rock 1/3', fn: () => { handleWorldClick(rock.x, rock.y); testCheck('mine rock 1/3', rock.hp === 2, `hp=${rock.hp}`); } },
    { at: 2.4, label: 'mine rock 2/3', fn: () => { handleWorldClick(rock.x, rock.y); testCheck('mine rock 2/3', rock.hp === 1, `hp=${rock.hp}`); } },
    { at: 2.8, label: 'mine rock 3/3', fn: () => {
      handleWorldClick(rock.x, rock.y);
      testCheck('mine rock 3/3', (p.inv.stone || 0) >= 2, `stone=${p.inv.stone}`);
    } },
    { at: 3.2, label: 'build campfire', fn: () => {
      give('wood', 5); give('stone', 3); // 补足建造所需（砍树采石路径已验证）
      g.buildOpen = true;
      g.selectedRecipe = RECIPES[0];
      const offsets = [[90, 60], [140, 0], [0, 140], [-140, 0], [0, -140], [180, 100], [-180, 100]];
      for (const [dx, dy] of offsets) {
        if (canPlaceAt(p.x + dx, p.y + dy, 'campfire')) { tryPlace(RECIPES[0], p.x + dx, p.y + dy); break; }
      }
      const fire = g.world.structures.find((s) => s.kind === 'campfire');
      testCheck('build campfire', !!fire && fire.lit, `structures=${g.world.structures.length}`);
    } },
    { at: 3.8, label: 'night wolf spawn', fn: () => {
      g.timeOfDay = 0.75;
      g.phase = phaseAt(0.75);
      spawnWolf();
      const w = g.world.wolves[0];
      // 狼若出生在篝火光圈内会本能退到光圈外，"靠近"断言要求它起步在光圈外：
      // 出生点随机且玩家贴近世界边缘时会被夹到 228 左右，曾导致该断言 flaky。
      // 把它挪到离玩家 420 的陆地上（方向尽量远离篝火），再记出发距离。
      if (w && dist(w.x, w.y, p.x, p.y) < 400) {
        const fire = g.world.structures.find((s) => s.kind === 'campfire');
        const baseA = fire ? Math.atan2(p.y - fire.y, p.x - fire.x) : 0;
        for (let k = 0; k < 8; k++) {
          const a = baseA + (k * Math.PI) / 4;
          const x = clamp(p.x + Math.cos(a) * 420, 120, CFG.WORLD_W - 120);
          const y = clamp(p.y + Math.sin(a) * 420, 120, CFG.WORLD_H - 120);
          if (!g.world.isWaterPx(x, y)) { w.x = x; w.y = y; break; }
        }
      }
      g._wolfSpawnDist = w ? dist(w.x, w.y, p.x, p.y) : 0;
      testCheck('night wolf spawn', g.world.wolves.length >= 1, `wolves=${g.world.wolves.length}`);
    } },
    { at: 5.0, label: 'wolf approaches', fn: () => {
      const w = g.world.wolves[0];
      const d = w ? dist(w.x, w.y, p.x, p.y) : 9999;
      testCheck('wolf approaches', !!w && d < (g._wolfSpawnDist || 9999) - 30, `dist=${Math.round(d)} spawn=${Math.round(g._wolfSpawnDist || 0)}`);
    } },
    { at: 5.2, label: 'light lighthouse', fn: () => {
      g.day = 3;
      give('wood', 8); give('stone', 4);
      p.x = g.world.lighthouse.x + 40; p.y = g.world.lighthouse.y + 150;
      interact();
      testCheck('light lighthouse', g.world.lighthouse.lit && g.state === 'win', `lit=${g.world.lighthouse.lit} state=${g.state}`);
    } },
  ];
}

// ---------- 启动 ----------

resetGame();
window.__game = g;

if (SELFTEST) {
  g.state = 'play';
  buildSelftest();
} else if (SHOT) {
  applyShot(g, SHOT);
  g.phase = phaseAt(g.timeOfDay);
  g.lightLevel = lightAt(g.timeOfDay);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.renderTime += dt;
  if (g.state === 'title') {
    if (input.consumePressed('Enter') || input.consumeClick()) {
      g.state = 'play';
      sfx.ensure();
      toast('活过 3 天，点亮灯塔！');
    }
  } else if (g.state === 'over' || g.state === 'win') {
    if (input.consumePressed('KeyR') || input.consumeClick()) {
      resetGame();
      g.state = 'play';
    }
  } else if (g.state === 'play') {
    if (!g.frozen) update(dt);
    else {
      // 摆拍冻结：只推进渲染时钟与吐司淡出
      for (let i = g.toasts.length - 1; i >= 0; i--) {
        g.toasts[i].life -= dt;
        if (g.toasts[i].life <= 0) g.toasts.splice(i, 1);
      }
      updateParticles(g.world, dt);
      const p = g.player;
      g.cam.x = clamp(p.x - CFG.VIEW_W / 2, 0, CFG.WORLD_W - CFG.VIEW_W);
      g.cam.y = clamp(p.y - CFG.VIEW_H / 2, 0, CFG.WORLD_H - CFG.VIEW_H);
    }
  }
  input.endFrame();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
