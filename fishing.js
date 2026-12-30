(() => {
  const scene = document.querySelector('.fishing-scene');
  const character = document.querySelector('#fishing-character');
  const bobber = document.querySelector('#fishing-bobber');
  const line = document.querySelector('.fishing-line');
  const lineSegment = document.querySelector('#fishing-line-segment');
  const message = document.querySelector('#fishing-message');
  const action = document.querySelector('#fishing-action');
  const catchImage = document.querySelector('#fishing-catch');
  const catchCount = document.querySelector('#fishing-catch-count');
  const dockBucket = document.querySelector('#fishing-bucket');
  const emptyBucket = 'assets/ui/fishbucketempty.png';
  const fullBucket = 'assets/ui/fishbucket.png';

  const fishCategories = [
    { name: 'Small', coins: 1, fish: [
      ['Crab', 'crab'], ['Tadpole', 'tadpole'], ['Clownfish', 'clownfish'],
      ['Seaweed', 'seaweed'], ['Anchovy', 'anchovy'], ['Shrimp', 'shrimp'],
      ['Sea Horse', 'seahorse'],
    ] },
    { name: 'Medium', coins: 3, fish: [
      ['Pufferfish', 'pufferfish'], ['Red Snapper', 'redsnapper'], ['Angel Fish', 'angelfish'],
    ] },
    { name: 'Large', coins: 5, fish: [
      ['Bass', 'bass'], ['Salmon', 'salmon'], ['Tuna', 'tuna'], ['Squid', 'squid'],
    ] },
    { name: 'Rare', coins: 15, fish: [
      ['Ribbon Eel', 'ribboneel'], ['Vampire Squid', 'vampiresquid'], ['King Crab', 'kingcrab'],
    ] },
  ];

  const characterPosition = { x: 30, y: 99 };
  const rodTip = { x: 45, y: 29 };
  const bobberWater = { x: 136, y: 225 };
  const bobberNearDock = { x: 130, y: 178 };
  const bobberSize = 16;
  const assets = {
    characterIdle: 'assets/pet/fishingidle.gif',
    characterReeling: 'assets/pet/fishingreeling.gif',
    bobberIdle: 'assets/ui/bobberidle.gif',
    bobberReeling: 'assets/ui/bobberreel.gif',
  };

  let state = 'idle';
  let stateStarted = 0;
  let biteDelay = 0;
  let frame = null;
  let active = false;
  let sessionCatches = 0;

  function chooseFish() {
    const roll = Math.random();
    const category = fishCategories[roll < 0.3 ? 0 : roll < 0.6 ? 1 : roll < 0.9 ? 2 : 3];
    const [name, image] = category.fish[Math.floor(Math.random() * category.fish.length)];
    return { name, image, category: category.name, coins: category.coins };
  }

  function positionSprite(sprite, x, y) {
    sprite.style.left = `${x / 180 * 100}%`;
    sprite.style.top = `${y / 320 * 100}%`;
  }

  function setState(next, now) {
    const previousState = state;
    state = next;
    stateStarted = now;
    const fishing = ['casting', 'waiting', 'bite', 'reeling', 'missed'].includes(state);
    const reeling = state === 'reeling';
    line.toggleAttribute('hidden', !fishing);
    bobber.hidden = !fishing;
    character.src = reeling ? assets.characterReeling : assets.characterIdle;
    bobber.src = reeling ? assets.bobberReeling : assets.bobberIdle;
    action.disabled = !['idle', 'bite'].includes(state);
    action.textContent = state === 'bite' ? 'Reel!' : 'Fishing';
    const messages = {
      idle: 'Ready to fish?',
      casting: 'Casting...',
      waiting: 'Waiting for a bite...',
      bite: 'A bite! Reel now!',
      reeling: 'Reeling...',
      caught: '',
      missed: 'The fish got away!',
    };
    message.textContent = messages[state];
    if (state !== 'caught') catchImage.hidden = true;
    if (state === 'waiting') biteDelay = 3500 + Math.random() * 4500;
    if (state === 'caught' && previousState === 'reeling') {
      const fish = chooseFish();
      const saved = document.dispatchEvent(new CustomEvent('dailysoup:fish-caught', {
        detail: fish,
        cancelable: true,
      }));
      if (saved) {
        sessionCatches += 1;
        catchCount.textContent = String(sessionCatches);
        if (sessionCatches > 2) dockBucket.src = fullBucket;
        message.textContent = `Caught: ${fish.name} (${fish.category})! +${fish.coins} ${fish.coins === 1 ? 'coin' : 'coins'}`;
        catchImage.src = `assets/assets/shop/fishing/${fish.image}.png`;
        catchImage.hidden = false;
      } else {
        message.textContent = 'Could not save your catch. Please try again.';
      }
    }
  }

  catchImage.addEventListener('error', () => { catchImage.hidden = true; });

  function draw(now) {
    const elapsed = now - stateStarted;
    if (state === 'casting' && elapsed >= 500) setState('waiting', now);
    else if (state === 'waiting' && elapsed >= biteDelay) setState('bite', now);
    else if (state === 'bite' && elapsed >= 3000) setState('missed', now);
    else if (state === 'missed' && elapsed >= 1200) setState('waiting', now);
    else if (state === 'reeling' && elapsed >= 1200) setState('caught', now);
    else if (state === 'caught' && elapsed >= 2500) setState('idle', now);

    if (!bobber.hidden) {
      const progress = state === 'reeling' ? Math.min((now - stateStarted) / 1200, 1) : 0;
      const float = state === 'bite'
        ? 2 + Math.round(2 * Math.sin(now / 90))
        : Math.round(Math.sin(now / 400));
      const x = Math.round(bobberWater.x + (bobberNearDock.x - bobberWater.x) * progress);
      const y = Math.round(bobberWater.y + (bobberNearDock.y - bobberWater.y) * progress + float);
      positionSprite(bobber, x - bobberSize / 2, y);
      const sceneBounds = scene.getBoundingClientRect();
      const characterBounds = character.getBoundingClientRect();
      const tipX = characterBounds.left - sceneBounds.left + characterBounds.width * rodTip.x / 64;
      const tipY = characterBounds.top - sceneBounds.top + characterBounds.height * rodTip.y / 64;
      lineSegment.setAttribute('x1', Math.round(tipX / sceneBounds.width * 180));
      lineSegment.setAttribute('y1', Math.round(tipY / sceneBounds.height * 320));
      lineSegment.setAttribute('x2', x);
      lineSegment.setAttribute('y2', y + 2);
    }
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    active = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    setState('idle', performance.now());
  }

  function start() {
    if (active) return;
    active = true;
    sessionCatches = 0;
    catchCount.textContent = '0';
    dockBucket.src = emptyBucket;
    positionSprite(character, characterPosition.x, characterPosition.y);
    setState('idle', performance.now());
    frame = requestAnimationFrame(draw);
  }

  action.addEventListener('click', () => {
    const now = performance.now();
    if (state === 'idle') {
      const allowed = document.dispatchEvent(new CustomEvent('dailysoup:fish-cast', { cancelable: true }));
      if (!allowed) {
        message.textContent = 'You need a Fish Ticket to fish. Buy more in the shop!';
        return;
      }
      setState('casting', now);
    }
    else if (state === 'bite') {
      setState(now - stateStarted < 3000 ? 'reeling' : 'missed', now);
    }
  });

  document.addEventListener('dailysoup:screen-change', (event) => {
    if (event.detail.name === 'fishing') start();
    else if (active) stop();
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', () => {
    if (!document.querySelector('#fishing-screen').classList.contains('hidden')) start();
  });
})();
