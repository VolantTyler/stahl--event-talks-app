/* ===========================
   Particle Canvas Background
   =========================== */
(function () {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  const COUNT = 60;

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function randomParticle() {
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      dx: (Math.random() - 0.5) * 0.3,
      dy: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.5 + 0.1,
    };
  }

  for (let i = 0; i < COUNT; i++) particles.push(randomParticle());

  function drawParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(66,153,225,${p.opacity})`;
      ctx.fill();
      p.x += p.dx;
      p.y += p.dy;
      if (p.x < 0 || p.x > canvas.width)  p.dx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.dy *= -1;
    });
    requestAnimationFrame(drawParticles);
  }
  drawParticles();
})();

/* ===========================
   State
   =========================== */
let allEntries = [];
let currentEntry = null;
let originalTweetText = '';

/* ===========================
   Helpers
   =========================== */
function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
}

function getCategoryClass(cat) {
  const lower = cat.toLowerCase();
  if (lower.includes('feature'))      return 'pill-feature';
  if (lower.includes('fix'))          return 'pill-fix';
  if (lower.includes('issue'))        return 'pill-issue';
  if (lower.includes('announcement')) return 'pill-announcement';
  if (lower.includes('deprecat'))     return 'pill-deprecation';
  if (lower.includes('security'))     return 'pill-security';
  return 'pill-default';
}

function buildTweetText(entry) {
  const plain = stripHtml(entry.html_content);
  const prefix = `📦 BigQuery Update — ${entry.title}\n\n`;
  const link   = entry.link ? `\n\n🔗 ${entry.link}` : '';
  const tag    = ' #BigQuery #GoogleCloud';
  const budget = 280 - prefix.length - link.length - tag.length - 3;
  const snippet = plain.length > budget ? plain.slice(0, budget).trimEnd() + '…' : plain;
  return `${prefix}${snippet}${link}${tag}`;
}

function timeNow() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/* ===========================
   Show / Hide States
   =========================== */
function showState(state) {
  document.getElementById('welcome-state').style.display  = state === 'welcome'  ? 'block' : 'none';
  document.getElementById('loading-state').style.display  = state === 'loading'  ? 'flex'  : 'none';
  document.getElementById('error-state').style.display    = state === 'error'    ? 'block' : 'none';
  document.getElementById('feed-container').style.display = state === 'feed'     ? 'flex'  : 'none';
}

/* ===========================
   Load Releases
   =========================== */
async function loadReleases() {
  const btn  = document.getElementById('refresh-btn');
  btn.classList.add('spinning');
  btn.disabled = true;
  showState('loading');

  try {
    const res  = await fetch('/api/releases');
    const data = await res.json();

    if (!data.success) throw new Error(data.error || 'Unknown error');

    allEntries = data.entries;
    renderFeed(allEntries);
    updateStats(data);
    showState('feed');

  } catch (err) {
    document.getElementById('error-msg').textContent = err.message;
    showState('error');
  } finally {
    btn.classList.remove('spinning');
    btn.disabled = false;
  }
}

/* ===========================
   Update Stats
   =========================== */
function updateStats(data) {
  const bar = document.getElementById('stats-bar');
  bar.style.display = 'block';
  document.getElementById('stat-count').textContent   = data.count;
  document.getElementById('stat-latest').textContent  = data.entries[0]?.title || '—';
  document.getElementById('stat-fetched').textContent = timeNow();
}

/* ===========================
   Render Feed
   =========================== */
function renderFeed(entries) {
  const container = document.getElementById('feed-container');
  container.innerHTML = '';

  if (!entries.length) {
    container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px;">No entries found.</p>';
    return;
  }

  entries.forEach((entry, idx) => {
    const card = document.createElement('article');
    card.className = 'release-card';
    card.dataset.idx = idx;

    // Build category pills HTML
    const pillsHtml = entry.categories.length
      ? entry.categories.map(cat => {
          const cls = getCategoryClass(cat);
          return `<span class="category-pill ${cls}">${cat}</span>`;
        }).join('')
      : '';

    card.innerHTML = `
      <div class="card-header">
        <div class="card-date-block">
          <span class="date-badge">${entry.title}</span>
          <div class="card-categories">${pillsHtml}</div>
        </div>
        <button class="card-tweet-btn" onclick="openTweetModal(event, ${idx})" title="Share on X">
          <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
          </svg>
          <span class="tweet-label">Share</span>
        </button>
      </div>
      <div class="card-body">
        <div class="card-content">${entry.html_content}</div>
      </div>
      ${entry.link ? `
      <div class="card-footer">
        <a href="${entry.link}" target="_blank" rel="noopener" class="card-link">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          View on Google Cloud
        </a>
      </div>` : ''}
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-tweet-btn') || e.target.closest('.card-link')) return;
      card.classList.toggle('selected');
    });

    container.appendChild(card);
  });
}

/* ===========================
   Tweet Modal
   =========================== */
function openTweetModal(event, idx) {
  event.stopPropagation();
  const entry = allEntries[idx];
  if (!entry) return;

  currentEntry = entry;
  const text   = buildTweetText(entry);
  originalTweetText = text;

  document.getElementById('modal-entry-title').textContent = `📅 ${entry.title}`;
  document.getElementById('tweet-text').value = text;
  updateCharCount(text);

  document.getElementById('tweet-modal').style.display = 'flex';
  document.getElementById('tweet-text').focus();

  // Highlight the card
  document.querySelectorAll('.release-card').forEach(c => c.classList.remove('selected'));
  const card = document.querySelector(`[data-idx="${idx}"]`);
  if (card) {
    card.classList.add('selected');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function closeTweetModal(event) {
  if (event && event.target !== document.getElementById('tweet-modal')) return;
  document.getElementById('tweet-modal').style.display = 'none';
  document.querySelectorAll('.release-card').forEach(c => c.classList.remove('selected'));
  currentEntry = null;
}

function resetTweetText() {
  document.getElementById('tweet-text').value = originalTweetText;
  updateCharCount(originalTweetText);
}

function updateCharCount(text) {
  const len = text.length;
  const el  = document.getElementById('char-count');
  el.textContent = len;
  el.className = len > 260 ? 'danger' : len > 220 ? 'warning' : '';
}

document.getElementById('tweet-text').addEventListener('input', function () {
  updateCharCount(this.value);
});

function submitTweet() {
  const text = document.getElementById('tweet-text').value.trim();
  if (!text) return;
  const encoded = encodeURIComponent(text);
  window.open(`https://twitter.com/intent/tweet?text=${encoded}`, '_blank', 'noopener,noreferrer,width=550,height=450');
}

/* ===========================
   Keyboard shortcuts
   =========================== */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.getElementById('tweet-modal').style.display = 'none';
    document.querySelectorAll('.release-card').forEach(c => c.classList.remove('selected'));
  }
});
