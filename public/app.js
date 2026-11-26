// TE Assistant front end: streams agent events from /api/chat and renders chat, rich cards and live activity.
const $ = s => document.querySelector(s);
const messages = $('#messages'), input = $('#input'), form = $('#form'), timeline = $('#timeline');
let busy = false;
let sessionId = null, token = null, currentUser = null, continueAfterLogin = false;
try { sessionId = localStorage.getItem('te_session'); token = localStorage.getItem('te_token'); } catch {}
const stats = { requests: 0, tools: 0, actions: 0, totalMs: 0 };

const TOOL_LABELS = {
  searchKnowledge: ['📚', 'Searching company knowledge'],
  listMarketplaceCategories: ['🗂️', 'Loading marketplace categories'],
  searchProducts: ['🔍', 'Searching marketplace products'],
  compareProducts: ['⚖️', 'Comparing products'],
  searchTrainings: ['🎓', 'Searching TESBINN trainings'],
  prepareRequest: ['📝', 'Preparing request'],
  confirmRequest: ['✅', 'Submitting request'],
  cancelRequest: ['↩️', 'Cancelling request'],
  checkMyRequests: ['🔎', 'Checking request status'],
  handoffToHuman: ['🙋', 'Creating support ticket'],
  getLinks: ['🔗', 'Getting official links'],
};
const ACTION_TOOLS = new Set(['prepareRequest', 'confirmRequest', 'handoffToHuman']);
const TYPE_LABEL = { quote: 'Quote request (RFQ)', training: 'TESBINN enrollment', job_seeker: 'Enisra job seeker profile', employer: 'Enisra hiring request', consultation: 'Service consultation', support: 'Support ticket' };
const FIELD_LABEL = { product: 'Product', listedPrice: 'Listed price', moq: 'MOQ', quantity: 'Quantity', destination: 'Destination', training: 'Training', format: 'Format', jobTitle: 'Job title', skills: 'Skills', experience: 'Experience', city: 'City', company: 'Company', numberOfPositions: 'Positions', service: 'Service', message: 'Message', name: 'Name', contact: 'Contact' };

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function md(text) {
  const lines = esc(text).split('\n');
  let html = '', list = null;
  const inline = s => s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|\s)(www\.[a-z0-9.-]+\.[a-z]{2,})(?![^<]*>)/gi, '$1<a href="https://$2" target="_blank" rel="noopener">$2</a>');
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const raw of lines) {
    const l = raw.trim();
    let m;
    if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); html += `<h3>${inline(m[1])}</h3>`; }
    else if (!l) { close(); }
    else { close(); html += `<p>${inline(l)}</p>`; }
  }
  close();
  return html;
}
const scroll = () => { messages.scrollTop = messages.scrollHeight; };
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

// ---------- chat rendering ----------
function addUser(text) {
  $('#welcome')?.remove();
  const row = el('div', 'row user');
  row.append(el('div', 'bubble', esc(text)));
  messages.append(row); scroll();
}
function newBotTurn() {
  const row = el('div', 'row bot');
  row.append(el('div', 'avatar', '<img src="logo-emblem.png" alt="" />'));
  const col = el('div', 'bot-col');
  const thinking = el('div', 'thinking', '<span class="dots"><span></span><span></span><span></span></span><span class="t">Thinking…</span>');
  col.append(thinking);
  row.append(col); messages.append(row); scroll();
  return { col, thinking, setStatus: t => { thinking.querySelector('.t').textContent = t; } };
}

