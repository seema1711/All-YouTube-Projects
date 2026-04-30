// Popup script — loads data from chrome.storage.local and renders the UI

function timeAgo(iso) {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d}d ago`;
}

function dayStart(d)  { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function weekStart(d) { const x = dayStart(d); x.setDate(x.getDate() - x.getDay()); return x; }
function monthStart(d){ const x = new Date(d); x.setDate(1); x.setHours(0,0,0,0); return x; }

function render(ads) {
  const now   = new Date();
  const today = dayStart(now);
  const week  = weekStart(now);
  const month = monthStart(now);

  const todayCount  = ads.filter(a => new Date(a.timestamp) >= today).length;
  const weekCount   = ads.filter(a => new Date(a.timestamp) >= week).length;
  const monthCount  = ads.filter(a => new Date(a.timestamp) >= month).length;

  document.getElementById('total').textContent = ads.length;
  document.getElementById('today').textContent = todayCount;
  document.getElementById('week').textContent  = weekCount;
  document.getElementById('month').textContent = monthCount;

  /* ── 7-day bar chart ── */
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return dayStart(d);
  });
  const counts = days.map(d => {
    const start = d.getTime();
    const end   = start + 86400000;
    return ads.filter(a => { const t = new Date(a.timestamp).getTime(); return t >= start && t < end; }).length;
  });
  const labels = days.map(d => d.toLocaleDateString('en', { weekday: 'short' }).slice(0, 2));
  const max    = Math.max(...counts, 1);

  const chartEl = document.getElementById('chart');
  chartEl.innerHTML = counts.map((count, i) => `
    <div class="bar-col">
      ${count > 0 ? `<div class="bar-count">${count}</div>` : ''}
      <div class="bar-wrap">
        <div class="bar-fill" style="height:${Math.round((count / max) * 100)}%"></div>
      </div>
      <div class="bar-day">${labels[i]}</div>
    </div>
  `).join('');

  /* ── recent list ── */
  const recentEl = document.getElementById('recent');
  if (ads.length === 0) {
    recentEl.innerHTML = '';
    document.querySelector('.chart').style.display   = 'none';
    document.querySelectorAll('.section-title').forEach(el => el.style.display = 'none');
    document.querySelector('.footer').style.display  = 'none';

    recentEl.insertAdjacentHTML('beforebegin', `
      <div class="empty">
        <div class="emoji">📵</div>
        <p>No ad clicks tracked yet</p>
        <small>Open Instagram in your browser.<br>Every "Sponsored" post you click gets logged here automatically.</small>
      </div>
    `);
    return;
  }

  recentEl.innerHTML = ads.slice(0, 8).map(ad => `
    <div class="ad-item">
      <div class="icon">📢</div>
      <div class="info">
        <div class="name">${escHtml(ad.advertiser)}</div>
        <div class="meta">${timeAgo(ad.timestamp)}</div>
      </div>
      ${ad.cta ? `<div class="cta-pill">${escHtml(ad.cta)}</div>` : ''}
    </div>
  `).join('');

  /* ── top advertiser ── */
  const freq = {};
  ads.forEach(a => { freq[a.advertiser] = (freq[a.advertiser] || 0) + 1; });
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] > 1) {
    document.getElementById('top-advertiser').textContent = `Most seen: @${top[0]} (${top[1]}×)`;
  }
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── clear button ── */
document.getElementById('clear-btn').addEventListener('click', () => {
  if (confirm('Delete all tracked ad data? This cannot be undone.')) {
    chrome.storage.local.set({ ig_ads: [] }, () => {
      chrome.runtime.sendMessage({ type: 'UPDATE_BADGE' });
      window.location.reload();
    });
  }
});

/* ── load data ── */
chrome.storage.local.get(['ig_ads'], result => {
  render(Array.isArray(result.ig_ads) ? result.ig_ads : []);
});
