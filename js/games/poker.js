'use strict';
/* =========================== Poker-Spiele =========================== */

const HAND_NAMES = ['Höchste Karte', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush', 'Fünfling'];
function eval5(cs) {
  const rs = cs.map(c => c.r).sort((a, b) => b - a);
  const flush = cs.every(c => c.s === cs[0].s);
  const cnt = {}; for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
  const g = Object.keys(cnt).map(r => [cnt[r], +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let sh = 0;
  if (g.length === 5) { if (rs[0] - rs[4] === 4) sh = rs[0]; else if (rs[0] === 14 && rs[1] === 5) sh = 5; }
  let cat;
  if (g[0][0] === 5) cat = 10;
  else if (sh && flush) cat = sh === 14 ? 9 : 8;
  else if (g[0][0] === 4) cat = 7;
  else if (g[0][0] === 3 && g[1][0] === 2) cat = 6;
  else if (flush) cat = 5;
  else if (sh) cat = 4;
  else if (g[0][0] === 3) cat = 3;
  else if (g[0][0] === 2 && g[1][0] === 2) cat = 2;
  else if (g[0][0] === 2) cat = 1;
  else cat = 0;
  return { cat, name: HAND_NAMES[cat], score: [cat, ...(sh ? [sh] : g.map(x => x[1]))], cards: cs };
}
function cmpScore(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
function best5(cards) {
  let best = null; const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    const r = eval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
    if (!best || cmpScore(r.score, best.score) > 0) best = r;
  }
  return best;
}
/* 3-Karten-Wertung. tp = Teen-Patti-Reihenfolge (Drilling > Straight Flush, A-2-3 zweithöchste Straße) */
function eval3(cs, tp = false) {
  const rs = cs.map(c => c.r).sort((a, b) => b - a);
  const flush = cs.every(c => c.s === cs[0].s);
  const trips = rs[0] === rs[2];
  const pair = !trips && (rs[0] === rs[1] || rs[1] === rs[2]);
  let sh = 0;
  if (!trips && !pair) { if (rs[0] - rs[2] === 2) sh = rs[0]; else if (rs[0] === 14 && rs[1] === 3 && rs[2] === 2) sh = tp ? 13.5 : 3; }
  let cat, names;
  if (tp) {
    names = ['Höchste Karte', 'Paar', 'Farbe (Color)', 'Sequenz', 'Reine Sequenz', 'Trail (Drilling)'];
    cat = trips ? 5 : sh && flush ? 4 : sh ? 3 : flush ? 2 : pair ? 1 : 0;
  } else {
    names = ['Höchste Karte', 'Paar', 'Flush', 'Straße', 'Drilling', 'Straight Flush'];
    cat = sh && flush ? 5 : trips ? 4 : sh ? 3 : flush ? 2 : pair ? 1 : 0;
  }
  let tb = rs;
  if (sh) tb = [sh];
  else if (pair) { const p = rs[1]; tb = [p, rs[0] === p ? rs[2] : rs[0]]; }
  return { cat, name: names[cat], score: [cat, ...tb] };
}

function paytableHTML(rows, fmtMult = m => m + ' : 1') {
  return `<table class="paytable">${rows.map((r, i) => `<tr data-i="${i}"><td>${r[0]}</td><td>${fmtMult(r[1])}</td></tr>`).join('')}</table>`;
}

/* ---------- Video Poker (Basis) ---------- */
function videoPoker(def) {
  Games.register({
    ...def, cat: 'Poker',
    rules: `5 Karten erhalten, beliebige halten, Rest einmal tauschen. Auszahlung gilt pro eingesetztem Spielgeld („zahlt X für 1“ inkl. Einsatz).<br>` + (def.extraRules || ''),
    render(root) {
      const bet = betBox(5);
      const ui = h(`<div><div class="table">${paytableHTML(def.paytable, m => m + ' für 1')}
        <div class="row" data-cards style="gap:10px"></div><div class="msg"></div></div>
        <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-go>Austeilen</button></div></div>`);
      $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
      const msg = $('.msg', ui), go = $('[data-go]', ui);
      let deck, hand = [], held = [], phase = 'bet', stake = 0;
      function render(winIdx = -1) {
        $('[data-cards]', ui).innerHTML = (hand.length ? hand : [null, null, null, null, null]).map((c, i) =>
          `<div class="vp-card" data-i="${i}">${cardHTML(c, { cls: held[i] ? 'held' : '' })}<div class="hold-label">${held[i] ? 'GEHALTEN' : ''}</div></div>`).join('');
        $$('.paytable tr', ui).forEach(tr => tr.classList.toggle('hit', +tr.dataset.i === winIdx));
        go.textContent = phase === 'draw' ? 'Tauschen' : 'Austeilen'; bet.disable(phase === 'draw');
      }
      $('[data-cards]', ui).addEventListener('click', e => {
        const c = e.target.closest('.vp-card'); if (!c || phase !== 'draw') return;
        held[+c.dataset.i] = !held[+c.dataset.i]; render();
      });
      go.onclick = () => {
        if (phase === 'bet') {
          stake = bet.value; if (!Wallet.take(stake)) return;
          deck = newDeck(1); hand = [0, 0, 0, 0, 0].map(() => deck.pop()); held = [];
          phase = 'draw';
          const pre = def.evaluate(hand);
          setMsg(msg, pre >= 0 ? `Du hast: ${def.paytable[pre][0]}` : 'Wähle die Karten, die du halten willst.', pre >= 0 ? 'push' : '');
          render(pre);
        } else {
          hand = hand.map((c, i) => held[i] ? c : deck.pop()); held = []; phase = 'bet';
          const idx = def.evaluate(hand);
          const payout = idx >= 0 ? stake * def.paytable[idx][1] : 0;
          Wallet.give(payout); showResult(msg, payout, stake, idx >= 0 ? def.paytable[idx][0] : 'Keine Gewinnhand');
          render(idx);
        }
      };
      render();
    }
  });
}

videoPoker({
  id: 'video-poker', rank: 6, name: 'Video Poker – Jacks or Better', icon: '🃏',
  desc: 'Der Automaten-Klassiker: Ab einem Paar Buben gewinnst du.',
  paytable: [['Royal Flush', 800], ['Straight Flush', 50], ['Vierling', 25], ['Full House', 9], ['Flush', 6], ['Straße', 4], ['Drilling', 3], ['Zwei Paare', 2], ['Paar Buben oder besser', 1]],
  evaluate(cards) {
    const e = eval5(cards);
    const map = { 9: 0, 8: 1, 7: 2, 6: 3, 5: 4, 4: 5, 3: 6, 2: 7 };
    if (e.cat in map) return map[e.cat];
    if (e.cat === 1 && e.score[1] >= 11) return 8;
    return -1;
  }
});

videoPoker({
  id: 'deuces-wild', rank: 24, name: 'Deuces Wild', icon: '2️⃣',
  desc: 'Video Poker, bei dem alle Zweier Joker sind.',
  extraRules: 'Alle 2er sind wild und ersetzen jede beliebige Karte. Mindestgewinn: Drilling.',
  paytable: [['Natürlicher Royal Flush', 800], ['Vier Zweier', 200], ['Wilder Royal Flush', 25], ['Fünfling', 15], ['Straight Flush', 9], ['Vierling', 5], ['Full House', 3], ['Flush', 2], ['Straße', 2], ['Drilling', 1]],
  evaluate(cards) {
    const wilds = cards.filter(c => c.r === 2).length, others = cards.filter(c => c.r !== 2);
    if (wilds === 4) return 1;
    const map = { 9: 2, 10: 3, 8: 4, 7: 5, 6: 6, 5: 7, 4: 8, 3: 9 };
    if (wilds === 0) { const e = eval5(cards); if (e.cat === 9) return 0; return e.cat in map ? map[e.cat] : -1; }
    const fs = others.every(c => c.s === others[0].s) ? others[0].s : 'x';
    let best = 99;
    const rec = (arr, k) => {
      if (k === 0) { const e = eval5(arr); if (e.cat in map) best = Math.min(best, map[e.cat]); return; }
      for (let r = 2; r <= 14; r++) rec([...arr, { r, s: fs }], k - 1);
    };
    rec(others, wilds);
    return best === 99 ? -1 : best;
  }
});

/* ---------- Gemeinsames Tisch-Layout ---------- */
function pokerTable(withCommunity) {
  return h(`<div class="table">
    <div class="area-label">Dealer <span class="score-pill" data-dn hidden></span></div><div class="hand" data-d></div>
    ${withCommunity ? '<div class="area-label" style="margin-top:12px">Gemeinschaftskarten</div><div class="hand" data-c></div>' : ''}
    <div class="area-label" style="margin-top:12px">Du <span class="score-pill" data-pn hidden></span></div><div class="hand" data-p></div>
    <div class="msg"></div></div>`);
}
function setPill(el, text) { el.hidden = !text; el.textContent = text || ''; }

/* ---------- Three Card Poker ---------- */
Games.register({
  id: 'three-card-poker', rank: 16, name: 'Three Card Poker', cat: 'Poker', icon: '🂮',
  desc: 'Schnelles Poker mit drei Karten gegen den Dealer – plus Pair-Plus-Bonus.',
  rules: `Ante setzen, Karten ansehen, dann Spielen (Einsatz = Ante) oder Passen. Dealer qualifiziert sich mit Dame hoch.
    Qualifiziert er sich nicht: Ante 1:1, Play zurück. Ante-Bonus: Straight Flush 5:1, Drilling 4:1, Straße 1:1.<br>
    Pair Plus (unabhängig vom Dealer): Straight Flush 40:1, Drilling 30:1, Straße 6:1, Flush 3:1, Paar 1:1.`,
  render(root) {
    const ante = betBox(10, 'Ante'), pp = betBox(0, 'Pair Plus (optional)');
    const tbl = pokerTable(false);
    const ui = h(`<div><div class="controls" data-x></div></div>`);
    ui.prepend(tbl); root.appendChild(ui);
    const ctr = $('[data-x]', ui);
    ctr.append(ante.el, pp.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'), h('<button class="btn btn-green" data-a="play" hidden>Spielen</button>'), h('<button class="btn btn-red" data-a="fold" hidden>Passen</button>'));
    const msg = $('.msg', tbl), B = a => $(`[data-a="${a}"]`, ui);
    let P, D, a, p;
    const mode = on => { B('play').hidden = B('fold').hidden = !on; B('deal').disabled = on; ante.disable(on); pp.disable(on); };
    B('deal').onclick = () => {
      a = ante.value; p = pp.value;
      if (!(a > 0)) return toast('Bitte Ante setzen.');
      if (a + p > Wallet.balance) return Wallet.take(a + p);
      Wallet.take(a); if (p > 0) Wallet.take(p);
      const deck = newDeck(1); P = [deck.pop(), deck.pop(), deck.pop()]; D = [deck.pop(), deck.pop(), deck.pop()];
      $('[data-p]', tbl).innerHTML = cardsHTML(P); $('[data-d]', tbl).innerHTML = cardsHTML(D, { hidden: true });
      setPill($('[data-pn]', tbl), eval3(P).name); setPill($('[data-dn]', tbl), ''); setMsg(msg, 'Spielen oder passen?'); mode(true);
    };
    function settle(play) {
      mode(false);
      const pe = eval3(P), de = eval3(D);
      $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), de.name);
      let payout = 0, stake = a + p + (play ? a : 0), info = '';
      if (p > 0) { const m = [0, 1, 3, 6, 30, 40][pe.cat]; if (m) { payout += p * (m + 1); info += `Pair Plus ${m}:1. `; } }
      if (play) {
        const bonus = [0, 0, 0, 1, 4, 5][pe.cat]; if (bonus) { payout += a * bonus; info += `Ante-Bonus ${bonus}:1. `; }
        const qual = de.cat > 0 || de.score[1] >= 12;
        if (!qual) { payout += a * 2 + a; info += 'Dealer nicht qualifiziert.'; }
        else { const c = cmpScore(pe.score, de.score); if (c > 0) { payout += a * 4; info += 'Du schlägst den Dealer!'; } else if (c === 0) { payout += a * 2; info += 'Gleichstand.'; } else info += 'Dealer gewinnt.'; }
      } else info += 'Gepasst.';
      Wallet.give(payout); showResult(msg, payout, stake, info.trim());
    }
    B('play').onclick = () => { if (!Wallet.take(a)) return; settle(true); };
    B('fold').onclick = () => settle(false);
  }
});

/* ---------- Teen Patti ---------- */
Games.register({
  id: 'teen-patti', rank: 36, name: 'Teen Patti', cat: 'Poker', icon: '🪔',
  desc: 'Das beliebteste Kartenspiel Indiens: drei Karten, ein Duell.',
  rules: `Boot-Einsatz setzen, Karten ansehen. „Chaal“ verdoppelt den Einsatz und geht zum Showdown, „Pack“ gibt auf.
    Rangfolge: Trail (Drilling) > Reine Sequenz > Sequenz > Farbe > Paar > Höchste Karte. A-K-D ist die höchste, A-2-3 die zweithöchste Sequenz.
    Gewinn 1:1 auf den Gesamteinsatz, Trail zahlt zusätzlich 5:1 Bonus auf den Boot.`,
  render(root) {
    const bet = betBox(10, 'Boot');
    const tbl = pokerTable(false); root.appendChild(tbl);
    const ctr = h('<div class="controls"></div>'); root.appendChild(ctr);
    ctr.append(bet.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'), h('<button class="btn btn-green" data-a="chaal" hidden>Chaal (×2)</button>'), h('<button class="btn btn-red" data-a="pack" hidden>Pack</button>'));
    const msg = $('.msg', tbl), B = a => $(`[data-a="${a}"]`, ctr);
    let P, D, s;
    const mode = on => { B('chaal').hidden = B('pack').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    B('deal').onclick = () => {
      s = bet.value; if (!Wallet.take(s)) return;
      const deck = newDeck(1); P = [deck.pop(), deck.pop(), deck.pop()]; D = [deck.pop(), deck.pop(), deck.pop()];
      $('[data-p]', tbl).innerHTML = cardsHTML(P); $('[data-d]', tbl).innerHTML = cardsHTML(D, { hidden: true });
      setPill($('[data-pn]', tbl), eval3(P, true).name); setPill($('[data-dn]', tbl), ''); setMsg(msg, 'Chaal oder Pack?'); mode(true);
    };
    B('pack').onclick = () => { mode(false); $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), eval3(D, true).name); showResult(msg, 0, s, 'Gepackt'); };
    B('chaal').onclick = () => {
      if (!Wallet.take(s)) return; mode(false);
      const pe = eval3(P, true), de = eval3(D, true);
      $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), de.name);
      const c = cmpScore(pe.score, de.score);
      let payout = c > 0 ? s * 4 : c === 0 ? s * 2 : 0;
      if (pe.cat === 5) payout += s * 5;
      Wallet.give(payout); showResult(msg, payout, s * 2, c > 0 ? 'Du gewinnst' : c === 0 ? 'Gleichstand' : 'Dealer gewinnt');
    };
  }
});

