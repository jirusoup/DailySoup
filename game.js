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
  const minutesAway = (now - 