function renderProducts(col, items) {
  const wrap = el('div', 'cards');
  for (const p of items) {
    const c = el('div', 'card', `<div class="cat">${esc(p.category)}</div><div class="name">${esc(p.name)}</div>
      <div class="price">${esc(p.price)}</div><div class="small">MOQ: ${esc(p.moq)} · ${esc(p.grade)}</div><div class="small">📍 ${esc(p.location)}</div>`);
    const b = el('button', null, 'Request quote');
    b.onclick = () => send(`I want a quote for ${p.name} (${p.id})`);
    c.append(b); wrap.append(c);
  }
  col.append(wrap);
}
function renderTrainings(col, items) {
  const wrap = el('div', 'cards');
  for (const t of items) {
    const c = el('div', 'card training', `<div class="cat">${esc(t.area)}</div><div class="name">${esc(t.name)}</div><div class="small">${esc(t.formats.join(' · '))}</div>`);
    const b = el('button', null, 'Enroll / get info');
    b.onclick = () => send(`I want to enroll in the TESBINN training "${t.name}" (${t.id})`);
    c.append(b); wrap.append(c);
  }
  col.append(wrap);
}
function renderCompare(col, items) {
  const rows = ['price', 'moq', 'grade', 'location', 'category'];
  let h = '<table class="compare"><tr><th></th>' + items.map(p => `<th>${esc(p.name)}</th>`).join('') + '</tr>';
  for (const r of rows) h += `<tr><td><b>${r.toUpperCase() === 'MOQ' ? 'MOQ' : r[0].toUpperCase() + r.slice(1)}</b></td>` + items.map(p => `<td>${esc(p[r])}</td>`).join('') + '</tr>';
  col.append(el('div', null, h + '</table>'));
}
function renderSources(col, items) {
  if (!items.length) return;
  const names = { tradeethiopia: 'TradeEthiopia', tesbinn: 'TESBINN', enisra: 'Enisra' };
  const w = el('div', 'sources');
  const seen = new Set();
  for (const s of items) { const k = `${s.platform}:${s.section}`; if (seen.has(k)) continue; seen.add(k); w.append(el('span', 'source', `📄 ${esc(names[s.platform] || s.platform)} · ${esc(s.section)}`)); }
  col.append(w);
}
function renderConfirm(col, req) {
  const d = req.details;
  const rows = Object.entries(FIELD_LABEL).filter(([k]) => d[k]).map(([k, label]) => `<dt>${label}</dt><dd>${esc(d[k])}</dd>`).join('');
  const card = el('div', 'confirm-card', `<h4>📝 ${esc(TYPE_LABEL[req.type] || req.type)} · ${esc(req.platform)}</h4><dl>${rows}</dl>`);
  const actions = el('div', 'confirm-actions');
  const yes = el('button', 'btn primary', 'Confirm & submit'), no = el('button', 'btn ghost', 'Cancel');
  yes.onclick = () => { yes.disabled = no.disabled = true; send('Yes, I confirm. Please submit it.'); };
  no.onclick = () => { yes.disabled = no.disabled = true; send('No, cancel this request.'); };
  actions.append(yes, no); card.append(actions); col.append(card);
}
function renderSubmitted(col, lead) {
  col.append(el('div', 'success-card', `<div class="check">✓</div><div><div class="small">${esc(TYPE_LABEL[lead.type] || 'Request')} submitted to ${esc(lead.platform)}</div>
    <div class="ref">${esc(lead.id)}</div><div class="small">Status: ${esc(lead.status)} · our team will follow up</div></div>`));
}
const SOCIAL = { facebook: ['f', 'Facebook'], instagram: ['IG', 'Instagram'], x: ['X', 'X (Twitter)'], linkedin: ['in', 'LinkedIn'], youtube: ['▶', 'YouTube'], telegram: ['✈', 'Telegram'] };
const chip = (href, cls, icon, label) => `<a class="lchip" href="${esc(href)}" target="_blank" rel="noopener"><span class="si ${cls}">${icon}</span>${esc(label)}</a>`;
function renderLinks(col, items) {
  const card = el('div', 'links-card');
  for (const p of items) {
    let chips = chip(p.website, 'web', '🌐', p.website.replace(/^https?:\/\/(www\.)?/, ''));
    for (const [label, url] of Object.entries(p.pages || {})) chips += chip(url, 'page', '→', label);
    for (const [k, url] of Object.entries(p.social || {})) chips += chip(url, k, SOCIAL[k]?.[0] || '•', SOCIAL[k]?.[1] || k);
    const c = p.contact || {};
    const contact = [c.phone && `📞 ${esc(c.phone)}`, c.email && `✉️ ${esc(c.email)}`].filter(Boolean).join(' · ');
    card.append(el('div', 'lc-row', `<div class="lc-name">${esc(p.name)}</div><div class="link-chips">${chips}</div>${contact ? `<div class="lc-contact">${contact}</div>` : ''}`));
  }
  col.append(card);
}
function renderLoginCard(col, action) {
  continueAfterLogin = true;
  const card = el('div', 'login-card', `<div class="lk">🔒</div><div class="txt"><b>Sign in to ${esc(action)}</b>Use your TradeEthiopia account, or create one in a minute. It works for TESBINN and Enisra too.</div>`);
  const acts = el('div', 'acts');
  const a = el('button', 'btn primary', 'Sign in'), b = el('button', 'btn ghost', 'Create account');
  a.onclick = () => openAuth('login', `Sign in to ${action}.`);
  b.onclick = () => openAuth('register', `Create a free account to ${action}.`);
  acts.append(a, b); card.append(acts); col.append(card);
}
function renderSuggestions(col, list) {
  if (!list?.length) return;
  const w = el('div', 'suggest');
  for (const s of list) { const b = el('button', null, esc(s)); b.onclick = () => send(s); w.append(b); }
  col.append(w);
}

