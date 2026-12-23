/* ===== DailySoup - Pet Status and Care ===== */

const GAME_SAVE_PREFIX = 'dailysoup_game_v1:';
const STATUS_CONFIG = {
  hunger: {
    pointsPerHour: 100 / 12,
    criticalAt: 10,
  },
  happiness: {
    pointsPerHour: 100 / 18,
  },
  health: {
    neglectDelayHours: 6,
    pointsPerHourAfterNeglect: 100 / 24,
  },
  appearance: {
    dirtPerHour: 2,
    dirtyAt: 50,
  },
  mood: {
    sadBelow: 50,
    angryBelow: 35,
    sprites: {
      idle: 'assets/pet/idle.gif',
      sad: 'assets/pet/sad.gif',
      angry: 'assets/pet/angry.gif',
    },
  },
  care: {
    feed: { hunger: 35, happiness: 2, health: 6 },
    play: { hunger: -5, happiness: 25, health: 2 },
    bath: { health: 3 },
  },
};

const HOUR_MS = 60 * 60 * 1000;
const SAVE_INTERVAL_MS = 15 * 1000;
const DEFAULT_STATE = {
  hunger: 100,
  happiness: 100,
  health: 100,
  appearance: 0,
  criticalHungerMs: 0,
  lastUpdate: Date.now(),
};

const $ = (selector) => document.querySelector(selector);
const petContainer = $('.pet-container');
const room = $('.room');
const petStatusText = $('#pet-status-text');
const petSprite = $('#pet-sprite');
const statElements = {
  hunger: { bar: $('#bar-hunger'), value: $('#val-hunger') },
  happiness: { bar: $('#bar-happiness'), value: $('#val-happiness') },
  health: { bar: $('#bar-health'), value: $('#val-health') },
};

let state = { ...DEFAULT_STATE };
let saveKey = null;
let lastSavedAt = 0;
let petName = 'Soupling';

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

function getSaveKey(profile) {
  const profileId = `${profile.playerName.trim().toLowerCase()}:${profile.petName.trim().toLowerCase()}`;
  return `${GAME_SAVE_PREFIX}${encodeURIComponent(profileId)}`;
}

function updateForElapsedTime(now = Date.now()) {
  const elapsedMs = Math.max(0, now - state.lastUpdate);
  if (elapsedMs === 0) return;

  const hungerBefore = state.hunger;
  const hungerAfter = clamp(
    hungerBefore - STATUS_CONFIG.hunger.pointsPerHour * elapsedMs / HOUR_MS,
  );
  const hoursElapsed = elapsedMs / HOUR_MS;
  const timeUntilCriticalMs = hungerBefore <= STATUS_CONFIG.hunger.criticalAt
    ? 0
    : (hungerBefore - STATUS_CONFIG.hunger.criticalAt)
      / STATUS_CONFIG.hunger.pointsPerHour * HOUR_MS;
  const criticalElapsedMs = Math.max(0, elapsedMs - timeUntilCriticalMs);
  const neglectBefore = state.criticalHungerMs;
  const neglectAfter = hungerAfter <= STATUS_CONFIG.hunger.criticalAt
    ? neglectBefore + criticalElapsedMs
    : 0;
  const healthDecayMs = Math.max(
    0,
    neglectAfter - STATUS_CONFIG.health.neglectDelayHours * HOUR_MS,
  ) - Math.max(
    0,
    neglectBefore - STATUS_CONFIG.health.neglectDelayHours * HOUR_MS,
  );

  state.hunger = hungerAfter;
  state.happiness = clamp(
    state.happiness - STATUS_CONFIG.happiness.pointsPerHour * hoursElapsed,
  );
  state.health = clamp(
    state.health
      - STATUS_CONFIG.health.pointsPerHourAfterNeglect * healthDecayMs / HOUR_MS,
  );
  state.appearance = clamp(
    state.appearance + STATUS_CONFIG.appearance.dirtPerHour * hoursElapsed,
  );
  state.criticalHungerMs = hungerAfter <= STATUS_CONFIG.hunger.criticalAt
    ? neglectAfter
    : 0;
  state.lastUpdate = Math.max(now, state.lastUpdate);
}

