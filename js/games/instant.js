'use strict';
/* =========================== Instant- & Crash-Spiele =========================== */
const fmtX = m => m.toFixed(2).replace('.', ',') + '×';
/** Zufallsmultiplikator mit 1 % Hausvorteil (Crash/Limbo) */
const crashPoint = () => Math.max(1, Math.floor(99 / (1 - Math.random())) / 100);

/* ---------- Crash ---------- */
Games.register({
  id: 'crash', rank: 25, name: 'Crash', cat: 'Instant', icon: '🚀',
  desc: 'Die Rakete steigt und steigt – steig aus, bevor sie abstürzt!',
  rules: 'Der Multiplikator wächst, bis die Rakete zufällig abstürzt. Zahle vorher aus, um Einsatz × Multiplikator zu erhalten. Optional: automatisches Auszahlen bei einem Zielwert. Auszahlungsquote 99 %.',
  render(root, ctx) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center" style="position:relative">
        <canvas class="game-canvas" width="760" height="300"></canvas>
        <div class="big-mult" data-m style="position:absolute;top:30%;left:0;right:0">1,00×</div>
        <div class="msg"></div><div class="history" data-h></div></div>
      <div class="controls"><div data-bet></div>
        ${'<div class="field"><span class="label">Auto-Auszahlung bei</span><input type="number" min="1.01" step="0.01" placeholder="z. B. 2,00" data-auto></div>'}
        <button class="btn btn-gold btn-big" data-go>Starten</button>
        <button class="btn btn-green btn-big" data-cash disabled>Auszahlen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const cv = $('canvas', ui), g = cv.getContext('2d'), mEl = $('[data-m]', ui), msg = $('.msg', ui), go = $('[data-go]', ui), cash = $('[data-cash]', ui);
    let running = false, cashed = false, stake = 0, mult = 1, hist = [];
    function drawGraph(pts, crashed) {
      g.clearRect(0, 0, 760, 300);
      g.strokeStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 60); g.lineTo(760, i * 60); g.stroke(); }
      if (!pts.length) return;
      const maxT = Math.max(8, pts[pts.length - 1][0]), maxM = Math.max(2, pts[pts.length - 1][1]);
      const X = t => 20 + t / maxT * 700, Y = m => 280 - (m - 1) / (maxM - 1) * 250;
      g.beginPath(); g.moveTo(X(0), Y(1)); pts.forEach(([t, m]) => g.lineTo(X(t), Y(m)));
      g.strokeStyle = crashed ? '#e0484f' : '#f5c542'; g.lineWidth = 4; g.stroke();
      g.lineTo(X(pts[pts.length - 1][0]), 280); g.lineTo(X(0), 280); g.fillStyle = crashed ? 'rgba(224,72,79,.15)' : 'rgba(245,197,66,.15)'; g.fill();
      const [lt, lm] = pts[pts.length - 1]; g.font = '30px system-ui'; g.fillText(crashed ? '💥' : '🚀', X(lt) - 12, Y(lm) + 8);
    }
    drawGraph([]);
    go.onclick = () => {
      if (running) return; stake = bet.value; if (!Wallet.take(stake)) return;
      const cp = crashPoint(), auto = parseFloat(($('[data-auto]', ui).value || '').replace(',', '.'));
      running = true; cashed = false; mult = 1; go.disabled = true; cash.disabled = false; bet.disable(true);
      mEl.className = 'big-mult'; setMsg(msg, '');
      const t0 = performance.now(), pts = [];
      const step = () => {
        if (!ctx.alive) return;
        const t = (performance.now() - t0) / 1000;
        mult = Math.floor(Math.exp(0.12 * t) * 100) / 100;
        if (auto >= 1.01 && !cashed && mult >= auto) doCash(auto);
        if (mult >= cp) {
          mult = cp; pts.push([t, cp]); drawGraph(pts, true); running = false;
          mEl.textContent = fmtX(cp); if (!cashed) { mEl.classList.add('crashed'); showResult(msg, 0, stake, `Abgestürzt bei ${fmtX(cp)}`); }
          go.disabled = false; cash.disabled = true; bet.disable(false);
          hist.unshift(cp); $('[data-h]', ui).innerHTML = hist.slice(0, 14).map(x => `<span class="${x >= 2 ? 'w' : 'l'}">${fmtX(x)}</span>`).join('');
          return;
        }
        pts.push([t, mult]); drawGraph(pts, false); if (!cashed) mEl.textContent = fmtX(mult);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    function doCash(m) {
      if (!running || cashed) return; cashed = true; cash.disabled = true;
      const p = round2(stake * m); Wallet.give(p); mEl.textContent = fmtX(m); mEl.classList.add('cashed');
      showResult(msg, p, stake, `Ausgezahlt bei ${fmtX(m)}`);
    }
    cash.onclick = () => doCash(mult);
  }
});

