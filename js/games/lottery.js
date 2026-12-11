'use strict';
/* =========================== Lotterien =========================== */

function drawNumbers(n, k) { return shuffle(Array.from({ length: n }, (_, i) => i + 1)).slice(0, k); }

/* ---------- Keno ---------- */
Games.register({
  id: 'keno', rank: 11, name: 'Keno', cat: 'Lotterie', icon: '🔢',
  desc: 'Wähle bis zu 10 Zahlen aus 80 – 20 werden gezogen.',
  rules: 'Je mehr Treffer im Verhältnis zu deinen gewählten Zahlen, desto höher der Gewinn (Vielfaches des Einsatzes, siehe Tabelle rechts).',
  render(root) {
    const PAY = {
      1: { 1: 3.5 }, 2: { 2: 12 }, 3: { 2: 1, 3: 40 }, 4: { 2: 1, 3: 6, 4: 90 }, 5: { 3: 2, 4: 20, 5: 400 },
      6: { 3: 1, 4: 6, 5: 80, 6: 1500 }, 7: { 3: 1, 4: 3, 5: 20, 6: 150, 7: 5000 }, 8: { 4: 2, 5: 10, 6: 60, 7: 1000, 8: 15000 },
      9: { 4: 1, 5: 5, 6: 30, 7: 250, 8: 4000, 9: 40000 }, 10: { 0: 2, 5: 3, 6: 20, 7: 120, 8: 1500, 9: 10000, 10: 100000 }
    };
    const bet = betBox(5);
    const ui = h(`<div><div class="row" style="align-items:flex-start;gap:20px">
        <div class="panel" style="flex:1 1 420px"><div class="numgrid" style="grid-template-columns:repeat(10,1fr)" data-g></div></div>
        <div class="panel" style="flex:0 1 260px"><div class="label">Gewinntabelle</div><div data-pt></div></div></div>
      <div class="balls" data-balls style="margin-top:12px"></div><div class="msg"></div>
      <div class="controls"><div data-bet></div><button class="btn" data-a="quick">Quick Pick</button><button class="btn" data-a="clear">Leeren</button>
        <button class="btn btn-gold btn-big" data-a="play">Ziehung starten</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const grid = $('[data-g]', ui), msg = $('.msg', ui);
    let sel = new Set(), busy = false;
    for (let i = 1; i <= 80; i++) grid.appendChild(h(`<button class="num" data-n="${i}">${i}</button>`));
    const paint = (drawn = new Set()) => {
      $$('.num', grid).forEach(b => { const n = +b.dataset.n; b.className = 'num' + (sel.has(n) ? ' sel' : '') + (drawn.has(n) ? ' drawn' : ''); });
      const p = PAY[sel.size];
      $('[data-pt]', ui).innerHTML = sel.size ? `<table class="paytable">${Object.entries(p).reverse().map(([k, v]) => `<tr data-k="${k}"><td>${k} Treffer</td><td>${v}×</td></tr>`).join('')}</table>` : '<p class="muted">Wähle 1–10 Zahlen.</p>';
    };
    grid.onclick = e => {
      const n = +e.target.dataset.n; if (!n || busy) return;
      if (sel.has(n)) sel.delete(n); else if (sel.size < 10) sel.add(n); else toast('Maximal 10 Zahlen.');
      paint();
    };
    $('[data-a="quick"]', ui).onclick = () => { if (busy) return; sel = new Set(drawNumbers(80, sel.size || 6)); paint(); };
    $('[data-a="clear"]', ui).onclick = () => { if (busy) return; sel.clear(); paint(); };
    $('[data-a="play"]', ui).onclick = async () => {
      if (busy) return; if (!sel.size) return toast('Wähle mindestens eine Zahl.');
      const b = bet.value; if (!Wallet.take(b)) return;
      busy = true; setMsg(msg, ''); const balls = $('[data-balls]', ui); balls.innerHTML = '';
      const drawn = new Set(); let hits = 0;
      for (const n of drawNumbers(80, 20)) {
        drawn.add(n); if (sel.has(n)) hits++;
        balls.appendChild(h(`<div class="ball ${sel.has(n) ? 'hit' : ''}">${n}</div>`));
        paint(drawn); await sleep(130);
      }
      const m = PAY[sel.size][hits] || 0;
      $$('[data-pt] tr', ui).forEach(tr => tr.classList.toggle('hit', +tr.dataset.k === hits));
      Wallet.give(b * m); showResult(msg, b * m, b, `${hits} Treffer`);
      busy = false;
    };
    paint();
  }
});

/* ---------- Lotto-Basis ---------- */
function lottoGame(def) {
  Games.register({
    ...def, cat: 'Lotterie',
    render(root) {
      const { main, extra } = def;
      const bet = betBox(def.price, 'Spieleinsatz');
      const ui = h(`<div><div class="row" style="align-items:flex-start;gap:20px">
          <div class="panel" style="flex:1 1 380px">
            <div class="label">${main.k} aus ${main.n}</div><div class="numgrid" style="grid-template-columns:repeat(${main.n > 49 ? 10 : 7},1fr)" data-m></div>
            <div class="label" style="margin-top:12px">${extra.label}: ${extra.k} aus ${extra.n} ${extra.from0 ? '(0–9)' : ''}</div>
            <div class="numgrid" style="grid-template-columns:repeat(${Math.min(extra.n, 12)},1fr)" data-e></div></div>
          <div class="panel" style="flex:0 1 280px"><div class="label">Gewinnklassen (× Einsatz)</div>
            <table class="paytable">${def.classes.map((c, i) => `<tr data-i="${i}"><td>${c[0]}</td><td>${fmt(c[2])}×</td></tr>`).join('')}</table></div></div>
        <div class="table center" style="margin-top:14px;min-height:0"><div class="balls" data-balls></div><div class="msg"></div></div>
        <div class="controls"><div data-bet></div><button class="btn" data-a="quick">Quicktipp</button>
          <button class="btn btn-gold btn-big" data-a="play">Ziehung starten</button></div></div>`);
      $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
      const gm = $('[data-m]', ui), ge = $('[data-e]', ui), msg = $('.msg', ui);
      const off = extra.from0 ? 0 : 1;
      let selM = new Set(), selE = new Set(), busy = false;
      for (let i = 1; i <= main.n; i++) gm.appendChild(h(`<button class="num" data-n="${i}">${i}</button>`));
      for (let i = 0; i < extra.n; i++) ge.appendChild(h(`<button class="num" data-n="${i + off}">${i + off}</button>`));
      const paint = (dM = new Set(), dE = new Set()) => {
        $$('.num', gm).forEach(b => { const n = +b.dataset.n; b.className = 'num' + (selM.has(n) ? ' sel' : '') + (dM.has(n) ? ' drawn' : ''); });
        $$('.num', ge).forEach(b => { const n = +b.dataset.n; b.className = 'num' + (selE.has(n) ? ' sel' : '') + (dE.has(n) ? ' drawn' : ''); });
      };
      const toggle = (set, k, n) => { if (set.has(n)) set.delete(n); else if (set.size < k) set.add(n); else toast(`Maximal ${k} Zahl${k > 1 ? 'en' : ''}.`); };
      gm.onclick = e => { const n = +e.target.dataset.n; if (!n || busy) return; toggle(selM, main.k, n); paint(); };
      ge.onclick = e => { const t = e.target.dataset.n; if (t === undefined || busy) return; if (extra.k === 1) selE.clear(); toggle(selE, extra.k, +t); paint(); };
      $('[data-a="quick"]', ui).onclick = () => {
        if (busy) return;
        selM = new Set(drawNumbers(main.n, main.k));
        selE = new Set(drawNumbers(extra.n, extra.k).map(x => x - 1 + off)); paint();
      };
      $('[data-a="play"]', ui).onclick = async () => {
        if (busy) return;
        if (selM.size !== main.k || selE.size !== extra.k) return toast(`Bitte genau ${main.k} Zahlen und ${extra.k} ${extra.label} wählen (oder Quicktipp).`);
        const b = bet.value; if (!Wallet.take(b)) return;
        busy = true; setMsg(msg, 'Ziehung läuft …'); const balls = $('[data-balls]', ui); balls.innerHTML = '';
        const dM = drawNumbers(main.n, main.k), dE = drawNumbers(extra.n, extra.k).map(x => x - 1 + off);
        const sM = new Set(), sE = new Set();
        for (const n of dM.sort((a, b) => a - b)) { await sleep(450); sM.add(n); balls.appendChild(h(`<div class="ball ${selM.has(n) ? 'hit' : ''}">${n}</div>`)); paint(sM, sE); }
        for (const n of dE) { await sleep(600); sE.add(n); balls.appendChild(h(`<div class="ball extra ${selE.has(n) ? 'hit' : ''}">${n}</div>`)); paint(sM, sE); }
        const hm = dM.filter(n => selM.has(n)).length, he = dE.filter(n => selE.has(n)).length;
        const ci = def.classes.findIndex(c => c[1](hm, he));
        $$('.paytable tr', ui).forEach(tr => tr.classList.toggle('hit', +tr.dataset.i === ci));
        const payout = ci >= 0 ? b * def.classes[ci][2] : 0;
        Wallet.give(payout); showResult(msg, payout, b, `${hm} Richtige + ${he} ${extra.label}`);
        busy = false;
      };
      paint();
    }
  });
}

lottoGame({
  id: 'lotto-6aus49', rank: 4, name: 'Lotto 6 aus 49', icon: '🍀', price: 1.2,
  desc: 'Deutschlands Lotterie-Klassiker mit Superzahl.',
  rules: 'Tippe 6 Zahlen aus 49 und eine Superzahl (0–9). Gewinnklassen von „2 Richtige + Superzahl“ bis „6 Richtige + Superzahl“ (Jackpot: 10 Mio.-facher Einsatz).',
  main: { n: 49, k: 6 }, extra: { n: 10, k: 1, label: 'Superzahl', from0: true },
  classes: [
    ['6 + Superzahl', (m, e) => m === 6 && e, 10000000], ['6 Richtige', (m) => m === 6, 1000000],
    ['5 + Superzahl', (m, e) => m === 5 && e, 10000], ['5 Richtige', m => m === 5, 3000],
    ['4 + Superzahl', (m, e) => m === 4 && e, 150], ['4 Richtige', m => m === 4, 40],
    ['3 + Superzahl', (m, e) => m === 3 && e, 20], ['3 Richtige', m => m === 3, 10],
    ['2 + Superzahl', (m, e) => m === 2 && e, 5]]
});

lottoGame({
  id: 'eurojackpot', rank: 14, name: 'Eurojackpot', icon: '🇪🇺', price: 2,
  desc: '5 aus 50 plus 2 Eurozahlen aus 12 – die große europäische Lotterie.',
  rules: 'Tippe 5 Zahlen aus 50 und 2 Eurozahlen aus 12. 12 Gewinnklassen, Jackpot bei 5 + 2.',
  main: { n: 50, k: 5 }, extra: { n: 12, k: 2, label: 'Eurozahlen' },
  classes: [
    ['5 + 2', (m, e) => m === 5 && e === 2, 10000000], ['5 + 1', (m, e) => m === 5 && e === 1, 500000],
    ['5 + 0', m => m === 5, 50000], ['4 + 2', (m, e) => m === 4 && e === 2, 2000], ['4 + 1', (m, e) => m === 4 && e === 1, 150],
    ['3 + 2', (m, e) => m === 3 && e === 2, 50], ['4 + 0', m => m === 4, 40], ['2 + 2', (m, e) => m === 2 && e === 2, 12],
    ['3 + 1', (m, e) => m === 3 && e === 1, 9], ['3 + 0', m => m === 3, 7], ['1 + 2', (m, e) => m === 1 && e === 2, 5],
    ['2 + 1', (m, e) => m === 2 && e === 1, 4]]
});

/* ---------- Bingo ---------- */
Games.register({
  id: 'bingo', rank: 12, name: 'Bingo', cat: 'Lotterie', icon: '🅱️',
  desc: '75-Kugel-Bingo: Je schneller du eine Reihe vervollständigst, desto mehr gewinnst du.',
  rules: `Kaufe einen Schein (5×5, Mitte frei). Es werden bis zu 45 Kugeln gezogen, bis du eine Reihe, Spalte oder Diagonale voll hast.
    Bingo nach ≤ 10 Kugeln: 200× · ≤ 15: 30× · ≤ 20: 8× · ≤ 25: 3× · ≤ 30: 1,5× · ≤ 35: 1× · später/nie: verloren.`,
  render(root) {
    const TIERS = [[10, 200], [15, 30], [20, 8], [25, 3], [30, 1.5], [35, 1]];
    const bet = betBox(5, 'Preis pro Schein');
    const ui = h(`<div><div class="row" style="align-items:flex-start;gap:24px">
        <div class="table"><div class="bingo-card" data-c></div></div>
        <div class="panel" style="flex:1 1 300px"><div class="label">Gezogene Kugeln: <b data-n>0</b></div><div class="balls" data-balls style="justify-content:flex-start;margin-top:8px"></div></div></div>
      <div class="msg"></div>
      <div class="controls"><div data-bet></div><button class="btn" data-a="new">Neuer Schein</button><button class="btn btn-gold btn-big" data-a="play">Spielen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui); let card, busy = false;
    function newCard() {
      card = []; for (let c = 0; c < 5; c++) { const nums = drawNumbers(15, 5).map(x => x + c * 15); card.push(nums); }
      card[2][2] = 0; paint(new Set());
    }
    function lines(marked) {
      const L = []; const m = (c, r) => card[c][r] === 0 || marked.has(card[c][r]);
      for (let i = 0; i < 5; i++) { L.push([0, 1, 2, 3, 4].map(r => [i, r])); L.push([0, 1, 2, 3, 4].map(c => [c, i])); }
      L.push([0, 1, 2, 3, 4].map(i => [i, i])); L.push([0, 1, 2, 3, 4].map(i => [i, 4 - i]));
      return L.filter(l => l.every(([c, r]) => m(c, r)));
    }
    function paint(marked, win = []) {
      const winSet = new Set(win.flat().map(([c, r]) => c + ',' + r));
      $('[data-c]', ui).innerHTML = 'BINGO'.split('').map(l => `<div class="h">${l}</div>`).join('') +
        [0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => { const n = card[c][r]; return `<div class="c ${n === 0 ? 'free' : ''} ${marked.has(n) ? 'mark' : ''} ${winSet.has(c + ',' + r) ? 'line' : ''}">${n === 0 ? 'FREI' : n}</div>`; }).join('')).join('');
    }
    $('[data-a="new"]', ui).onclick = () => { if (!busy) { newCard(); $('[data-balls]', ui).innerHTML = ''; setMsg(msg, ''); } };
    $('[data-a="play"]', ui).onclick = async () => {
      if (busy) return; const b = bet.value; if (!Wallet.take(b)) return;
      busy = true; setMsg(msg, ''); paint(new Set());
      const balls = $('[data-balls]', ui); balls.innerHTML = '';
      const marked = new Set(), order = drawNumbers(75, 45); let count = 0, won = null;
      for (const n of order) {
        count++; const onCard = card.some(col => col.includes(n)); if (onCard) marked.add(n);
        balls.appendChild(h(`<div class="ball ${onCard ? 'hit' : ''}" style="width:34px;height:34px;font-size:.8rem">${'BINGO'[Math.floor((n - 1) / 15)]}${n}</div>`));
        $('[data-n]', ui).textContent = count;
        const L = lines(marked); paint(marked, L);
        if (L.length) { won = count; break; }
        await sleep(160);
      }
      const tier = won ? TIERS.find(t => won <= t[0]) : null;
      const payout = tier ? b * tier[1] : 0;
      Wallet.give(payout); showResult(msg, payout, b, won ? `BINGO nach ${won} Kugeln` : 'Kein Bingo in 45 Kugeln');
      busy = false;
    };
    newCard();
  }
});

