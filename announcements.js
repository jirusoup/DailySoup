const SEEN_KEY = 'dailysoup_seen_announcements_v1';
const announcementList = document.querySelector('#announcement-list');
const notificationDot = document.querySelector('#notification-dot');
let announcementIds = [];

function getSeen() {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    return Array.isArray(seen) ? seen : [];
  } catch (error) {
    return [];
  }
}

function updateDot() {
  const seen = getSeen();
  notificationDot.hidden = announcementIds.every((id) => seen.includes(id));
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(announcementIds));
  } catch (error) {
    console.warn('Failed to save seen announcements', error);
  }
  updateDot();
}

async function loadAnnouncements() {
  try {
    const response = await fetch('announcements.json', { cache: 'no-cache' });
    if (!response.ok) return;
    const items = await response.json();
    if (!Array.isArray(items)) return;
    announcementIds = items.slice(0, 20).map((item) => JSON.stringify([item.date, item.title, item.message]));
    announcementList.replaceChildren(...items.slice(0, 20).map((item) => {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = String(item.title || '');
      const date = document.createElement('time');
      date.textContent = String(item.date || '');
      const message = document.createElement('span');
      message.textContent = String(item.message || '');
      row.append(title, date, message);
      return row;
    }));
    if (document.querySelector('#notifications-screen').classList.contains('hidden')) updateDot();
    else markSeen();
  } catch (error) {
    console.warn('Failed to load announcements', error);
  }
}

loadAnnouncements();
document.addEventListener('dailysoup:screen-change', (event) => {
  if (event.detail.name === 'notifications') markSeen();
  loadAnnouncements();
});
window.setInterval(loadAnnouncements, 60 * 1000);
