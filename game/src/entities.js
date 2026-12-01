// 实体：玩家、雾狼、野猪、粒子、飘字
import { CFG } from './config.js';
import { clamp } from './random.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, r: CFG.PLAYER_R,
    hp: 100, maxHp: 100,
    hunger: 100, maxHunger: 100,
    stamina: 100, maxStamina: 100,
    dir: 1, // 面向：1 右 -1 左（俯视角用角度更准，下面用 face 角度）
    face: -Math.PI / 2,
    moving: false, running: false,
    tool: 'axe',
    inv: { wood: 0, stone: 0, berry: 0, fish: 0, meat: 0, cookedFish: 0, cookedMeat: 0 },
    swing: 0, // 挥动动画计时
    swingKind: '',
    hurtFlash: 0,
    actionCd: 0,
    fishChannel: 0, // 钓鱼读条 0..1
    fishSpot: null,
    autoTarget: null, // { x, y, act } 自动走过去再执行
    insideHut: false,
    steps: 0,
  };
}

export function createWolf(x, y, day) {
  return {
    kind: 'wolf', x, y, r: 15,
    hp: 40 + day * 5, maxHp: 40 + day * 5,
    speed: 118 + day * 4,
    attackCd: 0, hitFlash: 0, howlCd: 4 + Math.random() * 4,
    strafeDir: Math.random() < 0.5 ? 1 : -1, strafeT: 0,
    state: 'hunt', // hunt | prowl（篝火外徘徊）| flee
  };
}

export function createBoar(x, y) {
  return {
    kind: 'boar', x, y, r: 17,
    hp: 40, maxHp: 40,
    speed: 62,
    attackCd: 0, hitFlash: 0,
    wanderA: Math.random() * Math.PI * 2, wanderT: 0,
    state: 'wander', // wander | charge
    chargeCd: 0,
  };
}

export function addParticles(world, x, y, color, n, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      size: 2 + Math.random() * 3.5, color,
    });
  }
  if (world.particles.length > 420) world.particles.splice(0, world.particles.length - 420);
}

export function addFloater(world, x, y, text, color = '#ffe9a8') {
  world.floaters.push({ x, y, text, color, life: 1.4 });
  if (world.floaters.length > 24) world.floaters.shift();
}

export function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) { world.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 160 * dt; p.vx *= 0.98;
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt; f.y -= 26 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

export function clampStat(v) {
  return clamp(v, 0, 100);
}
