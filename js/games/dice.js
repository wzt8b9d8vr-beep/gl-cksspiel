'use strict';
/* =========================== Würfelspiele =========================== */

/* ---------- Craps ---------- */
Games.register({
  id: 'craps', rank: 7, name: 'Craps', cat: 'Würfel', icon: '🎲',
  desc: 'Das rasante Würfelspiel aus Las Vegas: Pass Line, Don’t Pass und Field.',
  rules: `<b>Pass Line</b> (1:1): Beim Come-Out gewinnen 7/11, 2/3/12 verlieren. Jede andere Zahl wird zum „Point“ – triff ihn erneut vor einer 7.<br>
    <b>Don't Pass</b> (1:1): Umgekehrt; 12 beim Come-Out ist unentschieden.<br>
    <b>Field</b> (Ein-Wurf-Wette): 3, 4, 9, 10, 11 zahlen 1:1, die 2 zahlt 2:1, die 12 zahlt 3:1; 5–8 verlieren.`,
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'pass', label: 'PASS LINE', sub: '1:1', style: 'min-height:64px' },
      { key: 'dp', label: "DON'T PASS", sub: '1:1 (12 = Push)', style: 'min-height:64px;background:rgba(0,0,0,.45)' },
      { key: 'field', label: 'FIELD', sub: '2·3·4·9·10·11·12', style: 'min-height:64px;background:rgba(30,90,180,.45)' }
    ], cols: 'repeat(3,1fr)' });
    const ui = h(`<div><div class="table center"><div class="dice" data-d></div>
      <div style="margin-top:10px;font-size:1.2rem">Point: <b data-p>–</b></div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Würfeln</button></div><div class="history" data-h></div></div>`);
    $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    const msg = $('.msg', ui), go = $('[data-go]', ui), hist = [];
    $('[data-d]', ui).innerHTML = dieHTML(6, 'red') + dieHTML(6, 'red');
    let point = null;
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true;
      const d = [randInt(1, 6), randInt(1, 6)], s = d[0] + d[1];
      await rollDice($('[data-d]', ui), d, { cls: 'red' });
      let newPoint = point, info;
      const fn = k => {
        if (k === 'field') return [3, 4, 9, 10, 11].includes(s) ? 2 : s === 2 ? 3 : s === 12 ? 4 : 0;
        if (point === null) {
          if (k === 'pass') return [7, 11].includes(s) ? 2 : [2, 3, 12].includes(s) ? 0 : null;
          if (k === 'dp') return [2, 3].includes(s) ? 2 : s === 12 ? 1 : [7, 11].includes(s) ? 0 : null;
        } else {
          if (k === 'pass') return s === point ? 2 : s === 7 ? 0 : null;
          if (k === 'dp') return s === 7 ? 2 : s === point ? 0 : null;
        }
        return null;
      };
      if (point === null) {
        if ([4, 5, 6, 8, 9, 10].includes(s)) { newPoint = s; info = `${s} – Point ist ${s}`; }
        else info = `${s} – ${[7, 11].includes(s) ? 'Natural!' : 'Craps!'}`;
      } else if (s === point) { newPoint = null; info = `${s} – Point getroffen!`; }
      else if (s === 7) { newPoint = null; info = '7 – Seven out!'; }
      else info = `${s} – weiter würfeln`;
      const r = board.settle(fn);
      point = newPoint;
      $('[data-p]', ui).textContent = point ?? '–';
      if (r.stake > 0) showResult(msg, r.payout, r.stake, info); else setMsg(msg, info, '');
      board.lock(false); board.fix(point !== null ? ['pass', 'dp'] : []);
      go.disabled = false;
      hist.unshift(s); $('[data-h]', ui).innerHTML = hist.slice(0, 20).map(x => `<span>${x}</span>`).join('');
    };
  }
});