/* ---------- Caribbean Stud Poker ---------- */
Games.register({
  id: 'caribbean-stud', rank: 17, name: 'Caribbean Stud Poker', cat: 'Poker', icon: '🏝️',
  desc: 'Fünf-Karten-Poker gegen den Dealer mit großen Prämien für starke Hände.',
  rules: `Ante setzen, 5 Karten erhalten, eine Dealerkarte ist offen. Erhöhen (2× Ante) oder Passen.
    Dealer qualifiziert sich mit Ass-König oder besser. Nicht qualifiziert: Ante 1:1, Erhöhung zurück.
    Gewinnst du: Ante 1:1, Erhöhung nach Tabelle: Paar 1:1, Zwei Paare 2:1, Drilling 3:1, Straße 4:1, Flush 5:1, Full House 7:1, Vierling 20:1, Straight Flush 50:1, Royal Flush 100:1.`,
  render(root) {
    const bet = betBox(10, 'Ante');
    const tbl = pokerTable(false); root.appendChild(tbl);
    const ctr = h('<div class="controls"></div>'); root.appendChild(ctr);
    ctr.append(bet.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'), h('<button class="btn btn-green" data-a="raise" hidden>Erhöhen (2× Ante)</button>'), h('<button class="btn btn-red" data-a="fold" hidden>Passen</button>'));
    const msg = $('.msg', tbl), B = x => $(`[data-a="${x}"]`, ctr);
    const PAY = [1, 1, 2, 3, 4, 5, 7, 20, 50, 100];
    let P, D, a;
    const mode = on => { B('raise').hidden = B('fold').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    B('deal').onclick = () => {
      a = bet.value; if (!Wallet.take(a)) return;
      const deck = newDeck(1); P = []; D = []; for (let i = 0; i < 5; i++) { P.push(deck.pop()); D.push(deck.pop()); }
      $('[data-p]', tbl).innerHTML = cardsHTML(P); $('[data-d]', tbl).innerHTML = D.map((c, i) => cardHTML(c, { hidden: i > 0 })).join('');
      setPill($('[data-pn]', tbl), eval5(P).name); setPill($('[data-dn]', tbl), ''); setMsg(msg, 'Erhöhen oder passen?'); mode(true);
    };
    B('fold').onclick = () => { mode(false); $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), eval5(D).name); showResult(msg, 0, a, 'Gepasst'); };
    B('raise').onclick = () => {
      if (!Wallet.take(a * 2)) return; mode(false);
      const pe = eval5(P), de = eval5(D);
      $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), de.name);
      const rs = D.map(c => c.r);
      const qual = de.cat > 0 || (rs.includes(14) && rs.includes(13));
      let payout, info;
      if (!qual) { payout = a * 2 + a * 2; info = 'Dealer nicht qualifiziert'; }
      else {
        const c = cmpScore(pe.score, de.score);
        if (c > 0) { payout = a * 2 + a * 2 * (PAY[pe.cat] + 1); info = `Gewonnen mit ${pe.name}`; }
        else if (c === 0) { payout = a * 3; info = 'Gleichstand'; }
        else { payout = 0; info = 'Dealer gewinnt'; }
      }
      Wallet.give(payout); showResult(msg, payout, a * 3, info);
    };
  }
});

