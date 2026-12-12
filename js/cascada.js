// Asistente del método cascada (neumática): de la secuencia (por ejemplo A+ B+ B- A-) saca los grupos, las líneas,
// las válvulas de memoria y la tabla de fases, y dibuja el esquema paso a paso en la pestaña Esquema.
(function () {
  const S = window.SENH;
  const tr = x => S.tr ? S.tr(x) : x;
  const esc = s => S.esc ? S.esc(s) : String(s);

  // ---------- análisis ----------
  // devuelve { ok, err, moves:[{cyl,sign,txt}], groups:[[i...]], cyls:[...] }
  function analyze(text) {
    const toks = String(text || '').toUpperCase().replace(/\s+/g, ' ').trim();
    const re = /([A-D])\s*([+-])/g, moves = []; let m, used = '';
    while ((m = re.exec(toks))) { moves.push({ cyl: m[1], sign: m[2], txt: m[1] + m[2] }); used += m[0]; }
    const rest = toks.replace(/([A-D])\s*([+-])/g, '').replace(/[\s,;/·-]/g, '');
    if (!moves.length) return { ok: false, err: 'Escribe la secuencia con letras de cilindro (A, B, C, D) y + o -, por ejemplo: A+ B+ B- A-' };
    if (rest) return { ok: false, err: 'Hay algo que no se entiende en la secuencia. Usa solo A, B, C, D seguidas de + o -.' };
    const cyls = [...new Set(moves.map(x => x.cyl))].sort();
    for (const c of cyls) {
      const mv = moves.filter(x => x.cyl === c).map(x => x.sign).join('');
      if (mv !== '+-') return { ok: false, err: `El cilindro ${c} tiene que salir una vez y volver una vez (${c}+ y después ${c}-). En este asistente cada cilindro hace un solo ciclo.` };
    }
    // grupos: se empieza un grupo nuevo cuando un cilindro ya se ha movido en el grupo actual
    const groups = []; let cur = [], seen = new Set();
    moves.forEach((x, i) => { if (seen.has(x.cyl)) { groups.push(cur); cur = []; seen = new Set(); } cur.push(i); seen.add(x.cyl); });
    groups.push(cur);
    if (groups.length < 2) return { ok: false, err: 'Con esta secuencia no hace falta cascada.' };
    if (groups.length > 4) return { ok: false, err: 'Salen más de 4 grupos: el asistente llega hasta 4 líneas.' };
    moves.forEach((x, i) => { x.g = groups.findIndex(g => g.includes(i)); });
    return { ok: true, moves, groups, cyls };
  }

  // nombres
  const sensorOf = mv => mv.cyl.toLowerCase() + (mv.sign === '+' ? '1' : '0');   // a1: A fuera, a0: A dentro
  const pilotOf = mv => ({ tag: 'V' + mv.cyl, port: mv.sign === '+' ? '14' : '12' });
  const lineOf = g => 'L' + (g + 1);

  // tabla de fases: para cada movimiento, de qué línea sale el aire y qué lo activa
  function phases(a) {
    const n = a.groups.length, rows = [];
    a.groups.forEach((g, gi) => {
      g.forEach((i, j) => {
        const mv = a.moves[i], pv = pilotOf(mv);
        rows.push({ kind: 'move', mv, g: gi, line: lineOf(gi), by: j === 0 ? lineOf(gi) : sensorOf(a.moves[g[j - 1]]), first: j === 0, pilot: pv.tag + ':' + pv.port });
      });
      const last = a.moves[g[g.length - 1]], s = sensorOf(last);
      if (gi < n - 1) {
        const pil = ['VM' + (gi + 1) + ':12'].concat(gi + 1 <= n - 2 ? ['VM' + (gi + 2) + ':14'] : []);
        rows.push({ kind: 'change', g: gi, line: lineOf(gi), by: s, to: lineOf(gi + 1), pilot: pil.join(' + ') });
      } else rows.push({ kind: 'start', g: gi, line: lineOf(gi), by: s + ' + SM', to: 'L1', pilot: 'VM1:14' });
    });
    return rows;
  }

  // ---------- generación del esquema ----------
  // pasos: 1 cilindros, válvulas de potencia y aire; 2 líneas y memorias; 3 primer movimiento de cada grupo;
  // 4 detectores dentro de cada grupo; 5 cambios de grupo y marcha
  function build(a, upto) {
    const n = a.groups.length, sy = [], wr = [], add = (step, key, k, x, y, tag, p, r) => { if (step <= upto) sy.push({ key, k, x, y, tag, p: p || {}, r: r || 0 }); };
    const wire = (step, A, B, wp) => { if (step <= upto) wr.push([A, B, wp || []]); };
    const CX = c => 400 + 600 * a.cyls.indexOf(c);
    const yCyl = 80, yVal = 240, yP = 340, ySen = 460, yL = g => 580 + 60 * g, yG = yL(n - 1) + 120, yM = yG + 140, yV = yM + 160;
    const vmx = k => 400 + 700 * (k - 1);   // VMk (k = 1 .. n-1)
    const pilotX = mv => CX(mv.cyl) - 60 + (mv.sign === '+' ? -120 : 180);
    // taps de cada línea: [x, destino]
    const taps = { P: [] }; for (let g = 0; g < n; g++) taps[lineOf(g)] = [];
    const tap = (step, line, x, dest, wp) => { if (step <= upto) taps[line].push({ x, dest, wp }); };

    // paso 1: aire, cilindros y válvulas de potencia 5/2 biestables
    add(1, 'src', 'src_p', 40, 420, '0Z1');
    a.cyls.forEach(c => {
      const cx = CX(c);
      add(1, 'cyl' + c, 'cda', cx, yCyl, c);
      add(1, 'V' + c, 'v52', cx - 60, yVal, 'V' + c, { mando: 'biestable-piloto' });
      wire(1, ['V' + c, '4'], ['cyl' + c, 'A']); wire(1, ['V' + c, '2'], ['cyl' + c, 'B']);
      tap(1, 'P', cx - 20, ['V' + c, '1']);
    });
    // paso 2: válvulas de memoria y líneas
    for (let k = 1; k <= n - 1; k++) {
      add(2, 'VM' + k, 'v52', vmx(k), yV, 'VM' + k, { mando: 'biestable-piloto' });
      tap(2, lineOf(k - 1), vmx(k) + 20, ['VM' + k, '4'], 'in');
      if (k < n - 1) wire(2, ['VM' + k, '2'], ['VM' + (k + 1), '1'], [[vmx(k) + 60, yV - 100], [vmx(k) + 380, yV - 100], [vmx(k) + 380, yV + 80], [vmx(k + 1) + 40, yV + 80]]);
      else tap(2, lineOf(n - 1), vmx(k) + 60, ['VM' + k, '2'], 'in');
    }
    tap(2, 'P', 80, ['VM1', '1'], [[80, yV + 80], [vmx(1) + 40, yV + 80]]);
    // paso 3: el primer movimiento de cada grupo sale directamente de su línea
    a.groups.forEach((g, gi) => { const mv = a.moves[g[0]], pv = pilotOf(mv); tap(3, lineOf(gi), pilotX(mv), [pv.tag, pv.port]); });
    // paso 4: dentro de un grupo, el final de carrera del movimiento anterior (alimentado por la línea) da el siguiente
    a.groups.forEach((g, gi) => g.slice(1).forEach((i, j) => {
      const mv = a.moves[i], prev = a.moves[g[j]], s = sensorOf(prev), pv = pilotOf(mv), px = pilotX(mv);
      add(4, s, 'v32', px - 20, ySen, s, { mando: 'rodillo', at: prev.cyl + prev.sign });
      wire(4, [s, '2'], [pv.tag, pv.port]); tap(4, lineOf(gi), px, [s, '1']);
    }));
    // paso 5: cambios de grupo con el último final de carrera de cada grupo, y marcha
    a.groups.forEach((g, gi) => {
      const last = a.moves[g[g.length - 1]], s = sensorOf(last);
      if (gi < n - 1) {
        const k = gi + 1, px = vmx(k) + 180;   // salida del detector sobre VMk:12
        add(5, s, 'v32', px + 20, yG, s, { mando: 'rodillo', at: last.cyl + last.sign }, 180);
        tap(5, lineOf(gi), px, [s, '1']);
        wire(5, [s, '2'], ['VM' + k, '12']);
        if (k + 1 <= n - 1) wire(5, [s, '2'], ['VM' + (k + 1), '14'], [[px, yV - 60], [vmx(k + 1) - 120, yV - 60]]);
      } else {
        const px = vmx(1) - 120;
        add(5, s, 'v32', px + 20, yG, s, { mando: 'rodillo', at: last.cyl + last.sign }, 180);
        add(5, 'SM', 'v32', px + 20, yM, 'SM', { mando: 'pulsador' }, 180);
        tap(5, lineOf(gi), px, [s, '1']);
        wire(5, [s, '2'], ['SM', '1']); wire(5, ['SM', '2'], ['VM1', '14']);
      }
    });
    // líneas: un distribuidor por línea con sus salidas justo debajo (o encima) de cada destino
    Object.entries(taps).forEach(([line, list]) => {
      if (!list.length && line !== 'P') return;
      const y = line === 'P' ? yP : yL(+line.slice(1) - 1);
      const first = line === 'P' ? 1 : 2;
      if (line === 'P') list.unshift({ x: 40, dest: ['src', '1'] });
      const used = new Set(); list.forEach(t => { while (used.has(t.x)) t.x += 20; used.add(t.x); });
      const xs = list.map(t => t.x); while (xs.length < 8) xs.push(Math.max(...xs) + 40);
      add(first, 'line' + line, 'pdist', 0, y, line, { xs });
      list.forEach((t, i) => wire(1, ['line' + line, String(i + 1)], t.dest, Array.isArray(t.wp) ? t.wp : []));
    });
    // documento
    const ids = {}, symbols = sy.map((s, i) => { ids[s.key] = 's' + (i + 1); return { id: 's' + (i + 1), k: s.k, x: s.x, y: s.y, r: s.r, tag: s.tag, p: s.p }; });
    const wires = wr.filter(([A, B]) => ids[A[0]] && ids[B[0]]).map(([A, B, wp], i) => ({ id: 'w' + (i + 1), a: [ids[A[0]], A[1]], b: [ids[B[0]], B[1]], wp }));
    return { title: 'Cascada ' + a.moves.map(x => x.txt).join(' '), symbols, wires, cascade: { seq: a.moves.map(x => x.txt).join(' '), step: upto } };
  }

  const STEPS = [
    ['Aire, cilindros y válvulas de potencia', 'Cada cilindro de doble efecto lleva su válvula 5/2 biestable pilotada. Pilotar 14 hace salir el cilindro (+) y pilotar 12 lo hace entrar (-). Las válvulas de potencia se alimentan directamente de la presión P.'],
    ['Líneas y válvulas de memoria', 'Hay una línea por grupo (L1, L2...) y una válvula de memoria 5/2 biestable menos que líneas. Las memorias van en cadena: solo una línea tiene aire cada vez. Al empezar, la última línea es la que tiene aire.'],
    ['Primer movimiento de cada grupo', 'El primer movimiento de cada grupo se pilota directamente desde su línea: en cuanto la línea recibe aire, el movimiento empieza.'],
    ['Finales de carrera dentro de cada grupo', 'Los demás movimientos del grupo los da el final de carrera del movimiento anterior, alimentado desde la línea de ese grupo.'],
    ['Cambios de grupo y marcha', 'El final de carrera del último movimiento de cada grupo cambia de línea pilotando las memorias. El del último grupo pasa por el pulsador de marcha SM y activa L1 para empezar un ciclo nuevo.']
  ];

  // ---------- panel ----------
  const C = S.cascada = { seq: 'A+ B+ B- A-', a: null, step: 0, analyze, build, phases };
  try { const v = localStorage.getItem('senh-casc'); if (v) C.seq = v; } catch (e) { }
  const EX = ['A+ B+ B- A-', 'A+ B+ A- B-', 'A+ A- B+ B-', 'A+ B+ C+ C- B- A-', 'A+ B+ B- C+ C- A-', 'A+ B+ C+ A- C- B-'];
  C.show = function (on) {
    const box = document.getElementById('cascBox'); if (!box) return;
    box.hidden = !on; const b = document.getElementById('btnCasc'); if (b) b.setAttribute('aria-pressed', !!on);
    if (on) { const cur = S.doc && S.doc.cascade; if (cur) { C.seq = cur.seq; C.step = cur.step; } C.a = analyze(C.seq); render(); }
  };
  function draw(step) {
    if (!C.a || !C.a.ok) return;
    const fresh = !(S.doc && S.doc.cascade && S.doc.cascade.seq === C.a.moves.map(x => x.txt).join(' '));
    if (fresh && S.doc && S.doc.symbols.length && !C._ok) {
      S.modal('Dibujar la cascada', '<p>Se sustituirá el esquema actual por el de la cascada. Si quieres conservarlo, guárdalo antes.</p>',
        [{ label: 'Cancelar' }, { label: 'Sustituir el esquema', cls: 'primary', fn: () => { C._ok = true; draw(step); C._ok = false; } }]);
      return;
    }
    C.step = step;
    S.loadDoc(build(C.a, step));
    if (S.sch && S.sch.setMode) S.sch.setMode('edit');
    setTimeout(() => S.sch.fit(), 40);
    render();
  }
  C.draw = draw;
  function render() {
    const el = document.getElementById('cascBody'); if (!el) return;
    const a = C.a || analyze(C.seq);
    let h = `<label class="cslab">${esc(tr('Secuencia de movimientos'))}<input id="csSeq" value="${esc(C.seq)}" spellcheck="false" autocomplete="off"></label>
      <div class="csex">${EX.map(x => `<button class="mini" data-csex="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    if (!a.ok) h += `<p class="csbad">${esc(tr(a.err))}</p>`;
    else {
      const n = a.groups.length;
      h += `<h4>${esc(tr('1. Grupos'))}</h4><div class="csgroups">${a.groups.map((g, gi) => `<span class="csg g${gi}"><b>${esc(tr('Grupo'))} ${gi + 1} · L${gi + 1}</b>${g.map(i => esc(a.moves[i].txt)).join(' ')}</span>`).join('<i>/</i>')}</div>
        <p class="small">${esc(tr('Se corta la secuencia cada vez que un cilindro se repetiría dentro del mismo grupo.'))} ${esc(tr('Resultado:'))} <b>${n} ${esc(tr('líneas'))}</b> + <b>${n - 1} ${esc(tr(n - 1 === 1 ? 'válvula de memoria' : 'válvulas de memoria'))}</b>.</p>
        <h4>${esc(tr('2. Tabla de fases'))}</h4>
        <table class="cstab"><thead><tr><th>${esc(tr('Fase'))}</th><th>${esc(tr('Aire de'))}</th><th>${esc(tr('Lo activa'))}</th><th>${esc(tr('Pilota'))}</th></tr></thead><tbody>` +
        phases(a).map(r => `<tr class="g${r.g}${r.kind !== 'move' ? ' chg' : ''}"><td>${r.kind === 'move' ? `<b>${esc(r.mv.txt)}</b>` : esc(r.kind === 'start' ? tr('Marcha → L1') : tr('Cambio a') + ' ' + r.to)}</td><td>${esc(r.line)}</td><td>${esc(r.kind === 'move' && r.first ? tr('la línea') + ' ' + r.line : r.by)}</td><td>${esc(r.pilot)}</td></tr>`).join('') +
        `</tbody></table><p class="muted small">${esc(tr('Finales de carrera: a0 = A dentro, a1 = A fuera (igual b0, b1...). Son válvulas 3/2 de rodillo.'))}</p>
        <h4>${esc(tr('3. Dibujar paso a paso'))}</h4><ol class="cssteps">` +
        STEPS.map(([t, d], i) => `<li class="${C.step > i ? 'done' : C.step === i ? 'next' : ''}"><div><b>${esc(tr(t))}</b><p>${esc(tr(d))}</p></div><button class="mini${C.step === i ? ' primary' : ''}" data-csstep="${i + 1}">${esc(tr(C.step > i ? 'Redibujar' : 'Dibujar'))}</button></li>`).join('') +
        `</ol><div class="csbtns"><button id="csAll">${esc(tr('Dibujar todo'))}</button>${C.step >= 5 ? `<button class="primary" id="csSim">${esc(tr('Simular'))}</button>` : ''}</div>` +
        (C.step >= 5 ? `<p class="small">${esc(tr('En Simular pulsa SM (marcha) para empezar el ciclo. En el Montaje 3D se monta en el panel de neumática.'))}</p>` : '');
    }
    el.innerHTML = h;
    const inp = el.querySelector('#csSeq');
    inp.onchange = () => { C.seq = inp.value; try { localStorage.setItem('senh-casc', C.seq); } catch (e) { } C.a = analyze(C.seq); C.step = 0; render(); };
    inp.onkeydown = e => { if (e.key === 'Enter') inp.onchange(); };
    el.querySelectorAll('[data-csex]').forEach(b => b.onclick = () => { inp.value = b.dataset.csex; inp.onchange(); });
    el.querySelectorAll('[data-csstep]').forEach(b => b.onclick = () => draw(+b.dataset.csstep));
    const all = el.querySelector('#csAll'); if (all) all.onclick = () => draw(5);
    const sim = el.querySelector('#csSim'); if (sim) sim.onclick = () => { S.sch.setMode('sim'); };
  }
  C.render = render;
})();
