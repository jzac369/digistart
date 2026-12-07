// Správa termínov a rezervácií DigiStart
import { firebaseConfig, SDK } from './booking-config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => { const [y, m, d] = s.split('-'); return `${Number(d)}. ${Number(m)}. ${y}`; };
const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

if (!firebaseConfig) {
  $('setup').hidden = false;
} else {
  start();
}

async function start() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  let openTerm = null;

  A.onAuthStateChanged(auth, user => {
    $('login').hidden = !!user;
    $('app').hidden = !user;
    $('logout').hidden = !user;
    if (user) loadTerms();
  });

  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('lg-msg').textContent = 'Prihlasujem…';
    try {
      await A.signInWithEmailAndPassword(auth, $('lg-email').value.trim(), $('lg-pass').value);
      $('lg-msg').textContent = '';
    } catch {
      $('lg-msg').textContent = 'Nesprávny e-mail alebo heslo.';
    }
  });
  $('logout').addEventListener('click', () => A.signOut(auth));
  $('showPast').addEventListener('change', loadTerms);

  $('newTerm').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('nt-msg');
    const data = {
      nazov: $('t-nazov').value.trim(),
      datum: $('t-datum').value,
      cas: $('t-cas').value,
      trvanie: $('t-trvanie').value.trim(),
      miesto: $('t-miesto').value.trim(),
      kapacita: Number($('t-kapacita').value),
      cena: $('t-cena').value.trim(),
      poznamka: $('t-poznamka').value.trim(),
      aktivny: $('t-aktivny').value === '1',
      obsadene: 0,
      lastBooking: '',
    };
    try {
      await F.addDoc(F.collection(db, 'terminy'), data);
      msg.textContent = `Termín ${fmt(data.datum)} bol pridaný.`;
      $('t-datum').value = '';
      loadTerms();
    } catch (err) {
      console.error(err);
      msg.textContent = 'Termín sa nepodarilo uložiť. Máte oprávnenie správcu?';
    }
  });

  async function loadTerms() {
    const base = F.collection(db, 'terminy');
    const q = $('showPast').checked ? F.query(base, F.orderBy('datum')) : F.query(base, F.where('datum', '>=', todayIso), F.orderBy('datum'));
    const snap = await F.getDocs(q);
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.datum + a.cas.padStart(5, '0')).localeCompare(b.datum + b.cas.padStart(5, '0')));
    const tbody = $('termRows');
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="5" class="muted">Žiadne termíny.</td></tr>'; return; }
    tbody.innerHTML = rows.map(t => `
      <tr data-id="${t.id}">
        <td><b>${fmt(t.datum)}</b><br><span class="muted">${esc(t.cas)}</span></td>
        <td>${esc(t.nazov)}<br><span class="muted">${esc(t.miesto)}</span></td>
        <td>${t.obsadene || 0} / ${t.kapacita}</td>
        <td><span class="pill${t.aktivny ? '' : ' off'}">${t.aktivny ? 'zverejnený' : 'skrytý'}</span></td>
        <td><div class="row-actions">
          <button class="mini" data-act="list">Rezervácie</button>
          <button class="mini" data-act="toggle">${t.aktivny ? 'Skryť' : 'Zverejniť'}</button>
          <button class="mini danger" data-act="delete">Zmazať</button>
        </div></td>
      </tr>${openTerm === t.id ? '<tr class="bookings"><td colspan="5" data-list="' + t.id + '">Načítavam…</td></tr>' : ''}`).join('');
    tbody._terms = rows;
    if (openTerm) showBookings(openTerm);
  }

  async function showBookings(id) {
    const cell = document.querySelector(`[data-list="${id}"]`);
    if (!cell) return;
    const snap = await F.getDocs(F.query(F.collection(db, 'rezervacie'), F.where('terminId', '==', id)));
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!list.length) { cell.innerHTML = '<span class="muted">Zatiaľ žiadne rezervácie.</span>'; return; }
    cell.innerHTML = `<table><thead><tr><th>Meno</th><th>Kontakt</th><th>Osôb</th><th>Poznámka</th><th></th></tr></thead><tbody>${list.map(b => `
      <tr><td>${esc(b.meno)}<br><span class="muted">${b.vytvorene?.toDate ? b.vytvorene.toDate().toLocaleString('sk-SK') : ''}</span></td>
      <td><a href="tel:${esc(b.telefon)}">${esc(b.telefon)}</a>${b.email ? `<br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a>` : ''}</td>
      <td>${b.pocet}</td><td>${esc(b.poznamka)}</td>
      <td><button class="mini danger" data-cancel="${b.id}" data-term="${id}" data-n="${b.pocet}">Zrušiť</button></td></tr>`).join('')}</tbody></table>`;
  }

  $('termRows').addEventListener('click', async e => {
    const cancel = e.target.closest('[data-cancel]');
    if (cancel) {
      if (!confirm('Zrušiť túto rezerváciu? Miesta sa znova uvoľnia.')) return;
      await F.runTransaction(db, async tx => {
        const tRef = F.doc(db, 'terminy', cancel.dataset.term);
        const t = await tx.get(tRef);
        tx.delete(F.doc(db, 'rezervacie', cancel.dataset.cancel));
        tx.update(tRef, { obsadene: Math.max(0, (t.data().obsadene || 0) - Number(cancel.dataset.n)) });
      });
      loadTerms();
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    const t = $('termRows')._terms.find(x => x.id === id);
    if (btn.dataset.act === 'list') { openTerm = openTerm === id ? null : id; loadTerms(); }
    if (btn.dataset.act === 'toggle') { await F.updateDoc(F.doc(db, 'terminy', id), { aktivny: !t.aktivny }); loadTerms(); }
    if (btn.dataset.act === 'delete') {
      if (t.obsadene > 0) { alert('Termín má rezervácie. Najprv ich zrušte alebo termín len skryte.'); return; }
      if (!confirm(`Natrvalo zmazať termín ${fmt(t.datum)}?`)) return;
      await F.deleteDoc(F.doc(db, 'terminy', id));
      loadTerms();
    }
  });
}
