const bedroom = document.querySelector('.pet-area');

function updateBedroomBackground() {
  const hour = new Date().getHours();
  bedroom.classList.toggle('is-night', hour >= 17 || hour < 8);
}

updateBedroomBackground();
window.setInterval(updateBedroomBackground, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') updateBedroomBackground();
});
