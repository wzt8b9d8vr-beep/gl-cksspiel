'use strict';
/* =========================== Kartenspiele =========================== */

/* ---------- Blackjack ---------- */
Games.register({
  id: 'blackjack', rank: 2, name: 'Blackjack', cat: 'Karten', icon: '🂡',
  desc: 'Komm näher an 21 als der Dealer, ohne dich zu überkaufen.',
  rules: `6 Decks. Blackjack zahlt 3:2, normaler Gewinn 1:1. Dealer steht auf allen 17.
    Verdoppeln auf die ersten zwei Karten, Teilen von Paaren (bis 4 Hände, Asse nur eine Karte).`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div>
      <div class="table">
        <div class="area-label">Dealer <span class="score-pill" data-d>–</span></div>
        <div class="hand" data-dealer></div>
        <div style="height:24px"></div>
        <div class="area-label">Du</div>
        <div class="row" data-hands style="gap:28px"></div>
        <div class="msg"></div>
      </div>
      <div class="controls">
        <div data-bet></div>
        <button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>
        <button class="btn btn-green" data-a="hit" disabled>Karte</button>
        <button class="btn btn-red" data-a="stand" disabled>Stehen</button>
        <button class="btn btn-blue" data-a="double" disabled>Verdoppeln</button>
        <button class="btn" data-a="split" disabled>Teilen</button>
      </div></div>`);
    $('[data-bet]', ui).appendChild(bet.el);
    root.appendChild(ui);
    const msg = $('.msg', ui), B = a => $(`[data-a="${a}"]`, ui);
    let shoe = newDeck(6), dealer = [], hands = [], cur = 0, phase = 'bet';
    const draw = () => { if (shoe.length < 60) shoe = newDeck(6); return shoe.pop(); };
    const cv = c => c.r === 14 ? 11 : Math.min(10, c.r);
    function val(cards) { let t = 0, a = 0; for (const c of cards) { t += cv(c); if (c.r === 14) a++; } while (t > 21 && a) { t -= 10; a--; } return t; }
    const isBJ = cards => cards.length === 2 && val(cards) === 21;
    function render() {
      const hide = phase === 'play';
      $('[data-dealer]', ui).innerHTML = dealer.map((c, i) => cardHTML(c, { hidden: hide && i === 1 })).join('');
      $('[data-d]', ui).textContent = dealer.length ? (hide ? val([dealer[0]]) : val(dealer)) : '–';
      $('[data-hands]', ui).innerHTML = hands.map((hd, i) => `<div class="col" style="align-items:center;${hands.length > 1 && i === cur && phase === 'play' ? 'outline:2px solid var(--gold);border-radius:12px;padding:6px' : 'padding:6px'}">
          <div class="hand">${cardsHTML(hd.cards)}</div>
          <div><span class="score-pill">${val(hd.cards)}</span> <span class="muted">Einsatz ${fmt(hd.bet)}</span> ${hd.result ? `<b>${hd.result}</b>` : ''}</div></div>`).join('');
      const h0 = hands[cur], play = phase === 'play' && h0;
      const busy = phase === 'play' || phase === 'dealer';
      B('deal').disabled = busy; bet.disable(busy);
      B('hit').disabled = !play; B('stand').disabled = !play;
      B('double').disabled = !(play && h0.cards.length === 2);
      B('split').disabled = !(play && h0.cards.length === 2 && cv(h0.cards[0]) === cv(h0.cards[1]) && hands.length < 4);
    }
    function deal() {
      const b = bet.value; if (!Wallet.take(b)) return;
      dealer = [draw(), draw()]; hands = [{ cards: [draw(), draw()], bet: b }]; cur = 0; phase = 'play'; setMsg(msg, '');
      if (isBJ(hands[0].cards) || isBJ(dealer)) return finish();
      render();
    }
    function next() {
      cur++;
      while (cur < hands.length && hands[cur].done) cur++;
      if (cur >= hands.length) return dealerPlay();
      if (hands[cur].cards.length === 1) { hands[cur].cards.push(draw()); if (hands[cur].aces) { hands[cur].done = true; return next(); } }
      render();
    }
    async function dealerPlay() {
      phase = 'dealer'; render();
      if (hands.some(hd => val(hd.cards) <= 21)) {
        while (val(dealer) < 17) { await sleep(500); dealer.push(draw()); render(); }
      }
      finish();
    }
    function finish() {
      phase = 'done';
      const dv = val(dealer), dBJ = isBJ(dealer);
      let stake = 0, payout = 0;
      for (const hd of hands) {
        stake += hd.bet; const pv = val(hd.cards), pBJ = isBJ(hd.cards) && hands.length === 1;
        let r;
        if (pv > 21) { r = 0; hd.result = 'Überkauft'; }
        else if (pBJ && !dBJ) { r = 2.5; hd.result = 'Blackjack!'; }
        else if (dBJ && !pBJ) { r = 0; hd.result = 'Dealer Blackjack'; }
        else if (pBJ && dBJ) { r = 1; hd.result = 'Push'; }
        else if (dv > 21 || pv > dv) { r = 2; hd.result = 'Gewonnen'; }
        else if (pv === dv) { r = 1; hd.result = 'Push'; }
        else { r = 0; hd.result = 'Verloren'; }
        payout += hd.bet * r;
      }
      Wallet.give(payout); render(); showResult(msg, payout, stake);
    }
    ui.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return;
      const hd = hands[cur];
      if (a === 'deal') deal();
      if (phase !== 'play') return;
      if (a === 'hit') { hd.cards.push(draw()); if (val(hd.cards) >= 21) { hd.done = true; next(); } else render(); }
      if (a === 'stand') { hd.done = true; next(); }
      if (a === 'double') { if (!Wallet.take(hd.bet)) return; hd.bet *= 2; hd.cards.push(draw()); hd.done = true; next(); }
      if (a === 'split') {
        if (!Wallet.take(hd.bet)) return;
        const aces = hd.cards[0].r === 14;
        const nh = { cards: [hd.cards.pop()], bet: hd.bet, aces };
        hd.aces = aces; hands.splice(cur + 1, 0, nh);
        hd.cards.push(draw());
        if (aces) { hd.done = true; return next(); }
        render();
      }
    });
    render();
  }
});

/* ---------- Baccarat ---------- */
Games.register({
  id: 'baccarat', rank: 5, name: 'Baccarat (Punto Banco)', cat: 'Karten', icon: '🎴',
  desc: 'Setze auf Spieler, Bank oder Unentschieden – wer näher an 9 liegt, gewinnt.',
  rules: `Bildkarten und 10er zählen 0, Ass 1. Es zählt die Einerstelle. Dritte Karte nach festen Regeln.<br>
    Spieler 1:1 · Bank 0,95:1 (5 % Kommission) · Unentschieden 8:1 (Spieler/Bank-Wetten bei Unentschieden zurück).`,
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'p', label: 'SPIELER', sub: '1:1', cls: '', style: 'background:rgba(40,90,200,.5);min-height:70px' },
      { key: 't', label: 'UNENTSCHIEDEN', sub: '8:1', style: 'background:rgba(30,140,70,.6);min-height:70px' },
      { key: 'b', label: 'BANK', sub: '0,95:1', style: 'background:rgba(200,40,50,.5);min-height:70px' }
    ], cols: 'repeat(3,1fr)' });
    const ui = h(`<div><div class="table">
        <div class="row" style="gap:40px;align-items:flex-start">
          <div><div class="area-label">Spieler <span class="score-pill" data-ps>–</span></div><div class="hand" data-p></div></div>
          <div><div class="area-label">Bank <span class="score-pill" data-bs>–</span></div><div class="hand" data-b></div></div>
        </div><div class="msg"></div></div>
        <div class="panel" style="margin-top:14px" data-board></div>
        <div class="controls"><button class="btn btn-gold btn-big" data-go>Austeilen</button></div>
        <div class="history"></div></div>`);
    $('[data-board]', ui).appendChild(board.el); root.appendChild(ui);
    const msg = $('.msg', ui), hist = [];
    const bv = c => c.r === 14 ? 1 : c.r >= 10 ? 0 : c.r;
    const tot = cs => cs.reduce((s, c) => s + bv(c), 0) % 10;
    $('[data-go]', ui).onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips auf Spieler, Bank oder Unentschieden.');
      board.lock(true); $('[data-go]', ui).disabled = true; setMsg(msg, '');
      const deck = newDeck(8), P = [deck.pop(), deck.pop()], Bk = [deck.pop(), deck.pop()];
      const show = () => {
        $('[data-p]', ui).innerHTML = cardsHTML(P); $('[data-b]', ui).innerHTML = cardsHTML(Bk);
        $('[data-ps]', ui).textContent = tot(P); $('[data-bs]', ui).textContent = tot(Bk);
      };
      show(); await sleep(700);
      let p3 = null;
      if (tot(P) < 8 && tot(Bk) < 8) {
        if (tot(P) <= 5) { p3 = deck.pop(); P.push(p3); show(); await sleep(700); }
        const b = tot(Bk); let draw;
        if (!p3) draw = b <= 5;
        else { const v = bv(p3); draw = b <= 2 || (b === 3 && v !== 8) || (b === 4 && v >= 2 && v <= 7) || (b === 5 && v >= 4 && v <= 7) || (b === 6 && (v === 6 || v === 7)); }
        if (draw) { Bk.push(deck.pop()); show(); await sleep(700); }
      }
      const p = tot(P), b = tot(Bk), win = p > b ? 'p' : b > p ? 'b' : 't';
      board.highlight([win]);
      const res = board.settle(k => win === 't' ? (k === 't' ? 9 : 1) : k === win ? (k === 'b' ? 1.95 : 2) : 0);
      showResult(msg, res.payout, res.stake, win === 'p' ? 'Spieler gewinnt' : win === 'b' ? 'Bank gewinnt' : 'Unentschieden');
      hist.unshift(win); $('.history', ui).innerHTML = hist.slice(0, 20).map(w => `<span class="${w === 'p' ? 'b' : w === 'b' ? 'r' : 'g'}" style="${w === 'p' ? 'background:#2b5cc8' : ''}">${w === 'p' ? 'S' : w === 'b' ? 'B' : 'U'}</span>`).join('');
      board.lock(false); $('[data-go]', ui).disabled = false;
    };
  }
});

/* ---------- Casino War ---------- */
Games.register({
  id: 'casino-war', rank: 28, name: 'Casino War', cat: 'Karten', icon: '⚔️',
  desc: 'Deine Karte gegen die des Dealers – die höhere gewinnt.',
  rules: `Höhere Karte gewinnt 1:1 (Ass hoch). Bei Gleichstand: Aufgeben (halber Einsatz zurück) oder in den Krieg ziehen
    (Einsatz verdoppeln). Gewinnst oder gleichst du im Krieg aus, erhältst du beide Einsätze zurück plus 1:1 auf den ursprünglichen Einsatz.`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table"><div class="row" style="gap:50px">
        <div><div class="area-label">Dealer</div><div class="hand" data-d></div></div>
        <div><div class="area-label">Du</div><div class="hand" data-p></div></div></div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div>
        <button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>
        <button class="btn btn-red" data-a="war" hidden>In den Krieg!</button>
        <button class="btn" data-a="surrender" hidden>Aufgeben</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui), B = a => $(`[data-a="${a}"]`, ui);
    let deck, stake = 0;
    const tie = on => { B('war').hidden = !on; B('surrender').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    B('deal').onclick = () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      deck = newDeck(6); const p = deck.pop(), d = deck.pop();
      $('[data-p]', ui).innerHTML = cardHTML(p); $('[data-d]', ui).innerHTML = cardHTML(d);
      if (p.r > d.r) { Wallet.give(stake * 2); showResult(msg, stake * 2, stake); }
      else if (p.r < d.r) showResult(msg, 0, stake);
      else { setMsg(msg, 'Gleichstand! Krieg oder aufgeben?', 'push'); tie(true); }
    };
    B('surrender').onclick = () => { tie(false); Wallet.give(stake / 2); showResult(msg, stake / 2, stake); };
    B('war').onclick = () => {
      if (!Wallet.take(stake)) return;
      tie(false); deck.pop(); deck.pop(); deck.pop();
      const p = deck.pop(), d = deck.pop();
      $('[data-p]', ui).innerHTML += cardHTML(p); $('[data-d]', ui).innerHTML += cardHTML(d);
      if (p.r >= d.r) { Wallet.give(stake * 3); showResult(msg, stake * 3, stake * 2, 'Krieg gewonnen'); }
      else showResult(msg, 0, stake * 2, 'Krieg verloren');
    };
  }
});

/* ---------- Dragon Tiger ---------- */
Games.register({
  id: 'dragon-tiger', rank: 29, name: 'Dragon Tiger', cat: 'Karten', icon: '🐉',
  desc: 'Eine Karte für den Drachen, eine für den Tiger – wer hat die höhere?',
  rules: `Ass ist niedrig (1), König hoch. Drache 1:1 · Tiger 1:1 · Unentschieden 8:1.
    Bei Unentschieden verlieren Drache/Tiger-Wetten nur die Hälfte.`,
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'd', label: '🐉 DRACHE', sub: '1:1', style: 'background:rgba(200,40,50,.55);min-height:70px' },
      { key: 't', label: 'UNENTSCHIEDEN', sub: '8:1', style: 'background:rgba(30,140,70,.6);min-height:70px' },
      { key: 'g', label: '🐯 TIGER', sub: '1:1', style: 'background:rgba(220,140,30,.55);min-height:70px' }
    ], cols: 'repeat(3,1fr)' });
    const ui = h(`<div><div class="table"><div class="row" style="gap:60px">
      <div><div class="area-label">Drache</div><div class="hand" data-d></div></div>
      <div><div class="area-label">Tiger</div><div class="hand" data-g></div></div></div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-board></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Austeilen</button></div></div>`);
    $('[data-board]', ui).appendChild(board.el); root.appendChild(ui);
    const msg = $('.msg', ui);
    $('[data-go]', ui).onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true);
      const deck = newDeck(8), d = deck.pop(), g = deck.pop(), lv = c => c.r === 14 ? 1 : c.r;
      $('[data-d]', ui).innerHTML = cardHTML(d); $('[data-g]', ui).innerHTML = cardHTML(null);
      await sleep(600); $('[data-g]', ui).innerHTML = cardHTML(g);
      const w = lv(d) > lv(g) ? 'd' : lv(g) > lv(d) ? 'g' : 't';
      board.highlight([w]);
      const r = board.settle(k => w === 't' ? (k === 't' ? 9 : 0.5) : k === w ? 2 : 0);
      showResult(msg, r.payout, r.stake, w === 'd' ? 'Drache gewinnt' : w === 'g' ? 'Tiger gewinnt' : 'Unentschieden');
      board.lock(false);
    };
  }
});

/* ---------- Hi-Lo ---------- */
Games.register({
  id: 'hi-lo', rank: 35, name: 'Hi-Lo', cat: 'Karten', icon: '⬆️',
  desc: 'Ist die nächste Karte höher oder niedriger? Baue deinen Multiplikator auf.',
  rules: `Ass ist hoch. Gleiche Karte = verloren. Der Multiplikator richtet sich nach der Wahrscheinlichkeit (97 % Auszahlungsquote).
    Du kannst jederzeit auszahlen oder eine Karte überspringen.`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center">
        <div class="hand" data-c></div>
        <div class="big-mult" data-m style="font-size:2.4rem">1,00×</div>
        <div class="muted" data-w></div>
        <div class="hand" data-hist style="min-height:80px;margin-top:10px"></div>
        <div class="msg"></div></div>
      <div class="controls"><div data-bet></div>
        <button class="btn btn-gold btn-big" data-a="start">Start</button>
        <button class="btn btn-green" data-a="hi" disabled>Höher ▲</button>
        <button class="btn btn-red" data-a="lo" disabled>Niedriger ▼</button>
        <button class="btn" data-a="skip" disabled>Überspringen</button>
        <button class="btn btn-blue" data-a="cash" disabled>Auszahlen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui), B = a => $(`[data-a="${a}"]`, ui);
    let card = null, mult = 1, stake = 0, active = false, hist = [];
    const newCard = () => ({ r: randInt(2, 14), s: pick(SUITS) });
    const pHi = r => (14 - r) / 13, pLo = r => (r - 2) / 13;
    const m = p => p > 0 ? Math.floor(0.97 / p * 100) / 100 : 0;
    function render() {
      $('[data-c]', ui).innerHTML = card ? cardHTML(card) : cardHTML(null);
      $('[data-m]', ui).textContent = mult.toFixed(2).replace('.', ',') + '×';
      $('[data-hist]', ui).innerHTML = hist.slice(-10).map(c => cardHTML(c, { cls: 'sm' })).join('');
      B('start').disabled = active; bet.disable(active);
      B('hi').disabled = !active || pHi(card.r) === 0; B('lo').disabled = !active || pLo(card.r) === 0;
      B('skip').disabled = !active; B('cash').disabled = !active || mult <= 1;
      if (card && active) {
        B('hi').textContent = `Höher ▲ (${m(pHi(card.r)).toFixed(2)}×)`;
        B('lo').textContent = `Niedriger ▼ (${m(pLo(card.r)).toFixed(2)}×)`;
        $('[data-w]', ui).textContent = `Möglicher Gewinn: ${coin(stake * mult)}`;
      } else $('[data-w]', ui).textContent = '';
    }
    function guess(up) {
      const p = up ? pHi(card.r) : pLo(card.r), nc = newCard();
      hist.push(card);
      const ok = up ? nc.r > card.r : nc.r < card.r;
      card = nc;
      if (ok) { mult = Math.floor(mult * m(p) * 100) / 100; setMsg(msg, 'Richtig!', 'win'); }
      else { active = false; showResult(msg, 0, stake); }
      render();
    }
    ui.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'start') { stake = bet.value; if (!Wallet.take(stake)) return; card = newCard(); mult = 1; hist = []; active = true; setMsg(msg, ''); }
      if (!active) return render();
      if (a === 'hi') return guess(true);
      if (a === 'lo') return guess(false);
      if (a === 'skip') { hist.push(card); card = newCard(); }
      if (a === 'cash') { active = false; Wallet.give(stake * mult); showResult(msg, stake * mult, stake); }
      render();
    });
    render();
  }
});

/* ---------- Red Dog ---------- */
Games.register({
  id: 'red-dog', rank: 38, name: 'Red Dog', cat: 'Karten', icon: '🐕',
  desc: 'Liegt die dritte Karte zwischen den ersten beiden?',
  rules: `Zwei Karten werden aufgedeckt. Aufeinanderfolgend = Unentschieden. Paar = dritte Karte; Drilling zahlt 11:1.
    Sonst darfst du deinen Einsatz verdoppeln. Abstand 1: 5:1 · 2: 4:1 · 3: 2:1 · 4+: 1:1.`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center"><div class="hand" data-c></div><div class="muted" data-s style="margin-top:8px"></div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div>
        <button class="btn btn-gold btn-big" data-a="deal">Austeilen</button>
        <button class="btn btn-blue" data-a="raise" hidden>Erhöhen (×2)</button>
        <button class="btn" data-a="call" hidden>Weiter</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui), B = a => $(`[data-a="${a}"]`, ui);
    let deck, c1, c2, stake;
    const payFor = sp => sp === 1 ? 5 : sp === 2 ? 4 : sp === 3 ? 2 : 1;
    const mode = on => { B('raise').hidden = B('call').hidden = !on; B('deal').disabled = on; bet.disable(on); };
    B('deal').onclick = async () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      deck = newDeck(1); [c1, c2] = [deck.pop(), deck.pop()].sort((a, b) => a.r - b.r);
      $('[data-c]', ui).innerHTML = cardHTML(c1) + cardHTML(null) + cardHTML(c2); setMsg(msg, '');
      const spread = c2.r - c1.r - 1;
      if (spread === -1) {
        await sleep(600); const c3 = deck.pop();
        $('[data-c]', ui).innerHTML = cardHTML(c1) + cardHTML(c3) + cardHTML(c2);
        if (c3.r === c1.r) { Wallet.give(stake * 12); showResult(msg, stake * 12, stake, 'Drilling'); }
        else { Wallet.give(stake); showResult(msg, stake, stake, 'Paar'); }
      } else if (spread === 0) { Wallet.give(stake); showResult(msg, stake, stake, 'Aufeinanderfolgend'); $('[data-s]', ui).textContent = ''; }
      else { $('[data-s]', ui).textContent = `Abstand ${spread} → zahlt ${payFor(spread)}:1`; mode(true); }
    };
    async function reveal() {
      mode(false); const c3 = deck.pop(), spread = c2.r - c1.r - 1;
      $('[data-c]', ui).innerHTML = cardHTML(c1) + cardHTML(c3) + cardHTML(c2);
      if (c3.r > c1.r && c3.r < c2.r) { const p = stake * (payFor(spread) + 1); Wallet.give(p); showResult(msg, p, stake); }
      else showResult(msg, 0, stake);
    }
    B('raise').onclick = () => { if (!Wallet.take(stake)) return; stake *= 2; reveal(); };
    B('call').onclick = reveal;
  }
});

/* ---------- Andar Bahar ---------- */
Games.register({
  id: 'andar-bahar', rank: 37, name: 'Andar Bahar', cat: 'Karten', icon: '🪷',
  desc: 'Indischer Klassiker: Auf welcher Seite erscheint zuerst eine passende Karte?',
  rules: `Eine Joker-Karte wird aufgedeckt. Danach werden abwechselnd Karten auf Andar (innen) und Bahar (außen) gelegt.
    Die Seite, auf der zuerst eine Karte gleichen Werts erscheint, gewinnt. Andar 0,9:1 · Bahar 1:1.`,
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'a', label: 'ANDAR', sub: '0,9:1', style: 'background:rgba(40,90,200,.5);min-height:64px' },
      { key: 'b', label: 'BAHAR', sub: '1:1', style: 'background:rgba(200,40,50,.5);min-height:64px' }
    ], cols: 'repeat(2,1fr)' });
    const ui = h(`<div><div class="table">
      <div class="center"><div class="area-label">Joker</div><div class="hand" data-j></div></div>
      <div class="area-label" style="margin-top:10px">Andar</div><div class="hand" data-a style="min-height:80px"></div>
      <div class="area-label">Bahar</div><div class="hand" data-b style="min-height:80px"></div>
      <div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-board></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Spielen</button></div></div>`);
    $('[data-board]', ui).appendChild(board.el); root.appendChild(ui);
    const msg = $('.msg', ui);
    $('[data-go]', ui).onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); $('[data-go]', ui).disabled = true; setMsg(msg, '');
      const deck = newDeck(1), j = deck.pop(); const A = [], Bh = [];
      $('[data-j]', ui).innerHTML = cardHTML(j); $('[data-a]', ui).innerHTML = ''; $('[data-b]', ui).innerHTML = '';
      let side = 'a', win = null;
      while (!win) {
        await sleep(A.length + Bh.length > 12 ? 120 : 280);
        const c = deck.pop(); (side === 'a' ? A : Bh).push(c);
        $('[data-a]', ui).innerHTML = A.map(x => cardHTML(x, { cls: 'sm' + (x === c && c.r === j.r ? ' glow' : '') })).join('');
        $('[data-b]', ui).innerHTML = Bh.map(x => cardHTML(x, { cls: 'sm' + (x === c && c.r === j.r ? ' glow' : '') })).join('');
        if (c.r === j.r) win = side;
        side = side === 'a' ? 'b' : 'a';
      }
      board.highlight([win]);
      const r = board.settle(k => k === win ? (k === 'a' ? 1.9 : 2) : 0);
      showResult(msg, r.payout, r.stake, win === 'a' ? 'Andar gewinnt' : 'Bahar gewinnt');
      board.lock(false); $('[data-go]', ui).disabled = false;
    };
  }
});

/* ---------- Rot oder Schwarz (Risikoleiter) ---------- */
Games.register({
  id: 'rot-schwarz', rank: 48, name: 'Rot oder Schwarz', cat: 'Karten', icon: '♥️',
  desc: 'Errate Farbe (×2) oder Symbol (×4) der nächsten Karte – und riskiere weiter.',
  rules: `Farbe richtig: Gewinn ×2 · Symbol richtig: Gewinn ×4. Nach jedem Treffer kannst du den Gewinn kassieren oder weiter riskieren.`,
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center"><div class="hand" data-c></div>
      <div class="big-mult" data-pot style="font-size:2rem">–</div><div class="hand" data-hist style="min-height:80px"></div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div><button class="btn btn-gold" data-a="start">Start</button></div>
      <div class="controls">
        <button class="btn btn-red" data-g="red" disabled>Rot ×2</button><button class="btn" style="background:#111" data-g="black" disabled>Schwarz ×2</button>
        ${SUITS.map(s => `<button class="btn" data-g="${s}" disabled style="${s === '♥' || s === '♦' ? 'color:#ff6b6b' : ''}">${s} ×4</button>`).join('')}
        <button class="btn btn-blue" data-a="cash" disabled>Kassieren</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const msg = $('.msg', ui);
    let pot = 0, stake = 0, active = false, hist = [];
    function render() {
      $$('[data-g]', ui).forEach(b => b.disabled = !active);
      $('[data-a="cash"]', ui).disabled = !active || pot <= stake;
      $('[data-a="start"]', ui).disabled = active; bet.disable(active);
      $('[data-pot]', ui).textContent = active ? coin(pot) : '–';
      $('[data-hist]', ui).innerHTML = hist.slice(-12).map(c => cardHTML(c, { cls: 'sm' })).join('');
    }
    $('[data-a="start"]', ui).onclick = () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      pot = stake; active = true; hist = []; $('[data-c]', ui).innerHTML = cardHTML(null); setMsg(msg, 'Wähle Farbe oder Symbol!'); render();
    };
    $('[data-a="cash"]', ui).onclick = () => { active = false; Wallet.give(pot); showResult(msg, pot, stake); render(); };
    $$('[data-g]', ui).forEach(b => b.onclick = () => {
      const g = b.dataset.g, c = { r: randInt(2, 14), s: pick(SUITS) }, red = c.s === '♥' || c.s === '♦';
      $('[data-c]', ui).innerHTML = cardHTML(c); hist.push(c);
      const ok = g === 'red' ? red : g === 'black' ? !red : c.s === g;
      if (ok) { pot = round2(pot * (g.length > 1 ? 2 : 4)); setMsg(msg, `Treffer! Topf: ${coin(pot)}`, 'win'); }
      else { active = false; showResult(msg, 0, stake); pot = 0; }
      render();
    });
    render();
  }
});
