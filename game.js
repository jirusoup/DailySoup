/* ===== DailySoup – Core Game Logic ===== */

const SAVE_KEY = 'dailysoup_save_v1';

// Default starting state
const defaultState = {
  coins: 50,
  hunger: 80,
  happiness: 80,
  energy: 80,
  cleanliness: 80,
  lastUpdate: Date.now(),
  petName: 'Soupling',
};

let state = { ...defaultState };

// Decay rates (points lost per real minute)
const DECAY = {
  hunger: 0.8,
  happiness: 0.5,
  energy: 0.6,
  cleanliness: 0.4,
};

// Care action effects
const ACTIONS = {
  feed:  { hunger: +30, happiness: +5,  energy: 0,   cleanliness: -5,  cost: 0, label: 'Yum!' },
  play:  { hunger: -8,  happiness: +25, energy: -15, cleanliness: -5,  cost: 0, label: 'Fun!' },
  sleep: { hunger: -5,  happiness: +5,  energy: +40, cleanliness: 0,   cost: 0, label: 'Zzz...' },
  clean: { hunger: 0,   happiness: +8,  energy: -5,  cleanliness: +35, cost: 0, label: 'All clean!' },
};

// ----- DOM refs -----
const $ = (sel) => document.querySelector(sel);
const petSprite = $('#pet-sprite');
const statusText = $('#pet-status-text');
const coinCount = $('#coin-count');

// ----- Save / Load -----
function save() {
  state.lastUpdate = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return;
  try {
    const saved = JSON.parse(raw);
    state = { ...defaultState, ...saved };
    applyOfflineDecay();
  } catch (e) {
    console.warn('Failed to load save', e);
  }
}

// Apply stat decay for time spent away
function applyOfflineDecay() {
  const now = Date.now();
  const minutesAway = (now - state.lastUpdate) / 60000;
  if (minutesAway < 0.5) return; // ignore very short gaps

  for (const stat of ['hunger', 'happiness', 'energy', 'cleanliness']) {
    const loss = DECAY[stat] * minutesAway;
    state[stat] = clamp(state[stat] - loss);
  }
  state.lastUpdate = now;
}

// ----- Helpers -----
function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

function averageStats() {
  return (state.hunger + state.happiness + state.energy + state.cleanliness) / 4;
}

// ----- Mood & Sprite -----
function updateMood() {
  const avg = averageStats();
  let mood = 'Idle';
  let text = `${state.petName} is doing okay.`;

  if (state.hunger < 25) {
    mood = 'Sad';
    text = `${state.petName} is very hungry...`;
  } else if (state.cleanliness < 25) {
    mood = 'Sad';
    text = `${state.petName} needs a bath!`;
  } else if (state.energy < 20) {
    mood = 'Sad';
    text = `${state.petName} is exhausted.`;
  } else if (state.happiness < 25) {
    mood = 'Angry';
    text = `${state.petName} is feeling grumpy.`;
  } else if (avg >= 80) {
    mood = 'Happy';
    text = `${state.petName} is thriving!`;
  } else if (avg < 40) {
    mood = 'Sad';
    text = `${state.petName} needs some care.`;
  }

  // Only change src if different (prevents GIF restart flicker)
  const newSrc = `assets/pet/${mood}.gif`;
  if (!petSprite.src.endsWith(newSrc)) {
    petSprite.src = newSrc;
  }
  statusText.textContent = text;
}

// ----- UI Update -----
function updateUI() {
  // Stats
  for (const stat of ['hunger', 'happiness', 'energy', 'cleanliness']) {
    const val = Math.round(state[stat]);
    const bar = $(`#bar-${stat}`);
    const label = $(`#val-${stat}`);
    if (bar) bar.style.width = `${val}%`;
    if (label) label.textContent = val;
  }

  coinCount.textContent = Math.floor(state.coins);
  updateMood();
}

// ----- Care Actions -----
function doAction(actionName) {
  const action = ACTIONS[actionName];
  if (!action) return;

  if (state.coins < action.cost) {
    showToast('Not enough coins!');
    return;
  }

  state.coins -= action.cost;
  state.hunger = clamp(state.hunger + action.hunger);
  state.happiness = clamp(state.happiness + action.happiness);
  state.energy = clamp(state.energy + action.energy);
  state.cleanliness = clamp(state.cleanliness + action.cleanliness);

  // Small coin reward for taking care of the pet
  state.coins += 2;

  showToast(action.label);
  save();
  updateUI();

  // Brief button feedback
  const btn = document.querySelector(`[data-action="${actionName}"]`);
  if (btn) {
    btn.disabled = true;
    setTimeout(() => { btn.disabled = false; }, 600);
  }
}

// ----- Toast -----
let toastTimer;
function showToast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
}

// ----- Online Decay (while app is open) -----
function tick() {
  const now = Date.now();
  const minutes = (now - state.lastUpdate) / 60000;

  if (minutes >= 0.25) { // update every ~15 seconds of real time
    for (const stat of ['hunger', 'happiness', 'energy', 'cleanliness']) {
      state[stat] = clamp(state[stat] - DECAY[stat] * minutes);
    }
    state.lastUpdate = now;
    save();
    updateUI();
  }
}

// ----- Navigation -----
function showScreen(name) {
  // Hide all overlay screens
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));

  // Update nav active state
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === name);
  });

  if (name === 'home') return;

  const screen = $(`#screen-${name}`);
  if (screen) screen.classList.remove('hidden');
}

// ----- Event Listeners -----
function bindEvents() {
  // Care buttons
  document.querySelectorAll('.care-btn').forEach(btn => {
    btn.addEventListener('click', () => doAction(btn.dataset.action));
  });

  // Bottom nav
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => showScreen(btn.dataset.screen));
  });

  // Back buttons on overlay screens
  document.querySelectorAll('[data-back]').forEach(btn => {
    btn.addEventListener('click', () => showScreen('home'));
  });

  // Settings (placeholder)
  $('#settings-btn').addEventListener('click', () => {
    showToast('Settings coming later!');
  });
}

// ----- Init -----
function init() {
  load();
  updateUI();
  bindEvents();

  // Run decay tick every 10 seconds
  setInterval(tick, 10000);

  // Save when leaving the page
  window.addEventListener('beforeunload', save);

  console.log('DailySoup loaded. Coins:', state.coins);
}

init();
