// Rezervačný kalendár DigiStart (vlastný, dáta vo Firebase Firestore)
import { firebaseConfig, notifyKey, SDK } from './booking-config.js';

const root = document.getElementById('booking');
const calEl = root.querySelector('.bk-cal');
const sideEl = root.querySelector('.bk-side');
const emptyNote = document.getElementById('bk-empty');

const MONTHS = ['január','február','marec','apríl','máj','jún','júl','august','september','október','november','december'];
const DAYS = ['Po','Ut','St','Št','Pi','So','Ne'];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = s => parse(s).toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const seats = n => n === 1 ? '1 miesto' : (n >= 2 && n <= 4 ? `${n} miesta` : `${n} miest`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const free = t => Math.max(0, (t.kapacita || 0) - (t.obsadene || 0));

const today = new Date(); today.setHours(0, 0, 0, 0);
let terms = [];
let month = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedDay = null;
let fb = null;

function byDay() {
  const map = {};
  for (const t of terms) (map[t.datum] ||= []).push(t);
  return map;
}

function renderCal() {
  const map = byDay();
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const atStart = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span class="bk-day bk-pad" aria-hidden="true"></span>';
  for (let d = 1; d <= daysIn; d++) {
    const key = iso(new Date(month.getFullYear(), month.getMonth(), d));
    const list = map[key];
    const isToday = key === iso(today);
    if (list) {
      const open = list.filter(t => free(t) > 0).length;
      const cls = open ? 'has-free' : 'is-full';
      const label = `${longDate(key)}: ${open ? (open === 1 ? '1 termín s voľnými miestami' : `${open} termíny s voľnými miestami`) : 'obsadené'}`;
      cells += `<button type="button" class="bk-day ${cls}${key === selectedDay ? ' is-sel' : ''}" data-day="${key}" aria-label="${label}" aria-pressed="${key === selectedDay}">${d}</button>`;
    } else {
      cells += `<span class="bk-day${isToday ? ' is-today' : ''}">${d}</span>`;
    }
  }
  calEl.innerHTML = `
    <div class="bk-cal-head">
      <button type="button" class="bk-nav" data-m="-1" aria-label="Predchádzajúci mesiac" ${atStart ? 'disabled' : ''}>‹</button>
      <h2 class="bk-month" aria-live="polite">${MONTHS[month.getMonth()]} ${month.getFullYear()}</h2>
      <button type="button" class="bk-nav" data-m="1" aria-label="Nasledujúci mesiac">›</button>
    </div>
    <div class="bk-grid">${DAYS.map(d => `<span class="bk-dow" aria-hidden="true">${d}</span>`).join('')}${cells}</div>
    <ul class="bk-legend">
      <li><span class="sw sw-free"></span>voľné miesta</li>
      <li><span class="sw sw-full"></span>obsadené</li>
    </ul>`;
}

function termCard(t) {
  const f = free(t);
  return `<li class="bk-term${f ? '' : ' is-full'}">
    <div>
      <h3>${esc(t.nazov)}</h3>
      <p class="bk-when">${esc(longDate(t.datum))}, ${esc(t.cas)}${t.trvanie ? ` · ${esc(t.trvanie)}` : ''}</p>
      <p class="bk-where">${esc(t.miesto)}${t.cena ? ` · ${esc(t.cena)}` : ''}</p>
      ${t.poznamka ? `<p class="bk-note">${esc(t.poznamka)}</p>` : ''}
    </div>
    <div class="bk-act">
      <span class="bk-seats">${f ? `Voľné: <b>${seats(f)}</b>` : '<b>Obsadené</b>'}</span>
      ${f ? `<button type="button" class="btn btn-primary btn-small" data-book="${t.id}">Rezervovať</button>` : ''}
    </div>
  </li>`;
}

// Žltá poznámka „Nevidíte voľný termín?“: keď nie sú termíny, stojí vedľa kalendára, inak pod ním
const noteHome = emptyNote.parentNode;
const noteNext = emptyNote.nextSibling;
function placeNote(inSide) {
  if (inSide) { sideEl.appendChild(emptyNote); emptyNote.classList.add('in-side'); }
  else if (emptyNote.parentNode !== noteHome) { noteHome.insertBefore(emptyNote, noteNext); emptyNote.classList.remove('in-side'); }
}

function renderSide() {
  placeNote(false);
  emptyNote.classList.toggle('is-strong', !terms.some(t => free(t) > 0));
  if (selectedDay) {
    const list = terms.filter(t => t.datum === selectedDay);
    sideEl.innerHTML = `<h2 class="bk-side-title" tabindex="-1">${esc(longDate(selectedDay))}</h2>
      <ul class="bk-terms">${list.map(termCard).join('')}</ul>
      <button type="button" class="bk-link" data-all>Zobraziť všetky najbližšie termíny</button>`;
    return;
  }
  const upcoming = terms.slice(0, 8);
  if (!upcoming.length) {
    sideEl.innerHTML = '';
    placeNote(true);
    return;
  }
  sideEl.innerHTML = `<h2 class="bk-side-title" tabindex="-1">Najbližšie termíny</h2><ul class="bk-terms">${upcoming.map(termCard).join('')}</ul>`;
}

function renderForm(t) {
  const f = free(t);
  const opts = Array.from({ length: Math.min(3, f) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  sideEl.innerHTML = `
    <button type="button" class="bk-link bk-back" data-back>‹ Späť na termíny</button>
    <div class="bk-summary">
      <h2 class="bk-side-title" tabindex="-1">${esc(t.nazov)}</h2>
      <p class="bk-when">${esc(longDate(t.datum))}, ${esc(t.cas)}</p>
      <p class="bk-where">${esc(t.miesto)} · voľné ${seats(f)}</p>
    </div>
    <form class="bk-form" novalidate>
      <div class="field"><label for="bk-name">Meno a priezvisko</label><input id="bk-name" name="meno" autocomplete="name" required maxlength="90"></div>
      <div class="field-row">
        <div class="field"><label for="bk-phone">Telefón</label><input id="bk-phone" name="telefon" type="tel" autocomplete="tel" required maxlength="25" placeholder="0901 234 567"></div>
        <div class="field"><label for="bk-email">E-mail <span class="opt">(nepovinný)</span></label><input id="bk-email" name="email" type="email" autocomplete="email" maxlength="110"></div>
      </div>
      <div class="field bk-count"><label for="bk-count">Počet osôb</label><select id="bk-count" name="pocet">${opts}</select></div>
      <div class="field"><label for="bk-msg">Poznámka <span class="opt">(nepovinná)</span></label><textarea id="bk-msg" name="poznamka" maxlength="900" rows="3" placeholder="Napríklad: prídem s vlastným tabletom."></textarea></div>
      <label class="bk-consent"><input type="checkbox" name="suhlas" required> Súhlasím so spracovaním údajov na účel rezervácie. Viac v časti <a href="ochrana-udajov.html">Ochrana osobných údajov</a>.</label>
      <input type="text" name="web" class="bk-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="btn btn-primary">Odoslať rezerváciu</button>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>`;
  const form = sideEl.querySelector('form');
  form.addEventListener('submit', e => submit(e, t, form));
  sideEl.querySelector('#bk-name').focus();
}

function demoTerms() {
  const at = n => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
  return [
    { id: 'd1', nazov: 'Začíname s umelou inteligenciou', datum: at(5), cas: '10:00', trvanie: '3 hodiny', miesto: 'Centrum Usmejsa, Piešťany', kapacita: 10, obsadene: 6, cena: '35 €', aktivny: true },
    { id: 'd2', nazov: 'Mobil a tablet bez stresu + bezpečný internet', datum: at(9), cas: '9:30', trvanie: '3 hodiny', miesto: 'KC Dražovce, Nitra', kapacita: 8, obsadene: 8, aktivny: true },
    { id: 'd3', nazov: 'Ako sa nenechať oklamať', datum: at(9), cas: '14:00', trvanie: '2,5 hodiny', miesto: 'Centrum Usmejsa, Piešťany', kapacita: 11, obsadene: 3, cena: 'zdarma', aktivny: true },
  ].sort((a, b) => (a.datum + a.cas.padStart(5, '0')).localeCompare(b.datum + b.cas.padStart(5, '0')));
}

async function submit(e, t, form) {
  e.preventDefault();
  const status = form.querySelector('.form-status');
  const btn = form.querySelector('button[type=submit]');
  const say = (kind, text) => { status.className = `form-status show ${kind}`; status.textContent = text; };
  if (form.web.value) return;
  if (!form.reportValidity()) return;
  const data = {
    terminId: t.id,
    nazov: t.nazov,
    datum: t.datum,
    meno: form.meno.value.trim(),
    telefon: form.telefon.value.trim(),
    email: form.email.value.trim(),
    pocet: Number(form.pocet.value),
    poznamka: form.poznamka.value.trim(),
  };
  if (data.meno.length < 2 || data.telefon.replace(/\D/g, '').length < 6) {
    say('error', 'Skontrolujte, prosím, meno a telefónne číslo.');
    return;
  }
  btn.disabled = true;
  say('sending', 'Odosielam rezerváciu…');
  if (!fb) { say('success', 'Ukážka: rezervácia by sa teraz uložila.'); return; }
  const { doc, collection, runTransaction, serverTimestamp } = fb.fs;
  try {
    await runTransaction(fb.db, async tx => {
      const ref = doc(fb.db, 'terminy', t.id);
      const snap = await tx.get(ref);
      const cur = snap.data();
      if (!snap.exists() || !cur.aktivny) throw new Error('gone');
      if ((cur.kapacita - (cur.obsadene || 0)) < data.pocet) throw new Error('full');
      const bRef = doc(collection(fb.db, 'rezervacie'));
      tx.set(bRef, { ...data, vytvorene: serverTimestamp() });
      tx.update(ref, { obsadene: (cur.obsadene || 0) + data.pocet, lastBooking: bRef.id });
    });
  } catch (err) {
    btn.disabled = false;
    if (err.message === 'full') say('error', 'Kým ste vypĺňali formulár, miesta sa obsadili. Vyberte iný termín alebo nám zavolajte na 0951 516 615.');
    else if (err.message === 'gone') say('error', 'Tento termín už nie je dostupný. Vyberte, prosím, iný.');
    else say('error', 'Rezerváciu sa nepodarilo uložiť. Skúste to znova alebo nám zavolajte na 0951 516 615.');
    load();
    return;
  }
  notify(data, t);
  sideEl.innerHTML = `<div class="bk-done" tabindex="-1">
    <h2 class="bk-side-title" tabindex="-1">Rezervácia je prijatá</h2>
    <p><strong>${esc(t.nazov)}</strong><br>${esc(longDate(t.datum))}, ${esc(t.cas)}<br>${esc(t.miesto)}</p>
    <p>Rezervovali ste ${seats(data.pocet)} na meno ${esc(data.meno)}. Do dvoch pracovných dní vám zavoláme alebo napíšeme a termín potvrdíme.</p>
    <p>Ak sa nebudete môcť zúčastniť, dajte nám vedieť na <a href="tel:+421951516615">0951 516 615</a>.</p>
    <button type="button" class="bk-link" data-all>Späť na kalendár</button>
  </div>`;
  sideEl.querySelector('.bk-done').focus?.();
  load(true);
}

function notify(d, t) {
  const fd = new FormData();
  fd.append('access_key', notifyKey);
  fd.append('subject', `Nová rezervácia: ${t.nazov}, ${t.datum} ${t.cas}`);
  fd.append('from_name', 'Rezervácie DigiStart');
  fd.append('name', d.meno);
  if (d.email) fd.append('email', d.email);
  fd.append('message', `Termín: ${t.nazov}\nDátum: ${longDate(t.datum)}, ${t.cas}\nMiesto: ${t.miesto}\nPočet osôb: ${d.pocet}\nTelefón: ${d.telefon}\nE-mail: ${d.email || '-'}\nPoznámka: ${d.poznamka || '-'}`);
  fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { Accept: 'application/json' }, body: fd }).catch(() => {});
}

async function load(keepSide) {
  const { collection, query, where, orderBy, getDocs } = fb.fs;
  const q = query(collection(fb.db, 'terminy'), where('datum', '>=', iso(today)), orderBy('datum'));
  const snap = await getDocs(q);
  terms = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(t => t.aktivny)
    .sort((a, b) => (a.datum + a.cas.padStart(5, '0')).localeCompare(b.datum + b.cas.padStart(5, '0')));
  renderCal();
  if (!keepSide) renderSide();
  else emptyNote.classList.toggle('is-strong', !terms.some(t => free(t) > 0));
}

root.addEventListener('click', e => {
  const m = e.target.closest('[data-m]');
  if (m) { month = new Date(month.getFullYear(), month.getMonth() + Number(m.dataset.m), 1); renderCal(); return; }
  const day = e.target.closest('[data-day]');
  if (day) { selectedDay = day.dataset.day === selectedDay ? null : day.dataset.day; renderCal(); renderSide(); sideEl.querySelector('.bk-side-title')?.focus(); return; }
  const book = e.target.closest('[data-book]');
  if (book) { const t = terms.find(x => x.id === book.dataset.book); if (t) renderForm(t); return; }
  if (e.target.closest('[data-all]')) { selectedDay = null; renderCal(); renderSide(); return; }
  if (e.target.closest('[data-back]')) { renderSide(); }
});

async function init() {
  renderCal();
  if (!firebaseConfig) {
    // ukážkové termíny len na lokálnom počítači (localhost/?demo), na webe sa nikdy nezobrazia
    terms = (location.hostname === 'localhost' && location.search.includes('demo')) ? demoTerms() : [];
    if (terms.length) { const d = parse(terms[0].datum); month = new Date(d.getFullYear(), d.getMonth(), 1); renderCal(); }
    renderSide();
    return;
  }
  sideEl.innerHTML = '<p class="bk-loading">Načítavam termíny…</p>';
  try {
    const [{ initializeApp }, fs] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    const app = initializeApp(firebaseConfig);
    fb = { fs, db: fs.getFirestore(app) };
    await load();
    const firstOpen = terms.find(t => free(t) > 0) || terms[0];
    if (firstOpen) { const d = parse(firstOpen.datum); month = new Date(d.getFullYear(), d.getMonth(), 1); renderCal(); }
  } catch (err) {
    console.error(err);
    sideEl.innerHTML = `<div class="bk-empty-box"><p><strong>Kalendár sa teraz nepodarilo načítať.</strong></p>
      <p>Termín vám radi zapíšeme telefonicky: <a href="tel:+421951516615">0951 516 615</a>.</p></div>`;
  }
}

init();
