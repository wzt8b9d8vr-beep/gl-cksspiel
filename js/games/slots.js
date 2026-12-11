'use strict';
/* =========================== Spielautomaten =========================== */

const SLOT_LINES = {
  3: [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]],
  5: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
      [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1]]
};

/** Bewertet ein Walzenbild. grid[reel][row] = Symbol-Index. Gibt {mult, wins:[{line, n, sym}]} zurück (mult bezogen auf Gesamteinsatz). */
function slotEvaluate(def, grid) {
  const lines = SLOT_LINES[def.reels], wildIdx = def.symbols.findIndex(s => s.wild);
  let mult = 0; const wins = [];
  lines.forEach((ln, li) => {
    const syms = ln.map((row, reel) => grid[reel][row]);
    let base = syms.find(s => s !== wildIdx); if (base === undefined) base = wildIdx;
    let n = 0; while (n < syms.length && (syms[n] === base || syms[n] === wildIdx)) n++;
    const pay = def.symbols[base].pay[n] || 0;
    // reine Wild-Kombination kann mehr wert sein
    let wn = 0; while (wn < syms.length && syms[wn] === wildIdx) wn++;
    const wpay = wildIdx >= 0 ? (def.symbols[wildIdx].pay[wn] || 0) : 0;
    const best = Math.max(pay, wpay);
    if (best > 0) { mult += best / lines.length; wins.push({ line: li, n: wpay > pay ? wn : n }); }
  });
  return { mult, wins };
}
function slotSpinGrid(def) {
  return Array.from({ length: def.reels }, () => Array.from({ length: 3 }, () => def.symbols.indexOf(weighted(def.symbols))));
}

function slotMachine(def) {
  Games.register({
    ...def, cat: 'Slots',
    rules: (def.rules || '') + `<br>${SLOT_LINES[def.reels].length} Gewinnlinien, Gewinne von links nach rechts. Der Einsatz wird gleichmäßig auf alle Linien verteilt; Werte = Vielfaches des Linieneinsatzes.
      <table>${def.symbols.map(s => `<tr><td style="font-size:1.4rem">${s.s}</td><td>${Object.entries(s.pay).map(([k, v]) => `${k}× = ${v}`).join(' · ')}${s.wild ? ' (Wild – ersetzt alle)' : ''}</td></tr>`).join('')}</table>`,
    render(root, ctx) {
      const bet = betBox(def.reels === 5 ? 10 : 5, 'Einsatz pro Dreh');
      const JKEY = 'spielgeld-jackpot-' + def.id;
      let jackpot = def.jackpot ? (+localStorage.getItem(JKEY) || 10000) : 0;
      const ui = h(`<div><div class="slot-machine theme-${def.theme}">
          <div class="slot-title">${def.name}</div>
          ${def.jackpot ? '<div class="jackpot-display" data-j></div>' : ''}
          <div class="reels" style="grid-template-columns:repeat(${def.reels},1fr)">${Array.from({ length: def.reels }, () => `<div class="reel">${'<div class="cell"></div>'.repeat(3)}</div>`).join('')}</div>
          <div class="msg"></div></div>
        <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-spin>🎰 Drehen</button>
          <button class="btn" data-auto>Auto-Spin</button></div></div>`);
      $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
      const msg = $('.msg', ui), reels = $$('.reel', ui), spinBtn = $('[data-spin]', ui), autoBtn = $('[data-auto]', ui);
      const showJ = () => { if (def.jackpot) $('[data-j]', ui).textContent = '💰 JACKPOT: ' + coin(jackpot); };
      let grid = slotSpinGrid(def), spinning = false, auto = false;
      const paint = () => reels.forEach((r, i) => $$('.cell', r).forEach((c, j) => { c.textContent = def.symbols[grid[i][j]].s; c.classList.remove('win'); }));
      paint(); showJ();
      async function spin() {
        if (spinning) return;
        const b = bet.value; if (!Wallet.take(b)) { auto = false; autoBtn.classList.remove('active'); return; }
        spinning = true; spinBtn.disabled = true; bet.disable(true); setMsg(msg, '');
        if (def.jackpot) { jackpot = round2(jackpot + b * 0.02); localStorage.setItem(JKEY, jackpot); showJ(); }
        const target = slotSpinGrid(def);
        const stopped = new Array(def.reels).fill(false);
        reels.forEach(r => r.classList.add('spinning'));
        const iv = setInterval(() => {
          reels.forEach((r, i) => { if (!stopped[i]) $$('.cell', r).forEach(c => { c.textContent = pick(def.symbols).s; c.classList.remove('win'); }); });
        }, 70);
        for (let i = 0; i < def.reels; i++) {
          await sleep(i === 0 ? 550 : 260);
          stopped[i] = true; reels[i].classList.remove('spinning');
          $$('.cell', reels[i]).forEach((c, j) => c.textContent = def.symbols[target[i][j]].s);
        }
        clearInterval(iv); grid = target;
        const res = slotEvaluate(def, grid);
        let payout = b * res.mult, extra = '';
        if (def.jackpot) {
          const jIdx = def.symbols.findIndex(s => s.jackpot);
          if (grid.every(r => r[1] === jIdx)) { payout += jackpot; extra = '💰 JACKPOT! '; jackpot = 10000; localStorage.setItem(JKEY, jackpot); showJ(); }
        }
        const lines = SLOT_LINES[def.reels];
        res.wins.forEach(w => lines[w.line].slice(0, w.n).forEach((row, reel) => $$('.cell', reels[reel])[row].classList.add('win')));
        if (payout > 0) { Wallet.give(payout); setMsg(msg, `${extra}Gewinn: ${coin(payout)}${res.wins.length ? ` (${res.wins.length} Linie${res.wins.length > 1 ? 'n' : ''})` : ''}`, payout >= b ? 'win' : 'push'); }
        else setMsg(msg, 'Kein Gewinn – nochmal!', '');
        spinning = false; spinBtn.disabled = false; bet.disable(false);
        if (auto && ctx.alive) { await sleep(payout > b * 5 ? 1500 : 500); if (auto && ctx.alive) spin(); }
      }
      spinBtn.onclick = spin;
      autoBtn.onclick = () => { auto = !auto; autoBtn.classList.toggle('active', auto); autoBtn.textContent = auto ? 'Auto stoppen' : 'Auto-Spin'; if (auto) spin(); };
      ctx.onLeave(() => { auto = false; });
    }
  });
}

