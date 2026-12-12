'use strict';
/* =========================== Party: Busfahren + digitales Kartendeck =========================== */

Games.register({
  id: 'busfahren', rank: 51, name: 'Busfahren', cat: 'Party', icon: '🚌', party: true,
  desc: 'Der Trinkspiel-Klassiker für Partys – kein Kartendeck nötig. Ohne Spielgeld.',
  rules: `<b>Ablauf (5 Karten):</b><br>
    1. <b>Rot oder Schwarz?</b><br>
    2. <b>Höher oder tiefer</b> als Karte 1?<br>
    3. <b>Dazwischen oder nicht dazwischen</b> (zwischen Karte 1 und 2)?<br>
    4. <b>Höher oder tiefer</b> als Karte 3?<br>
    5. <b>Welches Symbol?</b> (♠ ♥ ♦ ♣)<br>
    Falsch geraten = trinken und wieder bei Karte 1 anfangen. Wer alle 5 schafft, ist aus dem Bus ausgestiegen.<br>
    Kartenwerte: 2 bis 10, Bube, Dame, König, Ass (Ass ist hoch). Gezogen wird aus einem echten gemischten Stapel ohne Zurücklegen.
    In den Einstellungen legst du fest, wie viele Schlucke es gibt und ob eine gleiche Karte als falsch zählt.<br>
    <i>Trinkt verantwortungsvoll – Wasser und alkoholfreie Getränke zählen genauso. Alkohol erst ab 18.</i>`,
  render(root) {
    const KEY = 'busfahren-v1';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
    const saved = load();
    const S = {
      players: saved.players || [],
      cur: saved.cur || 0,
      sipsMode: saved.sipsMode || 'step', // 'step' = Stufe 1–5, 'fixed' = feste Anzahl
      fixed: saved.fixed || 2,
      tieWrong: saved.tieWrong !== false
    };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ players: S.players, cur: S.cur, sipsMode: S.sipsMode, fixed: S.fixed, tieWrong: S.tieWrong })); } catch {} };

    const isRed = c => c.s === '♥' || c.s === '♦';
    const STEPS = [
      { title: 'Rot oder Schwarz?', opts: [['red', 'Rot', 'btn-red'], ['black', 'Schwarz', '']] },
      { title: 'Höher oder tiefer als {0}?', opts: [['hi', 'Höher ▲', 'btn-green'], ['lo', 'Tiefer ▼', 'btn-blue']] },
      { title: 'Dazwischen oder nicht dazwischen ({0} und {1})?', opts: [['in', 'Dazwischen', 'btn-green'], ['out', 'Nicht dazwischen', 'btn-blue']] },
      { title: 'Höher oder tiefer als {2}?', opts: [['hi', 'Höher ▲', 'btn-green'], ['lo', 'Tiefer ▼', 'btn-blue']] },
      { title: 'Welches Symbol?', opts: SUITS.map(s => [s, s, '']) }
    ];

    const ui = h(`<div>
      <div class="panel bf-players">
        <div class="row" style="justify-content:space-between">
          <span class="label">Spieler</span>
          <form class="row" data-add style="gap:6px"><input type="text" maxlength="20" placeholder="Name hinzufügen …" class="bf-input"><button class="btn btn-gold" type="submit">+</button></form>
        </div>
        <div class="bf-chips" data-list></div>
      </div>
      <div class="table center" style="margin-top:14px">
        <div class="bf-driver" data-driver></div>
        <div class="bf-slots" data-slots></div>
        <div class="bf-question" data-q></div>
        <div class="row bf-answers" data-ans></div>
        <div class="bf-result" data-res></div>
        <div class="muted" data-deck style="margin-top:12px"></div>
      </div>
      <div class="controls">
        <button class="btn" data-a="restart">Runde neu starten</button>
        <button class="btn" data-a="next">Nächster Spieler →</button>
        <button class="btn" data-a="shuffle">Stapel neu mischen</button>
      </div>
      <details class="rules" style="margin-top:14px"><summary>Einstellungen</summary>
        <div class="col" style="margin-top:8px">
          <label><input type="radio" name="bf-sips" value="step"> Schlucke je nach Stufe (Karte 1 = 1 Schluck … Karte 5 = 5 Schlucke)</label>
          <label><input type="radio" name="bf-sips" value="fixed"> Immer <input type="number" min="1" max="20" data-fixed style="width:60px"> Schluck(e)</label>
          <label><input type="checkbox" data-tie> Gleicher Wert (bzw. Wert auf der Grenze) zählt als falsch</label>
          <button class="btn btn-danger" data-a="reset" style="align-self:flex-start">Spieler & Zähler zurücksetzen</button>
        </div>
      </details>
    </div>`);
    root.appendChild(ui);
    root.appendChild(deckTool());

    let deck = newDeck(1), run = [], step = 0, phase = 'ask'; // ask | wrong | done
    const draw = () => { if (!deck.length) { deck = newDeck(1); toast('Stapel leer – neu gemischt!'); } return deck.pop(); };
    const player = () => S.players[S.cur] || { name: 'Spieler', sips: 0, tries: 0, outs: 0 };
    const esc = t => String(t).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
    const sipsFor = st => S.sipsMode === 'fixed' ? S.fixed : st + 1;

    function renderPlayers() {
      $('[data-list]', ui).innerHTML = S.players.length
        ? S.players.map((p, i) => `<span class="bf-chip ${i === S.cur ? 'cur' : ''}" data-i="${i}">${i === S.cur ? '🚌 ' : ''}${esc(p.name)} <small>🍺 ${p.sips} · 🏁 ${p.outs}</small><button data-del="${i}" title="Entfernen">×</button></span>`).join('')
        : '<span class="muted">Noch keine Spieler – füge Namen hinzu (optional). Klick auf einen Namen macht ihn zum Busfahrer.</span>';
    }
    function render() {
      const p = player();
      $('[data-driver]', ui).innerHTML = `Busfahrer: <b>${esc(p.name)}</b>`;
      $('[data-slots]', ui).innerHTML = [0, 1, 2, 3, 4].map(i => `<div class="bf-slot ${i === step && phase === 'ask' ? 'active' : ''}">
          ${run[i] ? cardHTML(run[i], { cls: 'xl' + (run[i].bad ? ' bad' : run[i].ok ? ' glow' : '') }) : cardHTML(null, { cls: 'xl' + (i === step && phase === 'ask' ? '' : ' dim') })}
          <span>${i + 1}</span></div>`).join('');
      const st = STEPS[step];
      $('[data-q]', ui).textContent = phase === 'ask'
        ? `Karte ${step + 1}: ` + st.title.replace(/\{(\d)\}/g, (_, k) => run[k] ? cardName(run[k]) : '')
        : '';
      $('[data-ans]', ui).innerHTML = phase === 'ask'
        ? st.opts.map(([v, l, c]) => `<button class="btn btn-big ${c} ${step === 4 && (v === '♥' || v === '♦') ? 'bf-red' : ''}" data-v="${v}">${l}</button>`).join('')
        : `<button class="btn btn-gold btn-big" data-a="${phase === 'done' ? 'next' : 'restart'}">${phase === 'done' ? 'Nächster Busfahrer →' : 'Nochmal von vorne'}</button>`;
      $('[data-deck]', ui).textContent = `Im Stapel: ${deck.length} von 52 Karten`;
      renderPlayers();
    }
    function check(v, c) {
      const tie = S.tieWrong ? false : true; // Ergebnis bei Gleichstand
      if (step === 0) return (v === 'red') === isRed(c);
      if (step === 1 || step === 3) {
        const ref = run[step === 1 ? 0 : 2].r;
        if (c.r === ref) return tie;
        return v === 'hi' ? c.r > ref : c.r < ref;
      }
      if (step === 2) {
        const lo = Math.min(run[0].r, run[1].r), hi = Math.max(run[0].r, run[1].r);
        if (c.r === lo || c.r === hi) return tie;
        const inside = c.r > lo && c.r < hi;
        return v === 'in' ? inside : !inside;
      }
      return c.s === v;
    }
    function answer(v) {
      if (phase !== 'ask') return;
      const c = draw(), ok = check(v, c), p = S.players[S.cur];
      run[step] = { ...c, ok, bad: !ok };
      const res = $('[data-res]', ui);
      if (!ok) {
        const n = sipsFor(step);
        if (p) { p.sips += n; p.tries++; }
        phase = 'wrong';
        res.className = 'bf-result lose';
        res.innerHTML = `❌ Falsch! ${cardName(c)} – <b>${esc(player().name)} trinkt ${n} Schluck${n > 1 ? 'e' : ''}</b> 🍺<br><small>Zurück zu Karte 1.</small>`;
      } else if (step === 4) {
        if (p) { p.outs++; p.tries++; }
        phase = 'done';
        res.className = 'bf-result win';
        res.innerHTML = `🎉 ${esc(player().name)} ist aus dem Bus ausgestiegen!`;
      } else {
        step++;
        res.className = 'bf-result win'; res.textContent = `✔ Richtig: ${cardName(c)}`;
      }
      save(); render();
    }
    function restart() { run = []; step = 0; phase = 'ask'; $('[data-res]', ui).textContent = ''; render(); }

    ui.addEventListener('click', e => {
      const v = e.target.closest('[data-v]'); if (v) return answer(v.dataset.v);
      const del = e.target.closest('[data-del]');
      if (del) { S.players.splice(+del.dataset.del, 1); if (S.cur >= S.players.length) S.cur = 0; save(); return render(); }
      const chip = e.target.closest('.bf-chip');
      if (chip) { S.cur = +chip.dataset.i; save(); return restart(); }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'restart') restart();
      if (a === 'next') { if (S.players.length) S.cur = (S.cur + 1) % S.players.length; save(); restart(); }
      if (a === 'shuffle') { deck = newDeck(1); toast('Stapel neu gemischt (52 Karten).'); restart(); }
      if (a === 'reset') { S.players.forEach(p => { p.sips = 0; p.tries = 0; p.outs = 0; }); save(); render(); toast('Zähler zurückgesetzt.'); }
    });
    $('[data-add]', ui).onsubmit = e => {
      e.preventDefault(); const inp = $('input', e.target); const n = inp.value.trim();
      if (!n) return;
      S.players.push({ name: n, sips: 0, tries: 0, outs: 0 }); inp.value = ''; save(); render();
    };
    $$('[name="bf-sips"]', ui).forEach(r => { r.checked = r.value === S.sipsMode; r.onchange = () => { S.sipsMode = r.value; save(); }; });
    const fx = $('[data-fixed]', ui); fx.value = S.fixed; fx.oninput = () => { S.fixed = Math.max(1, Math.min(20, +fx.value || 1)); save(); };
    const tie = $('[data-tie]', ui); tie.checked = S.tieWrong; tie.onchange = () => { S.tieWrong = tie.checked; save(); };
    render();
  }
});