/* ---------- Mines ---------- */
Games.register({
  id: 'mines', rank: 32, name: 'Mines', cat: 'Instant', icon: '💣',
  desc: 'Decke Diamanten auf und weiche den Minen aus – jeder Fund erhöht den Multiplikator.',
  rules: '5×5-Feld mit 1–24 Minen. Jeder aufgedeckte Diamant erhöht den Multiplikator. Triffst du eine Mine, ist der Einsatz verloren. Auszahlungsquote 99 %.',
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table"><div class="tilegrid" style="grid-template-columns:repeat(5,1fr);max-width:420px"></div>
      <div class="center" style="margin-top:12px">Multiplikator: <b data-m>1,00×</b> · Nächster: <b data-n>–</b></div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div><div data-mines></div>
        <button class="btn btn-gold btn-big" data-go>Starten</button><button class="btn btn-green btn-big" data-cash disabled>Auszahlen</button></div></div>`);
    const minesSel = field('Minen', `<select>${Array.from({ length: 24 }, (_, i) => `<option ${i + 1 === 3 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>`);
    $('[data-bet]', ui).appendChild(bet.el); $('[data-mines]', ui).appendChild(minesSel); root.appendChild(ui);
    const grid = $('.tilegrid', ui), msg = $('.msg', ui), go = $('[data-go]', ui), cash = $('[data-cash]', ui);
    let mines = new Set(), opened = new Set(), active = false, stake = 0, M = 3;
    const multFor = k => k === 0 ? 1 : Math.floor(0.99 * comb(25, k) / comb(25 - M, k) * 100) / 100;
    function paint(revealAll) {
      grid.innerHTML = '';
      for (let i = 0; i < 25; i++) {
        const isM = mines.has(i), o = opened.has(i);
        const b = h(`<button class="mtile ${o ? (isM ? 'bomb' : 'gem') : revealAll ? (isM ? 'bomb revealed' : 'gem revealed') : ''}" data-i="${i}">${o || revealAll ? (isM ? '💣' : '💎') : ''}</button>`);
        b.disabled = !active || o; grid.appendChild(b);
      }
      $('[data-m]', ui).textContent = fmtX(multFor(opened.size));
      $('[data-n]', ui).textContent = active && opened.size < 25 - M ? fmtX(multFor(opened.size + 1)) : '–';
      cash.disabled = !active || opened.size === 0; go.disabled = active; bet.disable(active); $('select', minesSel).disabled = active;
    }
    go.onclick = () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      M = +$('select', minesSel).value; mines = new Set(shuffle([...Array(25).keys()]).slice(0, M)); opened = new Set(); active = true; setMsg(msg, ''); paint();
    };
    grid.onclick = e => {
      const b = e.target.closest('.mtile'); if (!b || !active) return;
      const i = +b.dataset.i; opened.add(i);
      if (mines.has(i)) { active = false; paint(true); showResult(msg, 0, stake, 'BOOM!'); return; }
      if (opened.size === 25 - M) { active = false; const p = stake * multFor(opened.size); Wallet.give(p); paint(true); showResult(msg, p, stake, 'Alle Diamanten gefunden'); return; }
      paint();
    };
    cash.onclick = () => { if (!active) return; active = false; const p = stake * multFor(opened.size); Wallet.give(p); paint(true); showResult(msg, p, stake, `Ausgezahlt bei ${fmtX(multFor(opened.size))}`); };
    paint();
  }
});