function render() {
  for (const [name, elements] of Object.entries(statElements)) {
    const value = Math.round(clamp(state[name]));
    elements.bar.style.width = `${value}%`;
    elements.value.textContent = String(value);
    elements.bar.setAttribute('aria-valuenow', String(value));
  }

  const isDirty = state.appearance >= STATUS_CONFIG.appearance.dirtyAt;
  petContainer.classList.toggle('is-dirty', isDirty);
  room.classList.toggle('is-dirty', isDirty);

  const lowestStatus = Math.min(state.hunger, state.happiness, state.health);
  const mood = lowestStatus < STATUS_CONFIG.mood.angryBelow
    ? 'angry'
    : lowestStatus < STATUS_CONFIG.mood.sadBelow
      ? 'sad'
      : 'idle';
  if (petSprite.dataset.mood !== mood) {
    petSprite.dataset.mood = mood;
    petSprite.src = STATUS_CONFIG.mood.sprites[mood];
  }

  if (state.hunger <= STATUS_CONFIG.hunger.criticalAt) {
    petStatusText.textContent = `${petName} is very hungry. Please feed them soon.`;
  } else if (state.health <= 25) {
    petStatusText.textContent = `${petName} needs care to feel better.`;
  } else if (isDirty) {
    petStatusText.textContent = `${petName} could use a bath.`;
  } else if (state.happiness <= 25) {
    petStatusText.textContent = `${petName} would love to play.`;
  } else {
    petStatusText.textContent = `${petName} is doing okay.`;
  }
}

function save() {
  if (!saveKey) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    lastSavedAt = Date.now();
  } catch (error) {
    console.error('Failed to save pet status', error);
    petStatusText.textContent = 'Could not save your pet status. Check browser storage.';
  }
}

function load(profile) {
  petName = profile.petName;
  saveKey = getSaveKey(profile);

  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || 'null');
    state = saved && typeof saved === 'object'
      ? {
          ...DEFAULT_STATE,
          ...saved,
          lastUpdate: Number.isFinite(saved.lastUpdate) ? saved.lastUpdate : Date.now(),
        }
      : { ...DEFAULT_STATE };
  } catch (error) {
    console.warn('Failed to load pet status', error);
    state = { ...DEFAULT_STATE };
  }

  for (const name of Object.keys(statElements)) {
    state[name] = Number.isFinite(state[name]) ? clamp(state[name]) : DEFAULT_STATE[name];
  }
  state.appearance = Number.isFinite(state.appearance) ? clamp(state.appearance) : 0;
  state.criticalHungerMs = Number.isFinite(state.criticalHungerMs)
    ? Math.max(0, state.criticalHungerMs)
    : 0;

  updateForElapsedTime();
  render();
  save();
}

function care(actionName) {
  const effects = STATUS_CONFIG.care[actionName];
  if (!effects || !saveKey) return;

  updateForElapsedTime();
  for (const [stat, change] of Object.entries(effects)) {
    state[stat] = clamp(state[stat] + change);
  }

  if (state.hunger > STATUS_CONFIG.hunger.criticalAt) {
    state.criticalHungerMs = 0;
  }
  if (actionName === 'bath') {
    state.appearance = 0;
  }

  render();
  save();
}

document.addEventListener('dailysoup:profile-ready', (event) => {
  load(event.detail);
});

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => care(button.dataset.action));
});

try {
  const currentProfile = JSON.parse(localStorage.getItem('dailysoup_profile_v1') || 'null');
  if (
    currentProfile &&
    typeof currentProfile.playerName === 'string' &&
    typeof currentProfile.petName === 'string'
  ) {
    load(currentProfile);
  }
} catch (error) {
  console.warn('Failed to read current profile for pet status', error);
}

window.setInterval(() => {
  if (!saveKey) return;
  updateForElapsedTime();
  render();
  if (Date.now() - lastSavedAt >= SAVE_INTERVAL_MS) save();
}, 1000);

window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && saveKey) {
    updateForElapsedTime();
    render();
    save();
  }
});
