// Aurora Curling match flow: turns, ends, hammer, AI, and input.
import { MATCH_ENDS, SHEET, SHOT_PRESETS, STONES_PER_END, TEAMS, clamp } from './config.js';
import { anyMoving, makeStone, stepPhysics, throwStone } from './physics.js';
import { countingTeam, nextHammer, scoreEnd } from './rules.js';
import { chooseAiShot } from './ai.js';
import { chime, click, isMuted, setMuted, sweepNoise } from './audio.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  screen: 'title',
  phase: 'aim',
  stones: [],
  end: 1,
  hammer: 0,
  turn: 0,
  thrown: [0, 0],
  scores: [0, 0],
  endScores: [],
  aim: { angle: 0, power: SHOT_PRESETS[0].power, spin: 1, preset: 0 },
  sweeping: false,
  mouseDown: false,
  dragging: false,
  message: '',
  messageUntil: 0,
  aiPlan: '',
  aiAt: 0,
  difficulty: 'club',
  mode: 'ai',
  paused: false,
  target: { x: SHEET.teeX, y: SHEET.teeY },
  endLines: [],
  matchTitle: '',
};

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

function humanTurn() {
  return state.mode === '2p' || state.turn === 0;
}

function firstThrower() {
  return state.hammer === 0 ? 1 : 0;
}

function startMatch() {
  state.scores = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  startEnd();
  say(`${TEAMS[state.hammer].name} has the hammer`, 3);
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.screen = 'play';
  state.phase = 'aim';
  state.turn = firstThrower();
  state.aim = { angle: 0, power: SHOT_PRESETS[0].power, spin: 1, preset: 0 };
  if (state.turn === 1 && state.mode === 'ai') scheduleAi();
}

function scheduleAi() {
  state.phase = 'aim';
  state.aiAt = performance.now() + 950;
  state.aiPlan = 'Aurora Teal is reading the house…';
}

function launch(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.hackX, SHEET.teeY);
  stone.isThrown = true;
  state.stones.push(stone);
  state.thrown[team]++;
  throwStone(stone, angle, power, spin);
  state.phase = 'moving';
  state.sweeping = false;
  click(0.25);
}

function finishShot() {
  for (const stone of state.stones) stone.isThrown = false;
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= STONES_PER_END * 2) {
    finishEnd();
    return;
  }
  state.turn = state.turn === 0 ? 1 : 0;
  state.phase = 'aim';
  const counting = countingTeam(state.stones);
  if (counting >= 0) say(`${TEAMS[counting].name} is counting`, 1.8);
  if (state.turn === 1 && state.mode === 'ai') scheduleAi();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endScores.push(result);
  if (result.team >= 0) state.scores[result.team] += result.points;
  const oldHammer = state.hammer;
  state.hammer = nextHammer(result.team, state.hammer);
  const headline = result.team < 0
    ? 'Blank end. Nobody scores.'
    : `${TEAMS[result.team].name} scores ${result.points}.`;
  state.endLines = [
    headline,
    `Score after ${state.end} end${state.end > 1 ? 's' : ''}: YOU ${state.scores[0]} — ${state.scores[1]} AI`,
    result.team < 0
      ? `${TEAMS[oldHammer].name} keeps the hammer.`
      : `Hammer passes to ${TEAMS[state.hammer].name}.`,
    ...state.endScores.map((r, i) =>
      `End ${i + 1}: ${r.team < 0 ? 'blank' : `${TEAMS[r.team].name} +${r.points}`}`),
  ];
  chime(result.team === 0);
  if (state.end >= MATCH_ENDS) {
    state.screen = 'match';
    state.matchTitle = state.scores[0] > state.scores[1]
      ? '🏆 YOU WIN THE MATCH'
      : state.scores[0] < state.scores[1] ? 'AURORA TEAL WINS' : 'MATCH TIED';
    if (state.scores[0] === state.scores[1]) {
      state.endLines.push('An extra end would settle it. Run it back!');
    }
  } else {
    state.screen = 'end';
  }
  state.phase = 'over';
}

function advance() {
  if (state.screen === 'title') startMatch();
  else if (state.screen === 'end') {
    state.end++;
    startEnd();
    say(`End ${state.end}. ${TEAMS[state.hammer].name} has hammer.`, 2.6);
  } else if (state.screen === 'match') startMatch();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  if (state.screen !== 'play' || !humanTurn() || state.phase !== 'aim') return;
  state.aim.angle = clamp(Math.atan2(p.y - SHEET.teeY, Math.max(60, p.x - SHEET.hackX)), -0.32, 0.32);
  if (state.dragging) {
    state.aim.power = clamp((p.x - SHEET.hackX) / 760, 0.08, 1);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  state.mouseDown = true;
  if (state.screen !== 'play') { advance(); return; }
  const p = canvasPoint(event);
  if (humanTurn() && state.phase === 'aim' && p.x > SHEET.hogX) {
    state.target = { x: p.x, y: p.y };
    state.aim.angle = clamp(Math.atan2(p.y - SHEET.teeY, p.x - SHEET.hackX), -0.32, 0.32);
    say('Target set. Drag or SPACE to throw.', 1.6);
    return;
  }
  if (humanTurn() && state.phase === 'aim') state.dragging = true;
  if (state.phase === 'moving') state.sweeping = true;
});