/* ---------- Plinko ---------- */
Games.register({
  id: 'plinko', rank: 26, name: 'Plinko', cat: 'Instant', icon: '🔻',
  desc: 'Lass die Kugel durch das Nagelbrett fallen – wo landet sie?',
  rules: 'Wähle Reihen (8/12/16) und Risiko. Die Kugel springt an jedem Stift zufällig nach links oder rechts und landet in einem Fach mit Multiplikator. Mehrere Kugeln gleichzeitig möglich.',
  render(root, ctx) {
    const TABLE = {
      8: { low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6], mid: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13], high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29] },
      12: { low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10], mid: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33], high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170] },
      16: { low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16], mid: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110], high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000] }
    };
    const bet = betBox(5);
    const rowsF = field('Reihen', '<select><option>8</option><option selected>12</option><option>16</option></select>');
    const riskF = field('Risiko', '<select><option value="low">Niedrig</option><option value="mid" selected>Mittel</option><option value="high">Hoch</option></select>');
    const ui = h(`<div><div class="table" style="padding:10px"><canvas class="game-canvas" width="760" height="560"></canvas><div class="msg"></div><div class="history" data-h></div></div>
      <div class="controls"><div data-bet></div><div data-r></div><div data-k></div><button class="btn btn-gold btn-big" data-go>Kugel fallen lassen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); $('[data-r]', ui).appendChild(rowsF); $('[data-k]', ui).appendChild(riskF); root.appendChild(ui);
    const cv = $('canvas', ui), g = cv.getContext('2d'), msg = $('.msg', ui), hist = [];
    let balls = [], hitSlot = {}, raf = 0;
    const cfg = () => ({ rows: +$('select', rowsF).value, risk: $('select', riskF).value });
    const geo = rows => { const top = 40, gap = Math.min(44, 470 / rows), w = gap; return { top, gap, w, x0: 380 }; };
    const slotColor = m => m >= 10 ? '#e0484f' : m >= 2 ? '#e67e22' : m >= 1 ? '#f5c542' : '#35c97a';
    function draw() {
      const { rows, risk } = cfg(), { top, gap, w, x0 } = geo(rows), mults = TABLE[rows][risk];
      g.clearRect(0, 0, 760, 560);
      g.fillStyle = '#fff';
      for (let r = 0; r < rows; r++) for (let i = 0; i <= r + 2; i++) {
        const x = x0 + (i - (r + 2) / 2) * w, y = top + r * gap;
        g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
      }
      const sy = top + rows * gap;
      mults.forEach((m, i) => {
        const x = x0 + (i - rows / 2) * w; const lift = hitSlot[i] && performance.now() - hitSlot[i] < 250 ? 5 : 0;
        g.fillStyle = slotColor(m); g.fillRect(x - w / 2 + 2, sy - 2 + lift, w - 4, 26);
        g.fillStyle = '#111'; g.font = `bold ${rows === 16 ? 10 : 12}px system-ui`; g.textAlign = 'center'; g.fillText(m + '×', x, sy + 15 + lift);
      });
      for (const b of balls) { g.fillStyle = '#ff5ea8'; g.beginPath(); g.arc(b.x, b.y, 7, 0, Math.PI * 2); g.fill(); }
    }
    function loop() {
      if (!ctx.alive) return;
      const now = performance.now();
      for (const b of balls) {
        const { top, gap, w, x0 } = geo(b.rows);
        const seg = Math.min(b.path.length, (now - b.t0) / 140);
        const k = Math.floor(seg), f = seg - k;
        let pos = 0; for (let i = 0; i < k; i++) pos += b.path[i];
        const xA = x0 + (pos - k / 2) * w, yA = top + (k - 1) * gap;
        if (k >= b.path.length) { b.x = xA; b.y = top + b.rows * gap - 6; if (!b.done) { b.done = true; b.onEnd(pos); } continue; }
        const xB = x0 + (pos + b.path[k] - (k + 1) / 2) * w, yB = top + k * gap;
        b.x = xA + (xB - xA) * f; b.y = yA + (yB - yA) * f - Math.sin(f * Math.PI) * gap * 0.35;
      }
      balls = balls.filter(b => !b.done || now - b.doneAt < 300);
      draw();
      raf = requestAnimationFrame(loop);
    }
    ctx.onLeave(() => cancelAnimationFrame(raf));
    loop();
    [rowsF, riskF].forEach(f => $('select', f).onchange = () => { if (balls.some(b => !b.done)) toast('Warte, bis alle Kugeln gelandet sind.'); });
    $('[data-go]', ui).onclick = () => {
      const { rows, risk } = cfg(); const b = bet.value; if (!Wallet.take(b)) return;
      const path = Array.from({ length: rows }, () => Math.random() < .5 ? 0 : 1);
      const ball = { rows, path, t0: performance.now(), x: 380, y: 0, done: false };
      ball.onEnd = slot => {
        ball.doneAt = performance.now(); hitSlot[slot] = performance.now();
        if (!balls.some(x => !x.done)) $('select', rowsF).disabled = $('select', riskF).disabled = false;
        const m = TABLE[rows][risk][slot], p = round2(b * m);
        Wallet.give(p); showResult(msg, p, b, `${m}×`);
        hist.unshift(m); $('[data-h]', ui).innerHTML = hist.slice(0, 16).map(x => `<span style="background:${slotColor(x)};color:#111">${x}×</span>`).join('');
      };
      balls.push(ball);
      $('select', rowsF).disabled = $('select', riskF).disabled = true;
    };
  }
});

/* ---------- Limbo ---------- */
Games.register({
  id: 'limbo', rank: 43, name: 'Limbo', cat: 'Instant', icon: '🎯',
  desc: 'Wähle einen Ziel-Multiplikator – erreicht der Zufallswert ihn, gewinnst du.',
  rules: 'Ein zufälliger Multiplikator wird erzeugt (1,00× bis 1.000.000×). Liegt er auf oder über deinem Ziel, erhältst du Einsatz × Ziel. Gewinnchance = 99 % / Ziel.',
  render(root) {
    const bet = betBox(10);
    const target = field('Ziel-Multiplikator', '<input type="number" min="1.01" max="1000000" step="0.01" value="2">');
    const ui = h(`<div><div class="table center"><div class="big-mult" data-m>1,00×</div><div class="muted" data-c></div><div class="msg"></div><div class="history" data-h></div></div>
      <div class="controls"><div data-bet></div><div data-t></div><button class="btn btn-gold btn-big" data-go>Spielen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); $('[data-t]', ui).appendChild(target); root.appendChild(ui);
    const mEl = $('[data-m]', ui), msg = $('.msg', ui), go = $('[data-go]', ui), inp = $('input', target), hist = [];
    const upd = () => { const t = Math.max(1.01, +inp.value || 2); $('[data-c]', ui).textContent = `Gewinnchance: ${(99 / t).toFixed(2).replace('.', ',')} % · Gewinn: ${coin(bet.value * t)}`; };
    inp.oninput = upd; bet.el.addEventListener('input', upd); upd();
    go.onclick = async () => {
      const t = Math.min(1e6, Math.max(1.01, +inp.value || 2)); const b = bet.value; if (!Wallet.take(b)) return;
      go.disabled = true; mEl.className = 'big-mult'; setMsg(msg, '');
      const r = crashPoint();
      for (let i = 1; i <= 15; i++) { mEl.textContent = fmtX(1 + (r - 1) * i / 15); await sleep(25); }
      mEl.textContent = fmtX(r);
      const win = r >= t; mEl.classList.add(win ? 'cashed' : 'crashed');
      if (win) Wallet.give(b * t); showResult(msg, win ? b * t : 0, b, `${fmtX(r)} (Ziel ${fmtX(t)})`);
      hist.unshift([r, win]); $('[data-h]', ui).innerHTML = hist.slice(0, 14).map(([x, w]) => `<span class="${w ? 'w' : 'l'}">${fmtX(x)}</span>`).join('');
      go.disabled = false;
    };
  }
});

