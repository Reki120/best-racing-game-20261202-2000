// cars.js — car physics for the player and spline-following AI rivals.

import { pointAt, nearestOnTrack, TRACK_HALF_WIDTH } from './track.js';

export const TOTAL_LAPS = 3;
export const CAR_COLORS = ['#ffd23f', '#e63946', '#457b9d', '#2a9d8f', '#f4a261', '#9b5de5'];
export const RIVAL_NAMES = ['VEX', 'MIRA', 'ORLO', 'SABLE', 'JUNO'];

export function makeCar(index, isPlayer, track) {
  const gridS = -30 - Math.floor(index / 2) * 46;
  const lane = (index % 2 === 0 ? -1 : 1) * 22;
  const p = pointAt(track, gridS);
  return {
    index, isPlayer,
    name: isPlayer ? 'YOU' : RIVAL_NAMES[index - 1],
    color: CAR_COLORS[index],
    x: p.x + p.nx * lane, y: p.y + p.ny * lane,
    angle: Math.atan2(p.ty, p.tx),
    speed: 0, vx: 0, vy: 0,
    s: gridS, sample: p.index, lateral: lane,
    lap: 1, checkpoints: 0, progress: gridS,
    finished: false, finishTime: 0,
    skill: isPlayer ? 1 : 0.9 + ((index * 37) % 10) / 90,
    lanePref: lane * 0.7,
    skid: 0,
  };
}

const MAX_SPEED = 430; // world units per second (~240 km/h on the readout)
const ACCEL = 240, BRAKE = 380, REVERSE = 90;

export function updatePlayer(car, input, dt, track) {
  const near = nearestOnTrack(track, car.x, car.y, car.sample);
  car.sample = near.index; car.s = near.s; car.lateral = near.lateral;
  const onTrack = Math.abs(near.lateral) <= TRACK_HALF_WIDTH;
  const grip = onTrack ? 1 : 0.45;

  if (input.up) car.speed += ACCEL * grip * dt;
  if (input.down) car.speed -= (car.speed > 4 ? BRAKE : REVERSE) * dt;
  car.speed -= car.speed * (onTrack ? 0.35 : 1.5) * dt;
  car.speed = Math.max(-70, Math.min(MAX_SPEED * (onTrack ? 1 : 0.55), car.speed));

  const steerPower = 2.5 * Math.min(1, Math.abs(car.speed) / 130) * (car.speed < 0 ? -1 : 1);
  car.angle += input.steer * steerPower * dt;
  car.skid = Math.abs(input.steer) > 0.6 && Math.abs(car.speed) > 240 && onTrack ? 1 : Math.max(0, car.skid - dt * 3);

  const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
  car.vx += (fx * car.speed - car.vx) * Math.min(1, 7 * grip * dt);
  car.vy += (fy * car.speed - car.vy) * Math.min(1, 7 * grip * dt);
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.onTrack = onTrack;
}

export function updateRival(car, dt, track, raceTime) {
  const ahead = pointAt(track, car.s + 130 + car.speed * 0.35);
  const cornerSpeed = MAX_SPEED * car.skill * (1 - Math.min(0.62, ahead.curve * 2.6));
  const target = Math.max(120, cornerSpeed);
  car.speed += Math.max(-BRAKE * dt, Math.min(ACCEL * car.skill * dt, target - car.speed));

  const wobble = Math.sin(raceTime * 0.7 + car.index * 2.1) * 9;
  const wantLane = car.lanePref + wobble;
  car.lateral += Math.max(-26 * dt, Math.min(26 * dt, wantLane - car.lateral));
  car.s += car.speed * dt;
  const p = pointAt(track, car.s);
  car.sample = p.index;
  car.x = p.x + p.nx * car.lateral;
  car.y = p.y + p.ny * car.lateral;
  car.angle = Math.atan2(p.ty, p.tx);
  car.onTrack = true;
}

// Lap validation: the three quarter checkpoints must be passed in order before the
// start line counts a lap, so cutting across the infield never advances a lap.
export function updateLap(car, prevS, track, raceTime) {
  const L = track.length;
  const frac = ((car.s % L) + L) % L / L;
  const prevFrac = ((prevS % L) + L) % L / L;
  if (car.checkpoints === 0 && prevFrac < 0.25 && frac >= 0.25) car.checkpoints = 1;
  else if (car.checkpoints === 1 && prevFrac < 0.5 && frac >= 0.5) car.checkpoints = 2;
  else if (car.checkpoints === 2 && prevFrac < 0.75 && frac >= 0.75) car.checkpoints = 3;
  if (prevFrac > 0.9 && frac < 0.1 && car.checkpoints === 3) {
    car.checkpoints = 0;
    car.lap += 1;
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
    return true;
  }
  car.progress = (car.lap - 1) * L + frac * L;
  return false;
}

export function rankCars(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.56);
}