window.addEventListener('pointerup', () => {
  if (state.dragging && state.screen === 'play' && humanTurn() && state.phase === 'aim') {
    launch(state.turn, state.aim.angle, state.aim.power, state.aim.spin);
  }
  state.dragging = false;
  state.mouseDown = false;
  state.sweeping = false;
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') {
    setMuted(!isMuted());
    say(isMuted() ? 'Sound off' : 'Sound on', 1.4);
    return;
  }
  if (state.screen !== 'play') {
    if (key === 't' && state.screen === 'title') {
      state.mode = state.mode === '2p' ? 'ai' : '2p';
      say(state.mode === '2p' ? 'Two players, same keyboard' : 'You against the AI', 2);
      return;
    }
    if (key === 'd' && state.screen === 'title') {
      state.difficulty = state.difficulty === 'pro' ? 'club' : 'pro';
      say(`AI difficulty: ${state.difficulty === 'pro' ? 'PRO' : 'CLUB'}`, 2);
      return;
    }
    if (key === ' ' || key === 'enter') { event.preventDefault(); advance(); }
    return;
  }
  if (key === 'p') {
    state.paused = !state.paused;
    say(state.paused ? 'Paused. Press P to resume.' : 'Back on the ice.', 2);
    return;
  }
  if (key === 's') state.sweeping = true;
  if (!humanTurn() || state.phase !== 'aim') return;
  if (key === 'a' || key === 'q') state.aim.spin = -1;
  if (key === 'd' || key === 'e') state.aim.spin = 1;
  if (key === 'arrowup') state.aim.power = clamp(state.aim.power + 0.03, 0.08, 1);
  if (key === 'arrowdown') state.aim.power = clamp(state.aim.power - 0.03, 0.08, 1);
  if (key === 'arrowleft') state.aim.angle = clamp(state.aim.angle - 0.012, -0.32, 0.32);
  if (key === 'arrowright') state.aim.angle = clamp(state.aim.angle + 0.012, -0.32, 0.32);
  if (['1', '2', '3'].includes(key)) {
    state.aim.preset = Number(key) - 1;
    state.aim.power = SHOT_PRESETS[state.aim.preset].power;
    say(`${SHOT_PRESETS[state.aim.preset].name}: ${SHOT_PRESETS[state.aim.preset].hint}`, 1.8);
  }
  if (key === ' ') {
    event.preventDefault();
    launch(state.turn, state.aim.angle, state.aim.power, state.aim.spin);
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key.toLowerCase() === 's') state.sweeping = false;
});

// Staged scenes for screenshots: real game state, posed for the camera.
function stageShot(name) {
  state.screen = 'play';
  state.phase = 'aim';
  state.end = 3;
  state.hammer = 0;
  state.scores = [3, 2];
  state.thrown = [5, 5];
  state.turn = 0;
  const placed = [
    [0, SHEET.teeX - 18, SHEET.teeY - 26],
    [1, SHEET.teeX + 44, SHEET.teeY + 38],
    [0, SHEET.teeX + 92, SHEET.teeY - 74],
    [1, SHEET.teeX - 96, SHEET.teeY + 66],
    [0, SHEET.hogX + 84, SHEET.teeY - 58],
    [1, SHEET.teeX - 150, SHEET.teeY - 118],
    [0, SHEET.teeX + 128, SHEET.teeY + 96],
    [1, SHEET.teeX + 8, SHEET.teeY + 118],
  ];
  state.stones = placed.map(([team, x, y]) => makeStone(team, x, y));
  if (name === 'play' || name === 'cover') {
    const running = makeStone(0, name === 'cover' ? 770 : 560, SHEET.teeY - 44);
    running.isThrown = true;
    running.moving = true;
    running.vx = 230;
    running.vy = 26;
    running.spin = 1;
    for (let i = 0; i < 46; i++) {
      running.trail.push({ x: running.x - i * 9, y: SHEET.teeY - 44 - i * 0.7, life: 1 - i / 52 });
    }
    state.stones.push(running);
    state.phase = 'moving';
    state.sweeping = true;
    say('Sweep it home!', 30);
  }
  if (name === 'end') {
    state.screen = 'end';
    state.endLines = [
      'YOU scores 2.',
      'Score after 3 ends: YOU 5 — 2 AI',
      'Hammer passes to AI.',
      'End 1: YOU +2',
      'End 2: AI +2',
      'End 3: YOU +2',
    ];
    state.scores = [5, 2];
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
let sweepAt = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (state.message && now > state.messageUntil) state.message = '';
  if (state.screen === 'play' && !state.paused) {
    if (state.mode === 'ai' && state.turn === 1 && state.phase === 'aim' && now >= state.aiAt && !shot) {
      const plan = chooseAiShot(state);
      state.aiPlan = `Aurora Teal: ${plan.plan}`;
      say(state.aiPlan, 2.4);
      launch(1, plan.angle, plan.power, plan.spin);
    }
    if (state.phase === 'moving') {
      const thrown = state.stones.find((s) => s.isThrown);
      if (thrown) thrown.wasThrown = true;
      if (state.sweeping && now - sweepAt > 190) {
        sweepNoise();
        sweepAt = now;
      }
      stepPhysics(state.stones, dt, state.sweeping, click);
      if (!anyMoving(state.stones) && !shot) {
        if (thrown && !thrown.touched && thrown.x < SHEET.hogX && thrown.live) {
          thrown.live = false;
          say('Short of the hog line. Stone removed.', 2.4);
        }
        finishShot();
      }
    }
  }
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
