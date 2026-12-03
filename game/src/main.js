// main.js — Apex Bay GP game loop and race state: title, countdown, racing, results.

import { buildTrack } from './track.js';
import { makeCar, updatePlayer, updateRival, updateLap, rankCars } from './cars.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawWorld, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();

const track = buildTrack();
const shotMode = new URLSearchParams(location.search).get('shot');

const game = {
  track, cars: [], skids: [], standings: [],
  state: 'title', countdown: 3.2, raceTime: 0, playerPos: 6, message: '', messageT: 0,
};

function resetRace() {
  game.cars = [makeCar(0, true, track)];
  for (let i = 1; i < 6; i++) game.cars.push(makeCar(i, false, track));
  game.skids = [];
  game.raceTime = 0;
  game.message = '';
  game.standings = rankCars(game.cars);
  game.playerPos = 6;
}

function startCountdown() {
  resetRace();
  game.state = 'countdown';
  game.countdown = 3.2;
  audio.start();
}

const input = makeInput(canvas, () => {
  if (game.state === 'title' || game.state === 'finished') startCountdown();
});

function autopilot(car) {
  // Screenshot mode only: steer the player car along the racing line like a rival.
  const before = car.s;
  updateRival(car, 1 / 60, track, game.raceTime);
  car.vx = Math.cos(car.angle) * car.speed;
  car.vy = Math.sin(car.angle) * car.speed;
  if (updateLap(car, before, track, game.raceTime) && car.lap <= 3) game.message = `LAP ${car.lap}`;
}

function step(dt) {
  if (game.state === 'countdown') {
    const before = Math.ceil(game.countdown);
    game.countdown -= dt;
    if (Math.ceil(game.countdown) !== before) audio.countBeep(game.countdown <= 0);
    if (game.countdown <= -0.4) { game.state = 'racing'; game.message = ''; }
    return;
  }
  if (game.state !== 'racing') return;
  game.raceTime += dt;
  const player = game.cars[0];
  const prevPlayerS = player.s;
  if (shotMode) autopilot(player);
  else updatePlayer(player, input.poll(), dt, track);
  if (player.skid > 0.4) {
    game.skids.push({ x1: player.x - 14, y1: player.y - 8, x2: player.x - 10, y2: player.y - 8, life: 1 });
    if (game.skids.length > 240) game.skids.shift();
  }
  for (const s of game.skids) s.life -= dt * 0.08;
  if (!shotMode && updateLap(player, prevPlayerS, track, game.raceTime)) {
    if (player.finished) { audio.finishJingle(); }
    else { game.message = `LAP ${player.lap}`; game.messageT = 2; audio.lapChime(); }
  }
  for (let i = 1; i < game.cars.length; i++) {
    const car = game.cars[i];
    const before = car.s;
    updateRival(car, dt, track, game.raceTime);
    updateLap(car, before, track, game.raceTime);
  }
  // Gentle car-to-car separation so the field reads as traffic, not ghosts.
  for (let i = 0; i < game.cars.length; i++) {
    for (let j = i + 1; j < game.cars.length; j++) {
      const a = game.cars[i], b = game.cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const push = (34 - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
        if (a.isPlayer || b.isPlayer) { a.speed *= 0.985; b.speed *= 0.985; }
      }
    }
  }
  game.standings = rankCars(game.cars);
  game.playerPos = game.standings.indexOf(player) + 1;
  if (game.messageT > 0) { game.messageT -= dt; if (game.messageT <= 0) game.message = ''; }
  audio.engine(Math.abs(player.speed) / 430, true);
  if (player.finished) {
    game.state = 'finished';
    audio.engine(0, false);
    status.textContent = `Finished in position ${game.playerPos}`;
  }
}

function resize() {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
}
addEventListener('resize', resize);
resize();

resetRace();
if (shotMode === 'race' || shotMode === 'corner') {
  game.state = 'racing';
  game.raceTime = 47;
  game.cars.forEach((car, i) => {
    car.lap = 2;
    car.checkpoints = 3;
    car.speed = 315 - i * 7;
    car.s = (shotMode === 'race' ? track.length - 300 : track.length * 0.42) - i * 58;
  });
} else if (shotMode === 'finish') {
  game.state = 'racing';
  game.raceTime = 118;
  game.cars.forEach((car, i) => {
    car.lap = 3;
    car.checkpoints = 3;
    car.speed = 300 - i * 6;
    car.s = track.length * 2.985 - i * 52;
  });
}

let last = performance.now();
// Screenshot mode: advance the simulation synchronously so headless captures show
// mid-race and results states instead of the first frame.
if (shotMode) {
  const steps = shotMode === 'finish' ? 900 : 90;
  for (let i = 0; i < steps; i++) step(1 / 30);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  drawWorld(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