/* ---------- Tower ---------- */
Games.register({
  id: 'tower', rank: 44, name: 'Tower', cat: 'Instant', icon: '🗼',
  desc: 'Klettere Stufe für Stufe nach oben – aber tritt nicht auf die Falle.',
  rules: 'Auf jeder der 8 Stufen musst du ein sicheres Feld wählen. Leicht: 4 Felder/1 Falle · Mittel: 3/1 · Schwer: 2/1 · Experte: 3/2. Auszahlung jederzeit möglich (98 % Quote).',
  render(root) {
    const MODES = { easy: [4, 1, 'Leicht'], mid: [3, 1, 'Mittel'], hard: [2, 1, 'Schwer'], expert: [3, 2, 'Experte'] };
    const LEVELS = 8;
    const bet = betBox(10);
    const modeF = field('Schwierigkeit', `<select>${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === 'mid' ? 'selected' : ''}>${v[2]}</option>`).join('')}</select>`);
    const ui = h(`<div><div class="table"><div data-t style="max-width:420px;margin:0 auto;display:flex;flex-direction:column-reverse;gap:6px"></div>
      <div class="center" style="margin-top:10px">Multiplikator: <b data-m>1,00×</b></div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div><div data-mode></div><button class="btn btn-gold btn-big" data-go>Starten</button><button class="btn btn-green btn-big" data-cash disabled>Auszahlen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); $('[data-mode]', ui).appendChild(modeF); root.appendChild(ui);
    const tower = $('[data-t]', ui), msg = $('.msg', ui), go = $('[data-go]', ui), cash = $('[data-cash]', ui);
    let mode = 'mid', level = 0, traps = [], picks = [], active = false, stake = 0, revealAll = false;
    const multAt = l => { const [t, b] = MODES[mode]; return Math.floor(0.98 * Math.pow(t / (t - b), l) * 100) / 100; };
    function paint() {
      const [tiles] = MODES[mode]; tower.innerHTML = '';
      for (let l = 0; l < LEVELS; l++) {
        const row = h(`<div style="display:grid;grid-template-columns:60px repeat(${tiles},1fr);gap:6px;align-items:center"><span class="muted" style="font-size:.8rem">${fmtX(multAt(l + 1))}</span></div>`);
        for (let i = 0; i < tiles; i++) {
          const picked = picks[l] === i, trap = traps[l] && traps[l].has(i), show = picked || (revealAll && traps[l]);
          const b = h(`<button class="mtile ${show ? (trap ? 'bomb' : 'gem') : ''} ${!picked && show ? 'revealed' : ''} ${active && l === level ? 'active-row' : ''}" style="aspect-ratio:auto;height:44px;font-size:1.3rem" data-l="${l}" data-i="${i}">${show ? (trap ? '💀' : '⭐') : ''}</button>`);
          b.disabled = !(active && l === level); row.appendChild(b);
        }
        tower.appendChild(row);
      }
      $('[data-m]', ui).textContent = fmtX(level ? multAt(level) : 1);
      cash.disabled = !active || level === 0; go.disabled = active; bet.disable(active); $('select', modeF).disabled = active;
    }
    $('select', modeF).onchange = e => { mode = e.target.value; picks = []; traps = []; level = 0; revealAll = false; paint(); };
    go.onclick = () => {
      stake = bet.value; if (!Wallet.take(stake)) return;
      const [t, b] = MODES[mode];
      traps = Array.from({ length: LEVELS }, () => new Set(shuffle([...Array(t).keys()]).slice(0, b)));
      picks = []; level = 0; active = true; revealAll = false; setMsg(msg, ''); paint();
    };
    tower.onclick = e => {
      const b = e.target.closest('.mtile'); if (!b || !active) return;
      const l = +b.dataset.l, i = +b.dataset.i; if (l !== level) return;
      picks[l] = i;
      if (traps[l].has(i)) { active = false; revealAll = true; paint(); showResult(msg, 0, stake, 'Falle!'); return; }
      level++;
      if (level === LEVELS) { active = false; revealAll = true; const p = stake * multAt(level); Wallet.give(p); paint(); showResult(msg, p, stake, 'Spitze erreicht!'); return; }
      paint();
    };
    cash.onclick = () => { if (!active) return; active = false; revealAll = true; const p = stake * multAt(level); Wallet.give(p); paint(); showResult(msg, p, stake, `Ausgezahlt bei ${fmtX(multAt(level))}`); };
    paint();
  }
});

