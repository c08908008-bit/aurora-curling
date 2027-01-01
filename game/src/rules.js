// End scoring, hammer rotation, and shot legality.
import { SHEET, STONE_R, dist } from './config.js';

export function stoneDistance(stone) {
  return dist(stone.x, stone.y, SHEET.teeX, SHEET.teeY);
}

export function inHouse(stone) {
  return stone.live && stoneDistance(stone) <= SHEET.houseR[0] + STONE_R * 0.35;
}

export function scoreEnd(stones) {
  const ranked = stones
    .filter(inHouse)
    .map((s) => ({ team: s.team, d: stoneDistance(s) }))
    .sort((a, b) => a.d - b.d);
  if (ranked.length === 0) return { team: -1, points: 0, ranked };
  const winner = ranked[0].team;
  let points = 0;
  for (const r of ranked) {
    if (r.team !== winner) break;
    points++;
  }
  return { team: winner, points, ranked };
}

export function liveCount(stones, team) {
  return stones.filter((s) => s.live && s.team === team).length;
}

export function countingTeam(stones) {
  const ranked = stones.filter(inHouse).sort((a, b) => stoneDistance(a) - stoneDistance(b));
  return ranked.length ? ranked[0].team : -1;
}

// A thrown stone that stops short of the hog line without touching
// another stone is removed, as in the real game.
export function applyHogLine(stones) {
  const removed = [];
  for (const st of stones) {
    if (st.live && st.isThrown && !st.touched && st.x < SHEET.hogX) {
      st.live = false;
      removed.push(st);
    }
  }
  return removed;
}

export function nextHammer(scorer, hammer) {
  if (scorer < 0) return hammer;
  return scorer === 0 ? 1 : 0;
}
