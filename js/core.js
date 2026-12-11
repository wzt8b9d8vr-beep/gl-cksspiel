'use strict';
/* =========================================================
   Kern: Helfer, Spielgeld-Wallet, Wett-Bausteine, Karten, Würfel
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const round2 = n => Math.round(n * 100) / 100;
function fmt(n) {
  n = round2(n);
  return n.toLocaleString('de-DE', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}
function short(n) {
  if (n >= 1e9) return (n / 1e9) + 'B';
  if (n >= 1e6) return (n / 1e6) + 'M';
  if (n >= 1e3) return (n / 1e3) + 'K';
  return String(n);
}
const coin = n => '🪙 ' + fmt(n);
const rand = n => Math.floor(Math.random() * n);
const randInt = (a, b) => a + rand(b - a + 1);
const pick = a => a[rand(a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function weighted(items, key = 'w') {
  const total = items.reduce((s, it) => s + it[key], 0);
  let x = Math.random() * total;
  for (const it of items) { x -= it[key]; if (x < 0) return it; }
  return items[items.length - 1];
}
function comb(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

function toast(text, ms = 2600) {
  const el = h(`<div class="toast"></div>`); el.textContent = text;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/* ---------------- Wallet (Spielgeld) ---------------- */
const Wallet = {
  KEY: 'spielgeld-casino-v1',
  state: null,
  defaults() { return { balance: 1000, wagered: 0, won: 0, deposited: 1000, bets: 0, biggestWin: 0 }; },
  load() {
    try { this.state = Object.assign(this.defaults(), JSON.parse(localStorage.getItem(this.KEY)) || {}); }
    catch { this.state = this.defaults(); }
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.state)); } catch {} },
  get balance() { return this.state.balance; },
  /** Einsatz abziehen. Gibt false zurück, wenn ungültig oder zu wenig Guthaben. */
  take(amount) {
    amount = round2(+amount);
    if (!(amount > 0) || !isFinite(amount)) { toast('Bitte einen gültigen Einsatz eingeben.'); return false; }
    if (amount > this.state.balance + 1e-9) {
      toast('Nicht genug Spielgeld – hol dir in der Bank kostenlos Nachschub!');
      Bank.open();
      return false;
    }
    this.state.balance = round2(this.state.balance - amount);
    this.state.wagered = round2(this.state.wagered + amount);
    this.state.bets++;
    this.save(); this.render(-1);
    return true;
  },
  /** Gewinn/Rückzahlung gutschreiben (inkl. zurückgegebenem Einsatz). */
  give(amount) {
    amount = round2(+amount);
    if (!(amount > 0)) return;
    this.state.balance = round2(this.state.balance + amount);
    this.state.won = round2(this.state.won + amount);
    if (amount > this.state.biggestWin) this.state.biggestWin = amount;
    this.save(); this.render(1);
  },
  /** Einsatz ohne Gewinnwertung zurückgeben (z. B. Wette entfernt). */
  refund(amount) {
    amount = round2(+amount);
    if (!(amount > 0)) return;
    this.state.balance = round2(this.state.balance + amount);
    this.state.wagered = round2(this.state.wagered - amount);
    this.save(); this.render(0);
  },
  deposit(amount) {
    amount = round2(+amount);
    if (!(amount > 0) || !isFinite(amount)) { toast('Bitte einen gültigen Betrag eingeben.'); return; }
    this.state.balance = round2(this.state.balance + amount);
    this.state.deposited = round2(this.state.deposited + amount);
    this.save(); this.render(1);
    toast(`${coin(amount)} gutgeschrieben!`);
  },
  setTo(amount) {
    amount = round2(+amount);
    if (!(amount >= 0) || !isFinite(amount)) { toast('Bitte einen gültigen Betrag eingeben.'); return; }
    const diff = amount - this.state.balance;
    if (diff > 0) this.state.deposited = round2(this.state.deposited + diff);
    this.state.balance = amount;
    this.save(); this.render(0);
  },
  reset() { this.state = this.defaults(); this.save(); this.render(0); },
  render(dir) {
    const el = $('#balance-val'); if (el) el.textContent = fmt(this.state.balance);
    const box = $('#balance');
    if (box && dir) {
      box.classList.remove('up', 'down'); void box.offsetWidth;
      box.classList.add(dir > 0 ? 'up' : 'down');
      clearTimeout(this._t); this._t = setTimeout(() => box.classList.remove('up', 'down'), 500);
    }
    Bank.renderInfo();
  }
};

