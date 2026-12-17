/* Simulador SENH · editor de esquemas (SVG) con simulación */
(function () {
  const S = window.SENH;
  const G = S.G;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  S.esc = esc;

  const sch = { mode: 'edit', sel: null, place: null, wire: null, drag: null, pan: null, view: { x: 0, y: 0, s: 1 }, mouse: [0, 0], undo: [], sim: null, st: {}, t0: 0, last: 0 };
  S.sch = sch;
  let svg, vp, hint;

  // ---------- geometría ----------
  const rot = (x, y, r) => { switch (((r % 360) + 360) % 360) { case 90: return [-y, x]; case 180: return [-x, -y]; case 270: return [y, -x]; default: return [x, y]; } };
  const snap = v => Math.round(v / G) * G;
  const symById = id => S.doc.symbols.find(s => s.id === id);
  const uid = p => p + Math.random().toString(36).slice(2, 8);

  // propiedades de dispositivo (color, mando, tiempo...) reunidas por etiqueta
  let PM = new Map();
  function refreshProps() {
    PM = new Map();
    const types = new Map();
    S.doc.symbols.forEach(s => { const d = S.SYM[s.k].dev; if (d !== '*' && s.tag && !types.has(s.tag)) types.set(s.tag, d); });
    S.doc.symbols.forEach(s => {
      const type = types.get(s.tag); if (!type) return;
      const keys = S.DEV[type].props; const cur = PM.get(s.tag) || {};
      keys.forEach(k => { if (s.p && s.p[k] != null && s.p[k] !== '') cur[k] = s.p[k]; });
      PM.set(s.tag, cur);
    });
    types.forEach((type, tag) => PM.set(tag, S.devProps(type, PM.get(tag))));
    sch.types = types;
  }
  S.refreshProps = refreshProps;
  const propsOf = tag => PM.get(tag) || {};
  const typeOf = s => { const d = S.SYM[s.k].dev; return d === '*' ? (sch.types && sch.types.get(s.tag)) : d; };

  S.symTerms = s => S.SYM[s.k].terms(s, propsOf(s.tag)).map(([t, x, y]) => { const fx = s.f ? -x : x, [rx, ry] = rot(fx, y, s.r || 0); return { t, x: s.x + rx, y: s.y + ry, lx: fx, ly: y }; });
  const symBox = s => { const b = typeof S.SYM[s.k].box === 'function' ? S.SYM[s.k].box(s) : S.SYM[s.k].box; const bx0 = s.f ? -b[2] : b[0], bx1 = s.f ? -b[0] : b[2], pts = [rot(bx0, b[1], s.r), rot(bx1, b[3], s.r)]; return [Math.min(pts[0][0], pts[1][0]) + s.x, Math.min(pts[0][1], pts[1][1]) + s.y, Math.max(pts[0][0], pts[1][0]) + s.x, Math.max(pts[0][1], pts[1][1]) + s.y]; };
  S.nodeOf = (s, t) => s.k === 'nodo' ? '#' + s.id : `${s.tag}:${t}`;
  const termPos = end => { const s = symById(end[0]); if (!s) return null; const t = S.symTerms(s).find(t => t.t === end[1]); return t ? [t.x, t.y] : null; };
  const domOf = (end, seen) => {
    const s = symById(end[0]); if (!s) return null;
    if (s.k === 'nodo') { // un empalme toma el tipo de lo que tiene conectado
      seen = seen || new Set(); if (seen.has(s.id)) return null; seen.add(s.id);
      for (const w of S.doc.wires) { const o = w.a[0] === s.id ? w.b : w.b[0] === s.id ? w.a : null; if (o) { const d = domOf(o, seen); if (d) return d; } }
      return null;
    }
    const ty = typeOf(s); return ty ? S.termDom(ty, end[1]) : (S.SYM[s.k].dev === '*' ? 'e' : null);
  };
  // ---------- empalmes: unir un cable o tubo a otro ----------
  // punto del cable más cercano a p (ajustado a la rejilla) y tramo en el que cae
  function wirePoint(w, p) {
    const pts = route(termPos(w.a), termPos(w.b), w.wp); let best = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], hz = a[1] === b[1];
      const lo = hz ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]), hi = hz ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]);
      const v = Math.min(hi, Math.max(lo, snap(hz ? p[0] : p[1]))), q = hz ? [v, a[1]] : [a[0], v], dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!best || dd < best.d) best = { d: dd, q, i, pts };
    }
    return best;
  }
  // parte el cable w en p con un empalme y devuelve el extremo [empalme, '1']
  function splitWire(w, p) {
    const hit = wirePoint(w, p); if (!hit) return null;
    const j = { id: uid('s'), k: 'nodo', x: hit.q[0], y: hit.q[1], r: 0, tag: '', p: {} };
    S.doc.symbols.push(j);
    const w2 = { id: uid('w'), a: [j.id, '1'], b: w.b, wp: hit.pts.slice(hit.i + 1, -1) }; if (w.c) w2.c = w.c;
    w.b = [j.id, '1']; w.wp = hit.pts.slice(1, hit.i + 1);
    S.doc.wires.push(w2);
    return [j.id, '1'];
  }
  // quita un empalme: si une dos tramos vuelve a ser un solo cable; si no, se borran sus cables
  function dropJunction(id) {
    const ws = S.doc.wires.filter(w => w.a[0] === id || w.b[0] === id);
    S.doc.symbols = S.doc.symbols.filter(s => s.id !== id);
    if (ws.length === 2) {
      const j = termPos([id, '1']);
      const [w1, w2] = ws, o1 = w1.a[0] === id ? w1.b : w1.a, o2 = w2.a[0] === id ? w2.b : w2.a;
      const p1 = w1.a[0] === id ? (w1.wp || []).slice().reverse() : (w1.wp || []), p2 = w2.a[0] === id ? (w2.wp || []) : (w2.wp || []).slice().reverse();
      w1.a = o1; w1.b = o2; w1.wp = [...p1, ...(j ? [j] : []), ...p2]; if (!w1.c && w2.c) w1.c = w2.c;
      S.doc.wires = S.doc.wires.filter(w => w !== w2);
    } else S.doc.wires = S.doc.wires.filter(w => !ws.includes(w));
  }

  function route(a, b, wp) {
    if (!wp || !wp.length) {
      if (a[0] === b[0] || a[1] === b[1]) return [a, b];
      const m = snap((a[1] + b[1]) / 2);
      return [a, [a[0], m], [b[0], m], b];
    }
    const pts = [a]; let cur = a;
    [...wp, b].forEach((p, i) => { if (cur[0] !== p[0] && cur[1] !== p[1]) pts.push(i === 0 ? [cur[0], p[1]] : [p[0], cur[1]]); pts.push(p); cur = p; });
    return pts;
  }

  // ---------- modelo derivado ----------
  S.devicesFromDoc = function () {
    refreshProps();
    const devs = {}, errors = [], used = new Map();
    S.doc.symbols.forEach(s => {
      const d = S.SYM[s.k].dev;
      if (!d) return;
      if (!s.tag) { errors.push(`Hay un símbolo "${S.SYM[s.k].name}" sin etiqueta.`); return; }
      if (d === '*') return;
      if (devs[s.tag] && devs[s.tag].type !== d) { errors.push(`La etiqueta ${s.tag} se usa para dos aparatos distintos (${S.DEV[devs[s.tag].type].name} y ${S.DEV[d].name}).`); return; }
      if (!devs[s.tag]) devs[s.tag] = { type: d, p: propsOf(s.tag) };
    });
    S.doc.symbols.forEach(s => {
      if (!S.SYM[s.k].dev) return;
      const type = devs[s.tag] && devs[s.tag].type; if (!type) { if (S.SYM[s.k].dev === '*' && s.tag) errors.push(`La bobina ${s.tag} no corresponde a ninguna electroválvula del esquema.`); return; }
      if (type === 'red') return;
      const valid = S.DEV[type].termsFor(devs[s.tag].p);
      S.SYM[s.k].terms(s, devs[s.tag].p).forEach(([t]) => {
        const n = `${s.tag}:${t}`;
        if (!valid.includes(t)) errors.push(S.SYM[s.k].dev === '*' ? `${s.tag} no tiene la bobina ${t[0] === 'A' ? 'Y14' : 'Y12'}: cambia su mando a solenoide.` : `${s.tag} no tiene el borne ${t}.`);
        else if (used.has(n)) errors.push(`El borne ${n} aparece en dos símbolos.`);
        used.set(n, s.id);
      });
    });
    return { devs, errors: [...new Set(errors)] };
  };
  S.schemWires = () => { refreshProps(); return S.doc.wires.map(w => { const a = symById(w.a[0]), b = symById(w.b[0]); return a && b ? [S.nodeOf(a, w.a[1]), S.nodeOf(b, w.b[1])] : null; }).filter(Boolean); };

  // ---------- deshacer ----------
  // ---------- color de los cables ----------
  const CNAME = { marron: 'Marrón', negro: 'Negro', gris: 'Gris', azul: 'Azul', rojo: 'Rojo', 'verde-amarillo': 'Tierra (verde-amarillo)' };
  const swBg = k => k === 'verde-amarillo' ? 'repeating-linear-gradient(90deg,#2f9e44 0 6px,#f2c200 6px 10px)' : S.CABLE[k];
  function wireSwatches(cur, attr) { return Object.keys(S.CABLE || {}).map(k => `<button class="swatch" data-${attr}="${k}" aria-pressed="${k === cur}"><i style="background:${swBg(k)}"></i><span>${S.tr(CNAME[k] || k)}</span></button>`).join(''); }
  function setWireColor(w, k) {
    if (S.isLocked() || !w) return;
    snapDoc(); if (w.c === k) delete w.c; else w.c = k; changed(); renderProps();
  }
  function renderWireBar() {
    const bar = document.getElementById('wColors'); if (!bar || !S.CABLE) return;
    bar.innerHTML = `<span class="wlab">${S.tr('Cable:')}</span>` + Object.keys(S.CABLE).map(k => `<button class="wsw" data-wc="${k}" aria-pressed="${k === sch.wireColor}" title="${S.tr(CNAME[k])}" aria-label="${S.tr(CNAME[k])}"><i style="background:${swBg(k)}"></i></button>`).join('');
    bar.querySelectorAll('[data-wc]').forEach(b => b.onclick = () => {
      const k = b.dataset.wc; sch.wireColor = sch.wireColor === k ? null : k;
      const w = sch.sel && sch.sel.w && S.doc.wires.find(x => x.id === sch.sel.w);
      if (w && (domOf(w.a) || 'e') === 'e' && !S.isLocked()) { snapDoc(); if (sch.wireColor) w.c = sch.wireColor; else delete w.c; changed(); renderProps(); }
      renderWireBar();
    });
  }
  sch.renderWireBar = renderWireBar;
  function snapDoc() { sch.undo.push(JSON.stringify(S.doc)); if (sch.undo.length > 80) sch.undo.shift(); }
  function changed() { S.emit('doc'); render(); }
  sch.undoAct = () => { if (!sch.undo.length) return; S.doc = JSON.parse(sch.undo.pop()); sch.sel = null; changed(); renderProps(); };

  // ---------- simulación ----------
  function stOf(tag, type) { if (!sch.st[tag]) sch.st[tag] = Object.assign({}, (S.DEV[type] && S.DEV[type].init) || {}); return sch.st[tag]; }
  function runSim(dt) {
    if (sch.mode !== 'sim') { sch.sim = null; if (S.siren) S.siren('esq', false); return; }
    const { devs } = S.devicesFromDoc();
    const d = {}; Object.entries(devs).forEach(([tag, v]) => d[tag] = { type: v.type, st: stOf(tag, v.type), p: v.p });
    sch.sim = S.simulate(d, S.schemWires(), (performance.now() - sch.t0) / 1000, dt || 0);
    if (S.siren) S.siren('esq', Object.entries(d).some(([t, v]) => v.type === 'ha' && sch.sim.lit[t]));
  }
  function simStatus() {
    if (sch.mode !== 'sim' || !sch.sim) return '';
    if (sch.sim.short) return `<b class="bad">Cortocircuito</b> en ${esc(sch.sim.short)}: se unen dos potenciales distintos.`;
    const on = Object.entries(sch.sim.en).filter(([, v]) => v).map(([k]) => k);
    const mot = Object.entries(sch.sim.run).filter(([, v]) => v).map(([k, v]) => `${k} ${v > 0 ? 'gira a derechas' : 'gira a izquierdas'}${sch.sim.conn && sch.sim.conn[k] ? (sch.sim.conn[k] === 'Y' ? ' (estrella)' : ' (triángulo)') : ''}`);
    return [on.length ? `Activados: ${on.map(esc).join(', ')}` : (Object.keys(sch.sim.en).length ? 'Ninguna bobina activada' : 'Simulando'), ...mot.map(esc), ...sch.sim.notes.map(esc)].join(' · ');
  }
  function tick() {
    const now = performance.now();
    if (sch.mode === 'sim' && sch.sim && sch.sim.pending && S.activeTab === 'esq') { const dt = Math.min(0.2, (now - sch.last) / 1000); sch.last = now; render(dt); }
    else sch.last = now;
  }

  // ---------- render ----------
  function wireClass(w) {
    const a = symById(w.a[0]); if (!a) return '';
    const dom = domOf(w.a) || domOf(w.b) || 'e';
    if (!sch.sim) return 'd' + dom;
    const set = sch.sim.pot.get(S.nodeOf(a, w.a[1]));
    if (!set || !set.size) return 'd' + dom + ' dead';
    if (dom !== 'e') return 'd' + dom + (set.has('P') && !set.has('R') && !set.has('T') ? ' fP' : set.has('T') ? ' fT' : ' fR');
    const ps = [...set], np = ps.length > 1 && ps.includes('PE') && !ps.some(x => ['L1', 'L2', 'L3', 'N'].includes(x)) ? ps.filter(x => x !== 'PE') : ps;
    return 'de ' + (np.length > 1 ? 'pshort' : 'p' + np[0]);
  }
  function render(dt) {
    if (!svg) return;
    runSim(dt);
    const { errors } = S.devicesFromDoc();
    const counts = new Map();
    S.doc.wires.forEach(w => [w.a, w.b].forEach(e => { const k = e.join('|'); counts.set(k, (counts.get(k) || 0) + 1); }));
    let h = '';
    S.doc.wires.forEach(w => {
      const a = termPos(w.a), b = termPos(w.b); if (!a || !b) return;
      const pts = route(a, b, w.wp).map(p => p.join(',')).join(' ');
      const col = !sch.sim && w.c && S.CABLE && S.CABLE[w.c] && (domOf(w.a) || 'e') === 'e' ? w.c : null, isSel = sch.sel && sch.sel.w === w.id;
      if (col) {
        // cable con color elegido (tierra: verde con rayas amarillas)
        h += `<g class="wire wc${isSel ? ' sel' : ''}" data-wire="${w.id}"><polyline class="hit" points="${pts}"/>${isSel ? `<polyline class="halo" points="${pts}"/>` : ''}<polyline style="stroke:${col === 'verde-amarillo' ? '#2f9e44' : S.CABLE[col]}" points="${pts}"/>${col === 'verde-amarillo' ? `<polyline class="pe" points="${pts}"/>` : ''}</g>`;
      } else h += `<g class="wire ${wireClass(w)}${isSel ? ' sel' : ''}" data-wire="${w.id}"><polyline class="hit" points="${pts}"/><polyline points="${pts}"/></g>`;
    });
    counts.forEach((n, k) => { if (n > 1) { const p = termPos(k.split('|')); if (p) h += `<circle class="junc" cx="${p[0]}" cy="${p[1]}" r="3.5"/>`; } });
    S.doc.symbols.forEach(s => {
      const def = S.SYM[s.k], type = typeOf(s), p = propsOf(s.tag);
      const st = sch.mode === 'sim' && type ? stOf(s.tag, type) : {};
      const act = sch.mode === 'sim' && type && S.DEV[type].action(p);
      const bx = symBox(s); const sel = sch.sel && sch.sel.s === s.id;
      h += `<g class="sym${sel ? ' sel' : ''}${act ? ' act' : ''}" data-sym="${s.id}">` +
        `<rect class="hitbox" x="${bx[0] - 4}" y="${bx[1] - 4}" width="${bx[2] - bx[0] + 8}" height="${bx[3] - bx[1] + 8}"/>` +
        `<g transform="translate(${s.x},${s.y}) rotate(${s.r || 0})${s.f ? ' scale(-1,1)' : ''}">${s.f ? unflipText(def.draw(s, st, p)) : def.draw(s, st, p)}</g>` +
        (s.k === 'red' || s.k === 'nodo' ? '' : `<text class="tag" x="${bx[0] - 6}" y="${s.y + 4}" text-anchor="end">${esc(s.tag || '?')}</text>`);
      S.symTerms(s).forEach(t => {
        const [ox, oy] = rot(t.lx < 0 ? -5 : 5, t.ly < 0 ? 13 : -5, s.r || 0);
        if (s.k !== 'red' && s.k !== 'xb' && !def.noTn) h += `<text class="tn" x="${t.x + ox}" y="${t.y + oy}" text-anchor="${(t.lx < 0) !== (((s.r || 0) % 360) === 180) ? 'end' : 'start'}">${esc(t.t)}</text>`;
        h += `<circle class="term" data-sym="${s.id}" data-term="${esc(t.t)}" cx="${t.x}" cy="${t.y}" r="5"/>`;
      });
      h += '</g>';
    });
    S.doc.symbols.forEach(s => { if (s.k === 'nodo') h += `<circle class="junc" cx="${s.x}" cy="${s.y}" r="4.5" style="pointer-events:none"/>`; });
    if (sch.wire) { const a = termPos(sch.wire.a); if (a) h += `<polyline class="rubber" points="${route(a, sch.mouse, sch.wire.wp).map(p => p.join(',')).join(' ')}"/>`; }
    if (sch.place) {
      const def = S.SYM[sch.place.k]; const p = Object.assign({ term: 'L1' }, def.dev !== '*' ? S.devProps(def.dev, sch.place.p) : {}, sch.place.p);
      h += `<g class="sym ghost" transform="translate(${sch.mouse[0]},${sch.mouse[1]})">${def.draw({ p, tag: '' }, {}, p)}</g>`;
    }
    vp.innerHTML = h;
    vp.setAttribute('transform', `translate(${sch.view.x},${sch.view.y}) scale(${sch.view.s})`);
    const st = simStatus();
    document.getElementById('schStatus').innerHTML = st || (errors.length ? `<b class="bad">Revisa:</b> ${esc(errors[0])}${errors.length > 1 ? ` (y ${errors.length - 1} más)` : ''}` :
      `${S.doc.symbols.length} símbolos · ${S.doc.wires.length} conexiones`);
    hint.textContent = sch.mode === 'sim' ? 'Mantén el clic en pulsadores; clic en selectores, palancas, magnetotérmicos, diferenciales y térmicos para cambiarlos; clic en un sensor simula que detecta; clic en un regulador de caudal cambia su apertura.'
      : sch.place ? 'Haz clic para colocar el símbolo. Esc para cancelar.'
        : sch.wire ? 'Haz clic en otro borne, vía o cable para terminar (sobre un cable se crea un empalme). Clic en el fondo añade un codo. Esc cancela.'
          : sch.sel && sch.sel.w ? 'Vuelve a hacer clic sobre el cable elegido para sacar de ahí un cable o tubo nuevo (empalme). Supr lo borra.'
            : 'Arrastra símbolos desde la izquierda. Clic en un borne o vía para empezar una conexión. R gira, F voltea, Supr borra, Ctrl+C y Ctrl+V copian y pegan.';
  }
  S.renderSchematic = render;
  // copia del esquema para verlo en el montaje 3D (ventana flotante y lámina en la escena)
  const SVGCSS = 'line,path,rect,circle,polyline{fill:none;stroke:#1d2226;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.fill,.junc{fill:#1d2226}.dash{stroke-dasharray:4 3;stroke-width:1.4}' +
    'text{fill:#1d2226;stroke:none;font-family:Arial,Helvetica,sans-serif}.tag{font-weight:bold;font-size:15px}.tn{font-size:10px;fill:#5d656c}.sm{font-size:10px}.srct{font-weight:bold;font-size:10px}.mt{font-weight:bold;font-size:18px}.mt.s{font-size:13px}' +
    '.hitbox,.term,.hit,.rubber,.ghost{display:none}.thick{stroke-width:4}.src{fill:#fff}.src-L1{stroke:#8b5a2b}.src-L3{stroke:#8d949a}.src-N{stroke:#1c7ed6}.src-PE{stroke:#2b8a3e}.coil.on{fill:#ffd8a8}';
  S.exportSVG = function (standalone) {
    if (!vp || !S.doc.symbols.length) return null;
    let b = [1e9, 1e9, -1e9, -1e9];
    const ext = (x0, y0, x1, y1) => { b = [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]; };
    S.doc.symbols.forEach(s => ext(symBox(s)[0] - 40, ...symBox(s).slice(1)));
    S.doc.wires.forEach(w => (w.wp || []).forEach(([x, y]) => ext(x, y, x, y)));
    const vb = [b[0] - 20, b[1] - 20, b[2] - b[0] + 40, b[3] - b[1] + 40];
    const inner = vp.innerHTML.replace(/ sel"/g, '"');
    if (!standalone) return { vb, inner };
    return { vb, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2]}" height="${vb[3]}"><style>${SVGCSS}</style><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" style="fill:#fff;stroke:none"/>${inner}</svg>` };
  };

  // ---------- propiedades ----------
  function cylOptions() {
    const o = [['', '(sin asignar)']];
    const seen = new Set();
    S.doc.symbols.filter(s => S.DEV[S.SYM[s.k].dev] && S.DEV[S.SYM[s.k].dev].cyl && !seen.has(s.tag) && seen.add(s.tag)).forEach(s => { o.push([s.tag + '+', `Cilindro ${s.tag} fuera (+)`]); o.push([s.tag + '-', `Cilindro ${s.tag} dentro (−)`]); });
    S.WORLD_AT.forEach(x => o.push(x));
    return o;
  }
  const sel = (id, opts, val, dis) => `<select id="${id}" ${dis ? 'disabled' : ''}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  function renderProps() {
    const el = document.getElementById('props');
    const locked = S.isLocked();
    refreshProps();
    if (sch.sel && sch.sel.s) {
      const s = symById(sch.sel.s); if (!s) { sch.sel = null; return renderProps(); }
      if (s.k === 'nodo') {
        el.innerHTML = `<h3>${esc(S.tr('Empalme'))}</h3><p class="muted">${esc(S.tr('Punto donde un cable o tubo se une a otro. Haz clic en él para sacar otra conexión. Al borrarlo, si une dos tramos vuelven a ser un solo cable.'))}</p>` +
          (locked ? '' : `<div class="row"><button id="pDel" class="danger">${esc(S.tr('Borrar'))}</button></div>`);
        const b = el.querySelector('#pDel'); if (b) b.onclick = deleteSel;
        return;
      }
      const def = S.SYM[s.k], type = typeOf(s), dev = type && S.DEV[type], p = propsOf(s.tag);
      const others = S.doc.symbols.filter(o => o.tag === s.tag && o.id !== s.id).map(o => S.SYM[o.k].name);
      let f = '';
      (def.sprops || []).forEach(k => {
        if (k === 'term') f += `<label>Conductor ${sel('pp_term', ['L1', 'L2', 'L3', 'N', 'PE'].map(x => [x, x]), s.p.term, locked)}</label>`;
        if (k === 'pair') f += `<label>Bornes ${sel('pp_pair', def.pairs.map(x => [x, x + (def.dev !== 'km' ? '' : ['13-14', '21-22'].includes(x) ? ' (contactor)' : ' (bloque auxiliar frontal)')]), s.p.pair || def.pairs[0], locked)}</label>`;
        if (k === 'num') f += `<label>Número de borne ${sel('pp_num', S.XB_N.map(x => [x, x]), s.p.num || '1', locked)}</label>`;
        if (k === 'sep') f += `<label>Separación entre tomas ${sel('pp_sep', [['40', '40 (juntas)'], ['80', '80'], ['120', '120'], ['160', '160'], ['200', '200 (muy separadas)']], s.p.sep || '80', locked)}</label>`;
        if (k === 'side') f += `<label>Bobina ${sel('pp_side', [['14', 'Y14 (lado 14 / a)'], ['12', 'Y12 (lado 12 / b)']], s.p.side || '14', locked)}</label>`;
      });
      if (dev) dev.props.forEach(k => {
        if (k === 'at' && type === 'v32' && p.mando !== 'rodillo') return;
        const spec = S.PROPS[k];
        if (k === 'mando') f += `<label>${spec.label} ${sel('pp_mando', dev.mandos.map(m => [m, S.MANDO[m]]), p.mando, locked)}</label>`;
        else if (spec.num) f += `<label>${spec.label} <input id="pp_${k}" type="number" min="0.1" step="0.5" value="${esc(p[k])}" ${locked ? 'disabled' : ''}></label>`;
        else if (spec.range) f += `<label>${spec.label} <span class="rng"><input id="pp_${k}" type="range" min="${spec.range[0]}" max="${spec.range[1]}" step="1" value="${esc(p[k])}" ${locked ? 'disabled' : ''}><input id="pq_${k}" type="number" min="${spec.range[0]}" max="${spec.range[1]}" step="1" value="${esc(p[k])}" ${locked ? 'disabled' : ''}></span></label>`;
        else if (spec.cylTag) { const cs = [...new Set(S.doc.symbols.filter(o => o.tag && S.DEV[S.SYM[o.k].dev] && S.DEV[S.SYM[o.k].dev].cyl).map(o => o.tag))]; f += `<label>${spec.label} ${sel('pp_' + k, [['', '(sin asignar)'], ...cs.map(t => [t, t])], p[k] || '', locked)}</label>`; }
        else if (spec.cyl) f += `<label>${spec.label} ${sel('pp_at', cylOptions(), p.at || '', locked)}</label>`;
        else f += `<label>${spec.label} ${sel('pp_' + k, spec.options, p[k], locked)}</label>`;
      });
      el.innerHTML = `<h3>${esc(def.name)}</h3>
        <p class="muted">${dev ? `Pertenece a: <b>${esc(dev.name)}</b>` : 'Elige la etiqueta de la electroválvula a la que pertenece.'}</p>
        <label>Etiqueta <input id="pTag" value="${esc(s.tag || '')}" ${locked ? 'disabled' : ''} maxlength="8" autocomplete="off"></label>
        ${f}
        ${dev ? `<p class="muted small">Bornes y vías de ${esc(s.tag)}: ${dev.termsFor(p).join(', ')}</p>` : ''}
        ${others.length ? `<p class="muted small">También dibujado como: ${others.map(esc).join(', ')}</p>` : ''}
        ${locked ? '' : `<div class="row"><button id="pRot">Girar (R)</button><button id="pFlip" title="Espejo: pasa el accionamiento al otro lado">Voltear (F)</button><button id="pDel" class="danger">Borrar</button></div>`}`;
      const tag = el.querySelector('#pTag');
      if (tag) { tag.addEventListener('focus', snapDoc); tag.addEventListener('input', () => { s.tag = tag.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''); changed(); }); tag.addEventListener('change', renderProps); }
      el.querySelectorAll('select[id^=pp_],input[id^=pp_]').forEach(inp => inp.addEventListener('change', () => {
        snapDoc(); const k = inp.id.slice(3); const v = inp.type === 'number' ? Math.max(0.1, +inp.value || 1) : inp.type === 'range' ? String(Math.round(+inp.value)) : inp.value;
        if (k === 'sep' || k === 'tomas') S.doc.symbols.filter(o => o.tag === s.tag).forEach(o => { if (o.p) delete o.p.xs; });
        if ((def.sprops || []).includes(k)) s.p[k] = v;
        else S.doc.symbols.filter(o => o.tag === s.tag).forEach(o => { o.p = o.p || {}; o.p[k] = v; });
        changed(); renderProps();
      }));
      el.querySelectorAll('input[id^=pq_]').forEach(nb => nb.addEventListener('change', () => { const rg = el.querySelector('#pp_' + nb.id.slice(3)); rg.value = Math.max(+rg.min, Math.min(+rg.max, Math.round(+nb.value || 0))); rg.dispatchEvent(new Event('change')); }));
      el.querySelectorAll('input[type=range][id^=pp_]').forEach(rg => rg.addEventListener('input', () => { const nb = el.querySelector('#pq_' + rg.id.slice(3)); if (nb) nb.value = rg.value; }));
      const r = el.querySelector('#pRot'); if (r) r.onclick = rotateSel;
      const fl = el.querySelector('#pFlip'); if (fl) fl.onclick = flipSel;
      const d = el.querySelector('#pDel'); if (d) d.onclick = deleteSel;
    } else if (sch.sel && sch.sel.w) {
      const w = S.doc.wires.find(x => x.id === sch.sel.w), isE = w && (domOf(w.a) || 'e') === 'e';
      el.innerHTML = `<h3>Conexión</h3><p class="muted">Une dos bornes o vías. Puedes borrarla con Supr.</p><p class="muted small">Vuelve a hacer clic sobre el cable para sacar de ahí otro cable o tubo (empalme).</p>${isE ? `<h4>Color del cable</h4><div class="colors">${wireSwatches(w.c, 'pc')}</div>` : ''}${locked ? '' : '<div class="row"><button id="pDel" class="danger">Borrar</button></div>'}`;
      el.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => setWireColor(w, b.dataset.pc));
      const d = el.querySelector('#pDel'); if (d) d.onclick = deleteSel;
    } else {
      const { devs, errors } = S.devicesFromDoc();
      el.innerHTML = `<h3>Aparatos del esquema</h3>
        ${Object.keys(devs).length ? `<ul class="devlist">${Object.entries(devs).map(([t, v]) => `<li><b>${esc(t)}</b><span>${esc(S.DEV[v.type].name)}</span></li>`).join('')}</ul>` : '<p class="muted">Aún no hay símbolos. Empieza por la alimentación.</p>'}
        ${errors.length ? `<h4>Revisa el esquema</h4><ul class="errs">${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
        <p class="muted small">Los símbolos con la misma etiqueta son el mismo aparato: la bobina KM1 y sus contactos KM1 se montan como un único contactor en 3D.</p>`;
    }
  }
  S.renderProps = renderProps;

  // ---------- acciones ----------
  function nextTag(k, p) {
    const def = S.SYM[k];
    if (def.dev === '*') {
      refreshProps();
      const side = (p && p.side) || '14';
      const cands = [...(sch.types || new Map())].filter(([t, ty]) => S.DEV[ty].termsFor(propsOf(t)).includes(side === '12' ? 'B1' : 'A1')).map(([t]) => t);
      return cands.find(t => !S.doc.symbols.some(s => s.k === 'sol' && s.tag === t && (s.p.side || '14') === side)) || cands[0] || '1V1';
    }
    const dev = S.DEV[def.dev];
    if (dev.fixed) return dev.prefix;
    if (k === 'xb') { // mismo bornero mientras queden bornes libres
      const tags = [...new Set(S.doc.symbols.filter(s => s.k === 'xb').map(s => s.tag))].reverse();
      const t = tags.find(t => S.doc.symbols.filter(s => s.k === 'xb' && s.tag === t).length < S.XB_N.length); if (t) return t;
    }
    const same = S.doc.symbols.filter(s => S.SYM[s.k].dev === def.dev);
    if (['km_pot', 'km_na', 'km_nc', 'ft_95', 'ft_97', 'ft_pot', 'km_bob', 'kt_na', 'kt_nc', 'kt_bob', 'fc_na', 'fc_nc', 'prs_nc', 'prs_na', 'usr', 'usr_na', 'usr_nc', 'pse_1', 'pse_2'].includes(k) && same.length) {
      const free = [...new Set(same.map(s => s.tag))].reverse().find(t => !S.doc.symbols.some(s => s.tag === t && s.k === k && (!p || !p.pair || s.p.pair === p.pair)));
      if (free) return free;
    }
    const usedTags = new Set(S.doc.symbols.map(s => s.tag));
    let n = 1; while (usedTags.has(dev.prefix + n)) n++;
    return dev.prefix + n;
  }
  function addSymbol(k, x, y, p0) {
    snapDoc();
    const def = S.SYM[k];
    const s = { id: uid('s'), k, x: snap(x), y: snap(y), r: 0, tag: '', p: Object.assign({}, p0 || {}) };
    s.tag = nextTag(k, s.p);
    if (k === 'red' && !s.p.term) s.p.term = 'L1';
    if (k === 'xb') { const used = S.doc.symbols.filter(o => o.tag === s.tag && o.k === 'xb').map(o => o.p.num); s.p.num = S.XB_N.find(n => !used.includes(n)) || '1'; }
    if (def.pairs) { // primer par libre del aparato
      const usedPairs = S.doc.symbols.filter(o => o.tag === s.tag && o.k === k).map(o => o.p.pair || def.pairs[0]);
      if (!p0 || !p0.pair || usedPairs.includes(s.p.pair)) s.p.pair = def.pairs.find(x => !usedPairs.includes(x)) || def.pairs[0];
    }
    if (def.dev !== '*') {
      const ex = S.doc.symbols.find(o => o.tag === s.tag && o.id !== s.id);
      S.DEV[def.dev].props.forEach(pk => { if (ex && ex.p[pk] != null && !(p0 && p0[pk] != null)) s.p[pk] = ex.p[pk]; else if (s.p[pk] == null && S.DEV[def.dev].defaults[pk] != null) s.p[pk] = S.DEV[def.dev].defaults[pk]; });
      if (p0) S.DEV[def.dev].props.forEach(pk => { if (p0[pk] != null) S.doc.symbols.filter(o => o.tag === s.tag).forEach(o => o.p[pk] = p0[pk]); });
    }
    S.doc.symbols.push(s); sch.sel = { s: s.id }; changed(); renderProps();
  }
  // símbolo volteado (espejo): los textos se vuelven a poner al derecho
  function unflipText(svg) {
    return svg.replace(/<text([^>]*)>/g, (m, a) => {
      const x = /\bx="([-\d.]+)"/.exec(a), an = /text-anchor="(\w+)"/.exec(a);
      let b = a.replace(/\bx="[-\d.]+"/, `x="${x ? -x[1] : 0}"`);
      if (an) b = b.replace(/text-anchor="\w+"/, `text-anchor="${an[1] === 'start' ? 'end' : an[1] === 'end' ? 'start' : 'middle'}"`);
      return `<text transform="scale(-1,1)"${b}>`;
    });
  }
  function flipSel() { if (S.isLocked() || !sch.sel || !sch.sel.s) return; const s = symById(sch.sel.s); if (!s || s.k === 'nodo') return; snapDoc(); if (s.f) delete s.f; else s.f = true; changed(); }
  function rotateSel() { if (S.isLocked() || !sch.sel || !sch.sel.s) return; const s = symById(sch.sel.s); snapDoc(); s.r = ((s.r || 0) + 90) % 360; changed(); }
  function deleteSel() {
    if (S.isLocked() || !sch.sel) return; snapDoc();
    const js = sch.sel.s && symById(sch.sel.s);
    if (js && js.k === 'nodo') dropJunction(js.id);
    else if (sch.sel.s) { S.doc.symbols = S.doc.symbols.filter(s => s.id !== sch.sel.s); S.doc.wires = S.doc.wires.filter(w => w.a[0] !== sch.sel.s && w.b[0] !== sch.sel.s); }
    if (sch.sel.w) S.doc.wires = S.doc.wires.filter(w => w.id !== sch.sel.w);
    sch.sel = null; changed(); renderProps();
  }
  sch.setMode = m => {
    sch.mode = m; cancelWire(); sch.place = null; sch.st = {}; sch.t0 = sch.last = performance.now();
    document.querySelectorAll('[data-smode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.smode === m));
    document.getElementById('view-esq').classList.toggle('simulating', m === 'sim');
    render();
  };
  sch.fit = () => {
    const r = svg.getBoundingClientRect();
    if (!S.doc.symbols.length || !r.width) { sch.view = { x: 40, y: 40, s: 1 }; return render(); }
    let b = [1e9, 1e9, -1e9, -1e9];
    const ext = (x0, y0, x1, y1) => { b = [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]; };
    S.doc.symbols.forEach(s => ext(...symBox(s)));
    S.doc.wires.forEach(w => (w.wp || []).forEach(([x, y]) => ext(x, y, x, y)));
    const s = Math.min(1.6, Math.max(0.25, Math.min((r.width - 100) / (b[2] - b[0]), (r.height - 100) / (b[3] - b[1]))));
    sch.view = { s, x: (r.width - (b[2] - b[0]) * s) / 2 - b[0] * s, y: (r.height - (b[3] - b[1]) * s) / 2 - b[1] * s };
    render();
  };

  // ---------- eventos ----------
  function world(e) { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - sch.view.x) / sch.view.s, (e.clientY - r.top - sch.view.y) / sch.view.s]; }
  function simAct(s, down) {
    const type = typeOf(s); if (!type) return false;
    const a = S.DEV[type].action(propsOf(s.tag)), st = stOf(s.tag, type);
    if (a === 'press') { S.applyAction(a, st, down); render(); return true; }
    if (!down || !a) return !!a;
    if (a === 'adjust') { if (st.ap == null) st.ap = +(propsOf(s.tag).ap != null ? propsOf(s.tag).ap : 100); S.adjustPop(s.tag, st, sch.lastPt[0], sch.lastPt[1], render); return false; }
    S.applyAction(a, st, true);
    render(); return true;
  }
  function cancelWire() {
    const j = sch.wire && sch.wire.fromJ; sch.wire = null;
    if (j && S.doc.wires.filter(w => w.a[0] === j || w.b[0] === j).length === 2) { dropJunction(j); S.emit('doc'); }
  }
  function onDown(e) {
    sch.lastPt = [e.clientX, e.clientY];
    if (e.button === 2) { if (sch.wire) { cancelWire(); render(); } return; }
    const p = world(e); sch.mouse = [snap(p[0]), snap(p[1])];
    const t = e.target.closest('[data-term]'), sy = e.target.closest('[data-sym]'), wi = e.target.closest('[data-wire]');
    if (sch.mode === 'sim') {
      if (sy) { const s = symById(sy.dataset.sym); if (s && simAct(s, true)) { sch.pressed = s; svg.setPointerCapture(e.pointerId); return; } }
      sch.pan = { x: e.clientX, y: e.clientY, vx: sch.view.x, vy: sch.view.y }; svg.setPointerCapture(e.pointerId); return;
    }
    const locked = S.isLocked();
    if (sch.place) { if (!locked) addSymbol(sch.place.k, p[0], p[1], sch.place.p); if (!e.shiftKey) sch.place = null; render(); return; }
    if (t && !locked) {
      const end = [t.dataset.sym, t.dataset.term];
      if (!sch.wire) { sch.wire = { a: end, wp: [] }; render(); return; }
      if (end.join('|') === sch.wire.a.join('|')) { cancelWire(); render(); return; }
      {
        const da = domOf(sch.wire.a), db = domOf(end);
        if (da && db && da !== db) { S.toast('No se puede unir un borne eléctrico con una vía neumática o hidráulica, ni neumática con hidráulica.'); return; }
        snapDoc(); const w = { id: uid('w'), a: sch.wire.a, b: end, wp: sch.wire.wp }; if (sch.wireColor && (da || 'e') === 'e') w.c = sch.wireColor; S.doc.wires.push(w); sch.sel = { w: w.id };
      }
      sch.wire = null; changed(); renderProps(); return;
    }
    if (sch.wire && wi && !locked) { // termina sobre otro cable o tubo: se crea un empalme
      const w0 = S.doc.wires.find(x => x.id === wi.dataset.wire);
      const da = domOf(sch.wire.a), db = w0 && (domOf(w0.a) || domOf(w0.b));
      if (da && db && da !== db) { S.toast('No se puede unir un borne eléctrico con una vía neumática o hidráulica, ni neumática con hidráulica.'); return; }
      if (w0 && !sch.wire.snap) snapDoc();
      const end = w0 && splitWire(w0, p);
      if (end) { const w = { id: uid('w'), a: sch.wire.a, b: end, wp: sch.wire.wp }; if (sch.wireColor && (da || db || 'e') === 'e') w.c = sch.wireColor; S.doc.wires.push(w); sch.sel = { w: w.id }; }
      sch.wire = null; changed(); renderProps(); return;
    }
    if (sch.wire) { sch.wire.wp.push([snap(p[0]), snap(p[1])]); render(); return; }
    if (sy) {
      const s = symById(sy.dataset.sym); sch.sel = { s: s.id }; renderProps();
      if (!locked) { sch.drag = { s, ox: p[0] - s.x, oy: p[1] - s.y, moved: false }; svg.setPointerCapture(e.pointerId); }
      render(); return;
    }
    if (wi && !locked && sch.sel && sch.sel.w === wi.dataset.wire) { // segundo clic en un cable ya elegido: sale un cable nuevo desde ahí
      const w0 = S.doc.wires.find(x => x.id === wi.dataset.wire);
      if (w0) { snapDoc(); const end = splitWire(w0, p); if (end) { sch.wire = { a: end, wp: [], fromJ: end[0], snap: true }; sch.sel = null; changed(); renderProps(); return; } }
    }
    if (wi) { sch.sel = { w: wi.dataset.wire }; renderProps(); render(); return; }
    if (sch.sel) { sch.sel = null; renderProps(); }
    sch.pan = { x: e.clientX, y: e.clientY, vx: sch.view.x, vy: sch.view.y }; svg.setPointerCapture(e.pointerId); render();
  }
  function onMove(e) {
    const p = world(e); sch.mouse = [snap(p[0]), snap(p[1])];
    if (sch.drag) {
      const nx = snap(p[0] - sch.drag.ox), ny = snap(p[1] - sch.drag.oy);
      if (nx !== sch.drag.s.x || ny !== sch.drag.s.y) { if (!sch.drag.moved) { snapDoc(); sch.drag.moved = true; } sch.drag.s.x = nx; sch.drag.s.y = ny; render(); }
      return;
    }
    if (sch.pan) { sch.view.x = sch.pan.vx + e.clientX - sch.pan.x; sch.view.y = sch.pan.vy + e.clientY - sch.pan.y; vp.setAttribute('transform', `translate(${sch.view.x},${sch.view.y}) scale(${sch.view.s})`); return; }
    if (sch.wire || sch.place) render();
  }
  function onUp() {
    if (sch.pressed) { simAct(sch.pressed, false); sch.pressed = null; }
    if (sch.drag && sch.drag.moved) S.emit('doc');
    sch.drag = null; sch.pan = null;
  }
  function onWheel(e) {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.exp(-e.deltaY * 0.0015), s = Math.min(3, Math.max(0.2, sch.view.s * k)), f = s / sch.view.s;
    sch.view = { s, x: mx - (mx - sch.view.x) * f, y: my - (my - sch.view.y) * f }; render();
  }
  function onKey(e) {
    if (S.activeTab !== 'esq' || e.target.closest('input,select,textarea') || !document.getElementById('modal').hidden) return;
    if (e.key === 'Escape') { cancelWire(); sch.place = null; render(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sch.mode === 'edit') { e.preventDefault(); deleteSel(); }
    else if ((e.key === 'r' || e.key === 'R') && sch.mode === 'edit' && !e.ctrlKey && !e.metaKey) rotateSel();
    else if ((e.key === 'f' || e.key === 'F') && sch.mode === 'edit' && !e.ctrlKey && !e.metaKey) flipSel();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (!S.isLocked()) sch.undoAct(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && sch.mode === 'edit') copySel(e);
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && sch.mode === 'edit') pasteClip(e);
  }
  // copiar y pegar símbolos (Ctrl+C / Ctrl+V): la copia es un aparato nuevo con las mismas propiedades
  function copySel(e) {
    const s = sch.sel && sch.sel.s && symById(sch.sel.s); if (!s || s.k === 'nodo') return;
    if (window.getSelection && String(window.getSelection())) return; // deja copiar texto seleccionado
    e.preventDefault();
    const p = Object.assign({}, s.p); delete p.pair; delete p.num;
    sch.clip = { k: s.k, x: s.x, y: s.y, r: s.r || 0, f: !!s.f, p };
    S.toast(S.tr(`${s.tag} copiado. Pulsa Ctrl+V para pegarlo.`));
  }
  function pasteClip(e) {
    if (!sch.clip) return; e.preventDefault();
    if (S.isLocked()) { S.toast(S.tr('El esquema está bloqueado por el profesor.')); return; }
    const c = sch.clip; c.x += 40; c.y += 40;
    addSymbol(c.k, c.x, c.y, c.p);
    const s = symById(sch.sel.s); if (s && (c.r || c.f)) { s.r = c.r; if (c.f) s.f = true; changed(); }
  }

  // ---------- paleta ----------
  function buildPalette() {
    const items = [];
    document.getElementById('palette').innerHTML = S.PALETTE.map(([g, list], gi) => `<details ${gi < 6 ? 'open' : ''}><summary>${esc(g)}</summary><div class="pgrid">${list.map(([k, name, p]) => {
      const d = S.SYM[k], b = typeof d.box === 'function' ? d.box({ p: p || {} }) : d.box, i = items.push({ k, p: p || null }) - 1;
      const pp = Object.assign({ term: 'L1', color: 'verde', side: '14' }, d.dev !== '*' ? S.devProps(d.dev, p) : {}, p || {});
      return `<button class="pbtn" data-place="${i}" title="${esc(name || d.name)}" draggable="true"><svg viewBox="${b[0] - 6} ${b[1] - 6} ${b[2] - b[0] + 12} ${b[3] - b[1] + 12}"><g class="sym">${d.draw({ p: pp, tag: '' }, {}, pp)}</g></svg><span>${esc(name || d.name)}</span></button>`;
    }).join('')}</div></details>`).join('');
    document.querySelectorAll('[data-place]').forEach(b => {
      const it = items[+b.dataset.place];
      b.onclick = () => { if (S.isLocked()) return S.toast('El esquema está bloqueado por el profesor.'); if (sch.mode === 'sim') sch.setMode('edit'); sch.place = it; cancelWire(); render(); };
      b.ondragstart = e => { e.dataTransfer.setData('text/plain', b.dataset.place); };
    });
    svg.addEventListener('dragover', e => e.preventDefault());
    svg.addEventListener('drop', e => {
      e.preventDefault(); const it = items[+e.dataTransfer.getData('text/plain')];
      if (!it || S.isLocked()) return; if (sch.mode === 'sim') sch.setMode('edit');
      const p = world(e); addSymbol(it.k, p[0], p[1], it.p);
    });
  }

  S.initSchematic = function () {
    svg = document.getElementById('sch'); hint = document.getElementById('schHint');
    vp = document.createElementNS(NS, 'g'); svg.appendChild(vp);
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', onKey);
    document.querySelectorAll('[data-smode]').forEach(b => b.onclick = () => sch.setMode(b.dataset.smode));
    document.getElementById('sFit').onclick = sch.fit;
    renderWireBar();
    document.getElementById('sUndo').onclick = () => { if (!S.isLocked()) sch.undoAct(); };
    buildPalette();
    setInterval(tick, 60);
  };
})();
