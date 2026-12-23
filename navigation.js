const bottomNav = document.querySelector('#bottom-nav');
const profileScreen = document.querySelector('#profile-screen');
const destinationScreens = new Map(
  [...document.querySelectorAll('.destination-screen')].map((screen) => [
    screen.id.replace('-screen', ''),
    screen,
  ]),
);

function showScreen(name) {
  if (name !== 'home' && !destinationScreens.has(name)) return;

  for (const [screenName, destination] of destinationScreens) {
    const isActive = screenName === name;
    destination.classList.toggle('hidden', !isActive);
    destination.setAttribute('aria-hidden', String(!isActive));
  }

  bottomNav.hidden = name !== 'home';
  document.querySelectorAll('.nav-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.openScreen === name);
  });
}

document.querySelectorAll('[data-open-screen]').forEach((button) => {
  button.addEventListener('click', () => showScreen(button.dataset.openScreen));
});

document.querySelectorAll('[data-back]').forEach((button) => {
  button.addEventListener('click', () => showScreen(button.dataset.back));
});

document.querySelectorAll('.nav-icon img, .destination-icon img').forEach((image) => {
  image.addEventListener('error', () => {
    image.hidden = true;
  });
  if (image.complete && image.naturalWidth === 0) {
    image.hidden = true;
  }
});

document.addEventListener('dailysoup:profile-ready', () => {
  bottomNav.hidden = false;
});

try {
  const profile = JSON.parse(localStorage.getItem('dailysoup_profile_v1') || 'null');
  if (
    profile &&
    typeof profile.playerName === 'string' &&
    typeof profile.petName === 'string' &&
    profileScreen.classList.contains('hidden')
  ) {
    bottomNav.hidden = false;
  }
} catch (error) {
  console.warn('Failed to check profile before showing game navigation', error);
}
