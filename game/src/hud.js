// HUD：任务线、昼夜盘、生命/饥饿/体力条、背包、工具栏、建造菜单、提示与结算画面
import { CFG, ITEMS, TOOLS, RECIPES, WIN_DAY } from './config.js';

const FONT = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24, 20, 14, 0.72)';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232, 217, 168, 0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
}

export function drawItemIcon(ctx, id, x, y, s) {
  const c = x + s / 2, cy = y + s / 2;
  ctx.save();
  ctx.translate(c, cy);
  if (id === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-9, -3, 18, 6);
    ctx.fillStyle = '#a87c4a';
    ctx.fillRect(-9, -7, 18, 4);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-9, 2, 18, 3);
  } else if (id === 'stone') {
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.arc(-2, 1, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a7a82';
    ctx.beginPath(); ctx.arc(5, -3, 5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = '#d9382b';
    ctx.beginPath(); ctx.arc(-4, 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f7a33';
    ctx.fillRect(-1, -9, 2, 5);
  } else if (id === 'fish') {
    ctx.fillStyle = '#5b8fb9';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(14, -5); ctx.lineTo(14, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-6, -1, 1.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'meat') {
    ctx.fillStyle = '#d98a8a';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2d8d8';
    ctx.beginPath(); ctx.ellipse(2, 0, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'cookedFish') {
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(14, -5); ctx.lineTo(14, 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a1a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-2, 4); ctx.moveTo(0, -4); ctx.lineTo(2, 4); ctx.stroke();
  } else if (id === 'cookedMeat') {
    ctx.fillStyle = '#a0522d';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(13, -6); ctx.moveTo(8, 3); ctx.lineTo(13, 6); ctx.stroke();
  } else if (id === 'spear') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(8, -8); ctx.stroke();
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(15, -13); ctx.lineTo(12, -5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

const SLOT_ORDER = ['wood', 'stone', 'berry', 'fish', 'meat', 'cookedFish', 'cookedMeat'];

export function drawHUD(ctx, g) {
  const p = g.player;
  const W = CFG.VIEW_W, H = CFG.VIEW_H;

  // ---- 左上：任务线 ----
  panel(ctx, 14, 14, 320, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8d9a8';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('雾岛求生', 28, 38);
  ctx.fillStyle = '#f2ead8';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('任务：活过 3 天并点亮灯塔', 28, 62);
  // 天数进度点
  for (let i = 0; i < WIN_DAY; i++) {
    const cx = 28 + i * 24, cy = 86;
    ctx.fillStyle = g.day > i + 1 || (g.day === WIN_DAY && g.world.lighthouse.lit) ? '#e8b23a' : (g.day === i + 1 ? '#7bc96f' : 'rgba(255,255,255,0.25)');
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241f16';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), cx, cy + 3.5);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = g.world.lighthouse.lit ? '#ffd75e' : '#cfc4a4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(g.world.lighthouse.lit ? '灯塔：已点亮' : '灯塔：未点亮', 116, 90);

  // ---- 右上：昼夜盘 ----
  panel(ctx, W - 164, 14, 150, 96);
  const cx = W - 89, cy = 54, r = 28;
  ctx.strokeStyle = 'rgba(232,217,168,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // 太阳 / 月亮沿弧线走
  const ang = Math.PI * (1 - g.timeOfDay) * -1 + Math.PI / 2; // 简化：按时间摆角
  const sunA = -Math.PI / 2 + (g.timeOfDay / 1) * Math.PI * 2 - Math.PI / 2;
  const sx = cx + Math.cos(sunA) * r, sy = cy + Math.sin(sunA) * r;
  const isNight = g.phase.name === '夜晚';
  ctx.fillStyle = isNight ? '#e8e6d2' : '#f5c542';
  ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill();
  if (isNight) {
    ctx.fillStyle = 'rgba(7,11,34,0.85)';
    ctx.beginPath(); ctx.arc(sx + 4, sy - 3, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f2ead8';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`第 ${g.day} 天 · ${g.phase.name}`, cx, cy + 50);
  ctx.textAlign = 'left';

  // ---- 夜晚警告 ----
  if (isNight && g.world.wolves.length > 0) {
    ctx.fillStyle = '#ff9a7a';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`雾狼出没（${g.world.wolves.length} 只）—— 靠近篝火！`, W / 2, 34);
    ctx.textAlign = 'left';
  }

  // ---- 左下：生命 / 饥饿 / 体力 ----
  const bx = 14, by = H - 96;
  panel(ctx, bx, by, 250, 82);
  drawBar(ctx, bx + 14, by + 16, 150, 13, p.hp / p.maxHp, '#d94f3d', `生命 ${Math.ceil(p.hp)}`);
  drawBar(ctx, bx + 14, by + 40, 150, 13, p.hunger / p.maxHunger, '#e8912d', `饥饿 ${Math.ceil(p.hunger)}`);
  drawBar(ctx, bx + 14, by + 64, 150, 13, p.stamina / p.maxStamina, '#7bc96f', `体力 ${Math.ceil(p.stamina)}`);

  // ---- 底部中央：背包 8 格 + 工具栏 ----
  const slot = 46, gap = 6;
  const invW = 8 * slot + 7 * gap;
  const invX = (W - invW) / 2, invY = H - 64;
  // 工具栏
  const toolIds = ['hand', 'axe', 'pick', 'spear'];
  const toolW = 4 * 40 + 3 * gap;
  const toolX = (W - toolW) / 2, toolY = invY - 48;
  toolIds.forEach((tid, i) => {
    const x = toolX + i * (40 + gap);
    const owned = tid !== 'spear' || g.hasSpear;
    const sel = p.tool === tid;
    ctx.fillStyle = sel ? 'rgba(232,178,58,0.9)' : 'rgba(24,20,14,0.72)';
    rr(ctx, x, toolY, 40, 40, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#ffe9a8' : 'rgba(232,217,168,0.35)';
    ctx.lineWidth = sel ? 2.5 : 1.5;
    rr(ctx, x, toolY, 40, 40, 8); ctx.stroke();
    ctx.globalAlpha = owned ? 1 : 0.3;
    drawToolIcon(ctx, tid, x, toolY, 40);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8d9a8';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(TOOLS[tid].key, x + 4, toolY + 13);
  });
  // 背包格
  SLOT_ORDER.forEach((id, i) => {
    drawSlot(ctx, invX + i * (slot + gap), invY, slot, id, p.inv[id] || 0);
  });
  // 第 8 格：长矛（已打造才显示）
  drawSlot(ctx, invX + 7 * (slot + gap), invY, slot, 'spear', g.hasSpear ? 1 : 0, !g.hasSpear);

  // ---- 提示气泡（上下文操作） ----
  if (g.prompt) {
    ctx.font = `bold 15px ${FONT}`;
    const tw = ctx.measureText(g.prompt).width + 28;
    panel(ctx, (W - tw) / 2, H - 150, tw, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(g.prompt, W / 2, H - 127);
    ctx.textAlign = 'left';
  }

  // ---- 吐司消息 ----
  ctx.textAlign = 'center';
  g.toasts.forEach((t, i) => {
    const a = Math.min(1, t.life / 0.6, (3 - t.life) / 0.6 + 0.4);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.font = `bold 15px ${FONT}`;
    const w = ctx.measureText(t.text).width + 30;
    panel(ctx, (W - w) / 2, 120 + i * 40, w, 32);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(t.text, W / 2, 142 + i * 40);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // ---- 建造菜单 ----
  if (g.buildOpen) drawBuildMenu(ctx, g);

  // ---- 右下操作提示 ----
  ctx.fillStyle = 'rgba(242,234,216,0.75)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('WASD 移动 · Shift 跑 · 点击采集/攻击 · E 互动 · B 建造 · Q 吃东西', W - 14, H - 76);
  ctx.textAlign = 'left';

  // ---- 结算 / 标题画面 ----
  if (g.state === 'title') drawTitle(ctx, g);
  else if (g.state === 'over') drawEnd(ctx, g, false);
  else if (g.state === 'win') drawEnd(ctx, g, true);
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { rr(ctx, x, y, Math.max(h, w * frac), h, h / 2); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 2.5);
  ctx.fillStyle = '#f2ead8';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`${Math.round(frac * 100)}`, x + w + 8, y + h - 2.5);
}

function drawSlot(ctx, x, y, s, id, count, empty = false) {
  ctx.fillStyle = 'rgba(24,20,14,0.72)';
  rr(ctx, x, y, s, s, 8); ctx.fill();
  ctx.strokeStyle = count > 0 ? 'rgba(232,217,168,0.55)' : 'rgba(232,217,168,0.22)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, s, s, 8); ctx.stroke();
  if (count > 0 && !empty) {
    drawItemIcon(ctx, id, x, y, s);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(count), x + s - 5, y + s - 6);
    ctx.textAlign = 'left';
  } else if (empty) {
    ctx.strokeStyle = 'rgba(232,217,168,0.25)';
    ctx.setLineDash([4, 4]);
    rr(ctx, x + 6, y + 6, s - 12, s - 12, 6); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(242,234,216,0.8)';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(ITEMS[id]?.name ?? '长矛', x + s / 2, y + s + 12);
  ctx.textAlign = 'left';
}

function drawToolIcon(ctx, tid, x, y, s) {
  const c = x + s / 2, cy = y + s / 2;
  ctx.save();
  ctx.translate(c, cy);
  ctx.strokeStyle = '#e8d9a8';
  ctx.fillStyle = '#e8d9a8';
  if (tid === 'hand') {
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 13); ctx.stroke();
  } else if (tid === 'axe') {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(8, -6); ctx.stroke();
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(13, -6); ctx.lineTo(9, 0); ctx.lineTo(4, -4); ctx.closePath(); ctx.fill();
  } else if (tid === 'pick') {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(6, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(10, -10, 12, -2); ctx.stroke();
  } else if (tid === 'spear') {
    drawItemIcon(ctx, 'spear', x - s / 2, y - s / 2, s);
  }
  ctx.restore();
}

function drawBuildMenu(ctx, g) {
  const W = CFG.VIEW_W;
  const x = W - 308, y = 126, w = 292;
  const rowH = 62;
  const h = 44 + RECIPES.length * rowH + 34;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#e8d9a8';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('合成 / 建造', x + 16, y + 28);
  ctx.fillStyle = 'rgba(242,234,216,0.75)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('按 1-4 选择，点地面放置（B 关闭）', x + 16, y + 46);
  RECIPES.forEach((r, i) => {
    const ry = y + 56 + i * rowH;
    const sel = g.selectedRecipe && g.selectedRecipe.id === r.id;
    const afford = canAfford(g.player.inv, r.cost) && !(r.id === 'spear' && g.hasSpear);
    if (sel) {
      ctx.fillStyle = 'rgba(232,178,58,0.22)';
      rr(ctx, x + 8, ry, w - 16, rowH - 6, 8); ctx.fill();
    }
    ctx.fillStyle = afford ? '#f2ead8' : 'rgba(242,234,216,0.45)';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`${i + 1} · ${r.name}`, x + 16, ry + 20);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(242,234,216,0.7)';
    ctx.fillText(r.desc, x + 16, ry + 38);
    // 成本
    const costText = Object.entries(r.cost).map(([id, n]) => `${ITEMS[id].name}${g.player.inv[id] || 0}/${n}`).join('  ');
    ctx.fillStyle = afford ? '#7bc96f' : '#ff9a7a';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(r.id === 'spear' && g.hasSpear ? '已拥有' : costText, x + w - 14, ry + 20);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(242,234,216,0.7)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('篝火旁按 E 烤鱼/烤肉 · 灯塔旁按 E 点亮', x + 16, y + h - 12);
}

function canAfford(inv, cost) {
  return Object.entries(cost).every(([id, n]) => (inv[id] || 0) >= n);
}

function drawTitle(ctx, g) {
  const W = CFG.VIEW_W, H = CFG.VIEW_H;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8d9a8';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('雾岛求生', W / 2, H / 2 - 110);
  ctx.fillStyle = '#f2ead8';
  ctx.font = `19px ${FONT}`;
  ctx.fillText('雾海中央的小岛，只有你、斧头，和三天时间。', W / 2, H / 2 - 62);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = 'rgba(242,234,216,0.9)';
  ctx.fillText('砍树采石，造篝火、木墙、木屋；夜里雾狼出没，别离开火光。', W / 2, H / 2 - 28);
  ctx.fillText('活过 3 天，点亮北岸的灯塔，就能回家。', W / 2, H / 2 + 2);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(242,234,216,0.75)';
  ctx.fillText('WASD / 方向键移动 · Shift 跑 · 鼠标点击采集与攻击 · 数字键 1-4 切换工具', W / 2, H / 2 + 52);
  ctx.fillText('E 互动（烤制 / 点灯塔） · B 打开建造 · Q 吃东西', W / 2, H / 2 + 78);
  const pulse = 0.65 + Math.sin(g.renderTime * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd75e';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('— 点击任意处或按 Enter 开始 —', W / 2, H / 2 + 132);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEnd(ctx, g, won) {
  const W = CFG.VIEW_W, H = CFG.VIEW_H;
  ctx.fillStyle = won ? 'rgba(20, 32, 16, 0.78)' : 'rgba(16, 10, 12, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd75e' : '#ff9a7a';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(won ? '灯塔亮了！' : '你在雾中倒下了……', W / 2, H / 2 - 70);
  ctx.fillStyle = '#f2ead8';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(
    won ? `你在第 ${g.day} 天点亮灯塔，雾散了，船来了。` : `你活到了第 ${g.day} 天，雾岛还在等下一个拾荒者。`,
    W / 2, H / 2 - 22,
  );
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = 'rgba(242,234,216,0.85)';
  ctx.fillText(`采集：木头 ${g.stats.wood} · 石头 ${g.stats.stone} · 击退雾狼 ${g.stats.wolves} 只 · 建造 ${g.stats.built} 件`, W / 2, H / 2 + 18);
  const pulse = 0.65 + Math.sin(g.renderTime * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('按 R 重新开始', W / 2, H / 2 + 72);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