/* ---------- Rubbellos ---------- */
Games.register({
  id: 'rubbellos', rank: 10, name: 'Rubbellos', cat: 'Lotterie', icon: '🎟️',
  desc: 'Freirubbeln und gewinnen: Drei gleiche Symbole = Gewinn.',
  rules: 'Rubble die 9 Felder frei (Maus oder Finger). Findest du drei gleiche Symbole, gewinnst du den angegebenen Betrag (× Lospreis). Bis zu 10.000× möglich.',
  render(root) {
    const SYM = [['🍒', 1], ['🍋', 2], ['🔔', 5], ['🍀', 10], ['⭐', 20], ['💎', 100], ['👑', 1000], ['💰', 10000]];
    const PROB = [[0, 0.708257], [1, 0.15], [2, 0.08], [5, 0.04], [10, 0.015], [20, 0.006], [100, 0.0007], [1000, 0.00004], [10000, 0.000003]];
    const bet = betBox(2, 'Lospreis');
    const ui = h(`<div><div class="scratch"><div class="sgrid"></div><canvas width="300" height="300"></canvas></div><div class="msg"></div>
      <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-a="buy">Los kaufen</button><button class="btn" data-a="reveal" disabled>Alles aufdecken</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const cv = $('canvas', ui), g = cv.getContext('2d'), sg = $('.sgrid', ui), msg = $('.msg', ui), rev = $('[data-a="reveal"]', ui);
    let ticket = null, drawing = false, checkT;
    function cover() {
      g.globalCompositeOperation = 'source-over';
      const grd = g.createLinearGradient(0, 0, 300, 300); grd.addColorStop(0, '#b8b8b8'); grd.addColorStop(.5, '#e6e6e6'); grd.addColorStop(1, '#9a9a9a');
      g.fillStyle = grd; g.fillRect(0, 0, 300, 300);
      g.fillStyle = '#777'; g.font = 'bold 22px system-ui'; g.textAlign = 'center';
      g.fillText(ticket ? 'HIER RUBBELN' : 'LOS KAUFEN', 150, 155);
    }
    function scratch(e) {
      if (!ticket || ticket.done) return;
      const r = cv.getBoundingClientRect(), p = e.touches ? e.touches[0] : e;
      const x = (p.clientX - r.left) * 300 / r.width, y = (p.clientY - r.top) * 300 / r.height;
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.fill();
      clearTimeout(checkT); checkT = setTimeout(check, 150);
    }
    function check() {
      if (!ticket || ticket.done) return;
      const d = g.getImageData(0, 0, 300, 300).data; let clear = 0;
      for (let i = 3; i < d.length; i += 64) if (d[i] === 0) clear++;
      if (clear / (d.length / 64) > 0.6) finish();
    }
    function finish() {
      if (ticket.done) return; ticket.done = true; rev.disabled = true;
      g.clearRect(0, 0, 300, 300);
      if (ticket.prize) { $$('div', sg).forEach((c, i) => c.classList.toggle('win', ticket.grid[i] === ticket.winSym)); }
      Wallet.give(ticket.payout); showResult(msg, ticket.payout, ticket.stake, ticket.prize ? `3× ${ticket.winSym}` : 'Keine drei gleichen');
    }
    cv.addEventListener('pointerdown', e => { drawing = true; scratch(e); });
    cv.addEventListener('pointermove', e => { if (drawing) scratch(e); });
    window.addEventListener('pointerup', () => drawing = false);
    $('[data-a="buy"]', ui).onclick = () => {
      if (ticket && !ticket.done) return toast('Rubble zuerst dein aktuelles Los frei.');
      const b = bet.value; if (!Wallet.take(b)) return;
      const prize = weighted(PROB.map(([m, w]) => ({ m, w }))).m;
      let cells = [];
      const counts = {};
      if (prize) { const s = SYM.find(x => x[1] === prize)[0]; cells.push(s, s, s); counts[s] = 3; }
      while (cells.length < 9) {
        const s = pick(SYM)[0]; if ((counts[s] || 0) >= 2 || (prize && SYM.find(x => x[1] === prize)[0] === s)) continue;
        counts[s] = (counts[s] || 0) + 1; cells.push(s);
      }
      cells = shuffle(cells);
      ticket = { grid: cells, prize, winSym: prize ? SYM.find(x => x[1] === prize)[0] : null, payout: b * prize, stake: b, done: false };
      sg.innerHTML = cells.map(s => `<div>${s}<small>${fmt(SYM.find(x => x[0] === s)[1])}×</small></div>`).join('');
      setMsg(msg, 'Jetzt rubbeln!'); rev.disabled = false; cover();
    };
    rev.onclick = () => ticket && finish();
    cover();
  }
});
