// Stone motion: ice friction, curl from spin, sweeping, and collisions.
import { PHYSICS, SHEET, STONE_R } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 1, angle: 0,
    moving: false, live: true, touched: false, trail: [],
  };
}

export function throwStone(stone, angle, power, spin) {
  const speed = PHYSICS.minThrow + power * (PHYSICS.maxThrow - PHYSICS.minThrow);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.live = true;
  stone.touched = false;
  stone.trail = [];
}

export function stepPhysics(stones, dt, sweeping, onCollide) {
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (!st.live || !st.moving) continue;
      const speed = Math.hypot(st.vx, st.vy);
      if (speed <= PHYSICS.stopSpeed) {
        st.vx = 0; st.vy = 0; st.moving = false;
        continue;
      }
      const ux = st.vx / speed;
      const uy = st.vy / speed;
      const grip = sweeping && st.isThrown ? PHYSICS.sweepFriction : PHYSICS.friction;
      const curl = PHYSICS.curlAccel * st.spin * (sweeping && st.isThrown ? 1.55 : 1);
      // Curl bends the stone sideways, stronger as it slows down.
      const bend = curl * (1.25 - Math.min(1, speed / 420));
      st.vx += (-uy * bend - ux * grip) * h;
      st.vy += (ux * bend - uy * grip) * h;
      st.x += st.vx * h;
      st.y += st.vy * h;
      st.angle += st.spin * h * 1.6;
      if (st.isThrown && Math.random() < 0.75) {
        st.trail.push({ x: st.x, y: st.y, life: 1 });
        if (st.trail.length > 90) st.trail.shift();
      }
      if (st.y < SHEET.top + STONE_R * 0.4 || st.y > SHEET.bottom - STONE_R * 0.4 ||
          st.x > SHEET.backX + STONE_R || st.x < SHEET.left - 30) {
        st.live = false;
        st.moving = false;
        st.vx = 0; st.vy = 0;
      }
    }
    collide(stones, onCollide);
  }
  for (const st of stones) {
    for (const p of st.trail) p.life -= dt * 0.55;
    st.trail = st.trail.filter((p) => p.life > 0);
  }
}

function collide(stones, onCollide) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        const impulse = -(1 + PHYSICS.restitution) * along / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = Math.hypot(a.vx, a.vy) > PHYSICS.stopSpeed;
        b.moving = Math.hypot(b.vx, b.vy) > PHYSICS.stopSpeed;
        a.touched = true;
        b.touched = true;
        if (onCollide) onCollide(Math.min(1, Math.abs(along) / 320));
      }
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}