/* ---------- Sic Bo ---------- */
Games.register({
  id: 'sic-bo', rank: 19, name: 'Sic Bo', cat: 'Würfel', icon: '🀄',
  desc: 'Altes chinesisches Spiel mit drei Würfeln: Groß, Klein, Summen und Pasch.',
  rules: `Klein (4–10) / Groß (11–17) / Gerade / Ungerade: 1:1 (verlieren bei Dreierpasch).
    Beliebiger Dreierpasch 30:1. Einzelzahl: 1:1 pro Würfel (bis 3:1).
    Summen: 4/17 60:1 · 5/16 30:1 · 6/15 17:1 · 7/14 12:1 · 8/13 8:1 · 9–12 6:1.`,
  render(root) {
    const TOT = { 4: 60, 5: 30, 6: 17, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 17, 16: 30, 17: 60 };
    const spots = [
      { key: 'small', label: 'KLEIN', sub: '4–10 · 1:1' }, { key: 'odd', label: 'UNGERADE', sub: '1:1' },
      { key: 'triple', label: 'DREIERPASCH', sub: '30:1' }, { key: 'even', label: 'GERADE', sub: '1:1' },
      { key: 'big', label: 'GROSS', sub: '11–17 · 1:1' }].map(s => ({ ...s, style: 'grid-column:span 2;min-height:60px' }));
    for (let t = 4; t <= 17; t++) spots.push({ key: 't' + t, label: String(t), sub: TOT[t] + ':1', style: 'background:rgba(30,90,180,.4)' });
    for (let n = 1; n <= 6; n++) spots.push({ key: 's' + n, label: dieHTML(n).replace('class="die', 'style="width:34px;height:34px;padding:4px;gap:0" class="die'), sub: '1–3:1' });
    const board = BetBoard({ spots, cols: 'repeat(auto-fill,minmax(80px,1fr))' });
    $$('.spot .pip', board.el).forEach(p => { p.style.width = '6px'; p.style.height = '6px'; });
    const ui = h(`<div><div class="table center"><div class="dice" data-d></div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Würfeln</button></div></div>`);
    $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    $('[data-d]', ui).innerHTML = dieHTML(1) + dieHTML(2) + dieHTML(3);
    const msg = $('.msg', ui), go = $('[data-go]', ui);
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true;
      const d = [randInt(1, 6), randInt(1, 6), randInt(1, 6)], s = d[0] + d[1] + d[2], tr = d[0] === d[1] && d[1] === d[2];
      await rollDice($('[data-d]', ui), d);
      const fn = k => {
        if (k === 'small') return !tr && s <= 10 ? 2 : 0;
        if (k === 'big') return !tr && s >= 11 ? 2 : 0;
        if (k === 'odd') return !tr && s % 2 ? 2 : 0;
        if (k === 'even') return !tr && s % 2 === 0 ? 2 : 0;
        if (k === 'triple') return tr ? 31 : 0;
        if (k[0] === 't') return +k.slice(1) === s ? TOT[s] + 1 : 0;
        if (k[0] === 's') { const c = d.filter(x => x === +k[1]).length; return c ? c + 1 : 0; }
        return 0;
      };
      board.highlight(Object.keys(board.bets).filter(k => fn(k) > 0).concat('t' + s));
      const r = board.settle(fn);
      showResult(msg, r.payout, r.stake, `Summe ${s}${tr ? ' (Dreierpasch!)' : ''}`);
      board.lock(false); go.disabled = false;
    };
  }
});

/* ---------- Chuck-a-Luck & Crown and Anchor ---------- */
function threeDiceMatch(def) {
  Games.register({
    ...def, cat: 'Würfel',
    render(root) {
      const sym = def.symbols;
      const board = BetBoard({ spots: sym.map((s, i) => ({ key: String(i + 1), label: `<span style="font-size:1.8rem">${s}</span>`, style: 'min-height:70px' })), cols: 'repeat(3,1fr)' });
      const ui = h(`<div><div class="table center"><div class="dice" data-d></div><div class="msg"></div></div>
        <div class="panel" style="margin-top:14px" data-b></div>
        <div class="controls"><button class="btn btn-gold btn-big" data-go>${def.button}</button></div></div>`);
      $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
      const dice = $('[data-d]', ui), msg = $('.msg', ui), go = $('[data-go]', ui);
      dice.innerHTML = [1, 2, 3].map(v => `<div class="die sym">${sym[v - 1]}</div>`).join('');
      go.onclick = async () => {
        if (!board.total()) return toast('Setze zuerst Chips.');
        board.lock(true); go.disabled = true;
        const d = [randInt(1, 6), randInt(1, 6), randInt(1, 6)];
        await rollDice(dice, d, { symbols: sym });
        const fn = k => { const c = d.filter(x => x === +k).length; return c === 0 ? 0 : c === 3 ? def.triple + 1 : c + 1; };
        board.highlight(d.map(String));
        const r = board.settle(fn);
        showResult(msg, r.payout, r.stake, d.map(x => sym[x - 1]).join(' '));
        board.lock(false); go.disabled = false;
      };
    }
  });
}
threeDiceMatch({ id: 'chuck-a-luck', rank: 39, name: 'Chuck-a-Luck', icon: '🧺', button: 'Käfig drehen',
  symbols: ['1', '2', '3', '4', '5', '6'], triple: 10,
  desc: 'Jahrmarkt-Klassiker: Drei Würfel im Käfig – wie oft fällt deine Zahl?',
  rules: 'Setze auf eine oder mehrere Zahlen. Erscheint sie auf einem Würfel 1:1, auf zwei 2:1, auf allen drei 10:1.' });
