// Canvas rendering: the sheet from above, stones, brush trail, scoreboard.
import { MATCH_ENDS, PHYSICS, SHEET, SHOT_PRESETS, STONE_R, STONES_PER_END, TEAMS, VIEW } from './config.js';
import { inHouse, stoneDistance } from './rules.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawIce(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d2138');
  grad.addColorStop(1, '#081426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons above the rink.
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + i * 18 + Math.sin(x / 190 + time / 1400 + i) * 12;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,190,0.20)', 'rgba(96,150,255,0.16)', 'rgba(190,120,255,0.12)'][i];
    ctx.lineWidth = 13;
    ctx.stroke();
  }
  // Sheet.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.55, '#c4e2f2');
  ice.addColorStop(1, '#e8f5fc');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 26);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 26);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let x = SHEET.left + 40; x < SHEET.right; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x - 60, SHEET.bottom); ctx.stroke();
  }
  // Pebbled ice texture, fixed pattern so it never flickers.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 420; i++) {
    const px = SHEET.left + ((i * 271) % (SHEET.right - SHEET.left));
    const py = SHEET.top + ((i * 173) % (SHEET.bottom - SHEET.top));
    ctx.beginPath();
    ctx.arc(px, py, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre line and hog line.
  ctx.strokeStyle = 'rgba(30,90,150,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.teeY); ctx.lineTo(SHEET.right, SHEET.teeY); ctx.stroke();
  ctx.strokeStyle = '#d64550';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, SHEET.top + 8); ctx.lineTo(SHEET.hogX, SHEET.bottom - 8); ctx.stroke();
  ctx.fillStyle = 'rgba(160,30,45,0.85)';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 30);
  // Back line and hack.
  ctx.strokeStyle = 'rgba(30,90,150,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(SHEET.backX, SHEET.top + 8); ctx.lineTo(SHEET.backX, SHEET.bottom - 8); ctx.stroke();
  ctx.fillStyle = '#274b63';
  roundRect(ctx, SHEET.hackX - 26, SHEET.teeY - 7, 52, 14, 6);
  ctx.fill();
  ctx.restore();
  drawHouse(ctx);
}

function drawBoards(ctx) {
  // Advertising boards and a crowd strip give the rink its character.
  for (let i = 0; i < 90; i++) {
    const x = 84 + ((i * 137) % 1110);
    const y = 116 + ((i * 29) % 8);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = ['#ffd166', '#8ecae6', '#ef476f', '#b8f1cc'][i % 4];
    ctx.fill();
  }
}