/* ---------------- Bank-Menü ---------------- */
const Bank = {
  init() {
    $('#open-bank').onclick = () => this.open();
    $('#balance').onclick = () => this.open();
    $('#close-bank').onclick = () => this.close();
    $('#bank').addEventListener('click', e => { if (e.target.id === 'bank') this.close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); });
    $$('[data-add]').forEach(b => b.onclick = () => Wallet.deposit(+b.dataset.add));
    $('#bank-form').onsubmit = e => {
      e.preventDefault();
      const v = +$('#bank-amount').value;
      Wallet.deposit(v); $('#bank-amount').value = '';
    };
    $('#bank-double').onclick = () => {
      if (Wallet.balance <= 0) return Wallet.deposit(1000);
      Wallet.deposit(Wallet.balance);
    };
    $('#bank-set').onclick = () => {
      const v = $('#bank-amount').value;
      if (v === '') return toast('Gib oben einen Betrag ein.');
      Wallet.setTo(+v); $('#bank-amount').value = ''; toast('Kontostand gesetzt.');
    };
    $('#bank-reset').onclick = () => {
      if (confirm('Kontostand und Statistik wirklich auf Anfang (1.000) zurücksetzen?')) { Wallet.reset(); toast('Zurückgesetzt.'); }
    };
  },
  open() { $('#bank').hidden = false; this.renderInfo(); setTimeout(() => $('#bank-amount').focus(), 50); },
  close() { $('#bank').hidden = true; },
  renderInfo() {
    const s = Wallet.state; if (!s || !$('#bank-balance')) return;
    $('#bank-balance').textContent = coin(s.balance);
    const net = s.won - s.wagered;
    $('#bank-stats').innerHTML = `
      <span>Erhaltenes Spielgeld</span><span>${fmt(s.deposited)}</span>
      <span>Anzahl Einsätze</span><span>${s.bets.toLocaleString('de-DE')}</span>
      <span>Gesamt gesetzt</span><span>${fmt(s.wagered)}</span>
      <span>Gesamt ausgezahlt</span><span>${fmt(s.won)}</span>
      <span>Netto-Ergebnis</span><span style="color:${net >= 0 ? 'var(--green)' : '#ff7b81'}">${net >= 0 ? '+' : ''}${fmt(net)}</span>
      <span>Größte Auszahlung</span><span>${fmt(s.biggestWin)}</span>`;
  }
};

/* ---------------- Ergebnis-Nachricht ---------------- */
function setMsg(el, text, type = '') { el.className = 'msg ' + type; el.innerHTML = text; }
/** Zeigt Ergebnis an: payout = Rückzahlung inkl. Einsatz, stake = Einsatz gesamt */
function showResult(el, payout, stake, extra = '') {
  payout = round2(payout); stake = round2(stake);
  const pre = extra ? extra + ' – ' : '';
  if (payout > stake) setMsg(el, `${pre}Gewonnen! +${fmt(payout - stake)} (Auszahlung ${fmt(payout)})`, 'win');
  else if (payout === stake && stake > 0) setMsg(el, `${pre}Unentschieden – Einsatz zurück.`, 'push');
  else if (payout > 0) setMsg(el, `${pre}Teilweise zurück: ${fmt(payout)} von ${fmt(stake)}`, 'lose');
  else setMsg(el, `${pre}Leider verloren (−${fmt(stake)}).`, 'lose');
}

/* ---------------- Einsatz-Box ---------------- */
function betBox(def = 10, label = 'Einsatz') {
  const el = h(`<div class="bet"><span class="label">${label}</span>
    <div class="bet-row">
      <button type="button" data-a="half" title="Halbieren">½</button>
      <input type="number" min="0.01" step="any" value="${def}">
      <button type="button" data-a="dbl" title="Verdoppeln">×2</button>
      <button type="button" data-a="max" title="Alles setzen">Max</button>
    </div></div>`);
  const input = $('input', el);
  el.addEventListener('click', e => {
    const a = e.target.dataset.a; if (!a) return;
    let v = +input.value || 0;
    if (a === 'half') v = Math.max(0.01, round2(v / 2));
    if (a === 'dbl') v = round2(v * 2 || 1);
    if (a === 'max') v = Wallet.balance;
    input.value = round2(v);
  });
  return {
    el,
    get value() { return round2(Math.max(0, +input.value || 0)); },
    set value(v) { input.value = v; },
    disable(b) { $$('input,button', el).forEach(x => x.disabled = b); }
  };
}
function field(label, inner) { return h(`<div class="field"><span class="label">${label}</span>${inner}</div>`); }

