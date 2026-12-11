'use strict';
/* =========================== Roulette & Räder =========================== */

const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const numColor = n => (n === 0 || n === 37) ? 'zero' : RED_NUMS.has(n) ? 'red' : 'black';
const numLabel = n => n === 37 ? '00' : String(n);
const COLOR_HEX = { zero: '#138a46', red: '#c8102e', black: '#151515' };

function roulette(def) {
  const { maxN, order, partage } = def;
  const straightPay = maxN === 12 ? 11 : 35;
  Games.register({
    ...def, cat: 'Roulette',
    render(root) {
      const rows = 3, colsN = maxN / 3;
      const spots = [];
      const hasDouble = order.includes(37);
      if (hasDouble) {
        spots.push({ key: 'n:0', label: '0', cls: 'zero', style: 'grid-column:1;grid-row:1/4' });
        spots.push({ key: 'n:37', label: '00', cls: 'zero', style: 'grid-column:1;grid-row:4/7' });
      } else spots.push({ key: 'n:0', label: '0', cls: 'zero', style: 'grid-column:1;grid-row:1/7' });
      for (let n = 1; n <= maxN; n++) {
        const col = Math.ceil(n / 3) + 1, row = (3 - ((n - 1) % 3)) * 2 - 1;
        spots.push({ key: 'n:' + n, label: String(n), cls: numColor(n), style: `grid-column:${col};grid-row:${row}/${row + 2}` });
      }
      for (let r = 0; r < rows; r++) spots.push({ key: 'c' + (3 - r), label: '2:1', style: `grid-column:${colsN + 2};grid-row:${r * 2 + 1}/${r * 2 + 3}` });
      const half = maxN / 2;
      if (maxN === 36) for (let d = 0; d < 3; d++) spots.push({ key: 'd' + (d + 1), label: `${d + 1}. Dutzend`, sub: `${d * 12 + 1}–${d * 12 + 12}`, style: `grid-column:${d * 4 + 2}/${d * 4 + 6};grid-row:7` });
      const outside = [['low', `1–${half}`], ['even', 'Gerade'], ['red', 'Rot'], ['black', 'Schwarz'], ['odd', 'Ungerade'], ['high', `${half + 1}–${maxN}`]];
      outside.forEach(([k, l], i) => {
        const w = colsN / 6;
        const style = Number.isInteger(w) ? `grid-column:${i * w + 2}/${i * w + 2 + w};grid-row:8` : '';
        spots.push({ key: k, label: l, cls: k === 'red' ? 'red' : k === 'black' ? 'black' : '', style });
      });
      const board = BetBoard({ spots, cols: `36px repeat(${colsN}, minmax(24px,1fr)) 36px`, boardClass: 'rl-board' });
      if (maxN === 12) { // Mini: Außenwetten in eigene Zeile
        $$('.spot', board.el).forEach(b => { if (!b.getAttribute('style')) b.style.gridRow = 'auto'; });
        board.el.querySelector('.board').style.gridTemplateColumns = `48px repeat(4, minmax(40px,1fr)) 48px`;
        outside.forEach(([k], i) => { const b = board.btns[k]; b.style.gridColumn = `${(i % 3) * 2 + 1} / span 2`; b.style.gridRow = 7 + Math.floor(i / 3); });
      }
      const segs = order.map(n => ({ label: numLabel(n), color: COLOR_HEX[numColor(n)] }));
      const wheel = makeWheel(segs, { textSize: maxN === 12 ? 22 : 15, inner: 80 });
      const ui = h(`<div>
        <div class="roulette-layout">
          <div class="col" style="align-items:center"><div data-w></div>
            <div class="row" style="margin-top:12px"><span class="label">Ergebnis</span><span class="result-badge" data-r style="background:#333">?</span></div>
            <div class="history" data-h></div></div>
          <div class="table" data-b></div>
        </div>
        <div class="msg"></div>
        <div class="controls"><button class="btn btn-gold btn-big" data-go>Drehen</button></div>
        <p class="center muted" style="font-size:.8rem">Chip wählen, auf Felder klicken (Rechtsklick entfernt einen Einsatz).</p></div>`);
      $('[data-w]', ui).appendChild(wheel.el); $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
      const msg = $('.msg', ui), go = $('[data-go]', ui), hist = [];
      function mult(key, n) {
        const z = n === 0 || n === 37;
        if (key.startsWith('n:')) return +key.slice(2) === n ? straightPay + 1 : 0;
        if (z) return (partage && ['low', 'high', 'red', 'black', 'odd', 'even'].includes(key)) ? 0.5 : 0;
        if (key[0] === 'c' && key.length === 2) return (n - 1) % 3 + 1 === +key[1] ? 3 : 0;
        if (key[0] === 'd') return Math.ceil(n / 12) === +key[1] ? 3 : 0;
        const ok = { low: n <= half, high: n > half, red: RED_NUMS.has(n), black: !RED_NUMS.has(n), odd: n % 2 === 1, even: n % 2 === 0 }[key];
        return ok ? 2 : 0;
      }
      go.onclick = async () => {
        if (!board.total()) return toast('Setze zuerst Chips auf das Tableau.');
        board.lock(true); go.disabled = true; setMsg(msg, 'Rien ne va plus …');
        const idx = rand(order.length), n = order[idx];
        await wheel.spin(idx, 4500);
        if (!document.body.contains(ui)) { board.settle(k => mult(k, n)); return; }
        const badge = $('[data-r]', ui); badge.textContent = numLabel(n); badge.style.background = COLOR_HEX[numColor(n)];
        const hits = Object.keys(board.bets).filter(k => mult(k, n) > 0);
        board.highlight(['n:' + n, ...hits]);
        const r = board.settle(k => mult(k, n));
        showResult(msg, r.payout, r.stake, `${numLabel(n)} ${numColor(n) === 'red' ? 'Rot' : numColor(n) === 'black' ? 'Schwarz' : ''}`.trim());
        hist.unshift(n); $('[data-h]', ui).innerHTML = hist.slice(0, 16).map(x => `<span class="${numColor(x)[0] === 'z' ? 'g' : numColor(x)[0]}">${numLabel(x)}</span>`).join('');
        board.lock(false); go.disabled = false;
        setTimeout(() => board.highlight([]), 2500);
      };
    }
  });
}

