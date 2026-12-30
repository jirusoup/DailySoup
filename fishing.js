(() => {
  const scene = document.querySelector('.fishing-scene');
  const character = document.querySelector('#fishing-character');
  const bobber = document.querySelector('#fishing-bobber');
  const line = document.querySelector('.fishing-line');
  const lineSegment = document.querySelector('#fishing-line-segment');
  const message = document.querySelector('#fishing-message');
  const action = document.querySelector('#fishing-action');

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
      caught: 'Caught: pond fish!',
      missed: 'The fish got away!',
    };
    message.textContent = messages[state];
    if (state === 'waiting') biteDelay = 3500 + Math.random() * 4500;
    if (state === 'caught' && previousState === 'reeling') {
      document.dispatchEvent(new CustomEvent('dailysoup:fish-caught'));
    }
  }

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
    positionSprite(character, characterPosition.x, characterPosition.y);
    setState('idle', performance.now());
    frame = requestAnimationFrame(draw);
  }

  action.addEventListener('click', () => {
    const now = performance.now();
    if (state === 'idle') setState('casting', now);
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
