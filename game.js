/* ===== DailySoup - Pet Status and Care ===== */

const GAME_SAVE_PREFIX = 'dailysoup_game_v1:';
const FOOD_ITEMS = [
  { id: 'apple', name: 'Apple', price: 2, hunger: 20, emoji: '🍎' },
  { id: 'banana', name: 'Banana', price: 2, hunger: 20, emoji: '🍌' },
  { id: 'candy', name: 'Candy', price: 5, hunger: 25, emoji: '🍬' },
  { id: 'dango', name: 'Dango', price: 5, hunger: 25, emoji: '🍡' },
  { id: 'friedegg', name: 'Fried Egg', price: 2, hunger: 20, emoji: '🍳' },
  { id: 'meat', name: 'Meat', price: 10, hunger: 40, emoji: '🍖' },
  { id: 'milk', name: 'Milk', price: 2, hunger: 20, emoji: '🥛' },
  { id: 'popsicle', name: 'Popsicle', price: 5, hunger: 20, emoji: '🍧' },
];
const TOY_ITEMS = [
  { id: 'console', name: 'Console', price: 25, emoji: '🎮', gif: 'assets/ui/playconsole.gif', durationMs: 930 },
  { id: 'duck', name: 'Rocking Duck', price: 15, emoji: '🦆', gif: 'assets/ui/playduck.gif', durationMs: 1860 },
];
const TOY_EFFECTS = { energy: 25, happiness: 15 };
const STATUS_CONFIG = {
  hunger: {
    pointsPerHour: 100 / 12,
    criticalAt: 10,
  },
  happiness: {
    pointsPerHour: 100 / 18,
    criticalAt: 10,
  },
  wellFed: {
    hungerAbove: 50,
    gracePeriodHours: 1,
    happinessPointsPerHour: 10,
  },
  fishing: {
    energy: 10,
  },
  health: {
    neglectDelayHours: 6,
    pointsPerHourAfterNeglect: 100 / 24,
  },
  energy: {
    criticalAt: 10,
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
const TASK_REWARD = 5;
const DAILY_FISH_TICKETS = 5;
const FISH_TICKET_PRICE = 5;
const DEFAULT_STATE = {
  coins: 0,
  inventory: {},
  tasks: [],
  hunger: 100,
  happiness: 100,
  energy: 100,
  health: 100,
  appearance: 0,
  wellFedMs: 0,
  criticalHungerMs: 0,
  neglectedNeedsMs: 0,
  lastGiftDate: '',
  fishTickets: 0,
  lastTicketDate: '',
  eggHatchesAt: null,
  lastUpdate: Date.now(),
};

const $ = (selector) => document.querySelector(selector);
const petContainer = $('.pet-container');
const room = $('.room');
const petStatusText = $('#pet-status-text');
const gamePetSprite = $('#pet-sprite');
const foodBowl = $('#food-bowl');
const poop = $('#poop');
const coinCount = $('#coin-count');
const dailyGiftButton = $('#daily-gift-btn');
const dailyGiftImage = dailyGiftButton.querySelector('img');
const dailyGiftFallback = dailyGiftButton.querySelector('.daily-gift-fallback');
const dailyGiftMessage = $('#daily-gift-message');
const groceryCoinCount = $('#grocery-coin-count');
const groceryItems = $('#grocery-items');
const groceryMessage = $('#grocery-message');
const foodInventory = $('#food-inventory');
const foodInventoryMessage = $('#food-inventory-message');
const toyShopItems = $('#toyshop-items');
const toyShopMessage = $('#toyshop-message');
const toyShopCoinCount = $('#toyshop-coin-count');
const toyInventory = $('#toy-inventory');
const fishTicketCounts = document.querySelectorAll('[data-fish-ticket-count]');
const ticketShopMessage = $('#tickets-message');
const ticketShopCoinCount = $('#tickets-coin-count');
const ticketBuyButton = $('#buy-fish-ticket');
const feedConfirmDialog = $('#feed-confirm-dialog');
const feedConfirmTitle = $('#feed-confirm-title');
const feedConfirmYes = $('#feed-confirm-yes');
const feedConfirmNo = $('#feed-confirm-no');
const taskForm = $('#task-form');
const taskInput = $('#task-input');
const taskRepeat = $('#task-repeat');
const taskWeekdays = $('#task-weekdays');
const taskList = $('#task-list');
const taskMessage = $('#task-message');
const statElements = {
  hunger: { bar: $('#bar-hunger'), value: $('#val-hunger') },
  happiness: { bar: $('#bar-happiness'), value: $('#val-happiness') },
  energy: { bar: $('#bar-energy'), value: $('#val-energy') },
};

let state = { ...DEFAULT_STATE };
let saveKey = null;
let lastSavedAt = 0;
let petName = 'Soupling';
let pendingFoodAction = null;
let toyPlayTimer = null;
let renderedTaskDate = '';
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

function getLocalDateKey(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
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
  const wellFedBefore = state.wellFedMs;
  const wellFedElapsedMs = hungerBefore > STATUS_CONFIG.wellFed.hungerAbove
    ? Math.min(
        elapsedMs,
        (hungerBefore - STATUS_CONFIG.wellFed.hungerAbove)
          / STATUS_CONFIG.hunger.pointsPerHour * HOUR_MS,
      )
    : 0;
  const wellFedAfter = wellFedBefore + wellFedElapsedMs;
  const gracePeriodMs = STATUS_CONFIG.wellFed.gracePeriodHours * HOUR_MS;
  const happinessBonusMs = Math.max(0, wellFedAfter - gracePeriodMs)
    - Math.max(0, wellFedBefore - gracePeriodMs);
  const happinessBefore = state.happiness;
  const happinessAfter = clamp(
    happinessBefore
      - STATUS_CONFIG.happiness.pointsPerHour * elapsedMs / HOUR_MS
      + STATUS_CONFIG.wellFed.happinessPointsPerHour * happinessBonusMs / HOUR_MS,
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
  const timeUntilHappinessCriticalMs = happinessBefore <= STATUS_CONFIG.happiness.criticalAt
    ? 0
    : (happinessBefore - STATUS_CONFIG.happiness.criticalAt)
      / STATUS_CONFIG.happiness.pointsPerHour * HOUR_MS;
  const timeUntilAnyNeedCriticalMs = Math.min(
    timeUntilCriticalMs,
    timeUntilHappinessCriticalMs,
  );
  const neglectedNeedsBefore = state.neglectedNeedsMs;
  const needsNeglectedAfter = (
    hungerAfter <= STATUS_CONFIG.hunger.criticalAt
    || happinessAfter <= STATUS_CONFIG.happiness.criticalAt
  );
  const neglectedNeedsAfter = needsNeglectedAfter
    ? neglectedNeedsBefore + Math.max(0, elapsedMs - timeUntilAnyNeedCriticalMs)
    : 0;
  const energyDecayMs = Math.max(
    0,
    neglectedNeedsAfter - STATUS_CONFIG.energy.neglectDelayHours * HOUR_MS,
  ) - Math.max(
    0,
    neglectedNeedsBefore - STATUS_CONFIG.energy.neglectDelayHours * HOUR_MS,
  );

  state.hunger = hungerAfter;
  state.happiness = happinessAfter;
  state.wellFedMs = hungerAfter > STATUS_CONFIG.wellFed.hungerAbove ? wellFedAfter : 0;
  state.health = clamp(
    state.health
      - STATUS_CONFIG.health.pointsPerHourAfterNeglect * healthDecayMs / HOUR_MS,
  );
  state.energy = clamp(
    state.energy
      - STATUS_CONFIG.energy.pointsPerHourAfterNeglect * energyDecayMs / HOUR_MS,
  );
  state.appearance = clamp(
    state.appearance + STATUS_CONFIG.appearance.dirtPerHour * hoursElapsed,
  );
  state.criticalHungerMs = hungerAfter <= STATUS_CONFIG.hunger.criticalAt
    ? neglectAfter
    : 0;
  state.neglectedNeedsMs = needsNeglectedAfter ? neglectedNeedsAfter : 0;
  state.lastUpdate = Math.max(now, state.lastUpdate);
}

function grantDailyFishTickets() {
  const today = getLocalDateKey();
  if (state.lastTicketDate === today) return;
  state.fishTickets += DAILY_FISH_TICKETS;
  state.lastTicketDate = today;
}

function render() {
  coinCount.textContent = String(state.coins);
  groceryCoinCount.textContent = String(state.coins);
  toyShopCoinCount.textContent = String(state.coins);
  ticketShopCoinCount.textContent = String(state.coins);
  fishTicketCounts.forEach((element) => { element.textContent = String(state.fishTickets); });
  ticketBuyButton.disabled = state.coins < FISH_TICKET_PRICE;
  dailyGiftButton.hidden = state.lastGiftDate === getLocalDateKey();
  renderFoodShop();
  renderFoodInventory();
  renderToys();

  for (const [name, elements] of Object.entries(statElements)) {
    const value = Math.round(clamp(state[name]));
    elements.bar.style.width = `${value}%`;
    elements.value.textContent = String(value);
    elements.bar.setAttribute('aria-valuenow', String(value));
  }

  const isDirty = state.appearance >= STATUS_CONFIG.appearance.dirtyAt;
  petContainer.classList.toggle('is-dirty', isDirty);
  room.classList.toggle('is-dirty', isDirty);
  poop.hidden = state.appearance <= STATUS_CONFIG.appearance.dirtyAt;
  const bowlImage = state.hunger < 50 ? 'foodbowlempty.png' : 'foodbowlfull.png';
  if (foodBowl.dataset.image !== bowlImage) {
    foodBowl.dataset.image = bowlImage;
    foodBowl.src = `assets/ui/${bowlImage}`;
  }

  const isEgg = Number.isFinite(state.eggHatchesAt) && Date.now() < state.eggHatchesAt;
  if (!isEgg) state.eggHatchesAt = null;
  const lowestStatus = Math.min(state.hunger, state.happiness, state.energy);
  const mood = isEgg
    ? 'egg'
    : lowestStatus < STATUS_CONFIG.mood.angryBelow
      ? 'angry'
      : lowestStatus < STATUS_CONFIG.mood.sadBelow
        ? 'sad'
        : 'idle';
  if (!toyPlayTimer && gamePetSprite.dataset.mood !== mood) {
    gamePetSprite.dataset.mood = mood;
    gamePetSprite.src = isEgg ? 'assets/ui/egg1.gif' : STATUS_CONFIG.mood.sprites[mood];
  }

  if (isEgg) {
    petStatusText.textContent = 'Check on your Soupling soon!';
  } else if (state.hunger <= STATUS_CONFIG.hunger.criticalAt) {
    petStatusText.textContent = `${petName} is very hungry. Please feed them soon.`;
  } else if (state.energy <= 25) {
    petStatusText.textContent = `${petName} needs care to regain energy.`;
  } else if (isDirty) {
    petStatusText.textContent = `${petName} could use a bath.`;
  } else if (state.happiness <= 25) {
    petStatusText.textContent = `${petName} would love to play.`;
  } else {
    petStatusText.textContent = `${petName} is doing okay.`;
  }
}

function getFoodItem(foodId) {
  return FOOD_ITEMS.find((item) => item.id === foodId);
}

function createFoodCard(item, mode) {
  const isShop = mode === 'shop';
  const card = document.createElement(isShop ? 'article' : 'button');
  card.className = 'food-card';
  if (!isShop) {
    card.type = 'button';
    if (item.gif) {
      card.dataset.useToy = item.id;
      card.setAttribute('aria-label', `Play with ${item.name}`);
    } else {
      card.dataset.feedFood = item.id;
      card.setAttribute('aria-label', `Feed ${petName} ${item.name}`);
    }
  }

  const picture = document.createElement('span');
  picture.className = 'food-picture';
  picture.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('span');
  fallback.textContent = item.emoji;
  const image = document.createElement('img');
  image.src = `assets/assets/shop/${item.gif ? 'toys' : 'food'}/${item.id}.png`;
  image.alt = '';
  image.addEventListener('error', () => {
    image.hidden = true;
  }, { once: true });
  image.addEventListener('load', () => {
    fallback.hidden = true;
  }, { once: true });
  if (image.complete && image.naturalWidth === 0) image.hidden = true;
  if (image.complete && image.naturalWidth > 0) fallback.hidden = true;
  picture.append(fallback, image);

  const name = document.createElement('span');
  name.className = 'food-name';
  name.textContent = item.name;
  card.append(picture, name);

  if (isShop) {
    const buyButton = document.createElement('button');
    buyButton.className = 'food-buy';
    buyButton.type = 'button';
    if (item.gif) buyButton.dataset.buyToy = item.id;
    else buyButton.dataset.buyFood = item.id;
    buyButton.setAttribute('aria-label', `Buy ${item.name} for ${item.price} coins`);
    buyButton.disabled = state.coins < item.price || (item.gif && state.inventory[item.id] > 0);
    const coinImage = document.createElement('img');
    coinImage.src = 'assets/ui/coin.png';
    coinImage.alt = '';
    coinImage.setAttribute('aria-hidden', 'true');
    const price = document.createElement('span');
    price.textContent = String(item.price);
    if (item.gif && state.inventory[item.id] > 0) {
      price.textContent = 'Owned';
      buyButton.append(price);
    } else {
      buyButton.append(coinImage, price);
    }
    card.append(buyButton);
  }

  return card;
}

function renderFoodShop() {
  groceryItems.replaceChildren(...FOOD_ITEMS.map((item) => createFoodCard(item, 'shop')));
}

function renderFoodInventory() {
  const ownedItems = FOOD_ITEMS.filter((item) => (state.inventory[item.id] || 0) > 0);
  if (ownedItems.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'food-empty';
    emptyMessage.textContent = 'You have no food yet. Visit the Grocery shop to buy some.';
    foodInventory.replaceChildren(emptyMessage);
    return;
  }

  foodInventory.replaceChildren(...ownedItems.map((item) => {
    const card = createFoodCard(item, 'inventory');
    const quantity = document.createElement('span');
    quantity.className = 'food-details';
    quantity.textContent = `Owned: ${state.inventory[item.id]}`;
    card.append(quantity);
    return card;
  }));
}

function renderToys() {
  toyShopItems.replaceChildren(...TOY_ITEMS.map((item) => createFoodCard(item, 'shop')));
  const owned = TOY_ITEMS.filter((item) => state.inventory[item.id] > 0);
  if (owned.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'food-empty';
    emptyMessage.textContent = 'You have no toys yet. Visit the Toys shop to buy some.';
    toyInventory.replaceChildren(emptyMessage);
    return;
  }
  toyInventory.replaceChildren(...owned.map((item) => createFoodCard(item, 'inventory')));
}

function buyToy(toyId) {
  const item = TOY_ITEMS.find((toy) => toy.id === toyId);
  if (!item || !saveKey || state.inventory[item.id] > 0) return;
  if (state.coins < item.price) {
    toyShopMessage.textContent = `You need ${item.price} coins to buy ${item.name}.`;
    return;
  }

  updateForElapsedTime();
  const previousCoins = state.coins;
  state.coins -= item.price;
  state.inventory[item.id] = 1;
  if (!save()) {
    state.coins = previousCoins;
    state.inventory[item.id] = 0;
    render();
    toyShopMessage.textContent = `Could not save your ${item.name} purchase. Please try again.`;
    return;
  }

  render();
  toyShopMessage.textContent = `You bought ${item.name}!`;
}

function requestTicketPurchase() {
  if (!saveKey) return;
  if (state.coins < FISH_TICKET_PRICE) {
    ticketShopMessage.textContent = `You need ${FISH_TICKET_PRICE} coins to buy a Fish Ticket.`;
    return;
  }
  pendingFoodAction = { type: 'buyTicket' };
  feedConfirmTitle.textContent = 'Buy Fish Ticket?';
  feedConfirmDialog.showModal();
}

function buyFishTicket() {
  if (!saveKey || state.coins < FISH_TICKET_PRICE) return;

  updateForElapsedTime();
  grantDailyFishTickets();
  const previousCoins = state.coins;
  state.coins -= FISH_TICKET_PRICE;
  state.fishTickets += 1;
  if (!save()) {
    state.coins = previousCoins;
    state.fishTickets -= 1;
    render();
    ticketShopMessage.textContent = 'Could not save your Fish Ticket purchase. Please try again.';
    return;
  }

  render();
  ticketShopMessage.textContent = 'You bought a Fish Ticket!';
}

function useFishTicket(event) {
  if (!saveKey) {
    event.preventDefault();
    return;
  }

  updateForElapsedTime();
  grantDailyFishTickets();
  if (state.fishTickets < 1) {
    render();
    event.preventDefault();
    return;
  }

  state.fishTickets -= 1;
  if (!save()) {
    state.fishTickets += 1;
    render();
    event.preventDefault();
    return;
  }
  render();
}

function playWithToy(toyId) {
  const item = TOY_ITEMS.find((toy) => toy.id === toyId);
  if (!item || !saveKey || !(state.inventory[item.id] > 0) || toyPlayTimer) return;
  if (gamePetSprite.dataset.mood === 'egg') return;

  updateForElapsedTime();
  const previousEnergy = state.energy;
  const previousHappiness = state.happiness;
  state.energy = clamp(state.energy + TOY_EFFECTS.energy);
  state.happiness = clamp(state.happiness + TOY_EFFECTS.happiness);
  if (
    state.hunger > STATUS_CONFIG.hunger.criticalAt
    && state.happiness > STATUS_CONFIG.happiness.criticalAt
  ) {
    state.neglectedNeedsMs = 0;
  }
  if (!save()) {
    state.energy = previousEnergy;
    state.happiness = previousHappiness;
    render();
    return;
  }

  render();
  showScreen('home');
  // Query string forces the gif to restart from its first frame.
  gamePetSprite.src = `${item.gif}?t=${Date.now()}`;
  toyPlayTimer = window.setTimeout(() => {
    toyPlayTimer = null;
    gamePetSprite.dataset.mood = '';
    render();
  }, item.durationMs);
}

function renderTasks() {
  const now = new Date();
  const today = getLocalDateKey(now.getTime());
  renderedTaskDate = today;
  taskList.replaceChildren(...state.tasks.map((task, index) => {
    const row = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const repeating = task.repeat === 'daily' || task.repeat === 'weekly';
    const due = task.repeat !== 'weekly' || task.days.includes(now.getDay());
    checkbox.checked = repeating ? task.completedOn === today : task.completed;
    checkbox.disabled = checkbox.checked || !due;
    checkbox.dataset.taskIndex = String(index);
    const text = document.createElement('span');
    text.textContent = task.text;
    if (repeating) {
      const schedule = document.createElement('span');
      schedule.className = 'task-schedule';
      schedule.textContent = task.repeat === 'daily'
        ? 'Daily'
        : `Every ${task.days.map((day) => WEEKDAY_NAMES[day]).join(', ')}`;
      text.append(schedule);
    }
    label.append(checkbox, text);
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'task-delete';
    deleteButton.dataset.deleteTask = String(index);
    deleteButton.setAttribute('aria-label', `Delete ${task.text}`);
    deleteButton.title = `Delete ${task.text}`;
    const deleteImage = document.createElement('img');
    deleteImage.src = 'assets/ui/close.png';
    deleteImage.alt = '';
    deleteButton.append(deleteImage);
    row.append(label, deleteButton);
    return row;
  }));
}

function addTask(text) {
  if (!saveKey) {
    taskMessage.textContent = 'Create a profile before adding tasks.';
    return false;
  }
  const name = text.trim();
  if (!name) {
    taskMessage.textContent = 'Enter a task first.';
    return false;
  }
  const repeat = taskRepeat.value;
  const days = [...taskWeekdays.querySelectorAll('input:checked')].map((input) => Number(input.value));
  if (repeat === 'weekly' && days.length === 0) {
    taskMessage.textContent = 'Choose at least one day for your weekly task.';
    return false;
  }
  const task = { text: name, completed: false };
  if (repeat === 'daily' || repeat === 'weekly') {
    task.repeat = repeat;
    task.completedOn = '';
    if (repeat === 'weekly') task.days = days;
  }
  state.tasks = [...state.tasks, task];
  if (!save()) {
    state.tasks = state.tasks.slice(0, -1);
    taskMessage.textContent = 'Could not save your task. Please try again.';
    return false;
  }
  renderTasks();
  taskMessage.textContent = 'Task added.';
  return true;
}

function completeTask(index) {
  const task = state.tasks[index];
  if (!saveKey || !task) return;
  const now = new Date();
  const today = getLocalDateKey(now.getTime());
  const repeating = task.repeat === 'daily' || task.repeat === 'weekly';
  if (repeating
    ? task.completedOn === today || (task.repeat === 'weekly' && !task.days.includes(now.getDay()))
    : task.completed) {
    renderTasks();
    return;
  }
  const previousCompleted = task.completed;
  const previousCompletedOn = task.completedOn;
  if (repeating) task.completedOn = today;
  else task.completed = true;
  state.coins += TASK_REWARD;
  if (!save()) {
    task.completed = previousCompleted;
    if (repeating) task.completedOn = previousCompletedOn;
    state.coins -= TASK_REWARD;
    renderTasks();
    taskMessage.textContent = 'Could not save your completed task. Please try again.';
    return;
  }
  renderTasks();
  render();
  taskMessage.textContent = `Task completed! You earned ${TASK_REWARD} coins.`;
}

function deleteTask(index) {
  if (!saveKey || !state.tasks[index]) return;
  const previousTasks = state.tasks;
  state.tasks = state.tasks.filter((_, taskIndex) => taskIndex !== index);
  if (!save()) {
    state.tasks = previousTasks;
    taskMessage.textContent = 'Could not delete your task. Please try again.';
    return;
  }
  renderTasks();
  taskMessage.textContent = 'Task deleted.';
}

function buyFood(foodId) {
  const item = getFoodItem(foodId);
  if (!item || !saveKey) return;
  if (state.coins < item.price) {
    groceryMessage.textContent = `You need ${item.price} coins to buy ${item.name}.`;
    return;
  }

  updateForElapsedTime();
  const previousCoins = state.coins;
  const previousQuantity = state.inventory[item.id] || 0;
  state.coins -= item.price;
  state.inventory[item.id] = previousQuantity + 1;
  if (!save()) {
    state.coins = previousCoins;
    state.inventory[item.id] = previousQuantity;
    render();
    groceryMessage.textContent = `Could not save your ${item.name} purchase. Please try again.`;
    return;
  }

  render();
  groceryMessage.textContent = `You bought ${item.name}!`;
}

function requestFoodPurchase(foodId) {
  const item = getFoodItem(foodId);
  if (!item || !saveKey) return;
  if (state.coins < item.price) {
    groceryMessage.textContent = `You need ${item.price} coins to buy ${item.name}.`;
    return;
  }

  pendingFoodAction = { type: 'buy', foodId: item.id };
  feedConfirmTitle.textContent = `Buy ${item.name}?`;
  feedConfirmDialog.showModal();
}

function requestToyPurchase(toyId) {
  const item = TOY_ITEMS.find((toy) => toy.id === toyId);
  if (!item || !saveKey || state.inventory[item.id] > 0) return;
  if (state.coins < item.price) {
    toyShopMessage.textContent = `You need ${item.price} coins to buy ${item.name}.`;
    return;
  }
  pendingFoodAction = { type: 'buyToy', foodId: item.id };
  feedConfirmTitle.textContent = `Buy ${item.name}?`;
  feedConfirmDialog.showModal();
}

function requestFeed(foodId) {
  const item = getFoodItem(foodId);
  if (!item || !saveKey || (state.inventory[item.id] || 0) < 1) return;
  pendingFoodAction = { type: 'feed', foodId: item.id };
  feedConfirmTitle.textContent = `Feed ${petName} ${item.name}?`;
  feedConfirmDialog.showModal();
}

function feedFood(foodId) {
  const item = getFoodItem(foodId);
  if (!item || !saveKey || (state.inventory[item.id] || 0) < 1) return;

  updateForElapsedTime();
  const previousHunger = state.hunger;
  const previousHappiness = state.happiness;
  const previousQuantity = state.inventory[item.id];
  state.hunger = clamp(state.hunger + item.hunger);
  state.happiness = clamp(state.happiness + 10);
  state.inventory[item.id] -= 1;
  if (state.hunger > STATUS_CONFIG.hunger.criticalAt) {
    state.criticalHungerMs = 0;
  }
  if (
    state.hunger > STATUS_CONFIG.hunger.criticalAt
    && state.happiness > STATUS_CONFIG.happiness.criticalAt
  ) {
    state.neglectedNeedsMs = 0;
  }

  if (!save()) {
    state.hunger = previousHunger;
    state.happiness = previousHappiness;
    state.inventory[item.id] = previousQuantity;
    render();
    foodInventoryMessage.textContent = `Could not save feeding ${petName}. Please try again.`;
    return;
  }

  render();
  foodInventoryMessage.textContent = `${petName} enjoyed the ${item.name}!`;
}

function rewardFish(event) {
  if (!saveKey) {
    event.preventDefault();
    return;
  }

  updateForElapsedTime();
  const previousEnergy = state.energy;
  const previousCoins = state.coins;
  state.energy = clamp(state.energy + STATUS_CONFIG.fishing.energy);
  state.coins += event.detail.coins;
  if (!save()) {
    state.energy = previousEnergy;
    state.coins = previousCoins;
    render();
    event.preventDefault();
    return;
  }

  render();
}

function save() {
  if (!saveKey) return false;
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    lastSavedAt = Date.now();
    return true;
  } catch (error) {
    console.error('Failed to save pet status', error);
    petStatusText.textContent = 'Could not save your pet status. Check browser storage.';
    return false;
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
          inventory: saved.inventory && typeof saved.inventory === 'object'
            ? saved.inventory
            : {},
          lastUpdate: Number.isFinite(saved.lastUpdate) ? saved.lastUpdate : Date.now(),
        }
      : {
          ...DEFAULT_STATE,
          eggHatchesAt: Number.isFinite(profile.eggHatchesAt) ? profile.eggHatchesAt : null,
          lastUpdate: Date.now(),
        };
  } catch (error) {
    console.warn('Failed to load pet status', error);
    state = { ...DEFAULT_STATE };
  }

  for (const name of Object.keys(statElements)) {
    state[name] = Number.isFinite(state[name]) ? clamp(state[name]) : DEFAULT_STATE[name];
  }
  state.coins = Number.isFinite(state.coins) ? Math.max(0, Math.floor(state.coins)) : 0;
  state.tasks = Array.isArray(state.tasks)
    ? state.tasks.filter((task) => task && typeof task.text === 'string'
        && task.text.trim() && typeof task.completed === 'boolean'
        && (task.repeat !== 'weekly' || (Array.isArray(task.days)
          && task.days.length > 0
          && task.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6))))
    : [];
  state.inventory = Object.fromEntries([...FOOD_ITEMS, ...TOY_ITEMS].map(({ id }) => [
    id,
    Number.isFinite(state.inventory[id]) ? Math.max(0, Math.floor(state.inventory[id])) : 0,
  ]));
  state.lastGiftDate = typeof state.lastGiftDate === 'string' ? state.lastGiftDate : '';
  state.lastTicketDate = typeof state.lastTicketDate === 'string' ? state.lastTicketDate : '';
  state.fishTickets = Number.isFinite(state.fishTickets) ? Math.max(0, Math.floor(state.fishTickets)) : 0;
  state.appearance = Number.isFinite(state.appearance) ? clamp(state.appearance) : 0;
  state.wellFedMs = Number.isFinite(state.wellFedMs) ? Math.max(0, state.wellFedMs) : 0;
  state.health = Number.isFinite(state.health) ? clamp(state.health) : DEFAULT_STATE.health;
  state.criticalHungerMs = Number.isFinite(state.criticalHungerMs)
    ? Math.max(0, state.criticalHungerMs)
    : 0;
  state.neglectedNeedsMs = Number.isFinite(state.neglectedNeedsMs)
    ? Math.max(0, state.neglectedNeedsMs)
    : 0;

  updateForElapsedTime();
  grantDailyFishTickets();
  renderTasks();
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
  if (
    state.hunger > STATUS_CONFIG.hunger.criticalAt
    && state.happiness > STATUS_CONFIG.happiness.criticalAt
  ) {
    state.neglectedNeedsMs = 0;
  }
  if (actionName === 'bath') {
    state.appearance = 0;
  }

  render();
  save();
}