/* ---------- Dice (Über/Unter) ---------- */
Games.register({
  id: 'dice', rank: 33, name: 'Dice (Über/Unter)', cat: 'Würfel', icon: '🎰',
  desc: 'Wähle deine Gewinnchance: Liegt der Wurf über oder unter deiner Zahl?',
  rules: 'Es wird eine Zahl von 0,00 bis 99,99 gewürfelt. Wähle eine Grenze und ob der Wurf darüber oder darunter liegen soll. Multiplikator = 99 / Gewinnchance.',
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center">
        <div class="big-mult" data-r>50,00</div>
        <div class="dice-bar" data-bar><div class="dice-marker" data-mk style="left:50%">50</div></div>
        <input type="range" class="range" min="2" max="98" step="1" value="50" data-s>
        <div class="row" style="margin-top:10px;gap:24px"><div>Grenze: <b data-v>50</b></div><div>Chance: <b data-c></b></div><div>Multiplikator: <b data-x></b></div></div>
        <div class="msg"></div></div>
      <div class="controls"><div data-bet></div><button class="btn btn-blue" data-dir="under">Unter</button><button class="btn active" data-dir="over">Über</button>
        <button class="btn btn-gold btn-big" data-go>Würfeln</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const s = $('[data-s]', ui), msg = $('.msg', ui), go = $('[data-go]', ui);
    let dir = 'over';
    const chance = () => dir === 'over' ? 100 - +s.value : +s.value;
    function upd() {
      const v = +s.value, c = chance();
      $('[data-v]', ui).textContent = v; $('[data-c]', ui).textContent = c + ' %'; $('[data-x]', ui).textContent = fmtX(99 / c);
      $('[data-bar]', ui).style.background = dir === 'over'
        ? `linear-gradient(90deg, #e0484f ${v}%, #35c97a ${v}%)` : `linear-gradient(90deg, #35c97a ${v}%, #e0484f ${v}%)`;
      $$('[data-dir]', ui).forEach(b => b.classList.toggle('active', b.dataset.dir === dir));
    }
    s.oninput = upd;
    $$('[data-dir]', ui).forEach(b => b.onclick = () => { dir = b.dataset.dir; upd(); });
    go.onclick = async () => {
      const b = bet.value; if (!Wallet.take(b)) return;
      go.disabled = true;
      const r = rand(10000) / 100, v = +s.value, win = dir === 'over' ? r > v : r < v;
      $('[data-mk]', ui).style.left = r + '%'; $('[data-mk]', ui).textContent = r.toFixed(2).replace('.', ',');
      $('[data-r]', ui).textContent = r.toFixed(2).replace('.', ',');
      $('[data-r]', ui).className = 'big-mult ' + (win ? 'cashed' : 'crashed');
      const p = win ? round2(b * 99 / chance()) : 0;
      Wallet.give(p); showResult(msg, p, b);
      await sleep(400); go.disabled = false;
    };
    upd();
  }
});

