const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game.js', 'utf8');

function declaration(start, opening) {
  const startIndex = source.indexOf(start);
  const openingIndex = source.indexOf(opening, startIndex);
  let depth = 0;
  for (let index = openingIndex; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(startIndex, index + 1);
    }
  }
  throw new Error(`Unclosed declaration: ${start}`);
}

const statusConfig = declaration('const STATUS_CONFIG =', '{');
const updateForElapsedTime = declaration('function updateForElapsedTime(', '{');
const rewardFish = declaration('function rewardFish(', '{');

function update(state, now) {
  const context = { state, Date };
  const runUpdate = vm.runInNewContext(
    `${statusConfig}\nconst HOUR_MS = 60 * 60 * 1000;\nfunction clamp(value) {
      return Math.max(0, Math.min(100, value));
    }\n${updateForElapsedTime}\nupdateForElapsedTime`,
    context,
  );
  runUpdate(now);
}

function petState(hunger, happiness, wellFedMs = 0) {
  return {
    hunger,
    happiness,
    wellFedMs,
    health: 100,
    energy: 100,
    appearance: 0,
    criticalHungerMs: 0,
    neglectedNeedsMs: 0,
    lastUpdate: 0,
  };
}

test('well-fed happiness starts after an hour above 50 hunger', () => {
  const state = petState(100, 50);
  update(state, 3 * 60 * 60 * 1000);
  assert.ok(Math.abs(state.hunger - 75) < 0.001);
  assert.ok(Math.abs(state.happiness - (50 - 100 / 18 * 3 + 20)) < 0.001);
  assert.equal(state.wellFedMs, 3 * 60 * 60 * 1000);
});

test('well-fed time resets when hunger falls to 50 or below', () => {
  const state = petState(52, 60, 2 * 60 * 60 * 1000);
  update(state, 60 * 60 * 1000);
  assert.ok(state.hunger < 50);
  assert.equal(state.wellFedMs, 0);
  const eligibleHours = 2 / (100 / 12);
  assert.ok(Math.abs(state.happiness - (60 - 100 / 18 + 10 * eligibleHours)) < 0.001);
});

test('hunger at or below 50 earns no well-fed happiness', () => {
  const state = petState(45, 60, 2 * 60 * 60 * 1000);
  update(state, 60 * 60 * 1000);
  assert.equal(state.wellFedMs, 0);
  assert.ok(Math.abs(state.happiness - (60 - 100 / 18)) < 0.001);
});

test('fish rewards save coins and happiness together and roll back on failure', () => {
  for (const saved of [true, false]) {
    const state = { coins: 7, happiness: 80 };
    let prevented = false;
    let savedState;
    const context = {
      state,
      saveKey: 'profile',
      STATUS_CONFIG: { fishing: { happiness: 10 } },
      updateForElapsedTime() {},
      clamp: (value) => Math.min(100, value),
      save() { savedState = { ...state }; return saved; },
      render() {},
    };
    const reward = vm.runInNewContext(`${rewardFish}\nrewardFish`, context);
    reward({ detail: { coins: 15 }, preventDefault() { prevented = true; } });
    assert.deepEqual(savedState, { coins: 22, happiness: 90 });
    assert.deepEqual(state, saved ? { coins: 22, happiness: 90 } : { coins: 7, happiness: 80 });
    assert.equal(prevented, !saved);
  }
});