const EU_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const US_ORDER = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const ROULETTE_RULES = maxN => maxN === 12
  ? `Zahlen 0–12. Einzelzahl 11:1, Spalte 2:1, Rot/Schwarz, Gerade/Ungerade, 1–6/7–12 jeweils 1:1. Bei 0 verlieren alle Außenwetten.`
  : `Einzelzahl 35:1 · Dutzend & Spalte 2:1 · Rot/Schwarz, Gerade/Ungerade, 1–18/19–36 jeweils 1:1.`;

roulette({ id: 'roulette', rank: 1, name: 'Europäisches Roulette', icon: '🎡', maxN: 36, order: EU_ORDER,
  desc: 'Der Klassiker mit einer Null – setze auf Zahlen, Farben oder Dutzende.', rules: ROULETTE_RULES(36) + ' Eine Null (Hausvorteil 2,7 %).' });
roulette({ id: 'american-roulette', rank: 13, name: 'Amerikanisches Roulette', icon: '🇺🇸', maxN: 36, order: US_ORDER,
  desc: 'Roulette mit 0 und 00 – wie in Las Vegas.', rules: ROULETTE_RULES(36) + ' Zwei Nullfächer (0 und 00).' });
roulette({ id: 'french-roulette', rank: 22, name: 'Französisches Roulette', icon: '🇫🇷', maxN: 36, order: EU_ORDER, partage: true,
  desc: 'Mit „La Partage“: Bei Null bekommst du die Hälfte deiner einfachen Chancen zurück.', rules: ROULETTE_RULES(36) + ' La Partage: Fällt die 0, erhältst du die Hälfte deiner Einsätze auf einfache Chancen zurück.' });