/* ---------- Münzwurf ---------- */
function coinHTML(cls = '') { return `<div class="coin ${cls}"><div class="face">KOPF</div><div class="face tails">ZAHL</div></div>`; }
Games.register({
  id: 'muenzwurf', rank: 34, name: 'Münzwurf', cat: 'Instant', icon: '🪙',
  desc: 'Kopf oder Zahl? Die einfachste Wette der Welt.',
  rules: 'Errate die Seite der Münze. Richtig: 1,98× Einsatz. Nach einem Treffer kannst du den Gewinn für eine Serie stehen lassen.',
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table center"><div class="coin-stage">${coinHTML()}</div><div data-s class="muted"></div><div class="msg"></div><div class="history" data-h></div></div>
      <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-g="0">Kopf</button><button class="btn btn-big" data-g="1">Zahl</button>
        <button class="btn btn-green" data-cash disabled>Serie kassieren</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const c = $('.coin', ui), msg = $('.msg', ui), cash = $('[data-cash]', ui), hist = [];
    let rot = 0, pot = 0, stake = 0, busy = false;
    const updS = () => { $('[data-s]', ui).textContent = pot ? `Serie: ${coin(pot)} – weiter tippen oder kassieren` : ''; cash.disabled = !pot || busy; bet.disable(!!pot); };
    $$('[data-g]', ui).forEach(b => b.onclick = async () => {
      if (busy) return;
      if (!pot) { stake = bet.value; if (!Wallet.take(stake)) return; pot = stake; }
      busy = true; updS(); $$('[data-g]', ui).forEach(x => x.disabled = true);
      const res = rand(2), guess = +b.dataset.g;
      rot += 1800 + ((res ? 180 : 0) - (rot % 360) + 360) % 360;
      c.style.transform = `rotateY(${rot}deg)`; await sleep(1700);
      hist.unshift(res); $('[data-h]', ui).innerHTML = hist.slice(0, 20).map(x => `<span>${x ? 'Z' : 'K'}</span>`).join('');
      if (res === guess) { pot = round2(pot * 1.98); setMsg(msg, `${res ? 'Zahl' : 'Kopf'}! Richtig – Serie: ${coin(pot)}`, 'win'); }
      else { showResult(msg, 0, stake, res ? 'Zahl' : 'Kopf'); pot = 0; }
      busy = false; $$('[data-g]', ui).forEach(x => x.disabled = false); updS();
    });
    cash.onclick = () => { if (!pot) return; Wallet.give(pot); showResult(msg, pot, stake, 'Serie kassiert'); pot = 0; updS(); };
  }
});

