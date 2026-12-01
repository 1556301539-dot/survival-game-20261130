// 世界渲染：地块、资源、建筑、生物、昼夜光照、雾效
import { CFG } from './config.js';
import { hash2, clamp } from './random.js';

const TILE = CFG.TILE;
let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = CFG.VIEW_W;
    lightCanvas.height = CFG.VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCanvas;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 平滑草地噪声：4 格晶格双线性插值（smoothstep），颜色随位置缓变，
// 相邻格子色差极小，地面不再出现棋盘格；纯坐标函数，确定性
function groundNoise(tx, ty) {
  const s = 4;
  const gx = tx / s, gy = ty / s;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h00 = hash2(x0, y0), h10 = hash2(x0 + 1, y0), h01 = hash2(x0, y0 + 1), h11 = hash2(x0 + 1, y0 + 1);
  const a = h00 + (h10 - h00) * sx, b = h01 + (h11 - h01) * sx;
  return a + (b - a) * sy;
}

export function drawWorld(ctx, g) {
  const world = g.world;
  const cam = g.cam;
  const t = g.renderTime;

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // ---- 地块（平滑噪声草甸：草地/树林同色，树林由树木本身表现）----
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(world.cols - 1, Math.ceil((cam.x + CFG.VIEW_W) / TILE));
  const y1 = Math.min(world.rows - 1, Math.ceil((cam.y + CFG.VIEW_H) / TILE));
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= world.cols || y >= world.rows) ? 'water' : world.tiles[y][x];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const kind = world.tiles[ty][tx];
      const px = tx * TILE, py = ty * TILE;
      const h = hash2(tx, ty);
      const v = groundNoise(tx, ty); // 0..1，平滑缓变
      if (kind === 'water') {
        ctx.fillStyle = `rgb(${Math.round(58 + (v - 0.5) * 8)},${Math.round(117 + (v - 0.5) * 10)},${Math.round(159 + (v - 0.5) * 10)})`;
        ctx.fillRect(px, py, TILE, TILE);
        // 岸边泡沫：与陆地相邻的边画浅色浪边，湖岸不再是直角矩形
        ctx.fillStyle = 'rgba(235,245,250,0.32)';
        if (tileAt(tx - 1, ty) !== 'water') ctx.fillRect(px, py, 7, TILE);
        if (tileAt(tx + 1, ty) !== 'water') ctx.fillRect(px + TILE - 7, py, 7, TILE);
        if (tileAt(tx, ty - 1) !== 'water') ctx.fillRect(px, py, TILE, 7);
        if (tileAt(tx, ty + 1) !== 'water') ctx.fillRect(px, py + TILE - 7, TILE, 7);
        // 水面波光
        ctx.strokeStyle = 'rgba(255,255,255,0.13)';
        ctx.lineWidth = 2;
        const wob = Math.sin(t * 1.4 + tx * 1.7 + ty * 2.3) * 4;
        ctx.beginPath();
        ctx.moveTo(px + 10, py + 20 + wob);
        ctx.lineTo(px + 30, py + 20 + wob);
        ctx.moveTo(px + 34, py + 44 - wob);
        ctx.lineTo(px + 54, py + 44 - wob);
        ctx.stroke();
      } else if (kind === 'sand') {
        ctx.fillStyle = `rgb(${Math.round(216 + (v - 0.5) * 10)},${Math.round(196 + (v - 0.5) * 10)},140)`;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(120,90,40,0.18)';
        ctx.fillRect(px + h * 40, py + (1 - h) * 30, 5, 5);
      } else {
        // 草地与树林同一片缓变草甸，不再按格变色
        ctx.fillStyle = `rgb(${Math.round(120 + (v - 0.5) * 10)},${Math.round(152 + (v - 0.5) * 14)},84)`;
        ctx.fillRect(px, py, TILE, TILE);
        if (kind === 'forest') {
          // 林下暗点：只留细碎质感，不改变整格颜色
          ctx.fillStyle = 'rgba(0,0,0,0.08)';
          ctx.beginPath();
          ctx.arc(px + 14 + h * 30, py + 16 + (1 - h) * 28, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(px + h * 44, py + (1 - h) * 40, 8, 3);
        }
      }
    }
  }

  // 野花、芦苇
  for (const f of world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + CFG.VIEW_W + 20 || f.y < cam.y - 20 || f.y > cam.y + CFG.VIEW_H + 20) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#4d7a3a';
  ctx.lineWidth = 2;
  for (const r of world.reeds) {
    if (r.x < cam.x - 20 || r.x > cam.x + CFG.VIEW_W + 20 || r.y < cam.y - 20 || r.y > cam.y + CFG.VIEW_H + 20) continue;
    const sway = Math.sin(t * 1.2 + r.phase) * 3;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.quadraticCurveTo(r.x + sway, r.y - 12, r.x + sway * 1.6, r.y - 22);
    ctx.stroke();
  }

  drawLighthouse(ctx, world, t);
  for (const s of world.structures) drawStructure(ctx, s, t);
  for (const b of world.bushes) drawBush(ctx, b, t);
  for (const rk of world.rocks) drawRock(ctx, rk);
  for (const tr of world.trees) drawTree(ctx, tr, t);
  for (const boar of world.boars) drawBoar(ctx, boar, t);
  for (const w of world.wolves) drawWolf(ctx, w, t, g.lightLevel);
  drawPlayer(ctx, g.player, t);

  // 粒子与飘字
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Noto Sans CJK SC", sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // 建造放置预览
  if (g.buildOpen && g.selectedRecipe && g.selectedRecipe.place) drawGhost(ctx, g);

  // 自动寻路目标指示
  const at = g.player.autoTarget;
  if (at) {
    const pulse = 5 + Math.sin(t * 6) * 2;
    ctx.strokeStyle = 'rgba(255,233,168,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(at.x, at.y, 12 + pulse, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();

  drawLighting(ctx, g);
  drawFog(ctx, g);
}