/* ---------- Casino Hold'em ---------- */
Games.register({
  id: 'casino-holdem', rank: 18, name: "Casino Hold'em", cat: 'Poker', icon: '🤠',
  desc: "Texas Hold'em gegen den Dealer: 2 eigene Karten, 5 Gemeinschaftskarten.",
  rules: `Ante setzen. Nach dem Flop: Call (2× Ante) oder Passen. Dealer qualifiziert sich mit Paar Vieren oder besser.
    Ante zahlt nach Tabelle: bis Straße 1:1, Flush 2:1, Full House 3:1, Vierling 10:1, Straight Flush 20:1, Royal Flush 100:1.
    Call zahlt 1:1. Qualifiziert sich der Dealer nicht, zahlt nur das Ante, der Call kommt zurück.`,
  render(root) {
    const bet = betBox(10, 'Ante');
    const tbl = pokerTable(true); root.appendChild(tbl);
    const ctr = h('<div class="controls"></div>'); root.appendChild(ctr);
    ctr.append(bet.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'), h('<button class="btn btn-green" data-a="call" hidden>Call (2× Ante)</button>'), h('<button class="btn btn-red" data-a="fold" hidden>Passen</button>'));
    const msg = $('.msg', tbl), B = x => $(`[data-a="${x}"]`, ctr);
    const ANTE = [1, 1, 1, 1, 1, 2, 3, 10, 20, 100];
    let P, D, C, a;
    const mode = on => { B('call').hidden = B('fold').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    B('deal').onclick = () => {
      a = bet.value; if (!Wallet.take(a)) return;
      const deck = newDeck(1); P = [deck.pop(), deck.pop()]; D = [deck.pop(), deck.pop()]; C = [0, 0, 0, 0, 0].map(() => deck.pop());
      $('[data-p]', tbl).innerHTML = cardsHTML(P); $('[data-d]', tbl).innerHTML = cardsHTML(D, { hidden: true });
      $('[data-c]', tbl).innerHTML = C.map((c, i) => cardHTML(c, { hidden: i > 2 })).join('');
      setPill($('[data-pn]', tbl), best5([...P, ...C.slice(0, 3)]).name); setPill($('[data-dn]', tbl), '');
      setMsg(msg, 'Call oder passen?'); mode(true);
    };
    function reveal() { $('[data-d]', tbl).innerHTML = cardsHTML(D); $('[data-c]', tbl).innerHTML = cardsHTML(C); }
    B('fold').onclick = () => { mode(false); reveal(); showResult(msg, 0, a, 'Gepasst'); };
    B('call').onclick = () => {
      if (!Wallet.take(a * 2)) return; mode(false); reveal();
      const pe = best5([...P, ...C]), de = best5([...D, ...C]);
      setPill($('[data-pn]', tbl), pe.name); setPill($('[data-dn]', tbl), de.name);
      const qual = de.cat >= 2 || (de.cat === 1 && de.score[1] >= 4);
      let payout, info;
      if (!qual) { payout = a * (ANTE[pe.cat] + 1) + a * 2; info = 'Dealer nicht qualifiziert'; }
      else {
        const c = cmpScore(pe.score, de.score);
        if (c > 0) { payout = a * (ANTE[pe.cat] + 1) + a * 4; info = `Gewonnen mit ${pe.name}`; }
        else if (c === 0) { payout = a * 3; info = 'Gleichstand'; }
        else { payout = 0; info = 'Dealer gewinnt'; }
      }
      Wallet.give(payout); showResult(msg, payout, a * 3, info);
    };
  }
});

/* ---------- Ultimate Texas Hold'em ---------- */
Games.register({
  id: 'ultimate-holdem', rank: 21, name: "Ultimate Texas Hold'em", cat: 'Poker', icon: '🔥',
  desc: 'Hold’em gegen die Bank: Erhöhe früh für mehr Gewinn – oder warte ab.',
  rules: `Setze Ante und Blind (gleich hoch). Vor dem Flop: Checken oder 3×/4× erhöhen. Nach dem Flop: Checken oder 2× erhöhen.
    Nach dem River: 1× erhöhen oder passen. Dealer qualifiziert sich mit einem Paar (sonst Ante zurück).
    Gewinnst du: Play 1:1, Ante 1:1, Blind nach Tabelle (Straße 1:1, Flush 3:2, Full House 3:1, Vierling 10:1, Straight Flush 50:1, Royal Flush 500:1, sonst zurück).`,
  render(root) {
    const bet = betBox(10, 'Ante (+ gleicher Blind)');
    const tbl = pokerTable(true); root.appendChild(tbl);
    const ctr = h('<div class="controls"></div>'); root.appendChild(ctr);
    const btn = (a, t, c) => h(`<button class="btn ${c}" data-a="${a}" hidden>${t}</button>`);
    ctr.append(bet.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'),
      btn('r4', 'Erhöhen 4×', 'btn-green'), btn('r3', 'Erhöhen 3×', 'btn-green'), btn('r2', 'Erhöhen 2×', 'btn-green'),
      btn('r1', 'Erhöhen 1×', 'btn-green'), btn('check', 'Checken', 'btn-blue'), btn('fold', 'Passen', 'btn-red'));
    const msg = $('.msg', tbl), B = x => $(`[data-a="${x}"]`, ctr);
    const BLIND = { 4: 1, 5: 1.5, 6: 3, 7: 10, 8: 50, 9: 500 };
    let P, D, C, a, stage, play;
    function buttons() {
      ['r4', 'r3', 'r2', 'r1', 'check', 'fold'].forEach(x => B(x).hidden = true);
      const show = { pre: ['r4', 'r3', 'check'], flop: ['r2', 'check'], river: ['r1', 'fold'] }[stage] || [];
      show.forEach(x => B(x).hidden = false);
      B('deal').disabled = !!show.length; bet.disable(!!show.length);
    }
    function draw(nC) {
      $('[data-p]', tbl).innerHTML = cardsHTML(P);
      $('[data-c]', tbl).innerHTML = C.map((c, i) => cardHTML(c, { hidden: i >= nC })).join('');
      setPill($('[data-pn]', tbl), nC ? best5([...P, ...C.slice(0, nC)]).name : (P[0].r === P[1].r ? 'Paar' : ''));
    }
    B('deal').onclick = () => {
      a = bet.value; if (!Wallet.take(a * 2)) return;
      const deck = newDeck(1); P = [deck.pop(), deck.pop()]; D = [deck.pop(), deck.pop()]; C = [0, 0, 0, 0, 0].map(() => deck.pop());
      $('[data-d]', tbl).innerHTML = cardsHTML(D, { hidden: true }); setPill($('[data-dn]', tbl), '');
      stage = 'pre'; play = 0; draw(0); setMsg(msg, 'Vor dem Flop: Checken oder erhöhen?'); buttons();
    };
    function raise(m) { if (!Wallet.take(a * m)) return; play = a * m; showdown(); }
    B('r4').onclick = () => raise(4); B('r3').onclick = () => raise(3); B('r2').onclick = () => raise(2); B('r1').onclick = () => raise(1);
    B('check').onclick = () => {
      if (stage === 'pre') { stage = 'flop'; draw(3); setMsg(msg, 'Flop: Checken oder 2× erhöhen?'); }
      else { stage = 'river'; draw(5); setMsg(msg, 'River: 1× erhöhen oder passen?'); }
      buttons();
    };
    B('fold').onclick = () => { stage = null; buttons(); draw(5); $('[data-d]', tbl).innerHTML = cardsHTML(D); setPill($('[data-dn]', tbl), best5([...D, ...C]).name); showResult(msg, 0, a * 2, 'Gepasst'); };
    function showdown() {
      stage = null; buttons(); draw(5);
      $('[data-d]', tbl).innerHTML = cardsHTML(D);
      const pe = best5([...P, ...C]), de = best5([...D, ...C]);
      setPill($('[data-pn]', tbl), pe.name); setPill($('[data-dn]', tbl), de.name);
      const qual = de.cat >= 1, c = cmpScore(pe.score, de.score);
      let payout = 0, info;
      if (c > 0) {
        payout += play * 2;
        payout += qual ? a * 2 : a;
        payout += a + a * (BLIND[pe.cat] || 0);
        info = `Gewonnen mit ${pe.name}`;
      } else if (c === 0) { payout = play + a * 2; info = 'Gleichstand'; }
      else { payout = qual ? 0 : a; info = 'Dealer gewinnt' + (qual ? '' : ' (nicht qualifiziert, Ante zurück)'); }
      Wallet.give(payout); showResult(msg, payout, a * 2 + play, info);
    }
  }
});

/* ---------- Let It Ride ---------- */
Games.register({
  id: 'let-it-ride', rank: 27, name: 'Let It Ride', cat: 'Poker', icon: '🎲',
  desc: 'Drei Einsätze, drei Karten – zwei davon darfst du unterwegs zurückziehen.',
  rules: `Du setzt drei gleiche Einsätze. Nach Ansicht deiner 3 Karten kannst du Einsatz 1 zurücknehmen, nach der ersten Gemeinschaftskarte Einsatz 2.
    Auszahlung je verbleibendem Einsatz: Paar Zehnen+ 1:1, Zwei Paare 2:1, Drilling 3:1, Straße 5:1, Flush 8:1, Full House 11:1, Vierling 50:1, Straight Flush 200:1, Royal Flush 1000:1.`,
  render(root) {
    const bet = betBox(10, 'Einsatz (×3)');
    const tbl = pokerTable(true); root.appendChild(tbl);
    $('.area-label', tbl).hidden = true; $('[data-d]', tbl).hidden = true;
    const ctr = h('<div class="controls"></div>'); root.appendChild(ctr);
    ctr.append(bet.el, h('<button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>'), h('<button class="btn btn-green" data-a="ride" hidden>Laufen lassen</button>'), h('<button class="btn btn-blue" data-a="pull" hidden>Einsatz zurücknehmen</button>'), h('<div class="muted" data-bets></div>'));
    const msg = $('.msg', tbl), B = x => $(`[data-a="${x}"]`, ctr);
    const PAY = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8, 6: 11, 7: 50, 8: 200, 9: 1000 };
    let P, C, a, live, step;
    const mode = on => { B('ride').hidden = B('pull').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    const showBets = () => $('[data-bets]', ctr).innerHTML = `Einsätze aktiv: ${live.map(x => x ? '🟡' : '⚪').join(' ')}`;
    function draw(n) { $('[data-p]', tbl).innerHTML = cardsHTML(P); $('[data-c]', tbl).innerHTML = C.map((c, i) => cardHTML(c, { hidden: i >= n })).join(''); }
    B('deal').onclick = () => {
      a = bet.value; if (!Wallet.take(a * 3)) return;
      const deck = newDeck(1); P = [deck.pop(), deck.pop(), deck.pop()]; C = [deck.pop(), deck.pop()];
      live = [true, true, true]; step = 0; draw(0); setPill($('[data-pn]', tbl), ''); showBets();
      setMsg(msg, 'Einsatz 1 laufen lassen oder zurücknehmen?'); mode(true);
    };
    function advance(pull) {
      if (pull) { live[step] = false; Wallet.refund(a); }
      step++; showBets(); draw(step);
      if (step === 1) { setMsg(msg, 'Einsatz 2 laufen lassen oder zurücknehmen?'); return; }
      mode(false);
      const e = eval5([...P, ...C]);
      let m = PAY[e.cat] || 0; if (e.cat === 1 && e.score[1] < 10) m = 0;
      setPill($('[data-pn]', tbl), e.name);
      const n = live.filter(Boolean).length, payout = m ? n * a * (m + 1) : 0;
      Wallet.give(payout); showResult(msg, payout, n * a, m ? e.name : 'Keine Gewinnhand');
    }
    B('ride').onclick = () => advance(false);
    B('pull').onclick = () => advance(true);
  }
});