// ---------- activity timeline ----------
function newTimelineTurn(text) {
  timeline.querySelector('.empty')?.remove();
  const t = el('div', 'turn', `<div class="turn-title">💬 ${esc(text)}</div>`);
  timeline.prepend(t);
  return t;
}
function addStep(turn, cls, icon, name, extra = '') {
  const s = el('div', `step ${cls}`, `<span class="ic">${icon}</span><div class="name">${esc(name)}</div>${extra}`);
  turn.append(s); window.noteStep?.(); return s;
}
function updateStats(model) {
  $('#actStats').innerHTML = `
    <div class="stat"><b>${stats.requests}</b><span>messages</span></div>
    <div class="stat"><b>${stats.tools}</b><span>tool calls</span></div>
    <div class="stat"><b>${stats.actions}</b><span>actions taken</span></div>
    <div class="stat"><b>${stats.requests ? (stats.totalMs / stats.requests / 1000).toFixed(1) : 0}s</b><span>avg response</span></div>
    <div class="stat" style="grid-column:1/-1"><span>Model: ${esc(model || '-')}</span></div>`;
}

// ---------- send ----------
async function send(text) {
  text = text.trim();
  if (!text || busy) return;
  busy = true; $('#sendBtn').disabled = true; window.setWorking?.(true);
  addUser(text);
  input.value = ''; input.style.height = 'auto';
  const bot = newBotTurn();
  const turn = newTimelineTurn(text);
  const pendingSteps = {};
  let sources = [];

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch('/api/chat', { method: 'POST', headers, body: JSON.stringify({ message: text, sessionId }) });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (line.trim()) handle(JSON.parse(line));
      }
    }
  } catch (e) {
    bot.thinking.remove();
    bot.col.append(el('div', 'bubble error', 'Could not reach the server. Is it running?'));
  }

  function handle(ev) {
    if (ev.type === 'session') { sessionId = ev.sessionId; try { localStorage.setItem('te_session', sessionId); } catch {} }
    else if (ev.type === 'step') { addStep(turn, ev.icon === 'wait' ? 'err' : '', ev.icon === 'wait' ? '!' : '🧠', ev.text); bot.setStatus(ev.text + '…'); }
    else if (ev.type === 'tool') {
      const [icon, label] = TOOL_LABELS[ev.name] || ['🔧', ev.name];
      const args = ev.args && Object.keys(ev.args).length ? `<div class="args">${esc(ev.name)}(${esc(JSON.stringify(ev.args))})</div>` : `<div class="args">${esc(ev.name)}()</div>`;
      pendingSteps[ev.name] = addStep(turn, ACTION_TOOLS.has(ev.name) ? 'action' : 'tool', icon, label, args);
      bot.setStatus(label + '…');
      stats.tools++; if (ACTION_TOOLS.has(ev.name)) stats.actions++;
    }
    else if (ev.type === 'tool_done') {
      const s = pendingSteps[ev.name];
      if (s) s.querySelector('.name').insertAdjacentHTML('beforeend', ` <span class="ms">${ev.ok ? '✓' : '⚠'} ${ev.ms} ms</span>`);
    }
    else if (ev.type === 'products') renderProducts(bot.col, ev.items);
    else if (ev.type === 'trainings') renderTrainings(bot.col, ev.items);
    else if (ev.type === 'compare') renderCompare(bot.col, ev.items);
    else if (ev.type === 'sources') sources = sources.concat(ev.items);
    else if (ev.type === 'confirm') renderConfirm(bot.col, ev.request);
    else if (ev.type === 'submitted') renderSubmitted(bot.col, ev.lead);
    else if (ev.type === 'login') { renderLoginCard(bot.col, ev.action); addStep(turn, 'action', '🔒', 'Sign-in required', `<div class="ms">to ${esc(ev.action)}</div>`); }
    else if (ev.type === 'links') renderLinks(bot.col, ev.items);
    else if (ev.type === 'reply') {
      bot.thinking.remove();
      const b = el('div', 'bubble', md(ev.text));
      // reply text goes above the rich cards for this turn
      bot.col.prepend(b);
      renderSources(bot.col, sources);
      if (ev.ms) bot.col.append(el('div', 'meta', `<span>⚡ ${(ev.ms / 1000).toFixed(1)}s</span><span>${Object.keys(pendingSteps).length} tool(s) used</span>`));
      renderSuggestions(bot.col, ev.suggestions);
      addStep(turn, 'done', '✓', 'Answered', ev.ms ? `<div class="ms">${(ev.ms / 1000).toFixed(1)}s total</div>` : '');
      stats.requests++; stats.totalMs += ev.ms || 0; updateStats(ev.model);
    }
    else if (ev.type === 'error') {
      bot.thinking.remove();
      bot.col.prepend(el('div', 'bubble error', esc(ev.text)));
      addStep(turn, 'err', '!', ev.text);
    }
    scroll();
  }

  busy = false; $('#sendBtn').disabled = false; window.setWorking?.(false); input.focus();
}