/* ---------------- Chip-Auswahl & Wett-Tableau ---------------- */
const CHIP_VALUES = [1, 5, 10, 25, 100, 500, 1000, 10000, 100000];
function chipSelector(initial = 10) {
  let value = initial;
  const el = h(`<div class="chips">${CHIP_VALUES.map((v, i) => `<button type="button" class="chip c${i}${v === initial ? ' sel' : ''}" data-v="${v}">${short(v)}</button>`).join('')}</div>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    value = +b.dataset.v; $$('.chip', el).forEach(c => c.classList.toggle('sel', c === b));
  });
  return { el, get value() { return value; } };
}

/**
 * Wett-Tableau: klickbare Felder, auf die Chips gesetzt werden.
 * spots: [{key, label, sub, cls, style}]
 * Einsätze werden beim Setzen direkt vom Spielgeld abgezogen.
 */
function BetBoard({ spots, cols = 'repeat(auto-fit, minmax(110px, 1fr))', boardClass = '', chip = 10 }) {
  const chips = chipSelector(chip);
  const el = h(`<div class="betboard"></div>`);
  const board = h(`<div class="board ${boardClass}" style="grid-template-columns:${cols}"></div>`);
  const bets = {}; let last = {}; let locked = false; let fixed = new Set();
  const btns = {};
  for (const s of spots) {
    const b = h(`<button type="button" class="spot ${s.cls || ''}" style="${s.style || ''}"><span>${s.label}</span>${s.sub ? `<small>${s.sub}</small>` : ''}</button>`);
    b.onclick = () => { if (!fixed.has(s.key)) place(s.key, chips.value); };
    b.oncontextmenu = e => { e.preventDefault(); remove(s.key); };
    btns[s.key] = b; board.appendChild(b);
  }
  const actions = h(`<div class="board-actions">
      <button type="button" class="btn btn-ghost" data-a="clear">Löschen</button>
      <button type="button" class="btn btn-ghost" data-a="repeat">Wiederholen</button>
      <button type="button" class="btn btn-ghost" data-a="double">Verdoppeln</button>
      <span class="board-total">Einsatz: <b>0</b></span></div>`);
  actions.addEventListener('click', e => {
    const a = e.target.dataset.a; if (!a || locked) return;
    if (a === 'clear') clear(true);
    if (a === 'repeat') { if (!Object.keys(last).length) return toast('Noch keine vorherige Wette.'); clear(true); for (const k in last) place(k, last[k]); }
    if (a === 'double') { for (const k in { ...bets }) if (!fixed.has(k)) place(k, bets[k]); }
  });
  el.append(chips.el, board, actions);
  board.style.marginTop = '10px';
  function render() {
    for (const k in btns) {
      let st = $('.stake', btns[k]);
      if (bets[k]) { if (!st) { st = h('<span class="stake"></span>'); btns[k].appendChild(st); } st.textContent = bets[k].toLocaleString('de-DE', { notation: 'compact', maximumFractionDigits: 1 }); }
      else if (st) st.remove();
    }
    $('.board-total b', actions).textContent = fmt(total());
  }
  function place(key, amt) {
    if (locked || fixed.has(key)) return;
    if (!Wallet.take(amt)) return;
    bets[key] = round2((bets[key] || 0) + amt); render();
  }
  function remove(key) { if (locked || !bets[key] || fixed.has(key)) return; Wallet.refund(bets[key]); delete bets[key]; render(); }
  function clear(refund) { for (const k in bets) { if (fixed.has(k)) continue; if (refund) Wallet.refund(bets[k]); delete bets[k]; } render(); }
  function total() { return round2(Object.values(bets).reduce((a, b) => a + b, 0)); }
  return {
    el, bets, total, btns,
    lock(b) { locked = b; $$('button', el).forEach(x => x.disabled = b); if (!b) for (const k of fixed) btns[k].disabled = true; },
    highlight(keys) { for (const k in btns) btns[k].classList.toggle('hit', keys.includes(k)); },
    /** Felder sperren, deren Einsätze liegen bleiben müssen (z. B. Craps-Point) */
    fix(keys) { fixed = new Set(keys); for (const k in btns) btns[k].disabled = locked || fixed.has(k); },
    /** fn(key) → Rückzahlungs-Faktor (0 = verloren, 1 = Einsatz zurück, 2 = 1:1 …, null = Wette bleibt liegen). Gibt {stake, payout} zurück. */
    settle(fn) {
      let stake = 0, payout = 0; const snap = { ...bets };
      for (const k in bets) {
        const m = fn(k); if (m === null || m === undefined) continue;
        stake += bets[k]; payout += bets[k] * m; delete bets[k];
      }
      payout = round2(payout);
      if (payout > 0) Wallet.give(payout);
      last = snap; render();
      return { stake: round2(stake), payout };
    }
  };
}

/* ---------------- Karten ---------------- */
const SUITS = ['♠', '♥', '♦', '♣'];
const RANK_NAMES = { 11: 'B', 12: 'D', 13: 'K', 14: 'A' };
const rName = r => RANK_NAMES[r] || String(r);
function newDeck(decks = 1, filter) {
  const d = [];
  for (let k = 0; k < decks; k++) for (const s of SUITS) for (let r = 2; r <= 14; r++) if (!filter || filter(r, s)) d.push({ r, s });
  return shuffle(d);
}
function cardHTML(c, opts = {}) {
  if (!c || opts.hidden) return `<div class="card back ${opts.cls || ''}"></div>`;
  if (c.joker) return `<div class="card joker ${opts.cls || ''}"><span class="cs">🃏</span></div>`;
  const red = c.s === '♥' || c.s === '♦';
  return `<div class="card ${red ? 'red' : ''} ${opts.cls || ''}"><span class="cr">${rName(c.r)}<br>${c.s}</span><span class="cs">${c.s}</span><span class="cr2">${rName(c.r)}<br>${c.s}</span></div>`;
}
const cardsHTML = (arr, opts) => arr.map(c => cardHTML(c, opts)).join('');
const cardName = c => rName(c.r) + c.s;

/* ---------------- Würfel ---------------- */
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
function dieHTML(n, cls = '') {
  let cells = '';
  for (let i = 1; i <= 9; i++) cells += PIPS[n].includes(i) ? '<span class="pip"></span>' : '<span></span>';
  return `<div class="die ${cls}">${cells}</div>`;
}
/** Würfelanimation in Container; gibt Endwerte zurück */
async function rollDice(container, values, { cls = '', ms = 900, symbols } = {}) {
  const render = (vals, extra) => container.innerHTML = vals.map(v => symbols ? `<div class="die sym ${cls} ${extra}">${symbols[v - 1]}</div>` : dieHTML(v, cls + ' ' + extra)).join('');
  const steps = Math.round(ms / 90);
  for (let i = 0; i < steps; i++) { render(values.map(() => randInt(1, 6)), 'rolling'); await sleep(90); }
  render(values, '');
  return values;
}

/* ---------------- Rad (Roulette/Glücksrad) ---------------- */
function wheelSVG(segs, { size = 400, textSize = 13, inner = 0 } = {}) {
  const n = segs.length, R = size / 2, cx = R, cy = R, a = 360 / n;
  const pt = (ang, r) => { const t = (ang - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  let out = `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#3b2614"/>`;
  segs.forEach((s, i) => {
    const a0 = i * a, a1 = a0 + a;
    const [x0, y0] = pt(a0, R - 8), [x1, y1] = pt(a1, R - 8);
    out += `<path d="M${cx},${cy} L${x0},${y0} A${R - 8},${R - 8} 0 0 1 ${x1},${y1} Z" fill="${s.color}" stroke="#d9b56a" stroke-width="1"/>`;
    const [tx, ty] = pt(a0 + a / 2, R - 8 - textSize * 1.2);
    out += `<text x="${tx}" y="${ty}" fill="${s.text || '#fff'}" font-size="${textSize}" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${a0 + a / 2} ${tx} ${ty})">${s.label}</text>`;
  });
  if (inner) out += `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="#2a1a0c" stroke="#d9b56a" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${inner * .35}" fill="#d9b56a"/>`;
  return out + '</svg>';
}
function makeWheel(segs, opts) {
  const el = h(`<div class="wheel-wrap"><div class="pointer"></div>${wheelSVG(segs, opts)}</div>`);
  const svg = $('svg', el); let rot = 0;
  return {
    el,
    /** dreht zu Segment idx, löst nach Ende auf */
    async spin(idx, ms = 5000) {
      const a = 360 / segs.length;
      const jitter = (Math.random() - .5) * a * .7;
      const target = 360 - (idx * a + a / 2) + jitter;
      const cur = ((rot % 360) + 360) % 360;
      rot += 360 * 5 + ((target - cur + 360) % 360);
      svg.style.transitionDuration = ms + 'ms';
      svg.style.transform = `rotate(${rot}deg)`;
      await sleep(ms + 100);
    }
  };
}

/* ---------------- Spiel-Registry ---------------- */
const Games = { list: [], register(g) { this.list.push(g); } };