function claimDailyGift() {
  const today = getLocalDateKey();
  if (!saveKey || state.lastGiftDate === today) return;

  const reward = [5, 10, 15][Math.floor(Math.random() * 3)];
  const previousCoins = state.coins;
  const previousGiftDate = state.lastGiftDate;
  state.coins += reward;
  state.lastGiftDate = today;

  if (!save()) {
    state.coins = previousCoins;
    state.lastGiftDate = previousGiftDate;
    render();
    dailyGiftMessage.textContent = 'Could not save your gift. Please try again.';
    return;
  }

  dailyGiftMessage.textContent = `You received ${reward} coins!`;
  render();
}

dailyGiftButton.addEventListener('click', claimDailyGift);
document.addEventListener('dailysoup:fish-cast', useFishTicket);
document.addEventListener('dailysoup:fish-caught', rewardFish);
taskRepeat.addEventListener('change', () => {
  taskWeekdays.hidden = taskRepeat.value !== 'weekly';
});
taskForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (addTask(taskInput.value)) {
    taskInput.value = '';
    taskInput.focus();
  }
});
taskList.addEventListener('change', (event) => {
  const checkbox = event.target.closest('input[data-task-index]');
  if (checkbox && checkbox.checked) completeTask(Number(checkbox.dataset.taskIndex));
});
taskList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-task]');
  if (button) deleteTask(Number(button.dataset.deleteTask));
});
groceryItems.addEventListener('click', (event) => {
  const button = event.target.closest('[data-buy-food]');
  if (button) requestFoodPurchase(button.dataset.buyFood);
});
toyShopItems.addEventListener('click', (event) => {
  const button = event.target.closest('[data-buy-toy]');
  if (button) requestToyPurchase(button.dataset.buyToy);
});
ticketBuyButton.addEventListener('click', requestTicketPurchase);
toyInventory.addEventListener('click', (event) => {
  const button = event.target.closest('[data-use-toy]');
  if (button) playWithToy(button.dataset.useToy);
});
foodInventory.addEventListener('click', (event) => {
  const button = event.target.closest('[data-feed-food]');
  if (button) requestFeed(button.dataset.feedFood);
});
feedConfirmYes.addEventListener('click', () => {
  const action = pendingFoodAction;
  pendingFoodAction = null;
  feedConfirmDialog.close();
  if (action?.type === 'buyToy') buyToy(action.foodId);
  if (action?.type === 'buyTicket') buyFishTicket();
  if (action?.type === 'buy') buyFood(action.foodId);
  if (action?.type === 'feed') feedFood(action.foodId);
});
feedConfirmNo.addEventListener('click', () => {
  pendingFoodAction = null;
  feedConfirmDialog.close();
});
dailyGiftImage.addEventListener('error', () => {
  dailyGiftImage.hidden = true;
});
dailyGiftImage.addEventListener('load', () => {
  dailyGiftFallback.hidden = true;
});
if (dailyGiftImage.complete && dailyGiftImage.naturalWidth === 0) {
  dailyGiftImage.hidden = true;
} else if (dailyGiftImage.complete) {
  dailyGiftFallback.hidden = true;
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
  grantDailyFishTickets();
  if (renderedTaskDate !== getLocalDateKey()) renderTasks();
  render();
  if (Date.now() - lastSavedAt >= SAVE_INTERVAL_MS) save();
}, 1000);

window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && saveKey) {
    updateForElapsedTime();
    grantDailyFishTickets();
    if (renderedTaskDate !== getLocalDateKey()) renderTasks();
    render();
    save();
  }
});