// ---------- events ----------
form.addEventListener('submit', e => { e.preventDefault(); send(input.value); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } });
input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 160) + 'px'; });
document.addEventListener('click', e => {
  const b = e.target.closest('.qa');
  if (!b) return;
  const span = b.querySelector('span');
  send(span ? span.textContent : b.textContent);
  if (isSmall()) setPanel('sidebar', false);
});
$('#newChat').onclick = () => { try { localStorage.removeItem('te_session'); } catch {} location.reload(); };
// ---------- panels (hidden by default, remembered) ----------
const app = $('#app');
const isSmall = () => matchMedia('(max-width: 1100px)').matches;
let unseen = 0;
function setPanel(name, open) {
  app.classList.toggle(name + '-open', open);
  if (name === 'activity') { $('#activityBtn').classList.toggle('on', open); if (open) { unseen = 0; updateBadge(); } }
  if (name === 'sidebar') $('#menuBtn').classList.toggle('on', open);
  if (!isSmall()) { try { localStorage.setItem('te_' + name, open ? '1' : '0'); } catch {} }
}
function updateBadge() { const b = $('#actBadge'); b.textContent = unseen; b.classList.toggle('show', unseen > 0 && !app.classList.contains('activity-open')); }
window.noteStep = () => { if (!app.classList.contains('activity-open')) { unseen++; updateBadge(); } };
window.setWorking = on => $('#activityBtn').classList.toggle('working', on);
$('#menuBtn').onclick = () => setPanel('sidebar', !app.classList.contains('sidebar-open'));
$('#closeSidebar').onclick = () => setPanel('sidebar', false);
$('#activityBtn').onclick = () => setPanel('activity', !app.classList.contains('activity-open'));
$('#closeActivity').onclick = () => setPanel('activity', false);
$('#scrim').onclick = () => { setPanel('sidebar', false); setPanel('activity', false); };
function restorePanels() {
  try { setPanel('sidebar', localStorage.getItem('te_sidebar') === '1'); setPanel('activity', localStorage.getItem('te_activity') === '1'); } catch {}
}
if (!isSmall()) restorePanels();
// On resize across the breakpoint: close overlays when going small, restore saved layout when going big.
matchMedia('(max-width: 1100px)').addEventListener('change', e => {
  if (e.matches) { app.classList.remove('sidebar-open', 'activity-open'); $('#menuBtn').classList.remove('on'); $('#activityBtn').classList.remove('on'); }
  else restorePanels();
});
// ---------- accounts ----------
function setUser(u) {
  currentUser = u;
  $('#signinBtn').hidden = !!u;
  $('#userMenu').hidden = !u;
  if (u) {
    $('#uName').textContent = u.name.split(' ')[0];
    $('#uAvatar').textContent = u.name.trim()[0].toUpperCase();
    $('#uInfo').innerHTML = `<b>${esc(u.name)}</b><span>${esc(u.email || u.phone)}${u.company ? ' · ' + esc(u.company) : ''}</span>`;
  }
}
function openAuth(tab = 'login', reason) {
  $('#authReason').textContent = reason || 'One account for TradeEthiopia, TESBINN and Enisra.';
  $('#authError').textContent = '';
  switchTab(tab);
  $('#authModal').hidden = false;
  setTimeout(() => $(tab === 'login' ? '#loginForm input' : '#registerForm input').focus(), 50);
}
function closeAuth() { $('#authModal').hidden = true; }
function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
  $('#loginForm').hidden = tab !== 'login';
  $('#registerForm').hidden = tab !== 'register';
  $('#authTitle').textContent = tab === 'login' ? 'Sign in to TradeEthiopia' : 'Create your TradeEthiopia account';
}
async function authSubmit(e, url) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true; $('#authError').textContent = '';
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
    const data = await res.json();
    if (!res.ok) { $('#authError').textContent = data.error || 'Something went wrong.'; return; }
    token = data.token; try { localStorage.setItem('te_token', token); } catch {}
    setUser(data.user); closeAuth(); e.target.reset();
    if (continueAfterLogin) { continueAfterLogin = false; send("I've signed in. Please continue with my request."); }
  } catch { $('#authError').textContent = 'Could not reach the server.'; }
  finally { btn.disabled = false; }
}
$('#loginForm').addEventListener('submit', e => authSubmit(e, '/api/auth/login'));
$('#registerForm').addEventListener('submit', e => authSubmit(e, '/api/auth/register'));
document.querySelectorAll('.tab').forEach(t => t.onclick = () => switchTab(t.dataset.tab));
$('#signinBtn').onclick = () => openAuth('login');
$('#authClose').onclick = closeAuth;
$('#authModal').addEventListener('click', e => { if (e.target.id === 'authModal') closeAuth(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAuth(); });
$('#userChip').onclick = () => { $('#uDrop').hidden = !$('#uDrop').hidden; };
document.addEventListener('click', e => { if (!e.target.closest('.user-menu')) $('#uDrop').hidden = true; });
$('#myRequestsBtn').onclick = () => { $('#uDrop').hidden = true; send('Show my requests and their status'); };
$('#logoutBtn').onclick = async () => {
  try { await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }); } catch {}
  token = null; try { localStorage.removeItem('te_token'); } catch {}
  setUser(null); $('#uDrop').hidden = true;
};
if (token) fetch('/api/auth/me', { headers: { Authorization: 'Bearer ' + token } })
  .then(r => r.ok ? r.json() : null).then(d => { if (d?.user) setUser(d.user); else { token = null; try { localStorage.removeItem('te_token'); } catch {} } }).catch(() => {});

// ---------- sidebar links ----------
fetch('/api/links').then(r => r.json()).then(list => {
  $('#siteLinks').innerHTML = list.map(p => `<a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(p.name)}<span>↗</span></a>`).join('');
  const main = list.filter(p => ['tradeethiopia', 'tesbinn', 'enisra'].includes(p.key));
  $('#socialRow').innerHTML = main.flatMap(p => Object.entries(p.social).map(([k, url]) =>
    `<a href="${esc(url)}" target="_blank" rel="noopener" title="${esc(p.name)} on ${esc(SOCIAL[k]?.[1] || k)}"><span class="si ${k}">${SOCIAL[k]?.[0] || '•'}</span></a>`)).join('');
}).catch(() => {});

updateStats();
