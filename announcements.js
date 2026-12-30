const announcementList = document.querySelector('#announcement-list');

async function loadAnnouncements() {
  try {
    const response = await fetch('announcements.json', { cache: 'no-cache' });
    if (!response.ok) return;
    const items = await response.json();
    if (!Array.isArray(items)) return;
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
  } catch (error) {
    console.warn('Failed to load announcements', error);
  }
}

loadAnnouncements();
document.addEventListener('dailysoup:screen-change', (event) => {
  if (event.detail.name === 'notifications') loadAnnouncements();
});
