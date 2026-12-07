// Úprava textov priamo na stránke. Zapne sa adresou stránka.html?upravit
// Zmeny sa uložia ako súbor _edits/*.json do repozitára na GitHube, GitHub Action ich prenesie
// do zdrojových súborov a web zostaví nanovo.
const REPO = 'jzac369/digistart';
const API = 'https://api.github.com/repos/' + REPO;
const TOKEN_KEY = 'ds-gh-token';

const params = new URLSearchParams(location.search);
if (params.get('vetva')) sessionStorage.setItem('ds-edit-branch', params.get('vetva'));
const BRANCH = sessionStorage.getItem('ds-edit-branch') || 'main';

const orig = new Map();
const changed = new Set();
const els = [...document.querySelectorAll('[data-e]')];

/* ---------- vzhľad ---------- */
const css = document.createElement('style');
css.textContent = `
[data-e].ds-ed{outline:1px dashed rgba(29,78,158,.45); outline-offset:3px; cursor:text; border-radius:2px;}
[data-e].ds-ed:hover{outline:2px solid rgba(29,78,158,.7);}
[data-e].ds-ed:focus{outline:2px solid #1D4E9E; background-color:rgba(255,255,255,.55);}
[data-e].ds-changed{background-color:rgba(244,197,66,.35) !important; outline:2px solid #E0A800;}
.ds-bar{position:fixed; left:50%; transform:translateX(-50%); bottom:16px; z-index:400; display:flex; align-items:center; gap:10px; flex-wrap:wrap;
  background:#1F2733; color:#fff; padding:10px 12px 10px 18px; border-radius:12px; box-shadow:0 12px 32px rgba(0,0,0,.35);
  font:400 15px/1.35 'Atkinson Hyperlegible',sans-serif; max-width:calc(100vw - 24px);}
.ds-bar b{color:#F4C542;}
.ds-bar .ds-msg{max-width:34em;}
.ds-bar button{font:700 15px 'Atkinson Hyperlegible',sans-serif; border:0; border-radius:8px; padding:9px 14px; cursor:pointer;}
.ds-bar .ds-pub{background:#D2382D; color:#fff;}
.ds-bar .ds-pub:disabled{background:#5b6270; color:#c9ccd2; cursor:default;}
.ds-bar .ds-sec{background:rgba(255,255,255,.12); color:#fff;}
.call-bar{display:none !important;}
.ds-modal{position:fixed; inset:0; z-index:500; background:rgba(15,20,28,.6); display:flex; align-items:center; justify-content:center; padding:20px;}
.ds-modal > div{background:#fff; color:#1F2733; border-radius:14px; padding:28px; max-width:560px; font:400 16px/1.55 'Atkinson Hyperlegible',sans-serif; box-shadow:0 24px 60px rgba(0,0,0,.35);}
.ds-modal h2{font:700 26px 'Zilla Slab',serif; margin:0 0 10px;}
.ds-modal ol{padding-left:20px; margin:10px 0 16px;}
.ds-modal input{width:100%; font:16px monospace; padding:10px 12px; border:1.5px solid #c8c2b2; border-radius:8px; margin:6px 0 14px;}
.ds-modal .row{display:flex; gap:10px; justify-content:flex-end;}
.ds-modal button{font:700 15px 'Atkinson Hyperlegible',sans-serif; border:0; border-radius:8px; padding:10px 16px; cursor:pointer; background:#eee;}
.ds-modal .ok{background:#2F6D5A; color:#fff;}
`;
document.head.appendChild(css);

/* ---------- upravovanie ---------- */
for (const el of els) {
  orig.set(el, el.innerHTML);
  el.contentEditable = 'plaintext-only';
  if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
  el.spellcheck = true;
  el.classList.add('ds-ed');
}

// rozbalené otázky, zastavené striedanie hodnotení
document.querySelectorAll('details').forEach(d => { d.open = true; });
const qp = document.querySelector('.q-pause');
if (qp && /Zastavi/.test(qp.textContent)) qp.click();