threeDiceMatch({ id: 'crown-anchor', rank: 47, name: 'Crown & Anchor', icon: '⚓', button: 'Würfeln',
  symbols: ['♠', '♥', '♦', '♣', '👑', '⚓'], triple: 3,
  desc: 'Das traditionelle Seemannsspiel mit Krone, Anker und Kartensymbolen.',
  rules: 'Setze auf Symbole. Erscheint dein Symbol einmal 1:1, zweimal 2:1, dreimal 3:1.' });

/* ---------- Under/Over 7 ---------- */
Games.register({
  id: 'under-over-7', rank: 46, name: 'Unter/Über 7', cat: 'Würfel', icon: '7️⃣',
  desc: 'Zwei Würfel: Unter 7, genau 7 oder über 7?',
  rules: 'Unter 7 (2–6) zahlt 1:1 · Genau 7 zahlt 4:1 · Über 7 (8–12) zahlt 1:1.',
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'u', label: 'UNTER 7', sub: '1:1', style: 'min-height:70px;background:rgba(40,90,200,.5)' },
      { key: 's', label: 'GENAU 7', sub: '4:1', style: 'min-height:70px;background:rgba(200,160,30,.55)' },
      { key: 'o', label: 'ÜBER 7', sub: '1:1', style: 'min-height:70px;background:rgba(200,40,50,.5)' }], cols: 'repeat(3,1fr)' });
    const ui = h(`<div><div class="table center"><div class="dice" data-d></div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Würfeln</button></div><div class="history" data-h></div></div>`);
    $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    $('[data-d]', ui).innerHTML = dieHTML(3) + dieHTML(4);
    const msg = $('.msg', ui), go = $('[data-go]', ui), hist = [];
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true;
      const d = [randInt(1, 6), randInt(1, 6)], s = d[0] + d[1], w = s < 7 ? 'u' : s > 7 ? 'o' : 's';
      await rollDice($('[data-d]', ui), d);
      board.highlight([w]);
      const r = board.settle(k => k === w ? (w === 's' ? 5 : 2) : 0);
      showResult(msg, r.payout, r.stake, `Summe ${s}`);
      hist.unshift(s); $('[data-h]', ui).innerHTML = hist.slice(0, 20).map(x => `<span class="${x === 7 ? 'g' : ''}">${x}</span>`).join('');
      board.lock(false); go.disabled = false;
    };
  }
});

