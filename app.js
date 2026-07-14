/* ====== MAIN ====== */
const HF_API = 'https://huggingface.co/api';
let user = null;
let token = '';

/* ====== TOKEN ====== */
function getToken() {
  return token || localStorage.getItem('hf_token') || '';
}

async function connect() {
  const el = document.getElementById('tokenInput');
  const err = document.getElementById('loginError');
  token = el.value.trim();
  if (!token) { err.textContent = 'ادخل التوكن'; err.classList.remove('hidden'); return; }
  err.classList.add('hidden');

  document.getElementById('connectBtn').textContent = 'جاري الاتصال...';

  try {
    const who = await hfFetch('/whoami');
    user = who;
    localStorage.setItem('hf_token', token);
    document.getElementById('loginCard').classList.add('hidden');
    document.getElementById('spacesCard').classList.remove('hidden');
    document.getElementById('userBadge').textContent = '@' + who.name;
    await loadSpaces();
  } catch (e) {
    err.textContent = e.message.includes('401') ? 'Invalid token' : e.message;
    err.classList.remove('hidden');
  } finally {
    document.getElementById('connectBtn').textContent = 'Connect';
  }
}

function disconnect() {
  localStorage.removeItem('hf_token');
  token = '';
  user = null;
  document.getElementById('loginCard').classList.remove('hidden');
  document.getElementById('spacesCard').classList.add('hidden');
}

/* ====== HF API ====== */
async function hfFetch(path, opts = {}) {
  const t = getToken();
  const r = await fetch(HF_API + path, {
    ...opts,
    headers: { 'Authorization': 'Bearer ' + t, ...opts.headers }
  });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 80));
  return r.json();
}

/* ====== SPACES ====== */
async function loadSpaces() {
  try {
    const data = await hfFetch('/spaces?author=' + user.name + '&limit=100');
    renderSpaces(data);
  } catch (e) {
    document.getElementById('spacesError').textContent = e.message;
    document.getElementById('spacesError').classList.remove('hidden');
  }
}

function renderSpaces(spaces) {
  const list = document.getElementById('spaceList');
  document.getElementById('spaceCount').textContent = spaces.length;
  list.innerHTML = spaces.map(s => {
    const fullName = s.id || s.name;
    const status = s.sdk || 'gradio';
    return `<div class="space-card" onclick="openConsole('${fullName}')">
      <div class="space-name">${fullName}</div>
      <div class="space-meta">
        <span class="space-status ${s.runtime?.stage || 'stopped'}">${s.runtime?.stage || 'stopped'}</span>
        <span class="space-sdk">${status}</span>
      </div>
    </div>`;
  }).join('');
}

function openConsole(name) {
  window.location = 'consal.htm?space=' + encodeURIComponent(name);
}

/* ====== CONSOLE ====== */
async function renderConsole(space) {
  const name = space.split('/').pop();
  document.getElementById('consoleTitle').textContent = space;

  const host = space.replace('/', '-') + '.hf.space';
  addLine('connecting to ' + host + '...');

  const t = getToken();
  if (!t) { addLine('error: no token found. go back and login.'); return; }

  addLine('authenticated. fetching server status...');

  document.getElementById('cmdInput').addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const cmd = e.target.value.trim();
      e.target.value = '';
      if (!cmd) return;
      addLine('$ ' + cmd);
      try {
        const res = await gradioApi(host, t, cmd);
        addLine(res || '(no output)');
      } catch (e) {
        addLine('error: ' + e.message);
        addLine('tip: open the Gradio console directly for full control.');
      }
    }
  });

  addLine('ready. type a command or open the Gradio console.');
}

async function gradioApi(host, t, cmd) {
  const url = 'https://' + host + '/api/predict';
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: [cmd] })
  });
  if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
  const d = await r.json();
  return d.data?.[0] || JSON.stringify(d);
}

function addLine(text) {
  const out = document.getElementById('consoleOutput');
  const d = document.createElement('div');
  d.className = 'line';
  if (text.startsWith('error') || text.startsWith('Error'))
    d.className += ' error-line';
  d.textContent = text;
  out.appendChild(d);
  out.scrollTop = out.scrollHeight;
}

function openSpace() {
  const params = new URLSearchParams(window.location.search);
  const space = params.get('space');
  if (space) window.open('https://huggingface.co/spaces/' + space, '_blank');
}

/* ====== AUTO-CONNECT ====== */
if (document.getElementById('tokenInput')) {
  const saved = localStorage.getItem('hf_token');
  if (saved) {
    document.getElementById('tokenInput').value = saved;
    connect();
  }
}