function drawTree(ctx, tr, t) {
  if (tr.fallen) {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.ellipse(tr.x, tr.y, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a87c4a';
    ctx.beginPath(); ctx.ellipse(tr.x, tr.y, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const sway = Math.sin(t * 0.9 + tr.phase) * 0.03;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.rotate(sway);
  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(4, 8, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-4, -6, 8, 18);
  if (tr.kind === 'pine') {
    const greens = ['#2e6b34', '#35803c', '#3d9146'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = 34 - i * 8, yTop = -58 + i * 16;
      ctx.beginPath();
      ctx.moveTo(-w / 2, yTop + 26);
      ctx.lineTo(0, yTop);
      ctx.lineTo(w / 2, yTop + 26);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#4c8a3f';
    ctx.beginPath(); ctx.arc(-12, -22, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -22, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -34, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5da24e';
    ctx.beginPath(); ctx.arc(-6, -30, 10, 0, Math.PI * 2); ctx.fill();
  }
  // 受击闪白 / 剩余血量
  if (tr.hp < tr.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-14, -66, 28, 5);
    ctx.fillStyle = '#e8b23a';
    ctx.fillRect(-14, -66, 28 * (tr.hp / tr.maxHp), 5);
  }
  ctx.restore();
}

function drawRock(ctx, rk) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(rk.x + 3, rk.y + 6, rk.r, rk.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rk.shade > 1 ? '#9a9aa2' : '#83838c';
  ctx.beginPath();
  ctx.moveTo(rk.x - rk.r, rk.y + rk.r * 0.5);
  ctx.lineTo(rk.x - rk.r * 0.6, rk.y - rk.r * 0.8);
  ctx.lineTo(rk.x + rk.r * 0.5, rk.y - rk.r);
  ctx.lineTo(rk.x + rk.r, rk.y + rk.r * 0.3);
  ctx.lineTo(rk.x + rk.r * 0.4, rk.y + rk.r * 0.6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(rk.x - rk.r * 0.6, rk.y - rk.r * 0.8);
  ctx.lineTo(rk.x + rk.r * 0.5, rk.y - rk.r);
  ctx.lineTo(rk.x + rk.r * 0.1, rk.y - rk.r * 0.4);
  ctx.closePath(); ctx.fill();
  if (rk.hp < rk.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(rk.x - 14, rk.y - rk.r - 12, 28, 5);
    ctx.fillStyle = '#e8b23a';
    ctx.fillRect(rk.x - 14, rk.y - rk.r - 12, 28 * (rk.hp / rk.maxHp), 5);
  }
}

function drawBush(ctx, b, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f7a33';
  ctx.beginPath(); ctx.arc(b.x - 8, b.y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 8, b.y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x, b.y - 8, 12, 0, Math.PI * 2); ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#d9382b';
    for (let i = 0; i < b.berries * 2; i++) {
      const a = hash2(b.x | 0, i) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 9, b.y - 4 + Math.sin(a) * 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighthouse(ctx, world, t) {
  const L = world.lighthouse;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(L.x, L.y + 34, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
  // 石台
  ctx.fillStyle = '#8d8578';
  ctx.beginPath(); ctx.ellipse(L.x, L.y + 28, 44, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a39a89';
  ctx.beginPath(); ctx.ellipse(L.x, L.y + 24, 40, 13, 0, 0, Math.PI * 2); ctx.fill();
  // 塔身：白底红带
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.moveTo(L.x - 16, L.y + 26);
  ctx.lineTo(L.x - 10, L.y - 52);
  ctx.lineTo(L.x + 10, L.y - 52);
  ctx.lineTo(L.x + 16, L.y + 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(L.x - 13, L.y - 30, 26, 10);
  ctx.fillRect(L.x - 14.5, L.y - 6, 29, 10);
  // 灯室
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(L.x - 12, L.y - 66, 24, 16);
  if (L.lit) {
    const glow = 0.7 + Math.sin(t * 3) * 0.3;
    ctx.fillStyle = `rgba(255, 214, 90, ${glow})`;
    ctx.beginPath(); ctx.arc(L.x, L.y - 58, 9, 0, Math.PI * 2); ctx.fill();
    // 旋转光束：加宽加亮，再叠一道亮芯，黎明里也看得清
    L.beamAngle += 0.012;
    ctx.save();
    ctx.translate(L.x, L.y - 58);
    ctx.rotate(L.beamAngle);
    const grad = ctx.createLinearGradient(0, 0, 320, 0);
    grad.addColorStop(0, 'rgba(255,220,110,0.50)');
    grad.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(320, -34); ctx.lineTo(320, 34);
    ctx.closePath(); ctx.fill();
    const core = ctx.createLinearGradient(0, 0, 320, 0);
    core.addColorStop(0, 'rgba(255,240,180,0.55)');
    core.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(320, -12); ctx.lineTo(320, 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#5a5a66';
    ctx.beginPath(); ctx.arc(L.x, L.y - 58, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStructure(ctx, s, t) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 10, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    // 石圈
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2); ctx.fill();
    }
    // 木柴
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s.x - 10, s.y + 4); ctx.lineTo(s.x + 10, s.y - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 10, s.y + 4); ctx.lineTo(s.x - 10, s.y - 4); ctx.stroke();
    if (s.lit) {
      const fl = 1 + Math.sin(t * 9 + s.x) * 0.16 + Math.sin(t * 23) * 0.08;
      ctx.fillStyle = '#e67e22';
      ctx.beginPath();
      ctx.moveTo(s.x - 9, s.y + 2);
      ctx.quadraticCurveTo(s.x - 12, s.y - 16 * fl, s.x, s.y - 24 * fl);
      ctx.quadraticCurveTo(s.x + 12, s.y - 16 * fl, s.x + 9, s.y + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y + 2);
      ctx.quadraticCurveTo(s.x - 6, s.y - 10 * fl, s.x, s.y - 15 * fl);
      ctx.quadraticCurveTo(s.x + 6, s.y - 10 * fl, s.x + 5, s.y + 2);
      ctx.closePath(); ctx.fill();
    }
    return;
  }
  if (s.kind === 'wall') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(s.x - 26, s.y + 12, 52, 6);
    ctx.fillStyle = '#8a5a2b';
    rr(ctx, s.x - 26, s.y - 14, 52, 12, 5); ctx.fill();
    ctx.fillStyle = '#a87c4a';
    rr(ctx, s.x - 26, s.y - 2, 52, 12, 5); ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(s.x - 26, s.y - 14, 4, 26);
    ctx.fillRect(s.x + 22, s.y - 14, 4, 26);
    drawHpBar(ctx, s.x, s.y - 26, s.hp, s.maxHp);
    return;
  }
  if (s.kind === 'hut') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 34, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a6b35';
    ctx.fillRect(s.x - 44, s.y - 18, 88, 52);
    ctx.fillStyle = '#7a5230';
    for (let i = -2; i <= 2; i++) ctx.fillRect(s.x + i * 18 - 1, s.y - 18, 2, 52);
    // 屋顶
    ctx.fillStyle = '#5d3a1e';
    ctx.beginPath();
    ctx.moveTo(s.x - 52, s.y - 16);
    ctx.lineTo(s.x, s.y - 52);
    ctx.lineTo(s.x + 52, s.y - 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.moveTo(s.x - 52, s.y - 16);
    ctx.lineTo(s.x, s.y - 52);
    ctx.lineTo(s.x, s.y - 16);
    ctx.closePath(); ctx.fill();
    // 门
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(s.x - 9, s.y + 6, 18, 28);
    drawHpBar(ctx, s.x, s.y - 62, s.hp, s.maxHp);
  }
}

function drawHpBar(ctx, x, y, hp, maxHp) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x - 16, y, 32, 5);
  ctx.fillStyle = hp / maxHp > 0.5 ? '#7bc96f' : '#e8b23a';
  ctx.fillRect(x - 16, y, 32 * Math.max(0, hp / maxHp), 5);
}

function drawWolf(ctx, w, t, lightLevel) {
  const bob = Math.sin(t * 8 + w.x) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + bob * 0.4);
  // 雾气拖尾
  ctx.fillStyle = 'rgba(220,230,240,0.20)';
  ctx.beginPath(); ctx.ellipse(-14, 2, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 8, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  const dir = w.face ?? 1;
  ctx.scale(dir, 1);
  ctx.fillStyle = '#7d838e';
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
  // 头
  ctx.beginPath(); ctx.arc(16, -4, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, -11); ctx.lineTo(13, -19); ctx.lineTo(17, -11); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -11); ctx.lineTo(21, -19); ctx.lineTo(24, -11); ctx.closePath(); ctx.fill();
  // 吻部
  ctx.fillStyle = '#5f646e';
  ctx.beginPath(); ctx.ellipse(23, -2, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  // 发光眼睛（夜里两只 + 光晕，雾狼在夜里一眼可辨）
  if (lightLevel < 0.5) {
    const glow = ctx.createRadialGradient(16, -6, 1, 16, -6, 13);
    glow.addColorStop(0, 'rgba(255,215,94,0.55)');
    glow.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(16, -6, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(13, -7, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -5, 2.6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#3a2c12';
    ctx.beginPath(); ctx.arc(15, -6, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // 腿
  ctx.strokeStyle = '#6a6f78';
  ctx.lineWidth = 3;
  const lp = Math.sin(t * 10 + w.y) * 4;
  ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-10 + lp, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(10 - lp, 14); ctx.stroke();
  ctx.restore();
  if (w.hp < w.maxHp) drawHpBar(ctx, w.x, w.y - 26, w.hp, w.maxHp);
  if (w.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${w.hitFlash * 0.5})`;
    ctx.beginPath(); ctx.arc(w.x, w.y, 20, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoar(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 9, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  const dir = b.face ?? 1;
  ctx.scale(dir, 1);
  ctx.fillStyle = '#6e4a2f';
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -3, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c98f6a';
  ctx.beginPath(); ctx.ellipse(25, -1, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.moveTo(22, 2); ctx.lineTo(26, 6); ctx.lineTo(24, 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c1c10';
  ctx.beginPath(); ctx.arc(16, -5, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#54371f';
  ctx.lineWidth = 3;
  const lp = Math.sin(t * 8 + b.x) * 3;
  ctx.beginPath(); ctx.moveTo(-11, 9); ctx.lineTo(-11 + lp, 15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 9); ctx.lineTo(11 - lp, 15); ctx.stroke();
  ctx.restore();
  if (b.hp < b.maxHp) drawHpBar(ctx, b.x, b.y - 26, b.hp, b.maxHp);
}

function drawPlayer(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // 玩家微光（截图里一眼找到主角）
  const pg = ctx.createRadialGradient(0, -4, 4, 0, -4, 34);
  pg.addColorStop(0, 'rgba(255,232,170,0.20)');
  pg.addColorStop(1, 'rgba(255,232,170,0)');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.arc(0, -4, 34, 0, Math.PI * 2); ctx.fill();
  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 12, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bob = p.moving ? Math.sin(t * 12) * 2 : 0;
  ctx.translate(0, bob * 0.4);
  const flip = Math.cos(p.face) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  // 身体：青色短袄
  ctx.fillStyle = '#2e7f86';
  rr(ctx, -11, -6, 22, 18, 8); ctx.fill();
  ctx.fillStyle = '#256a70';
  ctx.fillRect(-11, 4, 22, 4);
  // 头 + 草帽
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(2, -14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9b45a';
  ctx.beginPath(); ctx.ellipse(2, -19, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2, -20, 7, Math.PI, 0); ctx.fill();
  // 眼睛
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(6, -15, 1.4, 0, Math.PI * 2); ctx.fill();
  // 手持工具（挥动动画）
  const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.35) * Math.PI) * -1.1 : 0;
  ctx.save();
  ctx.translate(10, -2);
  ctx.rotate(-0.5 + swing);
  if (p.tool === 'axe') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -8); ctx.stroke();
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(20, -10); ctx.lineTo(16, -4); ctx.lineTo(11, -8); ctx.closePath(); ctx.fill();
  } else if (p.tool === 'pick') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, -10); ctx.stroke();
    ctx.strokeStyle = '#8d8d94'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, -14); ctx.quadraticCurveTo(14, -16, 18, -8); ctx.stroke();
  } else if (p.tool === 'spear') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(20, -12); ctx.stroke();
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(28, -17); ctx.lineTo(24, -8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // 受击红闪
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(220,40,30,${p.hurtFlash * 0.4})`;
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, 24, 0, Math.PI * 2); ctx.fill();
  }
  // 钓鱼读条
  if (p.fishChannel > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - 26, p.y - 46, 52, 7);
    ctx.fillStyle = '#5fb4e8';
    ctx.fillRect(p.x - 26, p.y - 46, 52 * p.fishChannel, 7);
  }
}

function drawGhost(ctx, g) {
  const m = g.mouseWorld;
  if (!m) return;
  const ok = g.ghostOk;
  ctx.save();
  ctx.globalAlpha = 0.6;
  if (g.selectedRecipe.id === 'campfire') drawStructure(ctx, { kind: 'campfire', x: m.x, y: m.y, lit: true }, g.renderTime);
  else drawStructure(ctx, { kind: g.selectedRecipe.id, x: m.x, y: m.y, hp: 100, maxHp: 100, lit: true }, g.renderTime);
  ctx.restore();
  ctx.strokeStyle = ok ? 'rgba(120,220,120,0.9)' : 'rgba(230,80,60,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(m.x, m.y, 34, 0, Math.PI * 2); ctx.stroke();
}

function drawLighting(ctx, g) {
  const light = g.lightLevel;
  if (light > 0.92) return; // 正午无需压暗
  const lc = getLightCanvas();
  const lctx = lightCtx;
  const darkness = (1 - light) * 0.66;
  lctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 11, 34, ${darkness})`;
  lctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  // 打光洞
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  holes.push({ x: g.player.x - g.cam.x, y: g.player.y - g.cam.y, r: CFG.PLAYER_LIGHT + 60 * (1 - light) });
  for (const s of g.world.structures) {
    if (s.kind === 'campfire' && s.lit) holes.push({ x: s.x - g.cam.x, y: s.y - g.cam.y, r: CFG.CAMPFIRE_LIGHT });
  }
  if (g.world.lighthouse.lit) {
    holes.push({ x: g.world.lighthouse.x - g.cam.x, y: g.world.lighthouse.y - g.cam.y, r: CFG.LIGHTHOUSE_LIGHT });
  }
  for (const h of holes) {
    const grad = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath(); lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lctx.fill();
  }
  ctx.drawImage(lc, 0, 0);
  // 篝火暖光晕
  if (light < 0.9) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of g.world.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const sx = s.x - g.cam.x, sy = s.y - g.cam.y;
      const flick = 0.5 + Math.sin(g.renderTime * 7 + s.x) * 0.06;
      const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, CFG.CAMPFIRE_LIGHT * 0.8);
      grad.addColorStop(0, `rgba(255,150,50,${0.20 * flick})`);
      grad.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(sx, sy, CFG.CAMPFIRE_LIGHT * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFog(ctx, g) {
  const night = 1 - g.lightLevel;
  const base = 0.05 + night * 0.09;
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const seedX = hash2(i, 3), seedY = hash2(i, 7);
    const drift = ((g.renderTime * (6 + i * 1.3)) % 900);
    let x = (seedX * (CFG.VIEW_W + 500) + drift) % (CFG.VIEW_W + 300) - 150;
    const y = seedY * CFG.VIEW_H;
    const r = 130 + seedX * 120;
    const grad = ctx.createRadialGradient(x, y, 10, x, y, r);
    grad.addColorStop(0, `rgba(214, 226, 232, ${base})`);
    grad.addColorStop(1, 'rgba(214, 226, 232, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 暗角
  const vg = ctx.createRadialGradient(
    CFG.VIEW_W / 2, CFG.VIEW_H / 2, CFG.VIEW_H * 0.42,
    CFG.VIEW_W / 2, CFG.VIEW_H / 2, CFG.VIEW_H * 0.78,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${0.16 + night * 0.14})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.restore();
}
