// Background service worker — manages the badge counter

function updateBadge() {
  chrome.storage.local.get(['ig_ads'], result => {
    const ads = Array.isArray(result.ig_ads) ? result.ig_ads : [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCount = ads.filter(a => new Date(a.timestamp) >= today).length;

    if (todayCount > 0) {
      chrome.action.setBadgeText({ text: String(todayCount) });
      chrome.action.setBadgeBackgroundColor({ color: '#dc2743' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'UPDATE_BADGE') updateBadge();
});

// Refresh badge at midnight so the today-count resets
function scheduleMidnightReset() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const msUntil = midnight - now;
  setTimeout(() => { updateBadge(); scheduleMidnightReset(); }, msUntil);
}

updateBadge();
scheduleMidnightReset();
