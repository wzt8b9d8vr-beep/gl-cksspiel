'use strict';
/* =========================== Wetten: Rennen & Sport =========================== */

/* ---------- Rennen (Pferde / Hunde) ---------- */
function raceGame(def) {
  Games.register({
    ...def, cat: 'Wetten',
    rules: `Vor jedem Rennen werden die Quoten (Dezimalquoten) aus den Siegchancen der Starter berechnet.
      Setze auf einen oder mehrere Starter. Gewinnt dein Starter, erhältst du Einsatz × Quote.`,
    render(root, ctx) {
      const N = def.names.length > 8 ? 8 : def.names.length, FIN = 100;
      const ui = h(`<div><div class="track ${def.trackClass || ''}" data-t></div><div class="msg"></div>
        <div class="panel" style="margin-top:14px" data-b></div>
        <div class="controls"><button class="btn btn-gold btn-big" data-go>Rennen starten</button><button class="btn" data-new>Neues Starterfeld</button></div></div>`);
      root.appendChild(ui);
      const track = $('[data-t]', ui), msg = $('.msg', ui), go = $('[data-go]', ui);
      let field, board;
      const step = s => 1.5 + 0.15 * s + (Math.random() - 0.5) * 2.6;
      function simulate(str) {
        const p = str.map(() => 0), hist = [];
        while (true) {
          for (let i = 0; i < p.length; i++) p[i] += Math.max(0.2, step(str[i]));
          hist.push([...p]);
          const max = Math.max(...p);
          if (max >= FIN) return { winner: p.indexOf(max), hist };
        }
      }
      function newField() {
        const names = shuffle([...def.names]).slice(0, N);
        const str = names.map(() => Math.random());
        const wins = new Array(N).fill(0), SIM = 2500;
        for (let k = 0; k < SIM; k++) wins[simulate(str).winner]++;
        const odds = wins.map(w => Math.min(100, Math.max(1.1, Math.round(0.9 / Math.max(w, 1) * SIM * 10) / 10)));
        field = { names, str, odds };
        track.innerHTML = names.map((n, i) => `<div class="lane"><span class="lane-no">${i + 1}</span><span class="runner" data-r="${i}" style="left:14px">${def.emoji}</span></div>`).join('') + '<div class="finish"></div>';
        board = BetBoard({ spots: names.map((n, i) => ({ key: 'r' + i, label: `${i + 1}. ${n}`, sub: `Quote ${odds[i].toFixed(1).replace('.', ',')}` })), cols: 'repeat(auto-fill,minmax(150px,1fr))' });
        $('[data-b]', ui).innerHTML = ''; $('[data-b]', ui).appendChild(board.el);
      }
      newField();
      $('[data-new]', ui).onclick = () => { if (board.total()) return toast('Entferne zuerst deine Einsätze (Löschen).'); newField(); setMsg(msg, ''); };
      go.onclick = async () => {
        if (!board.total()) return toast('Setze zuerst Chips auf einen Starter.');
        board.lock(true); go.disabled = true; $('[data-new]', ui).disabled = true; setMsg(msg, 'Und los geht’s!');
        const { winner, hist } = simulate(field.str);
        const runners = $$('.runner', track), width = track.clientWidth - 90;
        for (const frame of hist) {
          if (!ctx.alive) break;
          frame.forEach((p, i) => runners[i].style.left = (14 + Math.min(p, FIN) / FIN * width) + 'px');
          await sleep(120);
        }
        board.highlight(['r' + winner]);
        const r = board.settle(k => k === 'r' + winner ? field.odds[winner] : 0);
        showResult(msg, r.payout, r.stake, `Sieger: ${winner + 1}. ${field.names[winner]} (Quote ${field.odds[winner].toFixed(1).replace('.', ',')})`);
        await sleep(2500);
        if (!ctx.alive) return;
        newField(); go.disabled = false; $('[data-new]', ui).disabled = false;
      };
    }
  });
}
raceGame({ id: 'pferderennen', rank: 9, name: 'Pferderennen', icon: '🏇', emoji: '🏇',
  desc: 'Setze auf dein Lieblingspferd und fiebere bis zur Ziellinie mit.',
  names: ['Blitz', 'Donnerhuf', 'Goldmähne', 'Sturmwind', 'Silberpfeil', 'Nachtfalke', 'Rote Rose', 'Glückspilz', 'Feuerteufel', 'Sternschnuppe', 'Wüstenwind', 'Eiskönigin'] });
raceGame({ id: 'hunderennen', rank: 30, name: 'Hunderennen', icon: '🐕', emoji: '🐕', trackClass: 'dog',
  desc: 'Windhunde auf der Bahn – welcher Hund ist am schnellsten?',
  names: ['Rakete', 'Flitzer', 'Turbo', 'Wirbelwind', 'Pfeil', 'Komet', 'Sausewind', 'Düsenjet'] });

