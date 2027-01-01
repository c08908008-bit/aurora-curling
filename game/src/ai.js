// The Aurora Teal skip: reads the house, picks draw, guard, or takeout.
import { SHEET, clamp } from './config.js';
import { countingTeam, inHouse, stoneDistance } from './rules.js';

function aimAt(tx, ty, power, spin, error) {
  const dx = tx - SHEET.hackX;
  const dy = ty - SHEET.teeY;
  // Compensate for curl so the stone bends back toward the target.
  const curlComp = -spin * (0.028 + power * 0.02);
  return {
    angle: Math.atan2(dy, dx) + curlComp + (Math.random() - 0.5) * error,
    power: clamp(power + (Math.random() - 0.5) * error * 1.4, 0.08, 1),
    spin,
  };
}

export function chooseAiShot(state) {
  const stones = state.stones;
  const mine = stones.filter((s) => s.live && s.team === 1 && inHouse(s));
  const theirs = stones.filter((s) => s.live && s.team === 0 && inHouse(s))
    .sort((a, b) => stoneDistance(a) - stoneDistance(b));
  const counting = countingTeam(stones);
  const lastStone = state.thrown[1] >= 7;
  const spin = Math.random() < 0.5 ? 1 : -1;
  const error = state.difficulty === 'pro' ? 0.012 : 0.03;

  if (theirs.length && counting === 0 && (lastStone || Math.random() < 0.72)) {
    const target = theirs[0];
    return { ...aimAt(target.x, target.y, 0.72, spin, error), plan: 'Takeout on your shot stone' };
  }
  if (mine.length && counting === 1 && !lastStone && Math.random() < 0.55) {
    const guardY = SHEET.teeY + (Math.random() < 0.5 ? -52 : 52);
    return { ...aimAt(SHEET.hogX + 70, guardY, 0.21, spin, error), plan: 'Guard in front of the house' };
  }
  const bite = lastStone ? 6 : 34;
  const tx = SHEET.teeX + (Math.random() - 0.5) * bite;
  const ty = SHEET.teeY + (Math.random() - 0.5) * bite * 1.6;
  return { ...aimAt(tx, ty, 0.27, spin, error), plan: lastStone ? 'Draw for the point' : 'Draw into the house' };
}