/* ---------- Two-Up ---------- */
Games.register({
  id: 'two-up', rank: 50, name: 'Two-Up', cat: 'Instant', icon: '🇦🇺',
  desc: 'Australischer Klassiker: Zwei Münzen fliegen – zweimal Kopf oder zweimal Zahl?',
  rules: 'Zwei Münzen werden geworfen. Zwei Köpfe: „Köpfe“ gewinnt 1:1. Zwei Zahlen: „Zahlen“ gewinnt 1:1. Kopf + Zahl („Odds“): erneuter Wurf. Fünfmal hintereinander Odds: Alle verlieren.',
  render(root) {
    const board = BetBoard({ spots: [
      { key: 'h', label: 'KÖPFE', sub: '1:1', style: 'min-height:64px;background:rgba(200,160,30,.5)' },
      { key: 't', label: 'ZAHLEN', sub: '1:1', style: 'min-height:64px;background:rgba(150,150,150,.4)' }], cols: 'repeat(2,1fr)' });
    const ui = h(`<div><div class="table center"><div class="coin-stage">${coinHTML('small')}${coinHTML('small')}</div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div><div class="controls"><button class="btn btn-gold btn-big" data-go>Werfen („Come in, Spinner!“)</button></div></div>`);
    $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    const coins = $$('.coin', ui), msg = $('.msg', ui), go = $('[data-go]', ui); const rots = [0, 0];
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true; let odds = 0, res;
      while (true) {
        res = [rand(2), rand(2)];
        res.forEach((r, i) => { rots[i] += 1800 + ((r ? 180 : 0) - (rots[i] % 360) + 360) % 360; coins[i].style.transform = `rotateY(${rots[i]}deg)`; });
        await sleep(1700);
        if (res[0] === res[1]) break;
        odds++; setMsg(msg, `Odds (${odds}/5) – nochmal!`, 'push');
        if (odds === 5) break;
        await sleep(600);
      }
      let w = null; if (res[0] === res[1]) w = res[0] ? 't' : 'h';
      board.highlight(w ? [w] : []);
      const r = board.settle(k => k === w ? 2 : 0);
      showResult(msg, r.payout, r.stake, w === 'h' ? 'Zwei Köpfe' : w === 't' ? 'Zwei Zahlen' : 'Fünfmal Odds');
      board.lock(false); go.disabled = false;
    };
  }
});

