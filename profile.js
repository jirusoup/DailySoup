const PROFILE_KEY = 'dailysoup_profile_v1';
const profileScreen = document.querySelector('#profile-screen');
const profileForm = document.querySelector('#profile-form');
const playerNameInput = document.querySelector('#player-name');
const petNameInput = document.querySelector('#soupling-name');
const profileError = document.querySelector('#profile-error');
const statusText = document.querySelector('#pet-status-text');
const petSprite = document.querySelector('#pet-sprite');

function showProfileError(message) {
  profileError.textContent = message;
  profileError.hidden = false;
}

function applyProfile(profile) {
  statusText.textContent = `Welcome, ${profile.playerName}! ${profile.petName} is ready to see you.`;
  petSprite.alt = profile.petName;
  profileScreen.classList.add('hidden');
  document.dispatchEvent(new CustomEvent('dailysoup:profile-ready', { detail: profile }));
}

try {
  const savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  if (
    savedProfile &&
    typeof savedProfile.playerName === 'string' &&
    typeof savedProfile.petName === 'string'
  ) {
    applyProfile(savedProfile);
  } else {
    playerNameInput.focus();
  }
} catch (error) {
  console.warn('Failed to load profile', error);
  playerNameInput.focus();
}

profileForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const profile = {
    playerName: playerNameInput.value.trim(),
    petName: petNameInput.value.trim(),
    eggHatchesAt: Date.now() + 2 * 60 * 60 * 1000,
  };

  if (!profile.playerName || !profile.petName) {
    showProfileError('Please enter both names to get started.');
    return;
  }

  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    applyProfile(profile);
  } catch (error) {
    console.error('Failed to save profile', error);
    showProfileError('Your profile could not be saved. Check your browser storage and try again.');
  }
});
