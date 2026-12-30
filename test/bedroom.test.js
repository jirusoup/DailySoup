const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('bedroom.js', 'utf8');

function setup(hour) {
  let currentHour = hour;
  let isNight;
  let interval;
  let visibilityChange;
  const document = {
    visibilityState: 'visible',
    querySelector: () => ({
      classList: {
        toggle: (name, value) => {
          assert.equal(name, 'is-night');
          isNight = value;
        },
      },
    }),
    addEventListener: (name, callback) => {
      assert.equal(name, 'visibilitychange');
      visibilityChange = callback;
    },
  };
  vm.runInNewContext(source, {
    document,
    Date: class { getHours() { return currentHour; } },
    window: { setInterval: (callback) => { interval = callback; } },
  });
  return {
    isNight: () => isNight,
    setHour: (value) => { currentHour = value; },
    tick: () => interval(),
    resume: () => visibilityChange(),
  };
}

test('bedroom uses local time at day and night boundaries', () => {
  for (const [hour, expected] of [[0, true], [7, true], [8, false], [16, false], [17, true], [23, true]]) {
    assert.equal(setup(hour).isNight(), expected, `hour ${hour}`);
  }
});

test('bedroom updates while open and when returning to the tab', () => {
  const bedroom = setup(16);
  bedroom.setHour(17);
  bedroom.tick();
  assert.equal(bedroom.isNight(), true);
  bedroom.setHour(8);
  bedroom.resume();
  assert.equal(bedroom.isNight(), false);
});
