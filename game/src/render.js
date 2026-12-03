// render.js — draws the circuit, cars, skid marks, minimap, HUD and screens.

import { TRACK_HALF_WIDTH, pointAt } from './track.js';
import { TOTAL_LAPS, speedKmh } from './cars.js';

export const VIEW_W = 1280, VIEW_H = 720;

function pathFromPoints(ctx, pts, close = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

export function drawWorld(ctx, game) {
  const { track, cars, skids } = game;
  const player = cars[0];
  const camX = player.x + player.vx * 0.35, camY = player.y + player.vy * 0.35;
  const scale = VIEW_W / 900;

  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);

  // Grass mow stripes around the circuit bounds.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = -400; x < 3000; x += 160) ctx.fillRect(x, -400, 80, 2600);

  const pts = track.pts;
  // Runoff, then red/white kerbs, then asphalt.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#8d6e63';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 34;
  pathFromPoints(ctx, pts); ctx.stroke();
  for (let i = 0; i < pts.length; i += 6) {
    ctx.strokeStyle = (i / 6) % 2 === 0 ? '#d32f2f' : '#f5f5f5';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 16;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    const j = (i + 6) % pts.length;
    ctx.lineTo(pts[j].x, pts[j].y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3c4043';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  pathFromPoints(ctx, pts); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  pathFromPoints(ctx, pts); ctx.stroke();
  ctx.setLineDash([]);

  drawStartLine(ctx, track);
  drawSkids(ctx, skids);
  for (const car of [...cars].reverse()) drawCar(ctx, car);
  ctx.restore();

  drawHud(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'countdown') drawCountdown(ctx, game);
  if (game.state === 'finished') drawResults(ctx, game);
}

function drawStartLine(ctx, track) {
  const p = pointAt(track, 0);
  const cell = 13;
  for (let r = 0; r < 2; r++) {
    for (let c = -4; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      const cx = p.x + p.nx * c * cell + p.tx * r * cell;
      const cy = p.y + p.ny * c * cell + p.ty * r * cell;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(0, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  ctx.fillStyle = '#1565c0';
  ctx.fillRect(-14, -TRACK_HALF_WIDTH - 26, 28, 16);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APEX BAY GP', 0, -TRACK_HALF_WIDTH - 14);
  ctx.restore();
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(20,20,20,0.5)';
  ctx.lineWidth = 5;
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-20, -9, 44, 20);
  ctx.fillStyle = '#1b1b1b';
  for (const [wx, wy] of [[13, -11], [13, 7], [-15, -11], [-15, 7]]) ctx.fillRect(wx, wy, 9, 5);
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-22, -10, 46, 20, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(-6, -7, 16, 14, 4);
  ctx.fill();
  ctx.fillStyle = car.color;
  ctx.fillRect(-24, -12, 5, 24);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(car.index + 1), 14, 3);
  ctx.restore();
  if (car.isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼ YOU', car.x, car.y - 26);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,18,12,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function formatTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, game) {
  const player = game.cars[0];
  const lap = Math.min(TOTAL_LAPS, player.lap);
  panel(ctx, 18, 16, 300, 96);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 34, 58);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`POS ${game.playerPos}/6   ${formatTime(game.raceTime)}`, 34, 90);

  panel(ctx, VIEW_W - 250, VIEW_H - 128, 232, 112);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(speedKmh(player)), VIEW_W - 110, VIEW_H - 62);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_W - 36, VIEW_H - 62);
  ctx.fillStyle = player.onTrack === false ? '#ffab91' : '#a5d6a7';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(player.onTrack === false ? 'OFF TRACK' : 'ON TRACK', VIEW_W - 36, VIEW_H - 34);

  drawMinimap(ctx, game);
  if (game.message) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW_W / 2, 90);
  }
}

function drawMinimap(ctx, game) {
  const x = VIEW_W - 268, y = 16, w = 250, h = 170;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 12 + (wx / 2600) * (w - 24);
  const sy = (wy) => y + 10 + (wy / 1900) * (h - 20);
  ctx.strokeStyle = '#cfd8dc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  game.track.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
  ctx.closePath();
  ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(sx(car.x), sy(car.y), car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,20,10,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('APEX BAY GP', VIEW_W / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('3 laps · 6 cars · one harbour circuit', VIEW_W / 2, 268);
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('Drive: Arrow keys / WASD · Mouse steers · Brake early for the hairpins', VIEW_W / 2, 330);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#a5d6a7';
  ctx.fillText('Press ENTER or click to start', VIEW_W / 2, 410);
}

function drawCountdown(ctx, game) {
  const n = Math.ceil(game.countdown);
  ctx.textAlign = 'center';
  ctx.fillStyle = n > 0 ? '#ffd23f' : '#69f0ae';
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2);
}

function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(6,20,10,0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FINISH', VIEW_W / 2, 170);
  ctx.font = '600 28px system-ui, sans-serif';
  game.standings.forEach((car, i) => {
    ctx.fillStyle = car.isPlayer ? '#69f0ae' : '#fff';
    const time = car.finished ? formatTime(car.finishTime) : 'racing…';
    ctx.fillText(`${i + 1}.  ${car.name}   ${time}`, VIEW_W / 2, 240 + i * 44);
  });
  ctx.fillStyle = '#a5d6a7';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to race again', VIEW_W / 2, 560);
}