const SLOT_DEFS = [
  { id: 'fruit-slot', rank: 3, name: 'Früchte-Slot', icon: '🍒', theme: 'fruit', reels: 3,
    desc: 'Der klassische Einarmige Bandit mit Kirschen, Melonen und Glocken.',
    symbols: [
      { s: '🍒', w: 9, pay: { 2: 3, 3: 14 } }, { s: '🍋', w: 8, pay: { 3: 21 } }, { s: '🍊', w: 7, pay: { 3: 29 } },
      { s: '🍇', w: 6, pay: { 3: 43 } }, { s: '🍉', w: 4, pay: { 3: 86 } }, { s: '🔔', w: 3, pay: { 3: 140 } },
      { s: '⭐', w: 2, pay: { 3: 360 } }, { s: '7️⃣', w: 1, pay: { 3: 1500 } }] },
  { id: 'lucky-7', rank: 15, name: 'Lucky 7s', icon: '7️⃣', theme: 'seven', reels: 3,
    desc: 'Heiße Siebenen und Wild-Kleeblätter auf drei Walzen.',
    symbols: [
      { s: '🍀', w: 2, wild: true, pay: { 3: 200 } }, { s: '🍒', w: 9, pay: { 3: 4 } }, { s: '🔔', w: 7, pay: { 3: 6 } },
      { s: '🎲', w: 6, pay: { 3: 11 } }, { s: '💎', w: 4, pay: { 3: 20 } }, { s: '7️⃣', w: 2, pay: { 3: 65 } }] },
  { id: 'jackpot-slot', rank: 23, name: 'Mega-Jackpot-Slot', icon: '💰', theme: 'jackpot', reels: 3, jackpot: true,
    desc: 'Mit progressivem Jackpot: Drei Geldsäcke auf der Mittellinie knacken den Topf.',
    rules: 'Progressiver Jackpot: 2 % jedes Einsatzes fließen in den Topf. 3× 💰 auf der Mittellinie gewinnt den gesamten Jackpot (zusätzlich zum Liniengewinn).',
    symbols: [
      { s: '🍒', w: 10, pay: { 2: 1, 3: 9 } }, { s: '🍋', w: 8, pay: { 3: 14 } }, { s: '🔔', w: 6, pay: { 3: 28 } },
      { s: '🍀', w: 5, pay: { 3: 45 } }, { s: '👑', w: 3, pay: { 3: 135 } }, { s: '💰', w: 2, jackpot: true, pay: { 3: 340 } }] },
  { id: 'diamond-slot', rank: 31, name: 'Diamant-Slot', icon: '💎', theme: 'diamond', reels: 5,
    desc: 'Fünf Walzen, zehn Linien und funkelnde Wild-Diamanten.',
    symbols: [
      { s: '💎', w: 3, wild: true, pay: { 3: 25, 4: 130, 5: 1300 } }, { s: '🔷', w: 12, pay: { 3: 3, 4: 8, 5: 25 } },
      { s: '🔶', w: 11, pay: { 3: 3, 4: 10, 5: 30 } }, { s: '💍', w: 8, pay: { 3: 5, 4: 20, 5: 60 } },
      { s: '👑', w: 6, pay: { 3: 8, 4: 40, 5: 130 } }, { s: '💰', w: 4, pay: { 3: 13, 4: 65, 5: 300 } }] },
  { id: 'temple-slot', rank: 45, name: 'Tempel-Slot', icon: '🏺', theme: 'temple', reels: 5,
    desc: 'Ein Abenteuer-Slot mit alten Schätzen auf fünf Walzen.',
    symbols: [
      { s: '🔆', w: 3, wild: true, pay: { 3: 20, 4: 100, 5: 1000 } }, { s: '🪲', w: 12, pay: { 3: 3, 4: 8, 5: 25 } },
      { s: '🦂', w: 11, pay: { 3: 3, 4: 10, 5: 30 } }, { s: '🐍', w: 8, pay: { 3: 5, 4: 20, 5: 65 } },
      { s: '🏺', w: 6, pay: { 3: 8, 4: 40, 5: 130 } }, { s: '🗿', w: 4, pay: { 3: 13, 4: 65, 5: 270 } }] }
];
SLOT_DEFS.forEach(slotMachine);