/* Freies digitales Kartendeck für beliebige Kartenspiele */
function deckTool() {
  const el = h(`<div class="panel" style="margin-top:22px">
    <h3>🃏 Digitales Kartendeck</h3>
    <p class="muted" style="margin-top:0">Kein Kartenspiel zur Hand? Hier ziehst du Karten für jedes andere Spiel – gemischt, ohne Zurücklegen.</p>
    <div class="row" style="align-items:flex-start;gap:24px">
      <div class="col" style="align-items:center">
        <div data-card>${cardHTML(null, { cls: 'xl' })}</div>
        <div class="muted" data-info></div>
      </div>
      <div class="col" style="flex:1 1 260px">
        <div class="row" style="justify-content:flex-start">
          <button class="btn btn-gold btn-big" data-d="draw">Karte ziehen</button>
          <button class="btn" data-d="undo">Zurücklegen</button>
          <button class="btn" data-d="shuffle">Neu mischen</button>
        </div>
        <div class="row" style="justify-content:flex-start">
          <label class="field" style="align-items:flex-start"><span class="label">Deck</span>
            <select data-size><option value="52">52 Karten (Poker/Rommé)</option><option value="32">32 Karten (Skat/Mau-Mau)</option><option value="36">36 Karten (ab 6)</option></select></label>
          <label style="margin-top:18px"><input type="checkbox" data-joker> + 2 Joker</label>
        </div>
        <div class="label">Gezogen</div>
        <div class="hand" data-hist style="justify-content:flex-start;min-height:80px"></div>
      </div>
    </div></div>`);
  let deck, drawn;
  const size = $('[data-size]', el), joker = $('[data-joker]', el);
  function build() {
    const min = { 52: 2, 36: 6, 32: 7 }[size.value];
    deck = newDeck(1, r => r >= min);
    if (joker.checked) deck.push({ joker: true, r: 0, s: '' }, { joker: true, r: 0, s: '' });
    shuffle(deck); drawn = []; paint();
  }
  function paint() {
    const last = drawn[drawn.length - 1];
    $('[data-card]', el).innerHTML = cardHTML(last || null, { cls: 'xl' });
    $('[data-info]', el).textContent = `${deck.length} im Stapel · ${drawn.length} gezogen`;
    $('[data-hist]', el).innerHTML = drawn.slice().reverse().map(c => cardHTML(c, { cls: 'sm' })).join('') || '<span class="muted">Noch keine Karte gezogen.</span>';
  }
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-d]')?.dataset.d; if (!a) return;
    if (a === 'draw') { if (!deck.length) return toast('Stapel ist leer – neu mischen.'); drawn.push(deck.pop()); }
    if (a === 'undo') { if (drawn.length) deck.push(drawn.pop()); }
    if (a === 'shuffle') { build(); return toast('Neu gemischt.'); }
    paint();
  });
  size.onchange = build; joker.onchange = build;
  build();
  return el;
}
