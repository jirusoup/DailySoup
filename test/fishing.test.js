const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fishingGame(randomValues = [], saveSucceeds = true, ticketAvailable = true) {
  let now = 0;
  let nextFrame = 0;
  const frames = new Map();
  const elements = new Map();
  const events = [];

  function element() {
    return {
      style: {},
      attributes: {},
      listeners: {},
      hidden: false,
      addEventListener(type, callback) { this.listeners[type] = callback; },
      setAttribute(name, value) { this.attributes[name] = String(value); },
      toggleAttribute(name, enabled) {
        if (enabled) this.attributes[name] = '';
        else delete this.attributes[name];
      },
      getBoundingClientRect() {
        return { left: parseFloat(this.style.left || 0) * 1.8, top: parseFloat(this.style.top || 0) * 3.2, width: 72, height: 72 };
      },
    };
  }

  const document = {
    listeners: {},
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    addEventListener(type, callback) { this.listeners[type] = callback; },
    dispatchEvent(event) {
      if (event.type === 'dailysoup:fish-cast') return ticketAvailable;
      events.push(event);
      return saveSucceeds;
    },
  };
  document.querySelector('.fishing-scene').getBoundingClientRect = () => ({
    left: 0, top: 0, width: 180, height: 320,
  });
  const window = { addEventListener() {} };
  const math = Object.create(Math);
  math.random = () => randomValues.shift() ?? 0;
  vm.runInNewContext(fs.readFileSync('fishing.js', 'utf8'), {
    document,
    window,
    Math: math,
    CustomEvent: class CustomEvent {
      constructor(type, options) { this.type = type; this.detail = options?.detail; }
    },
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      const id = ++nextFrame;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
  });

  return {
    get: (selector) => document.querySelector(selector),
    open: (name) => document.listeners['dailysoup:screen-change']({ detail: { name } }),
    click: () => document.querySelector('#fishing-action').listeners.click(),
    tick(ms) {
      now += ms;
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(now));
    },
    frameCount: () => frames.size,
    events,
  };
}

test('catch uses the rod tip, moves the bobber and resets', () => {
  const game = fishingGame();
  const message = game.get('#fishing-message');
  const line = game.get('.fishing-line');
  const segment = game.get('#fishing-line-segment');
  game.open('fishing');
  game.click();
  game.tick(500);
  assert.equal(message.textContent, 'Waiting for a bite...');
  assert.equal(segment.attributes.x1, '81');
  assert.equal(segment.attributes.y1, '132');
  assert.equal('hidden' in line.attributes, false);
  assert.equal(segment.attributes.x2, '136');
  assert.ok(Number(segment.attributes.y2) >= 226 && Number(segment.attributes.y2) <= 228);

  game.get('#fishing-character').style.left = '20%';
  game.tick(3500);
  assert.equal(segment.attributes.x1, '87');
  assert.equal(message.textContent, 'A bite! Reel now!');
  game.click();
  assert.match(game.get('#fishing-character').src, /fishingreeling\.gif$/);
  assert.match(game.get('#fishing-bobber').src, /bobberreel\.gif$/);
  game.tick(600);
  assert.ok(Number(segment.attributes.x2) < 136);
  assert.ok(Number(segment.attributes.y2) < 226);
  game.tick(600);
  assert.equal(message.textContent, 'Caught: Crab (Small)! +1 coin');
  assert.equal(game.events.length, 1);
  assert.equal(game.events[0].type, 'dailysoup:fish-caught');
  assert.equal(game.get('#fishing-catch').src, 'assets/assets/shop/fishing/crab.png');
  assert.equal(game.get('#fishing-catch').hidden, false);
  assert.equal('hidden' in line.attributes, true);
  game.tick(2500);
  assert.equal(message.textContent, 'Ready to fish?');
  assert.equal(game.get('#fishing-catch').hidden, true);
});