/* ---------- Fan Tan ---------- */
Games.register({
  id: 'fan-tan', rank: 49, name: 'Fan Tan', cat: 'Instant', icon: '🫘',
  desc: 'Uraltes chinesisches Bohnenspiel: Wie viele bleiben am Ende übrig?',
  rules: 'Ein Haufen Bohnen wird in Vierergruppen abgezählt. Übrig bleiben 1, 2, 3 oder 4. Fan (eine Zahl): 2,85:1 · Ungerade (1/3) oder Gerade (2/4): 0,95:1.',
  render(root) {
    const board = BetBoard({ spots: [
      { key: '1', label: '1', sub: '2,85:1' }, { key: '2', label: '2', sub: '2,85:1' }, { key: '3', label: '3', sub: '2,85:1' }, { key: '4', label: '4', sub: '2,85:1' },
      { key: 'odd', label: 'UNGERADE', sub: '1 · 3 – 0,95:1', style: 'grid-column:span 2' }, { key: 'even', label: 'GERADE', sub: '2 · 4 – 0,95:1', style: 'grid-column:span 2' }], cols: 'repeat(4,1fr)' });
    const ui = h(`<div><div class="table center"><div data-beans style="font-size:1.3rem;line-height:1.2;min-height:120px;max-width:520px;margin:0 auto;word-break:break-all"></div>
      <div style="margin-top:8px">Bohnen: <b data-n>–</b></div><div class="msg"></div></div>
      <div class="panel" style="margin-top:14px" data-b></div><div class="controls"><button class="btn btn-gold btn-big" data-go>Abzählen</button></div></div>`);
    $('[data-b]', ui).appendChild(board.el); root.appendChild(ui);
    const beans = $('[data-beans]', ui), msg = $('.msg', ui), go = $('[data-go]', ui);
    go.onclick = async () => {
      if (!board.total()) return toast('Setze zuerst Chips.');
      board.lock(true); go.disabled = true; setMsg(msg, '');
      let n = randInt(30, 80);
      while (n > 4) { beans.textContent = '🫘'.repeat(n); $('[data-n]', ui).textContent = n; await sleep(110); n -= 4; }
      beans.textContent = '🫘'.repeat(n); $('[data-n]', ui).textContent = n;
      const k = String(n), par = n % 2 ? 'odd' : 'even';
      board.highlight([k, par]);
      const r = board.settle(x => x === k ? 3.85 : x === par ? 1.95 : 0);
      showResult(msg, r.payout, r.stake, `Rest: ${n}`);
      board.lock(false); go.disabled = false;
    };
  }
});

/* ---------- Hütchenspiel ---------- */
Games.register({
  id: 'huetchenspiel', rank: 40, name: 'Hütchenspiel', cat: 'Instant', icon: '🥤',
  desc: 'Unter welchem Becher liegt die Kugel? Folge ihr mit den Augen!',
  rules: 'Die Kugel wird unter einem von drei Bechern versteckt, die Becher werden gemischt. Findest du die Kugel, erhältst du 2,9× deinen Einsatz. (Hier fair zufällig – auf der Straße ist es meist Betrug!)',
  render(root) {
    const bet = betBox(10);
    const ui = h(`<div><div class="table"><div class="shells">${[0, 1, 2].map(i => `<div class="shell" data-i="${i}"><div class="pea" hidden></div><div class="cup"></div></div>`).join('')}</div><div class="msg"></div></div>
      <div class="controls"><div data-bet></div><button class="btn btn-gold btn-big" data-go>Mischen</button></div></div>`);
    $('[data-bet]', ui).appendChild(bet.el); root.appendChild(ui);
    const shells = $$('.shell', ui), msg = $('.msg', ui), go = $('[data-go]', ui);
    let pos = [0, 1, 2], ball = 1, phase = 'idle', stake = 0;
    const X = slot => 10 + slot * 155;
    const place = () => shells.forEach((s, i) => s.style.left = X(pos[i]) + 'px');
    place();
    go.onclick = async () => {
      if (phase !== 'idle') return; stake = bet.value; if (!Wallet.take(stake)) return;
      phase = 'shuffle'; go.disabled = true; bet.disable(true); setMsg(msg, '');
      ball = rand(3); shells.forEach((s, i) => { $('.pea', s).hidden = i !== ball; s.classList.remove('lift'); });
      shells[ball].classList.add('lift'); await sleep(900); shells[ball].classList.remove('lift'); await sleep(400);
      for (let k = 0; k < 12; k++) {
        const a = rand(3); let b = rand(2); if (b >= a) b++;
        const ia = pos.indexOf(a), ib = pos.indexOf(b); [pos[ia], pos[ib]] = [pos[ib], pos[ia]]; place();
        await sleep(Math.max(180, 380 - k * 15));
      }
      phase = 'pick'; setMsg(msg, 'Wo ist die Kugel? Klicke auf einen Becher!');
    };
    shells.forEach((s, i) => s.onclick = async () => {
      if (phase !== 'pick') return; phase = 'reveal';
      s.classList.add('lift'); await sleep(500);
      if (i !== ball) { shells[ball].classList.add('lift'); }
      const p = i === ball ? round2(stake * 2.9) : 0; Wallet.give(p); showResult(msg, p, stake, i === ball ? 'Gefunden' : 'Daneben');
      await sleep(900); shells.forEach(x => x.classList.remove('lift'));
      phase = 'idle'; go.disabled = false; bet.disable(false);
    });
  }
});