/* ---------- Sportwetten (Fußball) ---------- */
Games.register({
  id: 'sportwetten', rank: 8, name: 'Sportwetten – Fußball', cat: 'Wetten', icon: '⚽',
  desc: 'Tippe auf simulierte Fußballspiele: Sieg, Unentschieden, Tore.',
  rules: `Die Partien zwischen fiktiven Teams werden simuliert. Die Quoten basieren auf der Teamstärke (Poisson-Modell).
    Wetten: 1 (Heimsieg), X (Unentschieden), 2 (Auswärtssieg), Über/Unter 2,5 Tore, Beide Teams treffen.`,
  render(root, ctx) {
    const TEAMS = ['FC Musterstadt', 'SV Glückauf', 'Borussia Zufall', 'Dynamo Würfel', 'Real Fortuna', 'Atlético Joker', 'Inter Pech', 'Sporting Jackpot', 'Union Dusel', 'Rot-Weiß Roulette', 'Eintracht Einsatz', 'TSV Treffer'];
    const ui = h(`<div><div class="table center">
        <div class="scoreboard"><span data-h></span><span class="score" data-s>0 : 0</span><span data-a></span></div>
        <div class="muted" data-min style="margin-top:6px">Anpfiff ausstehend</div>
        <div class="ticker" data-tk>Platziere deine Wetten und starte das Spiel.</div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div>
      <div class="controls"><button class="btn btn-gold btn-big" data-go>Anpfiff!</button><button class="btn" data-new>Andere Partie</button></div></div>`);
    root.appendChild(ui);
    const msg = $('.msg', ui), go = $('[data-go]', ui), tk = $('[data-tk]', ui);
    let match, board;
    const pois = (l, k) => Math.exp(-l) * Math.pow(l, k) / [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800][k];
    function samplePois(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
    function newMatch() {
      const [home, away] = shuffle([...TEAMS]);
      const rh = Math.random(), ra = Math.random();
      const lh = 1.45 * Math.exp((rh - ra) * 0.9), la = 1.15 * Math.exp((ra - rh) * 0.9);
      let p1 = 0, px = 0, p2 = 0, over = 0, btts = 0;
      for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
        const p = pois(lh, i) * pois(la, j);
        if (i > j) p1 += p; else if (i === j) px += p; else p2 += p;
        if (i + j >= 3) over += p; if (i > 0 && j > 0) btts += p;
      }
      const tot = p1 + px + p2;
      const q = p => Math.max(1.01, Math.floor(0.93 / p * 100) / 100);
      const probs = { '1': p1 / tot, 'X': px / tot, '2': p2 / tot, 'o': over, 'u': 1 - over, 'by': btts, 'bn': 1 - btts };
      const odds = {}; for (const k in probs) odds[k] = q(probs[k]);
      match = { home, away, lh, la, odds };
      $('[data-h]', ui).textContent = home; $('[data-a]', ui).textContent = away; $('[data-s]', ui).textContent = '0 : 0';
      $('[data-min]', ui).textContent = 'Anpfiff ausstehend'; tk.innerHTML = 'Platziere deine Wetten und starte das Spiel.';
      const o = k => 'Quote ' + odds[k].toFixed(2).replace('.', ',');
      board = BetBoard({ spots: [
        { key: '1', label: '1 – ' + home, sub: o('1') }, { key: 'X', label: 'X – Unentschieden', sub: o('X') }, { key: '2', label: '2 – ' + away, sub: o('2') },
        { key: 'o', label: 'Über 2,5 Tore', sub: o('o') }, { key: 'u', label: 'Unter 2,5 Tore', sub: o('u') }, { key: 'by', label: 'Beide treffen: Ja', sub: o('by') },
        { key: 'bn', label: 'Beide treffen: Nein', sub: o('bn') }], cols: 'repeat(auto-fill,minmax(170px,1fr))' });
      $('[data-b]', ui).innerHTML = ''; $('[data-b]', ui).appendChild(board.el);
    }
    newMatch();
    $('[data-new]', ui).onclick = () => { if (board.total()) return toast('Entferne zuerst deine Einsätze (Löschen).'); newMatch(); setMsg(msg, ''); };
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true; $('[data-new]', ui).disabled = true; setMsg(msg, '');
      const gh = samplePois(match.lh), ga = samplePois(match.la);
      const events = [...Array(gh).fill(0), ...Array(ga).fill(1)].map(t => ({ t, min: randInt(1, 90) })).sort((a, b) => a.min - b.min);
      let sh = 0, sa = 0; tk.innerHTML = '<div>⏱️ Anpfiff!</div>';
      for (let m = 1; m <= 90; m++) {
        if (!ctx.alive) break;
        $('[data-min]', ui).textContent = m + '. Minute';
        for (const e of events.filter(e => e.min === m)) {
          if (e.t === 0) sh++; else sa++;
          $('[data-s]', ui).textContent = `${sh} : ${sa}`;
          tk.insertAdjacentHTML('afterbegin', `<div>⚽ ${m}' – TOR für ${e.t === 0 ? match.home : match.away}! (${sh}:${sa})</div>`);
        }
        if (m === 45) tk.insertAdjacentHTML('afterbegin', `<div>⏸️ Halbzeit (${sh}:${sa})</div>`);
        await sleep(90);
      }
      tk.insertAdjacentHTML('afterbegin', `<div><b>🏁 Abpfiff: ${sh}:${sa}</b></div>`);
      $('[data-min]', ui).textContent = 'Spielende';
      const res = gh > ga ? '1' : gh === ga ? 'X' : '2';
      const won = new Set([res, gh + ga >= 3 ? 'o' : 'u', gh > 0 && ga > 0 ? 'by' : 'bn']);
      board.highlight([...won]);
      const r = board.settle(k => won.has(k) ? match.odds[k] : 0);
      showResult(msg, r.payout, r.stake, `Endstand ${gh}:${ga}`);
      $('[data-new]', ui).disabled = false; go.disabled = true;
      await sleep(3000); if (!ctx.alive) return;
      newMatch(); go.disabled = false;
    };
  }
});