/* ---------- Würfelpoker ---------- */
const PD_NAMES = ['Nichts', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Kleine Straße', 'Große Straße', 'Full House', 'Vierling', 'Fünfling'];
function evalPokerDice(d) {
  const cnt = {}; d.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const g = Object.keys(cnt).map(k => [cnt[k], +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const s = [...d].sort().join('');
  let cat;
  if (g[0][0] === 5) cat = 8; else if (g[0][0] === 4) cat = 7; else if (g[0][0] === 3 && g[1][0] === 2) cat = 6;
  else if (s === '23456') cat = 5; else if (s === '12345') cat = 4; else if (g[0][0] === 3) cat = 3;
  else if (g[0][0] === 2 && g[1][0] === 2) cat = 2; else if (g[0][0] === 2) cat = 1; else cat = 0;
  return { cat, name: PD_NAMES[cat], score: [cat, ...g.map(x => x[1])] };
}
Games.register({
  id: 'wuerfelpoker', rank: 41, name: 'Würfelpoker', cat: 'Würfel', icon: '🎯',
  desc: 'Poker mit fünf Würfeln gegen den Dealer – einmal nachwürfeln erlaubt.',
  rules: `Du würfelst 5 Würfel, hältst beliebige und würfelst den Rest einmal neu. Danach spielt der Dealer.
    Rangfolge: Fünfling > Vierling > Full House > Große Straße > Kleine Straße > Drilling > Zwei Paare > Paar. Gewinn 1:1, Gleichstand = Einsatz zurück.`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center">
      <div class="area-label">Dealer <span class="score-pill" data-dn hidden></span></div><div class="dice" data-dd></div>
      <div class="area-label" style="margin-top:16px">Du <span class="score-pill" data-pn hidden></span> <span class="muted" style="text-transform:none">(Würfel anklicken zum Halten)</span></div><div class="dice" data-pd></div>
      <div class="msg"></div></div>
      <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-a="roll">Würfeln</button>
        <button class="btn btn-blue" data-a="reroll" hidden>Nachwürfeln</button><button class="btn btn-green" data-a="stand" hidden>Behalten</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui), B = a => $(`[data-a="${a}"]`, ui), pd = $('[data-pd]', ui), dd = $('[data-dd]', ui);
    let P = [], held = [], stake = 0, phase = 'bet';
    const drawP = () => { pd.innerHTML = P.map((v, i) => dieHTML(v, held[i] ? 'held' : '')).join(''); setPill($('[data-pn]', ui), P.length ? evalPokerDice(P).name : ''); };
    pd.addEventListener('click', e => { const d = e.target.closest('.die'); if (!d || phase !== 'hold') return; const i = [...pd.children].indexOf(d); held[i] = !held[i]; drawP(); });
    const mode = on => { B('reroll').hidden = B('stand').hidden = !on; B('roll').disabled = on; bet.disable(on); };
    dd.innerHTML = [1, 2, 3, 4, 5].map(v => dieHTML(v)).join(''); pd.innerHTML = dd.innerHTML;
    B('roll').onclick = async () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      setPill($('[data-dn]', ui), ''); setMsg(msg, ''); held = []; B('roll').disabled = true;
      P = [0, 0, 0, 0, 0].map(() => randInt(1, 6));
      await rollDice(pd, P); drawP(); phase = 'hold'; mode(true); setMsg(msg, 'Würfel halten und nachwürfeln – oder behalten.');
    };
    async function finish() {
      phase = 'dealer'; mode(false); B('roll').disabled = true; setMsg(msg, 'Der Dealer würfelt …');
      let D = [0, 0, 0, 0, 0].map(() => randInt(1, 6));
      await rollDice(dd, D);
      const e = evalPokerDice(D);
      if (e.cat < 4) { // einfache Strategie: Mehrlinge halten
        const cnt = {}; D.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
        const keep = D.map(x => cnt[x] >= 2);
        await sleep(500);
        const nd = D.map((x, i) => keep[i] ? x : randInt(1, 6));
        await rollDice(dd, nd, { ms: 600 }); D = nd;
      }
      const pe = evalPokerDice(P), de = evalPokerDice(D);
      setPill($('[data-dn]', ui), de.name);
      const c = cmpScore(pe.score, de.score), payout = c > 0 ? stake * 2 : c === 0 ? stake : 0;
      Wallet.give(payout); showResult(msg, payout, stake, `${pe.name} gegen ${de.name}`);
      phase = 'bet'; B('roll').disabled = false; bet.disable(false);
    }
    B('reroll').onclick = async () => {
      mode(false); B('roll').disabled = true;
      const np = P.map((v, i) => held[i] ? v : randInt(1, 6));
      if (held.filter(Boolean).length < 5) await rollDice(pd, np, { ms: 600 });
      P = np; held = []; drawP(); finish();
    };
    B('stand').onclick = () => { held = []; drawP(); finish(); };
  }
});