document.addEventListener('click', e => {
  const ed = e.target.closest('[data-e]');
  if (!ed) return;
  if (e.target.closest('a') || e.target.closest('summary')) e.preventDefault();
}, true);

document.addEventListener('keydown', e => {
  const ed = e.target.closest && e.target.closest('[data-e]');
  if (!ed) return;
  if (e.key === 'Enter') { e.preventDefault(); ed.blur(); }
  if (e.key === 'Escape') { ed.innerHTML = orig.get(ed); mark(ed); ed.blur(); }
  if (e.key === ' ' && ed.closest('summary')) { e.preventDefault(); document.execCommand('insertText', false, ' '); }
}, true);

document.addEventListener('paste', e => {
  const ed = e.target.closest && e.target.closest('[data-e]');
  if (!ed) return;
  e.preventDefault();
  const t = (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ');
  document.execCommand('insertText', false, t);
}, true);

document.addEventListener('input', e => {
  const ed = e.target.closest && e.target.closest('[data-e]');
  if (ed) mark(ed);
}, true);

function mark(el) {
  if (el.innerHTML !== orig.get(el)) { changed.add(el); el.classList.add('ds-changed'); }
  else { changed.delete(el); el.classList.remove('ds-changed'); }
  update();
}

window.addEventListener('beforeunload', e => {
  if (changed.size) { e.preventDefault(); e.returnValue = ''; }
});

/* ---------- lišta ---------- */
const bar = document.createElement('div');
bar.className = 'ds-bar';
bar.innerHTML = `<span><b>Režim úprav</b></span><span class="ds-msg">Kliknite do textu a prepíšte ho. Enter úpravu ukončí, Esc ju vráti.</span>
<button class="ds-pub" disabled>Zverejniť zmeny</button><button class="ds-sec ds-undo" hidden>Zahodiť</button>
<button class="ds-sec ds-key" title="Prístupový kľúč GitHub">Kľúč</button><button class="ds-sec ds-end">Ukončiť úpravy</button>`;
document.body.appendChild(bar);
const msg = bar.querySelector('.ds-msg');
const pub = bar.querySelector('.ds-pub');
const undo = bar.querySelector('.ds-undo');

function update() {
  pub.disabled = !changed.size;
  pub.textContent = changed.size ? `Zverejniť zmeny (${changed.size})` : 'Zverejniť zmeny';
  undo.hidden = !changed.size;
}
function say(t) { msg.textContent = t; }

undo.addEventListener('click', () => {
  if (!confirm('Zahodiť všetky neuložené úpravy na tejto stránke?')) return;
  for (const el of [...changed]) { el.innerHTML = orig.get(el); mark(el); }
  say('Úpravy sú zahodené.');
});
bar.querySelector('.ds-end').addEventListener('click', () => {
  if (changed.size && !confirm('Máte neuložené úpravy. Naozaj ukončiť?')) return;
  changed.clear();
  sessionStorage.removeItem('ds-edit');
  sessionStorage.removeItem('ds-edit-branch');
  location.href = location.pathname + location.hash;
});
bar.querySelector('.ds-key').addEventListener('click', () => askToken());
pub.addEventListener('click', publish);

/* ---------- prístupový kľúč ---------- */
function askToken(reason) {
  return new Promise(resolve => {
    const m = document.createElement('div');
    m.className = 'ds-modal';
    const createUrl = 'https://github.com/settings/personal-access-tokens/new?name=DigiStart+editor&description=Úpravy+textov+na+digistart.sk&target_name=jzac369&expires_in=365&contents=write';
    m.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Prístupový kľúč">
      <h2>Prístupový kľúč GitHub</h2>
      ${reason ? `<p style="color:#D2382D"><b>${reason}</b></p>` : ''}
      <p>Zmeny sa ukladajú do vášho repozitára na GitHube. Na tomto zariadení to treba povoliť raz:</p>
      <ol>
        <li>Otvorte <a href="${createUrl}" target="_blank" rel="noopener">vytvorenie kľúča na GitHube</a> (musíte byť prihlásený).</li>
        <li><i>Repository access</i>: <b>Only select repositories</b> → <b>digistart</b>.</li>
        <li><i>Permissions → Contents</i>: <b>Read and write</b>.</li>
        <li>Kliknite <b>Generate token</b>, kľúč skopírujte a vložte sem.</li>
      </ol>
      <label for="ds-token"><b>Kľúč</b> (začína sa github_pat_)</label>
      <input id="ds-token" type="password" autocomplete="off" spellcheck="false" value="">
      <p style="font-size:14px;color:#4A5260;margin-top:-6px">Kľúč zostane uložený len v tomto prehliadači. Na cudzom počítači ho po práci zmažte tlačidlom Zabudnúť.</p>
      <div class="row"><button class="forget">Zabudnúť kľúč</button><button class="cancel">Zrušiť</button><button class="ok">Uložiť kľúč</button></div>
    </div>`;
    document.body.appendChild(m);
    const input = m.querySelector('input');
    input.value = localStorage.getItem(TOKEN_KEY) || '';
    input.focus();
    const close = v => { m.remove(); resolve(v); };
    m.querySelector('.cancel').onclick = () => close(null);
    m.querySelector('.forget').onclick = () => { localStorage.removeItem(TOKEN_KEY); close(null); say('Kľúč je z tohto prehliadača odstránený.'); };
    m.querySelector('.ok').onclick = () => {
      const t = input.value.trim();
      if (!t) return input.focus();
      localStorage.setItem(TOKEN_KEY, t);
      close(t);
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') m.querySelector('.ok').click(); });
  });
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function publish() {
  if (!changed.size) return;
  const empty = [...changed].find(el => !el.textContent.trim());
  if (empty) { empty.focus(); say('Text nemôže zostať úplne prázdny. Napíšte doň aspoň niečo alebo stlačte Esc.'); return; }

  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) token = await askToken();
  if (!token) return;

  pub.disabled = true;
  say('Odosielam…');
  const page = location.pathname.split('/').pop() || 'index.html';
  const list = [...changed];
  const data = {
    page,
    created: new Date().toISOString(),
    edits: list.map(el => ({ e: el.dataset.e, old: orig.get(el), new: el.innerHTML })),
  };
  const name = `_edits/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`;
  try {
    const r = await fetch(`${API}/contents/${name}`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ message: `Úprava textu: ${page}`, content: b64(JSON.stringify(data, null, 1)), branch: BRANCH }),
    });
    if (r.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      update();
      const t = await askToken('Kľúč neplatí alebo mu vypršala platnosť. Vytvorte nový.');
      if (t) publish();
      return;
    }
    if (r.status === 403 || r.status === 404) {
      update();
      say('Kľúč nemá povolené zapisovať do repozitára digistart (Contents: Read and write). Upravte ho tlačidlom Kľúč.');
      return;
    }
    if (!r.ok) throw new Error('GitHub odpovedal ' + r.status);
    for (const el of list) { orig.set(el, el.innerHTML); el.classList.remove('ds-changed'); changed.delete(el); }
    update();
    say('Uložené. Web sa teraz zostavuje nanovo, zmena bude na stránke asi o 2 až 3 minúty (potom stránku obnovte).');
  } catch (err) {
    update();
    say('Nepodarilo sa odoslať: ' + err.message + '. Skontrolujte pripojenie a skúste znova.');
  }
}

say(BRANCH === 'main'
  ? 'Kliknite do textu a prepíšte ho. Enter úpravu ukončí, Esc ju vráti.'
  : `Kliknite do textu a prepíšte ho. (Ukladá sa do vetvy ${BRANCH}.)`);
