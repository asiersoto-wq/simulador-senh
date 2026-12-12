// Polímetro del montaje 3D: ruleta, bornes de las sondas (10A, COM, VΩ) y puntas sobre los bornes del montaje.
// Mide tensión (alterna y continua), corriente (alterna y continua), resistencia y continuidad (pita).
(function () {
  const S = window.SENH;
  const tr = x => S.tr ? S.tr(x) : x;
  const fmt = (v, d) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);

  // ---------- modelo eléctrico ----------
  // valores de cada potencial: sistema (m red, d 24 V DC, t 24 V AC del transformador), continua y fasor de alterna
  const deg = a => a * Math.PI / 180, VF = 400 / Math.sqrt(3);   // red 230/400 V
  const POT = {
    L1: { s: 'm', dc: 0, re: VF, im: 0 }, L2: { s: 'm', dc: 0, re: VF * Math.cos(deg(-120)), im: VF * Math.sin(deg(-120)) }, L3: { s: 'm', dc: 0, re: VF * Math.cos(deg(120)), im: VF * Math.sin(deg(120)) },
    N: { s: 'm', dc: 0, re: 0, im: 0 }, PE: { s: 'm', dc: 0, re: 0, im: 0 },
    DCP: { s: 'd', dc: 24, re: 0, im: 0 }, DCN: { s: 'd', dc: 0, re: 0, im: 0 },
    ACA: { s: 't', dc: 0, re: 24, im: 0 }, ACB: { s: 't', dc: 0, re: 0, im: 0 }
  };
  // resistencias internas de los aparatos (Ω)
  const COIL = 240;   // LC1D09BD, bobina 24 V DC 2,4 W
  function loads(tag, type) {
    const n = t => tag + ':' + t;
    switch (type) {
      case 'km': return [[n('A1'), n('A2'), COIL]];
      case 'kt': return [[n('A1'), n('A2'), 1500]];
      case 'usr': return [[n('A1'), n('A2'), 600]];
      case 'h': return [[n('X1'), n('X2'), 1200]];
      case 'ha': return [[n('X1'), n('X2'), 800]];
      case 'm3': return [[n('U'), tag + ':*', 4], [n('V'), tag + ':*', 4], [n('W'), tag + ':*', 4]];
      case 'm6': return [[n('U1'), n('U2'), 4], [n('V1'), n('V2'), 4], [n('W1'), n('W2'), 4]];
      case 'v32': case 'v52': case 'v42': case 'v43': return [[n('A1'), n('A2'), 230], [n('B1'), n('B2'), 230]];
      case 'tr': return [[n('L'), n('N'), 60], [n('a'), n('b'), 1.5]];
      case 'plc': return S.PLC_DI.map(t => [n(t), n('1M'), 4700]);
      default: return [];
    }
  }
  // resistencia equivalente entre dos nodos (análisis nodal). shortSrc: las fuentes cuentan como cortocircuito (Thévenin)
  function req(ctx, A, B, shortSrc) {
    const parent = new Map(); const f = x => { if (!parent.has(x)) parent.set(x, x); let r = x; while (parent.get(r) !== r) r = parent.get(r); parent.set(x, r); return r; };
    const uni = (a, b) => { const x = f(a), y = f(b); if (x !== y) parent.set(x, y); };
    ctx.res.g.forEach((list, a) => list.forEach(b => uni(a, b)));
    const R = [];
    Object.entries(ctx.devs).forEach(([tag, d]) => {
      (S.averias ? S.averias.loads(tag, loads(tag, d.type)) : loads(tag, d.type)).forEach(l => R.push(l));
      if (shortSrc) {
        if (d.type === 'red') ['L1', 'L2', 'L3', 'N', 'PE'].forEach(t => uni(tag + ':L1', tag + ':' + t));
        if (d.type === 'fa' && d.st && d.st.on) uni(tag + ':L+', tag + ':L-');
        if (d.type === 'tr' && d.st && d.st.on) uni(tag + ':a', tag + ':b');
      }
    });
    const a = f(A), b = f(B);
    if (a === b) return 0;
    // nodos alcanzables desde a a través de resistencias
    const adj = new Map(); const addE = (x, y, r) => { if (x === y) return; (adj.get(x) || adj.set(x, []).get(x)).push([y, r]); (adj.get(y) || adj.set(y, []).get(y)).push([x, r]); };
    R.forEach(([x, y, r]) => addE(f(x), f(y), r));
    const seen = new Set([a]), q = [a]; while (q.length) { const u = q.pop(); (adj.get(u) || []).forEach(([v]) => { if (!seen.has(v)) { seen.add(v); q.push(v); } }); }
    if (!seen.has(b)) return Infinity;
    const nodes = [...seen].filter(x => x !== b), idx = new Map(nodes.map((x, i) => [x, i])), N = nodes.length;
    const M = Array.from({ length: N }, () => new Float64Array(N + 1));
    seen.forEach(u => (adj.get(u) || []).forEach(([v, r]) => {
      const g = 1 / r, i = idx.get(u), j = idx.get(v);
      if (i !== undefined) { M[i][i] += g; if (j !== undefined) M[i][j] -= g; }
    }));
    M[idx.get(a)][N] = 1;   // 1 A inyectado en a, b a 0 V
    for (let c = 0; c < N; c++) {
      let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; if (Math.abs(d) < 1e-12) continue;
      for (let r = 0; r < N; r++) if (r !== c) { const k = M[r][c] / d; if (k) for (let k2 = c; k2 <= N; k2++) M[r][k2] -= k * M[c][k2]; }
    }
    const i = idx.get(a); return M[i][N] / M[i][i];
  }
  // tensión entre dos nodos: { dc, ac } (rojo menos negro)
  function volt(ctx, A, B) {
    const pot = ctx.res.pot; if (!pot) return { dc: 0, ac: 0 };
    const val = n => { const s = pot.get(n); if (!s) return null; const l = [...s].find(x => POT[x]); return l ? POT[l] : null; };
    const a = val(A), b = val(B); if (!a || !b) return { dc: 0, ac: 0, floating: true };
    if (a.s !== b.s) {
      // sistemas distintos: solo hay referencia si en algún punto están unidos (por ejemplo 0 V a tierra)
      let tied = false; pot.forEach(set => { const ss = new Set([...set].filter(x => POT[x]).map(x => POT[x].s)); if (ss.has(a.s) && ss.has(b.s)) tied = true; });
      if (!tied) return { dc: 0, ac: 0, floating: true };
    }
    return { dc: a.dc - b.dc, ac: Math.hypot(a.re - b.re, a.im - b.im) };
  }

  // ---------- estado ----------
  const DIAL = [['off', 'OFF', -90], ['vac', 'V~', -45], ['vdc', 'V⎓', 0], ['ohm', 'Ω', 45], ['cont', '·)))', 90], ['adc', 'A⎓', 180], ['aac', 'A~', 225]];
  const JACKS = [['10A', 55], ['COM', 130], ['VΩ', 205]];
  const M = S.meter = { on: false, dial: 'off', jack: { red: null, black: null }, tip: { red: null, black: null }, active: 'red', fuse: true, text: '', msg: '' };
  let audio = null, osc = null;
  function beep(on) {
    try {
      if (on && !osc) { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); osc = audio.createOscillator(); const g = audio.createGain(); g.gain.value = 0.08; osc.frequency.value = 2700; osc.type = 'square'; osc.connect(g).connect(audio.destination); osc.start(); }
      if (!on && osc) { osc.stop(); osc = null; }
    } catch (e) { }
  }
  M.beeping = () => !!osc;

  function measure() {
    const r = { text: '', unit: '', msg: '', beep: false };
    if (M.dial === 'off') return r;
    const unit = { vac: 'V~', vdc: 'V⎓', ohm: 'Ω', cont: 'Ω', adc: 'A⎓', aac: 'A~' }[M.dial];
    r.unit = unit;
    const isA = M.dial === 'adc' || M.dial === 'aac', isV = M.dial === 'vac' || M.dial === 'vdc', isR = M.dial === 'ohm' || M.dial === 'cont';
    const open = () => { r.text = isR ? 'OL' : isA ? '0.000' : '0.0'; return r; };
    if (!M.jack.red || !M.jack.black) { r.msg = 'Enchufa las dos sondas en el polímetro.'; return open(); }
    if (M.jack.black !== 'COM') { r.msg = 'La sonda negra va siempre en COM.'; return open(); }
    if (!M.tip.red || !M.tip.black) { r.msg = 'Toca dos bornes del montaje con las puntas de las sondas.'; return open(); }
    const ctx = S.m3.measureCtx(); if (!ctx || !ctx.res) return open();
    if (ctx.res.short) { r.msg = 'Hay un cortocircuito en el montaje: no se puede medir.'; r.text = '----'; return r; }
    const A = S.m3.normNode(M.tip.red), B = S.m3.normNode(M.tip.black), v = volt(ctx, A, B), hasV = Math.abs(v.dc) > 1 || v.ac > 1;
    // sonda roja en 10A: el polímetro es casi un cortocircuito entre las puntas
    if (M.jack.red === '10A' && !isA) {
      if (hasV && M.fuse) { M.fuse = false; r.alert = 'Con la sonda roja en 10A el polímetro es un cortocircuito entre las puntas: se ha fundido el fusible. Para medir tensión, la sonda roja va en VΩ.'; }
      r.msg = 'Para medir tensión, resistencia o continuidad, la sonda roja va en VΩ.'; return open();
    }
    if (isV) {
      if (M.jack.red !== 'VΩ') { r.msg = 'Para medir tensión, la sonda roja va en VΩ.'; return open(); }
      if (M.dial === 'vdc') { r.text = fmt(v.dc, 1); if (Math.abs(v.dc) < 0.5 && v.ac > 1) r.msg = 'Marca 0 V: esa tensión es alterna. Pon la ruleta en V~.'; else if (v.dc < -0.5) r.msg = 'Sale negativo: las sondas están al revés (la roja en el negativo).'; }
      else { r.text = fmt(v.ac, 1); if (v.ac < 0.5 && Math.abs(v.dc) > 1) r.msg = 'Marca 0 V: esa tensión es continua. Pon la ruleta en V⎓.'; }
      if (v.floating && !ctx.powered) r.msg = r.msg || 'El montaje no tiene tensión: pasa a «Probar» para medir tensiones.';
      return r;
    }
    if (isR) {
      if (M.jack.red !== 'VΩ') { r.msg = 'Para medir resistencia o continuidad, la sonda roja va en VΩ.'; return open(); }
      if (hasV) { r.text = '----'; r.alert = M.dial === 'cont' ? 'La continuidad no se mide con tensión. Quita la tensión (abre el magnetotérmico o pasa a «Montar») y vuelve a medir.' : 'La resistencia no se mide con tensión. Quita la tensión y vuelve a medir.'; r.msg = r.alert; return r; }
      const R = req(ctx, A, B, false);
      if (M.dial === 'cont') { if (R < 600) { r.text = fmt(R, 1); r.beep = R < 40; } else r.text = 'OL'; }
      else r.text = !isFinite(R) || R > 2e7 ? 'OL' : R >= 1000 ? fmt(R / 1000, 2) + 'k' : fmt(R, 1);
      return r;
    }
    // corriente: el polímetro va en serie (sus puntas se unen con 0 Ω)
    if (M.jack.red !== '10A') { r.msg = 'Para medir corriente, la sonda roja va en 10A y el polímetro se pone en serie.'; r.text = '0.000'; return r; }
    if (!M.fuse) { r.msg = 'El fusible del polímetro está fundido: cámbialo.'; r.text = '0.000'; return r; }
    const V = M.dial === 'adc' ? v.dc : v.ac;
    if (Math.abs(V) < 0.5) { r.text = '0.000'; r.msg = hasV ? (M.dial === 'adc' ? 'Marca 0: esa corriente es alterna. Pon la ruleta en A~.' : 'Marca 0: esa corriente es continua. Pon la ruleta en A⎓.') : 'Para medir corriente abre el circuito en un punto y pon las puntas a los dos lados (en serie).'; return r; }
    const Rth = req(ctx, A, B, true), I = V / Rth;
    if (Rth < 0.5 || Math.abs(I) > 10) { M.fuse = false; r.text = '0.000'; r.alert = 'Has puesto el amperímetro en paralelo con la fuente: es un cortocircuito y se ha fundido el fusible. La corriente se mide en serie con la carga.'; return r; }
    r.text = fmt(I, 3); return r;
  }

  // ---------- interfaz ----------
  function svg() {
    const ang = (DIAL.find(d => d[0] === M.dial) || DIAL[0])[2];
    const cx = 130, cy = 205;
    let h = `<svg viewBox="0 0 260 400" class="pmsvg" role="img" aria-label="${tr('Polímetro')}">
      <rect x="6" y="6" width="248" height="388" rx="26" fill="#f2c200" stroke="#b38f00" stroke-width="3"/>
      <rect x="22" y="22" width="216" height="350" rx="16" fill="#2b2f33"/>
      <rect x="40" y="38" width="180" height="70" rx="6" fill="#b9c6a8" stroke="#111" stroke-width="2"/>
      <text x="205" y="88" text-anchor="end" class="pmdig">${M.on && M.text ? M.text : ''}</text>
      <text x="208" y="102" text-anchor="end" class="pmunit">${M.dial !== 'off' ? (M.text ? (DIAL.find(d => d[0] === M.dial) || [])[1] : '') : ''}</text>
      ${M.beep ? '<text x="50" y="58" class="pmunit">·)))</text>' : ''}
      <circle cx="${cx}" cy="${cy}" r="48" fill="#111" stroke="#555" stroke-width="3"/>
      <g transform="rotate(${ang + 90} ${cx} ${cy})"><rect x="${cx - 9}" y="${cy - 46}" width="18" height="92" rx="8" fill="#3a3f44"/><polygon points="${cx},${cy - 50} ${cx - 7},${cy - 36} ${cx + 7},${cy - 36}" fill="#fff"/></g>`;
    DIAL.forEach(([id, lab, a]) => {
      const x = cx + 72 * Math.cos(deg(a)), y = cy + 72 * Math.sin(deg(a));
      h += `<g class="pmpos${id === M.dial ? ' on' : ''}" data-dial="${id}"><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y + 5}" text-anchor="middle">${lab}</text></g>`;
    });
    JACKS.forEach(([id, x]) => {
      const who = M.jack.red === id ? 'red' : M.jack.black === id ? 'black' : '';
      h += `<g class="pmjack" data-jack="${id}"><circle cx="${x}" cy="330" r="15" fill="${id === 'COM' ? '#111' : '#7a1010'}" stroke="#ccc" stroke-width="2"/>
        ${who ? `<circle cx="${x}" cy="330" r="10" fill="${who === 'red' ? '#e03131' : '#111'}" stroke="#fff" stroke-width="2.5"/>` : '<circle cx="' + x + '" cy="330" r="5" fill="#000"/>'}
        <text x="${x}" y="362" text-anchor="middle" fill="#eee" font-size="13" font-weight="700">${id}</text></g>`;
    });
    return h + '</svg>';
  }
  function render() {
    const el = document.getElementById('pmBody'); if (!el) return;
    el.innerHTML = svg() + `
      <div class="pmprobes" role="group" aria-label="${tr('Sonda')}">
        <button data-probe="red" aria-pressed="${M.active === 'red'}"><i style="background:#e03131"></i>${tr('Sonda roja')}</button>
        <button data-probe="black" aria-pressed="${M.active === 'black'}"><i style="background:#111"></i>${tr('Sonda negra')}</button>
      </div>
      <p class="pmtips small">${tr('Roja')}: ${M.tip.red ? `<b>${M.tip.red}</b>` : '—'} · ${tr('Negra')}: ${M.tip.black ? `<b>${M.tip.black}</b>` : '—'}</p>
      <p class="pmmsg">${M.msg ? tr(M.msg) : tr('Elige una sonda y haz clic en un borne del polímetro para enchufarla, o en un borne del montaje para tocarlo con la punta.')}</p>
      <div class="row"><button id="pmClear" class="mini">${tr('Retirar puntas')}</button>${M.fuse ? '' : ` <button id="pmFuse" class="mini danger">${tr('Cambiar fusible')}</button>`}</div>`;
    el.querySelectorAll('[data-dial]').forEach(g => g.onclick = () => { M.dial = g.dataset.dial; update(); });
    el.querySelectorAll('[data-jack]').forEach(g => g.onclick = () => {
      const j = g.dataset.jack, other = M.active === 'red' ? 'black' : 'red';
      if (M.jack[M.active] === j) M.jack[M.active] = null; else { if (M.jack[other] === j) M.jack[other] = null; M.jack[M.active] = j; }
      update();
    });
    el.querySelectorAll('[data-probe]').forEach(b => b.onclick = () => { M.active = b.dataset.probe; render(); });
    el.querySelector('#pmClear').onclick = () => { M.tip = { red: null, black: null }; S.m3.setProbes(null, null); update(); };
    const fz = el.querySelector('#pmFuse'); if (fz) fz.onclick = () => { M.fuse = true; S.toast(tr('Fusible cambiado.')); update(); };
  }
  let lastAlert = '', lastSay = '';
  function update() {
    if (!M.on) { beep(false); return; }
    const r = measure();
    M.text = r.text; M.msg = r.msg; M.beep = r.beep;
    beep(r.beep);
    if (r.alert && r.alert !== lastAlert) S.toast(tr(r.alert));
    lastAlert = r.alert || '';
    render(); if (M.onDraw) M.onDraw();
    const say = `${tr('Polímetro')}: ${M.dial === 'off' ? 'OFF' : (r.text || '') + ' ' + (r.unit || '')}${r.alert ? ' · ' + tr(r.alert) : ''}`;
    if (S.m3.vrSay && say !== lastSay && S.m3.inVR && S.m3.inVR()) S.m3.vrSay(say);
    lastSay = say;
  }
  M.update = update;

  // ---------- versión para las gafas VR: el mismo polímetro dibujado en un lienzo ----------
  M.VRW = 520; M.VRH = 1120;
  let vrBtns = [];
  M.drawCanvas = c => {
    const g = c.getContext('2d'), k = 2, cx = 130, cy = 205;
    g.clearRect(0, 0, M.VRW, M.VRH); g.fillStyle = '#23272b'; g.fillRect(0, 0, M.VRW, M.VRH);
    const rr = (x, y, w, h, r, fill, stroke, lw) => { g.beginPath(); g.roundRect ? g.roundRect(x * k, y * k, w * k, h * k, r * k) : g.rect(x * k, y * k, w * k, h * k); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw * k; g.stroke(); } };
    const circ = (x, y, r, fill, stroke, lw) => { g.beginPath(); g.arc(x * k, y * k, r * k, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw * k; g.stroke(); } };
    const txt = (t, x, y, font, col, al) => { g.font = font; g.fillStyle = col; g.textAlign = al || 'center'; g.textBaseline = 'alphabetic'; g.fillText(t, x * k, y * k); };
    rr(6, 6, 248, 388, 26, '#f2c200', '#b38f00', 3); rr(22, 22, 216, 350, 16, '#2b2f33');
    rr(40, 38, 180, 70, 6, '#b9c6a8', '#111', 2);
    if (M.text) txt(M.text, 205, 88, `700 ${44 * k}px "Courier New", monospace`, '#111', 'right');
    if (M.dial !== 'off' && M.text) txt((DIAL.find(d => d[0] === M.dial) || [])[1], 208, 102, `700 ${13 * k}px Arial`, '#111', 'right');
    if (M.beep) txt('·)))', 50, 58, `700 ${13 * k}px Arial`, '#111', 'left');
    circ(cx, cy, 48, '#111', '#555', 3);
    const ang = deg((DIAL.find(d => d[0] === M.dial) || DIAL[0])[2]);
    g.save(); g.translate(cx * k, cy * k); g.rotate(ang + Math.PI / 2); g.fillStyle = '#3a3f44'; g.fillRect(-9 * k, -46 * k, 18 * k, 92 * k);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -50 * k); g.lineTo(-7 * k, -36 * k); g.lineTo(7 * k, -36 * k); g.fill(); g.restore();
    vrBtns = [];
    DIAL.forEach(([id, lab, a]) => {
      const x = cx + 72 * Math.cos(deg(a)), y = cy + 72 * Math.sin(deg(a));
      circ(x, y, 17, id === M.dial ? '#e8590c' : '#3a3f44', id === M.dial ? '#fff' : '#666', 1.5); txt(lab, x, y + 5, `700 ${13 * k}px Arial`, '#eee');
      vrBtns.push({ x: (x - 20) * k, y: (y - 20) * k, w: 40 * k, h: 40 * k, fn: () => { M.dial = id; } });
    });
    JACKS.forEach(([id, x]) => {
      const who = M.jack.red === id ? 'red' : M.jack.black === id ? 'black' : '';
      circ(x, 330, 15, id === 'COM' ? '#111' : '#7a1010', '#ccc', 2);
      if (who) circ(x, 330, 10, who === 'red' ? '#e03131' : '#111', '#fff', 2.5); else circ(x, 330, 5, '#000');
      txt(id, x, 362, `700 ${13 * k}px Arial`, '#eee');
      vrBtns.push({ x: (x - 22) * k, y: 305 * k, w: 44 * k, h: 64 * k, fn: () => { const other = M.active === 'red' ? 'black' : 'red'; if (M.jack[M.active] === id) M.jack[M.active] = null; else { if (M.jack[other] === id) M.jack[other] = null; M.jack[M.active] = id; } } });
    });
    const btn = (label, x, y, w, h, on, col, fn) => {
      g.fillStyle = on ? '#e8590c' : '#3a4046'; g.fillRect(x, y, w, h);
      if (col) { g.fillStyle = col; g.beginPath(); g.arc(x + 34, y + h / 2, 14, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
      g.fillStyle = '#fff'; let fs = 30; g.font = `700 ${fs}px Arial`; while (fs > 18 && g.measureText(label).width > w - (col ? 70 : 16)) g.font = `700 ${fs -= 2}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2 + (col ? 24 : 0), y + h / 2);
      vrBtns.push({ x, y, w, h, fn });
    };
    btn(tr('Sonda roja'), 10, 815, 245, 80, M.active === 'red', '#e03131', () => { M.active = 'red'; });
    btn(tr('Sonda negra'), 265, 815, 245, 80, M.active === 'black', '#111', () => { M.active = 'black'; });
    g.fillStyle = '#f1f3f5'; g.font = '500 26px Arial'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(`${tr('Roja')}: ${M.tip.red || '—'}   ${tr('Negra')}: ${M.tip.black || '—'}`, 14, 908);
    // mensaje en varias líneas
    const words = tr(M.msg || 'Elige una sonda y haz clic en un borne del polímetro para enchufarla, o en un borne del montaje para tocarlo con la punta.').split(' ');
    let line = '', y = 946; g.font = '500 24px Arial';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > M.VRW - 28) { g.fillText(line, 14, y); y += 30; line = w; } else line = t; }); if (line && y < 1030) g.fillText(line, 14, y);
    btn(tr('Retirar puntas'), 10, 1035, M.fuse ? 500 : 245, 75, false, null, () => { M.tip = { red: null, black: null }; S.m3.setProbes(null, null); });
    if (!M.fuse) btn(tr('Cambiar fusible'), 265, 1035, 245, 75, false, null, () => { M.fuse = true; });
  };
  M.clickAt = (px, py) => { const b = vrBtns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h); if (b) { b.fn(); update(); } return !!b; };
  M.place = node => {
    M.tip[M.active] = node;
    S.m3.setProbes(M.tip.red, M.tip.black);
    M.active = M.active === 'red' ? 'black' : 'red';
    update();
  };
  M.show = on => {
    M.on = on; const box = document.getElementById('pmBox'); if (box) box.hidden = !on;
    const b = document.getElementById('btnMeter'); if (b) b.setAttribute('aria-pressed', on);
    if (!on) { beep(false); S.m3.setProbes && S.m3.setProbes(null, null); } else { S.m3.setProbes(M.tip.red, M.tip.black); update(); }
    if (M.onDraw) M.onDraw();
  };
  M._req = req; M._volt = volt;
})();
