// Instagram Ad Tracker — content script
// Runs on instagram.com, watches for Sponsored posts and logs every click.

const tracked = new WeakSet();

/* ── helpers ── */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function extractInfo(article) {
  // Advertiser username (first header link)
  let advertiser = '';
  const headerLinks = article.querySelectorAll('header a');
  if (headerLinks.length) advertiser = headerLinks[0].textContent.trim();

  // CTA button text if any
  const ctaOptions = ['Shop Now','Learn More','Sign Up','Book Now','Contact Us',
    'Download','Watch More','Apply Now','Get Offer','Get Quote','Subscribe',
    'Install Now','Open Link','Listen Now','Play Game','Request Time','See Menu'];
  let cta = '';
  article.querySelectorAll('[role="button"], a[role="link"]').forEach(el => {
    if (ctaOptions.includes(el.textContent.trim())) cta = el.textContent.trim();
  });

  return { advertiser, cta };
}

function showToast(msg) {
  const prev = document.getElementById('_ig_ad_toast');
  if (prev) prev.remove();

  const style = document.createElement('style');
  style.textContent = `
    @keyframes _ig_slideup {
      from { opacity:0; transform:translateX(-50%) translateY(16px); }
      to   { opacity:1; transform:translateX(-50%) translateY(0); }
    }
    #_ig_ad_toast {
      position:fixed; bottom:72px; left:50%; transform:translateX(-50%);
      background:linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888);
      color:#fff; padding:9px 18px; border-radius:50px;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
      font-size:13px; font-weight:700; z-index:2147483647;
      box-shadow:0 4px 20px rgba(0,0,0,.35);
      animation:_ig_slideup .25s ease; pointer-events:none;
      white-space:nowrap;
    }
  `;
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.id = '_ig_ad_toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => { el.remove(); style.remove(); }, 3000);
}

function saveClick(entry) {
  chrome.storage.local.get(['ig_ads'], result => {
    const ads = Array.isArray(result.ig_ads) ? result.ig_ads : [];
    ads.unshift(entry);
    chrome.storage.local.set({ ig_ads: ads.slice(0, 1000) }, () => {
      chrome.runtime.sendMessage({ type: 'UPDATE_BADGE' });
    });
  });
}

/* ── tracker attachment ── */
function attachTracker(article) {
  if (tracked.has(article)) return;
  tracked.add(article);

  // Highlight subtly so user knows it's being watched
  article.style.outline = '2px solid transparent';

  article.addEventListener('click', () => {
    const { advertiser, cta } = extractInfo(article);
    const entry = {
      id:         uid(),
      timestamp:  new Date().toISOString(),
      advertiser: advertiser || 'Unknown advertiser',
      cta:        cta || '',
      page:       window.location.pathname,
    };
    saveClick(entry);

    const label = advertiser ? `Ad by @${advertiser}` : 'Instagram Ad';
    showToast(`😵 Tracked: ${label}`);
  });
}

/* ── sponsored post detection ── */
function scanForAds() {
  // Walk all text nodes looking for the literal text "Sponsored"
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const t = node.textContent.trim();
        // Instagram uses "Sponsored" in English; add more locales below if needed
        return (t === 'Sponsored' || t === 'Sponsored ·' || t === '· Sponsored')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
      }
    }
  );

  let node;
  while ((node = walker.nextNode())) {
    const article =
      node.parentElement.closest('article') ||
      node.parentElement.closest('[role="article"]');
    if (article) attachTracker(article);
  }
}

/* ── observe DOM (Instagram is a SPA) ── */
scanForAds();

const observer = new MutationObserver(() => scanForAds());
observer.observe(document.body, { childList: true, subtree: true });