function drawHouseZoom(ctx, state) {
  // A broadcast-style close-up of the house in the quiet end of the sheet.
  const bx = 92;
  const by = 142;
  const size = 178;
  roundRect(ctx, bx, by, size, size + 34, 16);
  ctx.fillStyle = 'rgba(7,22,40,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOUSE CLOSE-UP', bx + size / 2, by + 24);
  const cx = bx + size / 2;
  const cy = by + 34 + size / 2;
  const scale = (size / 2 - 10) / SHEET.houseR[0];
  const rings = ['#2e6fd8', '#ffffff', '#d64550', '#ffffff'];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, SHEET.houseR[i] * scale, 0, Math.PI * 2);
    ctx.fillStyle = rings[i];
    ctx.fill();
  }
  for (const stone of state.stones) {
    if (!stone.live) continue;
    const dx = (stone.x - SHEET.teeX) * scale;
    const dy = (stone.y - SHEET.teeY) * scale;
    if (Math.hypot(dx, dy) > size / 2 - 8) continue;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, STONE_R * scale, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function drawHouse(ctx) {
  const rings = ['#2e6fd8', '#ffffff', '#d64550', '#ffffff'];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.teeY, SHEET.houseR[i], 0, Math.PI * 2);
    ctx.fillStyle = rings[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,100,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,60,100,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.teeX - SHEET.houseR[0], SHEET.teeY); ctx.lineTo(SHEET.teeX + SHEET.houseR[0], SHEET.teeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, SHEET.teeY - SHEET.houseR[0]); ctx.lineTo(SHEET.teeX, SHEET.teeY + SHEET.houseR[0]); ctx.stroke();
  ctx.beginPath();
  ctx.arc(SHEET.teeX, SHEET.teeY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5c';
  ctx.fill();
}

function drawStone(ctx, stone, counting) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.beginPath();
  ctx.ellipse(3, 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,80,0.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 3);
  body.addColorStop(0, '#f4f7f9');
  body.addColorStop(0.65, '#b9c6cf');
  body.addColorStop(1, '#72848f');
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,75,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = team.color;
  ctx.fill();
  ctx.rotate(stone.angle || 0);
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,190,40,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawTrailAndSweepers(ctx, state, time) {
  for (const stone of state.stones) {
    for (const p of stone.trail || []) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6.5 * p.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.30 * p.life})`;
      ctx.fill();
    }
  }
  const thrown = state.stones.find((s) => s.isThrown && s.moving);
  if (!thrown) return;
  const speed = Math.hypot(thrown.vx, thrown.vy) || 1;
  const ux = thrown.vx / speed;
  const uy = thrown.vy / speed;
  for (const side of [-1, 1]) {
    const bx = thrown.x + ux * 34 - uy * side * 30;
    const by = thrown.y + uy * 34 + ux * side * 30;
    const wiggle = state.sweeping ? Math.sin(time / 42 + side) * 7 : Math.sin(time / 160 + side) * 2;
    ctx.save();
    ctx.translate(bx, by + wiggle * 0.4);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.strokeStyle = state.sweeping ? '#ff9f1c' : '#5b7a8c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, side * 10);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.fillStyle = state.sweeping ? '#ffd166' : '#9fc3d8';
    roundRect(ctx, 10, -6, 20, 12, 4);
    ctx.fill();
    ctx.restore();
  }
  if (state.sweeping) {
    ctx.fillStyle = 'rgba(255,159,28,0.95)';
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SWEEPING!', thrown.x, thrown.y - 44);
  }
}

function drawAim(ctx, state) {
  const humanTurn = state.mode === '2p' || state.turn === 0;
  if (state.screen !== 'play' || !humanTurn || state.phase !== 'aim') return;
  if (state.target) {
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(state.target.x, state.target.y + 26);
    ctx.lineTo(state.target.x, state.target.y - 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(state.target.x, state.target.y - 30);
    ctx.lineTo(state.target.x + 26, state.target.y - 20);
    ctx.lineTo(state.target.x, state.target.y - 10);
    ctx.closePath();
    ctx.fillStyle = '#ff9f1c';
    ctx.fill();
  }
  const { angle, power, spin } = state.aim;
  let x = SHEET.hackX;
  let y = SHEET.teeY;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  ctx.fillStyle = 'rgba(18,58,92,0.85)';
  for (let i = 0; i < 34; i++) {
    const bend = spin * 0.0016 * (1 + i / 26);
    const nx = vx - vy * bend;
    const ny = vy + vx * bend;
    const n = Math.hypot(nx, ny);
    vx = nx / n; vy = ny / n;
    x += vx * (10 + power * 9);
    y += vy * (10 + power * 9);
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2 - i * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
    if (x > SHEET.right - 20) break;
  }
  // Predicted resting spot if nothing is touched and nobody sweeps.
  {
    let px = SHEET.hackX;
    let py = SHEET.teeY;
    const speed0 = PHYSICS.minThrow + power * (PHYSICS.maxThrow - PHYSICS.minThrow);
    let pvx = Math.cos(angle) * speed0;
    let pvy = Math.sin(angle) * speed0;
    for (let i = 0; i < 900; i++) {
      const sp = Math.hypot(pvx, pvy);
      if (sp <= PHYSICS.stopSpeed) break;
      const ux = pvx / sp;
      const uy = pvy / sp;
      const bend = PHYSICS.curlAccel * spin * (1.25 - Math.min(1, sp / 420));
      pvx += (-uy * bend - ux * PHYSICS.friction) * 0.016;
      pvy += (ux * bend - uy * PHYSICS.friction) * 0.016;
      px += pvx * 0.016;
      py += pvy * 0.016;
      if (px > SHEET.right - 16 || py < SHEET.top + 10 || py > SHEET.bottom - 10) break;
    }
    ctx.strokeStyle = 'rgba(18,58,92,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, STONE_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(18,58,92,0.9)';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('STOPS HERE', px, py - STONE_R - 8);
  }
  // Power meter.
  const mx = 150;
  const my = 648;
  roundRect(ctx, mx, my, 330, 26, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  const grad = ctx.createLinearGradient(mx, 0, mx + 330, 0);
  grad.addColorStop(0, '#39d98a');
  grad.addColorStop(0.62, '#ffd166');
  grad.addColorStop(1, '#ef476f');
  roundRect(ctx, mx, my, 330 * power, 26, 13);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`POWER ${Math.round(power * 100)}%   CURL ${spin > 0 ? '↷ right' : '↶ left'}`, mx, my - 10);
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  for (const preset of SHOT_PRESETS) {
    const tx = mx + 330 * preset.power;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx, my - 4); ctx.lineTo(tx, my + 30); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const labelX = preset.id === 'guard' ? tx - 22 : preset.id === 'draw' ? tx + 24 : tx;
    ctx.fillText(preset.name.toUpperCase(), labelX, my + 46);
  }
}

function drawHud(ctx, state) {
  roundRect(ctx, 56, 18, 1168, 88, 18);
  ctx.fillStyle = 'rgba(7,22,40,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('AURORA CURLING', 82, 56);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = 'rgba(210,235,255,0.85)';
  ctx.fillText(`END ${Math.min(state.end, MATCH_ENDS)} of ${MATCH_ENDS}   ·   HAMMER: ${TEAMS[state.hammer].name}`, 82, 84);
  // Team panels with stones left.
  for (let t = 0; t < 2; t++) {
    const x = 500 + t * 330;
    const team = TEAMS[t];
    roundRect(ctx, x, 30, 300, 64, 14);
    ctx.fillStyle = state.turn === t && state.screen === 'play' ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 28, 62, 15, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`${team.name}  ${state.scores[t]}`, x + 54, 58);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = 'rgba(220,240,255,0.9)';
    ctx.fillText(state.hammer === t ? 'has hammer 🔨' : team.label, x + 54, 82);
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath();
      ctx.arc(x + 196 + i * 12, 52, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = i < STONES_PER_END - state.thrown[t] ? team.light : 'rgba(255,255,255,0.18)';
      ctx.fill();
    }
  }
}

function drawFooter(ctx, state) {
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(225,244,255,0.92)';
  ctx.font = `600 17px ${FONT}`;
  const preset = SHOT_PRESETS[state.aim.preset];
  let help = 'Mouse aims · drag = power · SPACE throws · A/D curl · S sweep · M mute';
  if (state.phase === 'moving') help = 'Hold S or mouse to sweep: less friction, more bend';
  if (state.turn === 1 && state.screen === 'play') help = state.aiPlan || 'Aurora Teal is thinking…';
  ctx.fillText(help, 1224, 662);
  if (state.screen === 'play' && state.turn === 0 && state.phase === 'aim') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`1/2/3: ${preset.name} — ${preset.hint} · click house to set target`, 520, 700);
  }
  if (state.message) {
    ctx.textAlign = 'center';
    ctx.font = `800 25px ${FONT}`;
    const w = ctx.measureText(state.message).width + 44;
    roundRect(ctx, VIEW.width / 2 - w / 2, 622, w, 42, 21);
    ctx.fillStyle = 'rgba(7,22,40,0.88)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(state.message, VIEW.width / 2, 651);
  }
}

function overlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(4,14,28,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 290, 128, 700, 464, 28);
  ctx.fillStyle = 'rgba(10,30,54,0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, 212);
  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = 'rgba(220,242,255,0.94)';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 272 + i * 36));
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText(footer, VIEW.width / 2, 548);
}

export function draw(ctx, state, time) {
  drawIce(ctx, time);
  drawBoards(ctx);
  drawHouseZoom(ctx, state);
  drawAim(ctx, state);
  drawTrailAndSweepers(ctx, state, time);
  const ranked = state.stones.filter(inHouse).sort((a, b) => stoneDistance(a) - stoneDistance(b));
  const counting = ranked.length ? ranked[0] : null;
  const sorted = [...state.stones].filter((s) => s.live).sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, stone === counting);
  if (state.phase === 'aim' && state.screen === 'play') {
    drawStone(ctx, { team: state.turn, x: SHEET.hackX, y: SHEET.teeY, angle: 0 }, false);
  }
  drawHud(ctx, state);
  drawFooter(ctx, state);
  if (state.screen === 'title') {
    overlay(ctx, '🥌 AURORA CURLING', [
      'Four ends against the Aurora Teal skip.',
      'Draw, guard, and take out. Hammer throws last.',
      'Mouse aims, drag sets power, A/D chooses curl.',
      'Hold S while your stone runs to sweep it home.',
      'Closest stone to the button scores the end.',
      state.mode === '2p' ? 'Mode: TWO PLAYERS (press T for AI)' : `AI difficulty: ${state.difficulty.toUpperCase()} (D changes, T for 2P)`,
    ], 'Click or press SPACE to play');
  } else if (state.screen === 'end') {
    overlay(ctx, `END ${state.end} COMPLETE`, state.endLines, 'Click or press SPACE for the next end');
  } else if (state.screen === 'match') {
    overlay(ctx, state.matchTitle, state.endLines, 'Click or press SPACE to play again');
  }
}
