// 摆拍状态：?shot=day|night|build|lighthouse&seed=1 时直接进入确定性画面
// 只设定初始状态，不改随机种子逻辑本身；摆拍时冻结时间与生物行动
import { CFG } from './config.js';
import { createWolf, createBoar, addParticles } from './entities.js';

function placeNear(g, ref, dx, dy) {
  return { x: ref.x + dx, y: ref.y + dy };
}

// 在 (x,y) 附近找一块陆地（灯塔旁可能有湖，摆拍不能把人/建筑放进水里）
function pickTreeNear(g, x, y) {
  let best = g.world.trees[0], bd = Infinity;
  for (const tr of g.world.trees) {
    const d = (tr.x - x) * (tr.x - x) + (tr.y - y) * (tr.y - y);
    if (d < bd) { bd = d; best = tr; }
  }
  return best;
}

function landNear(g, x, y) {
  for (let r = 0; r <= 480; r += 36) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
      if (!g.world.isWaterPx(cx, cy) && !g.world.isWaterPx(cx + 34, cy) && !g.world.isWaterPx(cx - 34, cy)) {
        return { x: cx, y: cy };
      }
    }
  }
  return { x, y };
}

function pickTree(g, i) {
  return g.world.trees[i % g.world.trees.length];
}

export function applyShot(g, name) {
  const w = g.world;
  const p = g.player;
  g.state = 'play';
  g.frozen = true; // 冻结：时间、饥饿、生物都不推进，画面稳定
  g.buildOpen = false;
  g.selectedRecipe = null;
  g.toasts.length = 0; // 清掉开局吐司，只留摆拍自己的那条
  w.wolves.length = 0;
  w.boars.length = 0;

  if (name === 'day') {
    g.day = 1;
    g.timeOfDay = 0.18; // 上午，阳光正好
    // 岛中央（1280,864）附近的树：玩家在不夹镜头的区域，砍树动作居中
    const tree = pickTreeNear(g, CFG.WORLD_W / 2, CFG.WORLD_H * 0.45);
    tree.hp = 2;
    p.x = tree.x - 70; p.y = tree.y + 46;
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.tool = 'axe';
    p.hp = 100; p.hunger = 96; p.stamina = 88;
    p.inv = { wood: 6, stone: 3, berry: 4, fish: 1, meat: 0, cookedFish: 0, cookedMeat: 0 };
    p.swing = 0.2; p.swingKind = 'chop';
    addParticles(w, tree.x - 12, tree.y - 10, '#8a5a2b', 10, 70);
    addParticles(w, tree.x - 12, tree.y - 10, '#5da24e', 6, 60);
    w.structures.push({ kind: 'campfire', x: p.x + 150, y: p.y + 90, hp: 100, maxHp: 100, lit: true });
    w.structures.push({ kind: 'wall', x: p.x + 210, y: p.y - 30, hp: 60, maxHp: 60 });
    const boar = createBoar(p.x + 330, p.y + 170);
    boar.face = -1;
    w.boars.push(boar);
    const wolf = createWolf(p.x + 430, p.y - 190, 1);
    wolf.state = 'flee';
    w.wolves.push(wolf);
    g.toasts.push({ text: '砍倒这棵树：+3 木头', life: 3 });
  } else if (name === 'night') {
    g.day = 1;
    g.timeOfDay = 0.78; // 深夜
    p.x = w.spawn.x; p.y = w.spawn.y;
    p.face = -Math.PI / 2;
    p.tool = 'spear';
    g.hasSpear = true;
    p.hp = 62; p.hunger = 45; p.stamina = 70;
    p.inv = { wood: 4, stone: 2, berry: 2, fish: 0, meat: 1, cookedFish: 1, cookedMeat: 0 };
    const fire = { kind: 'campfire', x: p.x + 30, y: p.y + 40, hp: 100, maxHp: 100, lit: true };
    w.structures.push(fire);
    w.structures.push({ kind: 'wall', x: p.x - 190, y: p.y + 60, hp: 60, maxHp: 60 });
    w.structures.push({ kind: 'hut', x: p.x - 260, y: p.y - 140, hp: 120, maxHp: 120 });
    // 三只雾狼：拉到篝火光圈内（光圈半径 270），夜里看得清
    const spots = [
      { dx: 210, dy: -140 }, { dx: -220, dy: 110 }, { dx: 190, dy: 170 },
    ];
    spots.forEach((s, i) => {
      const wolf = createWolf(fire.x + s.dx, fire.y + s.dy, 1);
      wolf.face = wolf.x > p.x ? -1 : 1;
      wolf.state = 'prowl';
      wolf.howlCd = i === 0 ? 0.1 : 5;
      w.wolves.push(wolf);
    });
    addParticles(w, fire.x, fire.y - 14, '#e67e22', 8, 50);
    addParticles(w, fire.x, fire.y - 14, '#f5c542', 5, 40);
    g.toasts.push({ text: '夜里别离开火光！', life: 3 });
  } else if (name === 'build') {
    g.day = 2;
    g.timeOfDay = 0.3; // 第二天白天
    const tree = pickTree(g, 4);
    p.x = tree.x - 80; p.y = tree.y + 60;
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.tool = 'axe';
    p.hp = 91; p.hunger = 74; p.stamina = 95;
    p.inv = { wood: 8, stone: 5, berry: 3, fish: 1, meat: 0, cookedFish: 1, cookedMeat: 0 };
    w.structures.push({ kind: 'hut', x: p.x + 170, y: p.y - 60, hp: 90, maxHp: 120 });
    w.structures.push({ kind: 'wall', x: p.x + 120, y: p.y + 80, hp: 60, maxHp: 60 });
    w.structures.push({ kind: 'wall', x: p.x + 230, y: p.y + 40, hp: 60, maxHp: 60 });
    w.structures.push({ kind: 'campfire', x: p.x - 60, y: p.y + 130, hp: 100, maxHp: 100, lit: true });
    const boar = createBoar(p.x + 380, p.y + 120);
    boar.face = -1;
    w.boars.push(boar);
    const bush = w.bushes[0];
    if (bush) { bush.x = p.x + 260; bush.y = p.y + 190; bush.berries = 2; }
    g.buildOpen = true;
    g.selectedRecipe = { id: 'wall', name: '木墙', cost: { wood: 3 }, place: true, desc: '挡住雾狼和野猪' };
    g.mouseWorld = { x: p.x + 300, y: p.y + 120 };
    g.ghostOk = true;
    g.toasts.push({ text: '木墙已就绪，点地面放置', life: 3 });
    // 玩家带着生鱼站在点燃的篝火边，烤肉提示是真实状态
    g.prompt = '按 E 在篝火上烤制食物';
  } else if (name === 'lighthouse') {
    g.day = 3;
    g.timeOfDay = 0.96; // 第三天黎明
    const L = w.lighthouse;
    L.lit = true;
    L.beamAngle = -0.7;
    // 玩家站在灯塔旁（离灯塔更近，黎明里主角和光束同框）
    const pp = landNear(g, L.x + 40, L.y + 150);
    p.x = pp.x; p.y = pp.y;
    p.face = -Math.PI / 2;
    p.tool = 'spear';
    g.hasSpear = true;
    p.hp = 88; p.hunger = 60; p.stamina = 82;
    p.inv = { wood: 3, stone: 2, berry: 3, fish: 0, meat: 0, cookedFish: 2, cookedMeat: 1 };
    const firePos = landNear(g, p.x - 150, p.y + 70);
    w.structures.push({ kind: 'campfire', x: firePos.x, y: firePos.y, hp: 100, maxHp: 100, lit: true });
    const hutPos = landNear(g, p.x + 230, p.y + 100);
    w.structures.push({ kind: 'hut', x: hutPos.x, y: hutPos.y, hp: 120, maxHp: 120 });
    const wallPos = landNear(g, p.x + 160, p.y + 180);
    w.structures.push({ kind: 'wall', x: wallPos.x, y: wallPos.y, hp: 60, maxHp: 60 });
    const wolfPos = landNear(g, p.x + 430, p.y + 220);
    const wolf = createWolf(wolfPos.x, wolfPos.y, 3);
    wolf.state = 'flee';
    wolf.face = 1;
    w.wolves.push(wolf);
    const boarPos = landNear(g, p.x - 340, p.y + 170);
    const boar = createBoar(boarPos.x, boarPos.y);
    boar.face = 1;
    w.boars.push(boar);
    addParticles(w, L.x, L.y - 58, '#ffd75e', 12, 60);
    g.toasts.push({ text: '灯塔亮了！你活下来了！', life: 3 });
  }

  // 相机立刻对准玩家
  g.cam.x = p.x - CFG.VIEW_W / 2;
  g.cam.y = p.y - CFG.VIEW_H / 2;
}
