'use strict';
/* Router + Startseite */
const CATS = ['Alle', 'Karten', 'Poker', 'Roulette', 'Slots', 'Würfel', 'Lotterie', 'Instant', 'Wetten', 'Party'];
let currentCtx = null;
let homeState = { q: '', cat: 'Alle' };

function renderHome(app) {
  app.innerHTML = '';
  const el = h(`<div>
    <section class="hero">
      <h1>Die 50 bekanntesten Glücksspiele</h1>
      <p>Spiele Roulette, Blackjack, Poker, Slots, Lotto, Crash &amp; Co. – ausschließlich mit Spielgeld.
      Geld ausgegangen? Öffne einfach die <a href="#" id="hero-bank">🏦 Bank</a> und hol dir so viel du willst.</p>
      <a class="btn btn-gold" href="#busfahren" style="display:inline-block;margin-top:14px">🚌 Party-Modus: Busfahren &amp; digitales Kartendeck</a>
    </section>
    <div class="filters">
      <input type="search" placeholder="Spiel suchen …" value="${homeState.q}">
      ${CATS.map(c => `<button class="btn ${c === homeState.cat ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('')}
    </div>
    <div class="grid"></div>
  </div>`);
  app.appendChild(el);
  $('#hero-bank', el).onclick = e => { e.preventDefault(); Bank.open(); };
  const grid = $('.grid', el), input = $('input', el);
  function draw() {
    const q = homeState.q.toLowerCase();
    grid.innerHTML = '';
    Games.list.forEach((g, i) => {
      if (homeState.cat !== 'Alle' && g.cat !== homeState.cat) return;
      if (q && !(g.name + ' ' + g.desc + ' ' + g.cat).toLowerCase().includes(q)) return;
      grid.appendChild(h(`<a class="tile" href="#${g.id}">
        <span class="rank">${g.party ? '🎉 Party' : '#' + (i + 1)}</span>
        <span class="icon">${g.icon}</span>
        <span class="cat">${g.cat}</span>
        <h3>${g.name}</h3>
        <p>${g.desc}</p></a>`));
    });
    if (!grid.children.length) grid.innerHTML = '<p class="muted">Kein Spiel gefunden.</p>';
  }
  input.oninput = () => { homeState.q = input.value; draw(); };
  $$('[data-cat]', el).forEach(b => b.onclick = () => {
    homeState.cat = b.dataset.cat;
    $$('[data-cat]', el).forEach(x => x.classList.toggle('active', x === b));
    draw();
  });
  draw();
}

function renderGame(app, g) {
  app.innerHTML = '';
  const idx = Games.list.indexOf(g);
  const head = h(`<div class="game-head">
      <a href="#" class="back">← Alle Spiele</a>
      <h2>${g.icon} ${g.name}</h2>
      <p>${g.desc}</p>
      ${g.rules ? `<details class="rules"><summary>Regeln &amp; Auszahlungen</summary><div>${g.rules}</div></details>` : ''}
    </div>`);
  const body = h(`<div class="game-body"></div>`);
  const nav = h(`<div class="row" style="margin-top:22px;justify-content:space-between">
      <a class="btn btn-ghost" href="#${Games.list[(idx - 1 + Games.list.length) % Games.list.length].id}">← Vorheriges Spiel</a>
      <a class="btn btn-ghost" href="#${Games.list[(idx + 1) % Games.list.length].id}">Nächstes Spiel →</a></div>`);
  app.append(head, body, nav);
  const ctx = { alive: true, timers: [], cleanup: [] };
  ctx.interval = (fn, ms) => { const t = setInterval(fn, ms); ctx.timers.push(t); return t; };
  ctx.onLeave = fn => ctx.cleanup.push(fn);
  currentCtx = ctx;
  try { g.render(body, ctx); }
  catch (err) { console.error(err); body.innerHTML = '<p>Fehler beim Laden des Spiels.</p>'; }
}

function route() {
  if (currentCtx) {
    currentCtx.alive = false;
    currentCtx.timers.forEach(clearInterval);
    currentCtx.cleanup.forEach(f => { try { f(); } catch {} });
    currentCtx = null;
  }
  const id = location.hash.slice(1);
  const app = $('#app');
  const g = Games.list.find(x => x.id === id);
  if (g) { renderGame(app, g); document.title = g.name + ' – Spielgeld-Casino'; }
  else { renderHome(app); document.title = 'Spielgeld-Casino – 50 Glücksspiele ohne echten Einsatz'; }
  window.scrollTo(0, 0);
}

Games.list.sort((a, b) => a.rank - b.rank);
Wallet.load();
Bank.init();
Wallet.render(0);
window.addEventListener('hashchange', route);
route();