roulette({ id: 'mini-roulette', rank: 42, name: 'Mini-Roulette', icon: '🔴', maxN: 12, order: [0, 5, 12, 3, 10, 1, 8, 7, 2, 9, 4, 11, 6],
  desc: 'Roulette im Kleinformat mit nur 13 Feldern.', rules: ROULETTE_RULES(12) });

/* ---------- Glücksrad (Big Six) ---------- */
Games.register({
  id: 'gluecksrad', rank: 20, name: 'Glücksrad (Big Six)', cat: 'Instant', icon: '☸️',
  desc: 'Das große Geldrad: Auf welchem Wert bleibt der Zeiger stehen?',
  rules: `54 Felder. Auszahlung entspricht dem Feldwert: 1 (24×) 1:1 · 2 (15×) 2:1 · 5 (7×) 5:1 · 10 (4×) 10:1 · 20 (2×) 20:1 · Joker (1×) 40:1 · Stern (1×) 40:1.`,
  render(root) {
    const kinds = { 1: '#e8c547', 2: '#3b7dd8', 5: '#9b59b6', 10: '#27ae60', 20: '#e67e22', J: '#c0392b', S: '#111' };
    const counts = { 1: 24, 2: 15, 5: 7, 10: 4, 20: 2, J: 1, S: 1 };
    const pays = { 1: 1, 2: 2, 5: 5, 10: 10, 20: 20, J: 40, S: 40 };
    const seq = []; // gleichmäßig verteilen
    const pattern = ['1', '2', '1', '5', '1', '2', '1', '10', '1', '2', '1', '5', '1', '2', '1', '20', '1', '2', '1', '5', '1', '2', '1', 'J', '1', '2', '1', '5', '1', '2', '1', '10', '1', '2', '1', '5', '1', '2', '1', '20', '1', '2', '1', '5', '1', '2', '1', '10', '2', '1', '10', '2', 'S', '2'];
    const rem = { ...counts }; for (const k of pattern) if (rem[k] > 0) { seq.push(k); rem[k]--; }
    for (const k in rem) while (rem[k]-- > 0) seq.push(k);
    const label = k => k === 'J' ? '🃏' : k === 'S' ? '⭐' : k;
    const wheel = makeWheel(seq.map(k => ({ label: label(k), color: kinds[k], text: k === '1' ? '#222' : '#fff' })), { textSize: 13, inner: 50 });
    const board = BetBoard({ spots: Object.keys(pays).map(k => ({ key: k, label: label(k), sub: pays[k] + ':1', style: `background:${kinds[k]};color:${k === '1' ? '#222' : '#fff'}` })), cols: 'repeat(auto-fit,minmax(70px,1fr))' });
    const ui = h(`<div><div class="roulette-layout"><div data-w></div><div class="table" data-b></div></div><div class="msg"></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Rad drehen</button></div><div class="history" data-h></div></div>`);
    $('[data-w]', ui).appendChild(wheel.el); $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    const msg = $('.msg', ui), go = $('[data-go]', ui), hist = [];
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true; setMsg(msg, '');
      const idx = rand(seq.length), k = seq[idx];
      await wheel.spin(idx, 5000);
      board.highlight([k]);
      const r = board.settle(x => x === k ? pays[x] + 1 : 0);
      showResult(msg, r.payout, r.stake, `Ergebnis: ${label(k)}`);
      hist.unshift(k); $('[data-h]', ui).innerHTML = hist.slice(0, 16).map(x => `<span style="background:${kinds[x]};color:${x === '1' ? '#222' : '#fff'}">${label(x)}</span>`).join('');
      board.lock(false); go.disabled = false;
    };
  }
});