function catchFish(game) {
  game.open('fishing');
  game.click();
  game.tick(500);
  game.tick(3500);
  game.click();
  game.tick(1200);
}

test('category boundaries and fish selection determine the reward', () => {
  const cases = [
    [0, 0.999, 'Sea Horse', 'Small', 1, 'seahorse'],
    [0.299999, 0.15, 'Tadpole', 'Small', 1, 'tadpole'],
    [0.3, 0, 'Pufferfish', 'Medium', 3, 'pufferfish'],
    [0.599999, 0.999, 'Angel Fish', 'Medium', 3, 'angelfish'],
    [0.6, 0, 'Bass', 'Large', 5, 'bass'],
    [0.899999, 0.999, 'Squid', 'Large', 5, 'squid'],
    [0.9, 0, 'Ribbon Eel', 'Rare', 15, 'ribboneel'],
    [0.999999, 0.999, 'King Crab', 'Rare', 15, 'kingcrab'],
  ];
  for (const [roll, fishRoll, name, category, coins, image] of cases) {
    const game = fishingGame([0, roll, fishRoll]);
    catchFish(game);
    const fish = game.events[0].detail;
    assert.equal(fish.name, name);
    assert.equal(fish.category, category);
    assert.equal(fish.coins, coins);
    assert.equal(fish.image, image);
    assert.match(game.get('#fishing-catch').src, new RegExp(`/${image}\\.png$`));
  }
});

test('missing catch image is hidden and failed saves do not claim a reward', () => {
  const missingImage = fishingGame([0, 0, 0.15]);
  catchFish(missingImage);
  missingImage.get('#fishing-catch').listeners.error();
  assert.equal(missingImage.get('#fishing-catch').hidden, true);
  assert.match(missingImage.get('#fishing-message').textContent, /Tadpole/);

  const failedSave = fishingGame([], false);
  catchFish(failedSave);
  assert.equal(failedSave.get('#fishing-message').textContent, 'Could not save your catch. Please try again.');
  assert.equal(failedSave.get('#fishing-catch').hidden, true);
});

test('missed bites resume waiting and leaving cancels the loop', () => {
  const game = fishingGame();
  const message = game.get('#fishing-message');
  game.open('fishing');
  game.open('fishing');
  assert.equal(game.frameCount(), 1);
  game.click();
  game.tick(500);
  game.tick(3500);
  game.tick(3000);
  assert.equal(message.textContent, 'The fish got away!');
  game.tick(1200);
  assert.equal(message.textContent, 'Waiting for a bite...');
  game.open('games');
  assert.equal(game.frameCount(), 0);
  assert.equal(game.get('#fishing-bobber').hidden, true);
  game.open('fishing');
  assert.equal(message.textContent, 'Ready to fish?');
  assert.equal(game.frameCount(), 1);
});

test('session catch counter resets on open and tickets gate casting', () => {
  const game = fishingGame();
  const count = game.get('#fishing-catch-count');
  const dockBucket = game.get('#fishing-bucket');
  catchFish(game);
  assert.equal(count.textContent, '1');
  assert.equal(dockBucket.hidden, true);
  game.tick(2500);
  catchFish(game);
  assert.equal(count.textContent, '2');
  assert.equal(dockBucket.hidden, true);
  game.tick(2500);
  catchFish(game);
  assert.equal(count.textContent, '3');
  assert.equal(dockBucket.hidden, false);
  game.open('games');
  game.open('fishing');
  assert.equal(count.textContent, '0');
  assert.equal(dockBucket.hidden, true);

  const noTickets = fishingGame([], true, false);
  noTickets.open('fishing');
  noTickets.click();
  assert.equal(noTickets.get('#fishing-message').textContent, 'You need a Fish Ticket to fish. Buy more in the shop!');
  noTickets.tick(500);
  assert.equal(noTickets.get('#fishing-message').textContent, 'You need a Fish Ticket to fish. Buy more in the shop!');
});
