// Aurora Curling: sheet geometry, teams, and tuning constants.
export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 70,
  right: 1210,
  top: 128,
  bottom: 612,
  hackX: 168,
  teeX: 1018,
  teeY: 370,
  houseR: [148, 104, 60, 22],
  hogX: 862,
  backX: 1188,
};

export const STONE_R = 17;
export const STONES_PER_END = 8;
export const MATCH_ENDS = 4;

export const TEAMS = [
  { id: 0, name: 'YOU', label: 'Crimson', color: '#e23b4e', dark: '#8f1d2c', light: '#ffb3bc' },
  { id: 1, name: 'AI', label: 'Aurora Teal', color: '#12b5a5', dark: '#076b62', light: '#a7f3ea' },
];

export const PHYSICS = {
  friction: 62,
  sweepFriction: 30,
  curlAccel: 16,
  restitution: 0.92,
  stopSpeed: 4,
  minThrow: 210,
  maxThrow: 640,
};

export const SHOT_PRESETS = [
  { id: 'draw', name: 'Draw', power: 0.27, hint: 'Soft weight into the house' },
  { id: 'guard', name: 'Guard', power: 0.20, hint: 'Stop short and protect' },
  { id: 'takeout', name: 'Takeout', power: 0.72, hint: 'Firm weight, clear the stone' },
];

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
