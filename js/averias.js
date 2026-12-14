// Editor de averías del montaje 3D.
// El profesor mete averías ocultas (aparatos averiados o medio averiados, cables cortados o con falso contacto,
// cables mal conectados y cortocircuitos) y el alumnado las busca con el polímetro y las anota en «Averías».
// Las averías se guardan con el montaje en S.asm.faults.
(function () {
  const S = window.SENH;
  const esc = s => S.esc ? S.esc(s) : String(s);
  const P = true;   // avería parcial

  // ---------- catálogo de averías típicas por aparato ----------
  // [id, nombre, síntoma y medida, efecto, parcial]
  // efecto: drop (pares que dejan de conducir), add (pares que conducen siempre), dead (bobinas/cargas que no actúan),
  // open (cargas que miden OL), R (cargas con otra resistencia), noSrc (salidas de fuente sin tensión), noRun (motor que no gira), int (falso contacto)
  const coilOpen = (what) => ['coil_open', 'Bobina cortada', `${what} La bobina A1-A2 mide OL.`, { dead: ['A1-A2'], open: ['A1-A2'] }];
  const CAT = {
    km: [
      coilOpen('El contactor no cierra aunque llegan 24 V a A1-A2.'),
      ['coil_short', 'Bobina en cortocircuito', 'Al dar la orden de marcha salta la protección. La bobina mide casi 0 Ω.', { add: [['A1', 'A2']] }],
      ['coil_turns', 'Espiras de la bobina en cortocircuito', 'El contactor zumba y no llega a cerrar. La bobina mide unos 80 Ω en vez de 240 Ω.', { dead: ['A1-A2'], R: { 'A1-A2': 80 } }, P],
      ['stuck', 'Bloqueado mecánicamente', 'Llegan 24 V a la bobina y mide bien, pero los contactos no cambian.', { dead: ['A1-A2'] }],
      ['welded', 'Contactos principales soldados', 'El motor no para: 1-2, 3-4 y 5-6 dan continuidad aunque el contactor esté en reposo.', { add: [['1', '2'], ['3', '4'], ['5', '6']] }],
      ['pole', 'Polo 5-6 quemado', 'El contactor cierra pero el motor zumba y no arranca: le falta una fase. 5-6 no da continuidad cerrado.', { drop: ['5-6'] }],
      ['pole_int', 'Contacto 1-2 picado', 'Falso contacto: la fase de 1-2 se corta a ratos y el motor tironea.', { drop: ['1-2'], int: true }, P],
      ['aux_no', 'Auxiliar 13-14 no cierra', 'Solo funciona mientras se mantiene pulsada la marcha: no hay realimentación.', { drop: ['13-14'] }],
      ['aux_nc', 'Auxiliar 21-22 siempre abierto', 'Lo que pasa por el 21-22 (enclavamiento, piloto de paro...) nunca recibe tensión.', { drop: ['21-22'] }]
    ],
    kt: [
      coilOpen('El temporizador no arranca aunque llega tensión a A1-A2.'),
      ['no_out', 'Contacto 67-68 no cierra', 'Pasa el tiempo pero el contacto 67-68 nunca cierra.', { drop: ['67-68'] }],
      ['nc_open', 'Contacto 55-56 abierto', 'Lo que pasa por el 55-56 no recibe tensión ni antes del tiempo.', { drop: ['55-56'] }]
    ],
    pna: [
      ['no_close', 'No cierra (contacto gastado)', 'Al pulsar no pasa nada: 13-14 no da continuidad pulsado.', { drop: ['13-14'] }],
      ['stuck', 'Enganchado (siempre cerrado)', 'El circuito arranca solo: 13-14 da continuidad sin pulsar.', { add: [['13', '14']] }],
      ['int', 'Falso contacto', 'Unas veces arranca y otras no.', { drop: ['13-14'], int: true }, P]
    ],
    pnc: [
      ['open', 'Contacto abierto', 'El circuito no arranca nunca: 11-12 no da continuidad en reposo.', { drop: ['11-12'] }],
      ['stuck', 'No abre (contacto soldado)', 'El paro no para: 11-12 da continuidad aunque se pulse.', { add: [['11', '12']] }],
      ['int', 'Falso contacto', 'El circuito se para solo de vez en cuando.', { drop: ['11-12'], int: true }, P]
    ],
    sel: [
      ['no_close', 'No cierra', 'Al girarlo no pasa nada: 13-14 no da continuidad.', { drop: ['13-14'] }],
      ['stuck', 'Siempre cerrado', '13-14 da continuidad en las dos posiciones.', { add: [['13', '14']] }]
    ],
    pse: [
      ['ch1', 'Canal 1 (11-12) abierto', 'El relé de seguridad no rearma: el canal 1 no da continuidad.', { drop: ['11-12'] }],
      ['ch2', 'Canal 2 (21-22) abierto', 'El relé de seguridad no rearma: el canal 2 no da continuidad.', { drop: ['21-22'] }],
      ['weld1', 'Canal 1 soldado (no abre)', 'Al pulsar la seta solo abre un canal: el relé da discrepancia.', { add: [['11', '12']] }]
    ],
    fc: [
      ['no', 'Contacto 13-14 no cierra', 'El cilindro llega pero el final de carrera no da señal.', { drop: ['13-14'] }],
      ['nc', 'Contacto 21-22 abierto', 'El 21-22 no da continuidad en reposo.', { drop: ['21-22'] }]
    ],
    prs: [
      ['no', 'Contacto 13-14 no cierra', 'Hay presión pero el presostato no da señal.', { drop: ['13-14'] }],
      ['nc', 'Contacto 11-12 abierto', 'El 11-12 no da continuidad sin presión.', { drop: ['11-12'] }]
    ],
    ft: [
      ['nc_open', 'Contacto 95-96 abierto', 'El mando no recibe tensión aunque el térmico no está disparado: 95-96 mide OL.', { drop: ['95-96'] }],
      ['pole', 'Polo 3-4 cortado', 'El motor zumba y no arranca: falta una fase después del térmico.', { drop: ['3-4'] }]
    ],
    q2: [
      ['pole', 'Polo 1-2 abierto', 'Está armado pero no sale tensión por el 2.', { drop: ['1-2'] }],
      ['int', 'Borne 1-2 flojo', 'La tensión se va y vuelve: falso contacto en el polo 1-2.', { drop: ['1-2'], int: true }, P]
    ],
    q3: [
      ['pole', 'Polo 3-4 abierto', 'Está armado pero falta la fase de 3-4: el motor no arranca.', { drop: ['3-4'] }],
      ['int', 'Borne 1-2 flojo', 'La tensión se va y vuelve: falso contacto en el polo 1-2.', { drop: ['1-2'], int: true }, P]
    ],
    rcd2: [['pole', 'Polo 1-2 abierto', 'Está armado pero no sale tensión por el 2.', { drop: ['1-2'] }]],
    rcd4: [['pole', 'Polo 3-4 abierto', 'Está armado pero falta la fase de 3-4.', { drop: ['3-4'] }]],
    h: [['lamp', 'Lámpara fundida', 'El piloto no luce aunque X1-X2 tiene tensión. La lámpara mide OL.', { dead: ['X1-X2'], open: ['X1-X2'] }]],
    ha: [['open', 'Sirena averiada', 'No suena aunque X1-X2 tiene tensión. Mide OL.', { dead: ['X1-X2'], open: ['X1-X2'] }]],
    m3: [
      ['wU', 'Devanado U cortado', 'El motor zumba y no arranca. U mide OL respecto a V y W.', { noRun: true, open: ['U-*'] }],
      ['turns', 'Espiras en cortocircuito en W', 'Gira con ruido y se calienta. Entre fases no mide igual: las que tocan W miden menos.', { R: { 'W-*': 1.5 } }, P],
      ['locked', 'Rodamientos agarrotados', 'Llegan las tres fases y los devanados miden bien, pero el eje no gira.', { noRun: true }]
    ],
    m6: [
      ['wU', 'Devanado U1-U2 cortado', 'El motor zumba y no arranca. U1-U2 mide OL.', { noRun: true, open: ['U1-U2'] }],
      ['turns', 'Espiras en cortocircuito en W1-W2', 'Gira con ruido y se calienta. W1-W2 mide menos que U1-U2 y V1-V2.', { R: { 'W1-W2': 1.5 } }, P],
      ['locked', 'Rodamientos agarrotados', 'Llegan las tres fases y los devanados miden bien, pero el eje no gira.', { noRun: true }]
    ],
    fa: [['dead', 'Fuente averiada (sin salida)', 'Llegan 230 V a L-N pero no salen 24 V por L+ L-.', { noSrc: ['L+', 'L-'], drop: ['13-14'] }]],
    tr: [['prim', 'Primario cortado', 'No hay 24 V en a-b. El primario L-N mide OL.', { dead: ['L-N'], open: ['L-N'] }]],
    red: [
      ['L1', 'Falta la fase L1', 'No llega tensión por L1: entre L1 y N se miden 0 V.', { noSrc: ['L1'] }],
      ['L2', 'Falta la fase L2', 'No llega tensión por L2: entre L2 y N se miden 0 V.', { noSrc: ['L2'] }],
      ['L3', 'Falta la fase L3', 'No llega tensión por L3: entre L3 y N se miden 0 V.', { noSrc: ['L3'] }],
      ['N', 'Neutro cortado', 'Las fases tienen 400 V entre ellas, pero entre fase y N no hay 230 V.', { noSrc: ['N'] }]
    ],
    usr: [['out', 'Salidas de seguridad no cierran', 'El relé se arma pero 13-14, 23-24 y 33-34 no dan continuidad.', { drop: ['13-14', '23-24', '33-34'] }]]
  };
  CAT.plc = [
    ['in0', 'Entrada I0.0 averiada', 'Llegan 24 V entre I0.0 y 1M, pero su LED no se enciende y el programa no la ve.', { dead: ['I0.0-1M'] }],
    ['out0', 'Salida Q0.0 averiada', 'El LED de Q0.0 se enciende pero la salida no da tensión (relé o transistor quemado).', { drop: ['1L-Q0.0', '3L+-Q0.0'] }],
    ['out_int', 'Relé de Q0.1 con falso contacto', 'La salida Q0.1 se corta a ratos aunque su LED está encendido.', { drop: ['1L-Q0.1', '3L+-Q0.1'], int: true }, P],
    ['sens', 'Fuente de sensores L+ M sin tensión', 'La CPU funciona, pero entre L+ y M de la fuente de sensores hay 0 V.', { noSrc: ['L+S', 'MS'], drop: ['L+-L+S'] }]
  ];
  CAT.q3m = CAT.q3;
  // neumática: unidades de tratamiento obstruidas y actuadores con fugas o agarrotados
  ['frl', 'fr', 'filtro', 'filtro_pm', 'filtro_pa', 'sep_m', 'sep_a', 'secador'].forEach(t => CAT[t] = [
    ['obst', 'Cartucho colmatado', 'No sale aire por 2 aunque llega presión a 1: el filtro está tapado.', { drop: ['1-2'] }]]);
  CAT.lubric = [['obst', 'Lubricador obstruido', 'No sale aire por 2 aunque llega presión a 1.', { drop: ['1-2'] }]];
  CAT.tobera = [['noV', 'Tobera obstruida', 'Llega aire a 1 pero la tobera no hace vacío: la ventosa no sujeta la pieza.', { noSrc: ['V'] }]];
  ['sfe', 'sin', 'sca'].forEach(t => CAT[t] = [
    ['nodet', 'No detecta', 'Tiene 24 V en BN-BU pero la salida BK nunca da tensión.', { drop: ['BN-BK'] }],
    ['always', 'Siempre detecta', 'La salida BK da 24 V aunque no haya nada delante.', { add: [['BN', 'BK']] }]
  ]);
  const VALVE = [['coil_open', 'Bobina de la electroválvula cortada', 'La válvula no conmuta aunque llega tensión. La bobina A1-A2 mide OL.', { dead: ['A1-A2'], open: ['A1-A2'] }]];
  const catOf = pc => {
    if (['v32', 'v52', 'v42', 'v43'].includes(pc.type)) return String((pc.p || {}).mando || '').includes('solenoide') ? VALVE : [];
    return CAT[pc.type] || [];
  };
  const spec = f => { const pc = devPiece(f.tag); return pc && catOf(pc).find(x => x[0] === f.fault); };

  const KIND = { dev: 'Aparato averiado', open: 'Cable cortado', int: 'Cable con falso contacto', move: 'Cable mal conectado', short: 'Cortocircuito' };

  // ---------- estado ----------
  const list = () => (S.asm && S.asm.faults) || [];
  const pieces = () => (S.m3 && S.m3.ready ? S.m3.pieces() : []).filter(pc => pc.build !== 'kmaux');
  const devPiece = tag => pieces().find(pc => pc.tag === tag);
  const cableOf = id => (S.asm.cables || []).find(c => c.id === id);
  const elecCables = () => (S.asm.cables || []).filter(c => !c.dom || c.dom === 'e');
  // ¿está reparada? (los cables sustituidos o recolocados por el alumno también cuentan)
  function fixed(f) {
    if (f.fixed) return true;
    if (f.kind === 'open' || f.kind === 'int') return !cableOf(f.cable);
    if (f.kind === 'move') { const c = cableOf(f.cable); return !c || c[f.end] !== f.to; }
    return false;
  }
  const active = () => list().filter(f => !fixed(f));
  const flicker = now => (now || 0) % 3 > 2.1;   // falso contacto: abierto casi un segundo de cada tres

  const A = S.averias = {
    CAT, list, active,
    hidden: () => active().length > 0 && !S.teacher,
    // efectos sobre la simulación
    fx(now) {
      const fs = active(); if (!fs.length) return null;
      const out = { dev: {}, dead: new Set(), noSrc: new Set(), pending: false };
      fs.forEach(f => {
        if (f.kind === 'int') out.pending = true;
        if (f.kind !== 'dev') return;
        const sp = spec(f); if (!sp) return; const e = sp[3];
        if (e.int) out.pending = true;
        const d = out.dev[f.tag] = out.dev[f.tag] || { drop: new Set(), add: [] };
        if (e.drop && (!e.int || flicker(now))) e.drop.forEach(p => d.drop.add(p));
        if (e.add) d.add.push(...e.add);
        if (e.noRun) d.noRun = true;
        (e.dead || []).forEach(p => out.dead.add(f.tag + ':' + p));
        (e.noSrc || []).forEach(t => out.noSrc.add(f.tag + ':' + t));
      });
      return out;
    },
    // cables que ve la simulación
    cables(cs, now) {
      const fs = active(); if (!fs.length) return cs;
      const cut = new Set(fs.filter(f => f.kind === 'open' || (f.kind === 'int' && flicker(now))).map(f => f.cable));
      return cs.filter(c => !cut.has(c.id)).concat(fs.filter(f => f.kind === 'short').map(f => ({ id: f.id, a: f.a, b: f.b })));
    },
    // resistencias internas para el polímetro
    loads(tag, ls) {
      const fs = active().filter(f => f.kind === 'dev' && f.tag === tag); if (!fs.length) return ls;
      const key = l => l[0].split(':')[1] + '-' + l[1].split(':')[1];
      fs.forEach(f => {
        const sp = spec(f); if (!sp) return; const e = sp[3];
        if (e.open) ls = ls.filter(l => !e.open.includes(key(l)));
        if (e.R) ls = ls.map(l => e.R[key(l)] != null ? [l[0], l[1], e.R[key(l)]] : l);
      });
      return ls;
    }
  };

  // ---------- textos ----------
  const tr = x => S.tr ? S.tr(x) : x;
  const cableTxt = c => c ? `${c.a} ↔ ${c.b}${c.color ? ' (' + tr(c.color) + ')' : ''}` : tr('cable sustituido');
  function describe(f) {
    if (f.kind === 'dev') { const sp = spec(f); return `${f.tag}: ${sp ? tr(sp[1]) : f.fault}${sp && sp[4] ? ' (' + tr('parcial') + ')' : ''}`; }
    if (f.kind === 'open' || f.kind === 'int') return `${tr(KIND[f.kind])}: ${cableTxt(cableOf(f.cable))}`;
    if (f.kind === 'move') return `${tr(KIND.move)}: ${f.from} → ${f.to}`;
    return `${tr(KIND.short)}: ${f.a} ↔ ${f.b}`;
  }

  // ---------- botón y estado ----------
  A.ui = function () {
    const b = document.getElementById('btnFault'); if (!b) return;
    const n = active().length;
    b.hidden = !S.teacher && !list().length;
    b.textContent = tr('Averías') + (n && S.teacher ? ` (${n})` : '');
    b.classList.toggle('warn', !S.teacher && n > 0);
  };
  const changed = () => { S.emit('asm'); if (S.m3.ready) { S.m3.afterConn(); } A.ui(); };

  // nodos eléctricos del montaje (para elegir bornes)
  function nodes() {
    const out = [];
    pieces().forEach(pc => { if ((S.DEV[pc.type] || {}).dom !== 'e') return; const g = S.m3.groups[pc.key]; if (!g) return; Object.keys(g.userData.screws || {}).forEach(t => out.push(pc.tag + ':' + t)); });
    return [...new Set(out)].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }
  const opts = (arr, sel) => arr.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const devOpts = () => pieces().filter(pc => catOf(pc).length).map(pc => [pc.tag, `${pc.tag} · ${tr(S.DEV[pc.type].name)}`]);
  const cableOpts = () => elecCables().map(c => [c.id, cableTxt(c)]);
  const nodeOpts = () => nodes().map(n => [n, n]);

  // ---------- editor del profesor ----------
  const form = { kind: 'dev' };
  A.editor = function () {
    if (!S.teacher) return A.diag();
    if (!S.m3.ready) return;
    const fs = list();
    const dv = devOpts(), cb = cableOpts(), nd = nodeOpts();
    if (!form.tag || !dv.some(x => x[0] === form.tag)) form.tag = dv[0] && dv[0][0];
    const fl = form.tag ? catOf(devPiece(form.tag)) : [];
    if (!fl.some(x => x[0] === form.fault)) form.fault = fl[0] && fl[0][0];
    if (!cb.some(x => x[0] === form.cable)) form.cable = cb[0] && cb[0][0];
    const c = cableOf(form.cable);
    form.end = form.end === 'b' ? 'b' : 'a';
    if (!nd.some(x => x[0] === form.to)) form.to = nd[0] && nd[0][0];
    if (!nd.some(x => x[0] === form.a)) form.a = nd[0] && nd[0][0];
    if (!nd.some(x => x[0] === form.b)) form.b = nd[1] && nd[1][0];
    const sp = form.kind === 'dev' && fl.find(x => x[0] === form.fault);
    let fields = '';
    if (form.kind === 'dev') fields = dv.length
      ? `<label>${esc(tr('Aparato'))} <select id="avTag">${opts(dv, form.tag)}</select></label><label>${esc(tr('Avería'))} <select id="avFault">${opts(fl.map(x => [x[0], tr(x[1]) + (x[4] ? ' (' + tr('parcial') + ')' : '')]), form.fault)}</select></label>`
      : `<p class="muted">${esc(tr('Monta primero los aparatos del esquema.'))}</p>`;
    else if (form.kind === 'short') fields = `<label>${esc(tr('Borne A'))} <select id="avA">${opts(nd, form.a)}</select></label><label>${esc(tr('Borne B'))} <select id="avB">${opts(nd, form.b)}</select></label>`;
    else fields = cb.length ? `<label>${esc(tr('Cable'))} <select id="avCable">${opts(cb, form.cable)}</select></label>` +
      (form.kind === 'move' && c ? `<label>${esc(tr('Extremo'))} <select id="avEnd">${opts([['a', c.a], ['b', c.b]], form.end)}</select></label><label>${esc(tr('Llevarlo al borne'))} <select id="avTo">${opts(nd, form.to)}</select></label>` : '')
      : `<p class="muted">${esc(tr('Todavía no hay cables en el montaje.'))}</p>`;
    const hint = form.kind === 'dev' ? (sp ? tr(sp[2]) : '') : tr({ open: 'El cable se ve bien, pero el conductor está roto por dentro: no da continuidad.', int: 'El conductor está medio roto: unas veces conduce y otras no.', move: 'El cable se mueve de verdad al borne equivocado: se puede ver revisando el cableado.', short: 'Une dos bornes por dentro del armario sin que se vea. Con tensión salta la protección.' }[form.kind]);
    const tries = (S.asm.faultLog || {}).tries || 0;
    const body = `<div class="aved" data-notr>
      <p class="muted small">${esc(tr('Las averías quedan ocultas para el alumnado. Para encontrarlas usa el polímetro y anótalas en el botón Averías.'))}</p>
      <h4>${esc(tr('Averías del montaje'))} (${fs.length})</h4>
      ${fs.length ? `<ul class="avlist">${fs.map(f => `<li class="${fixed(f) ? 'ok' : ''}"><span>${esc(describe(f))}</span><em>${esc(tr(fixed(f) ? 'reparada' : 'pendiente'))}</em><button class="mini danger" data-avdel="${f.id}">${esc(tr('Quitar'))}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(tr('No hay averías.'))}</p>`}
      ${fs.length ? `<p class="small">${esc(tr('Intentos fallidos del alumnado:'))} <b>${tries}</b> <button class="mini" id="avReset">${esc(tr('Volver a dejar pendientes'))}</button></p>` : ''}
      <h4>${esc(tr('Añadir avería'))}</h4>
      <div class="avform"><label>${esc(tr('Tipo'))} <select id="avKind">${opts(Object.entries(KIND).map(([k, v]) => [k, tr(v)]), form.kind)}</select></label>${fields}</div>
      <p class="avhint">${esc(hint)}</p>
      <div class="avbtns"><button class="primary" id="avAdd">${esc(tr('Añadir avería'))}</button><button id="avRand">${esc(tr('Avería al azar'))}</button>${fs.length ? `<button class="danger" id="avClr">${esc(tr('Quitar todas'))}</button>` : ''}</div>
    </div>`;
    const m = S.modal('Editor de averías', body, [{ label: 'Cerrar' }]);
    const $ = id => m.querySelector('#' + id);
    const on = (id, fn) => { const e = $(id); if (e) e.onchange = () => { fn(e.value); A.editor(); }; };
    on('avKind', v => form.kind = v); on('avTag', v => form.tag = v); on('avFault', v => form.fault = v); on('avCable', v => form.cable = v);
    on('avEnd', v => form.end = v); on('avTo', v => form.to = v); on('avA', v => form.a = v); on('avB', v => form.b = v);
    m.querySelectorAll('[data-avdel]').forEach(b => b.onclick = () => A.remove(b.dataset.avdel) || A.editor());
    if ($('avReset')) $('avReset').onclick = () => { list().forEach(f => { if (f.kind !== 'move') f.fixed = false; }); S.asm.faultLog = { tries: 0 }; changed(); A.editor(); };
    if ($('avClr')) $('avClr').onclick = () => { list().slice().forEach(f => A.remove(f.id)); A.editor(); };
    $('avRand').onclick = () => { const f = A.random(); S.toast(f ? tr('Avería añadida al azar.') : tr('No hay nada en el montaje donde meter una avería.')); A.editor(); };
    $('avAdd').onclick = () => {
      let r = null;
      if (form.kind === 'dev' && form.tag && form.fault) r = A.add({ kind: 'dev', tag: form.tag, fault: form.fault });
      else if ((form.kind === 'open' || form.kind === 'int') && form.cable) r = A.add({ kind: form.kind, cable: form.cable });
      else if (form.kind === 'move' && c && form.to) r = A.add({ kind: 'move', cable: form.cable, end: form.end, to: form.to });
      else if (form.kind === 'short' && form.a && form.b) r = A.add({ kind: 'short', a: form.a, b: form.b });
      if (typeof r === 'string') S.toast(tr(r)); A.editor();
    };
  };

  // añadir / quitar (devuelve el fallo o un texto de error)
  A.add = function (f) {
    S.asm.faults = S.asm.faults || [];
    if (f.kind === 'short') {
      const n = S.m3.normNode;
      if (n(f.a) === n(f.b)) return 'Elige dos bornes distintos.';
    }
    if (f.kind === 'move') {
      const c = cableOf(f.cable); if (!c) return 'Ese cable ya no existe.';
      const other = f.end === 'a' ? c.b : c.a;
      if (f.to === c[f.end] || f.to === other) return 'Elige un borne distinto de los del cable.';
      f.from = c[f.end]; c[f.end] = f.to;
    }
    if (S.asm.faults.some(x => !fixed(x) && JSON.stringify([x.kind, x.tag, x.fault, x.cable, x.a, x.b]) === JSON.stringify([f.kind, f.tag, f.fault, f.cable, f.a, f.b]))) return 'Esa avería ya está puesta.';
    f.id = 'f' + Math.random().toString(36).slice(2, 8);
    S.asm.faults.push(f); changed(); return f;
  };
  A.remove = function (id) {
    const f = list().find(x => x.id === id); if (!f) return;
    if (f.kind === 'move' && !fixed(f)) { const c = cableOf(f.cable); if (c) c[f.end] = f.from; }
    S.asm.faults = list().filter(x => x.id !== id); changed();
  };
  A.random = function () {
    const cand = [];
    pieces().forEach(pc => catOf(pc).forEach(x => cand.push({ kind: 'dev', tag: pc.tag, fault: x[0] })));
    elecCables().forEach(c => { cand.push({ kind: 'open', cable: c.id }); });
    const free = cand.filter(f => !active().some(x => x.kind === f.kind && x.tag === f.tag && x.cable === f.cable));
    for (let i = 0; i < 20 && free.length; i++) { const f = A.add(free.splice(Math.floor(Math.random() * free.length), 1)[0]); if (f && typeof f === 'object') return f; }
    return null;
  };

  // ---------- diagnóstico del alumnado ----------
  const dform = { kind: 'dev' };
  let dmsg = null;
  A.diag = function () {
    if (!S.m3.ready) return;
    const fs = list(), pend = active().length, ok = fs.length - pend, tries = (S.asm.faultLog || {}).tries || 0;
    const pcs = pieces().filter(pc => catOf(pc).length).map(pc => [pc.tag, `${pc.tag} · ${tr(S.DEV[pc.type].name)}`]);
    if (!pcs.some(x => x[0] === dform.tag)) dform.tag = pcs[0] && pcs[0][0];
    const fl = dform.tag ? catOf(devPiece(dform.tag)) : [];
    if (!fl.some(x => x[0] === dform.fault)) dform.fault = fl[0] && fl[0][0];
    const cb = cableOpts(), nd = nodeOpts();
    if (!cb.some(x => x[0] === dform.cable)) dform.cable = cb[0] && cb[0][0];
    if (!nd.some(x => x[0] === dform.a)) dform.a = nd[0] && nd[0][0];
    if (!nd.some(x => x[0] === dform.b)) dform.b = nd[1] && nd[1][0];
    const DK = { dev: 'Aparato averiado', open: 'Cable cortado o con falso contacto', move: 'Cable mal conectado', short: 'Cortocircuito' };
    let fields = '';
    if (dform.kind === 'dev') fields = `<label>${esc(tr('Aparato'))} <select id="dgTag">${opts(pcs, dform.tag)}</select></label><label>${esc(tr('Avería'))} <select id="dgFault">${opts(fl.map(x => [x[0], tr(x[1])]), dform.fault)}</select></label>`;
    else if (dform.kind === 'short') fields = `<label>${esc(tr('Borne A'))} <select id="dgA">${opts(nd, dform.a)}</select></label><label>${esc(tr('Borne B'))} <select id="dgB">${opts(nd, dform.b)}</select></label>`;
    else fields = `<label>${esc(tr('Cable'))} <select id="dgCable">${opts(cb, dform.cable)}</select></label>`;
    const body = `<div class="aved" data-notr>
      ${fs.length ? `<p class="avstat"><b>${pend}</b> ${esc(tr(pend === 1 ? 'avería por encontrar' : 'averías por encontrar'))} · <b>${ok}</b> ${esc(tr(ok === 1 ? 'reparada' : 'reparadas'))} · ${esc(tr('Intentos fallidos:'))} <b>${tries}</b></p>` : `<p>${esc(tr('Este montaje no tiene averías.'))}</p>`}
      <p class="muted small">${esc(tr('Sin tensión (modo Montar) mide continuidad y resistencia. Con tensión (modo Probar) mide tensiones. Cuando sepas qué falla, anótalo aquí para repararlo.'))}</p>
      ${pend ? `<div class="avform"><label>${esc(tr('¿Qué has encontrado?'))} <select id="dgKind">${opts(Object.entries(DK).map(([k, v]) => [k, tr(v)]), dform.kind)}</select></label>${fields}</div>
      <div class="avbtns"><button class="primary" id="dgGo">${esc(tr('Reparar'))}</button></div>` : fs.length ? `<p class="avok">${esc(tr('¡Todas las averías están reparadas!'))}</p>` : ''}
      ${dmsg ? `<p class="avmsg ${dmsg[0]}">${esc(tr(dmsg[1]))}</p>` : ''}
    </div>`;
    const m = S.modal('Averías', body, [{ label: 'Cerrar', fn: () => { dmsg = null; } }]);
    const $ = id => m.querySelector('#' + id);
    const on = (id, fn) => { const e = $(id); if (e) e.onchange = () => { fn(e.value); dmsg = null; A.diag(); }; };
    on('dgKind', v => dform.kind = v); on('dgTag', v => dform.tag = v); on('dgFault', v => dform.fault = v); on('dgCable', v => dform.cable = v); on('dgA', v => dform.a = v); on('dgB', v => dform.b = v);
    if ($('dgGo')) $('dgGo').onclick = () => { const r = A.repair(Object.assign({}, dform)); dmsg = r ? ['good', r.kind === 'move' ? 'Correcto. El cable vuelve a su borne.' : 'Correcto. Avería reparada.'] : ['bad', 'No es eso. Sigue midiendo.']; S.toast(tr(dmsg[1])); A.diag(); };
  };
  // el alumno propone una avería: si coincide con una pendiente se repara
  A.repair = function (g) {
    const n = S.m3.normNode;
    // bornes unidos por cables (para aceptar el cortocircuito entre cualquier par de puntos equivalentes)
    const par = new Map(), fnd = x => { x = n(x); while (par.has(x) && par.get(x) !== x) x = par.get(x); return x; };
    elecCables().forEach(c => { const a = fnd(c.a), b = fnd(c.b); if (a !== b) par.set(a, b); });
    const hit = active().find(f => {
      if (g.kind === 'dev') return f.kind === 'dev' && f.tag === g.tag && f.fault === g.fault;
      if (g.kind === 'open') return (f.kind === 'open' || f.kind === 'int') && f.cable === g.cable;
      if (g.kind === 'move') return f.kind === 'move' && f.cable === g.cable;
      if (g.kind === 'short') return f.kind === 'short' && ((fnd(f.a) === fnd(g.a) && fnd(f.b) === fnd(g.b)) || (fnd(f.a) === fnd(g.b) && fnd(f.b) === fnd(g.a)));
    });
    if (!hit) { S.asm.faultLog = S.asm.faultLog || { tries: 0 }; S.asm.faultLog.tries++; changed(); return null; }
    if (hit.kind === 'move') { const c = cableOf(hit.cable); if (c) c[hit.end] = hit.from; }
    hit.fixed = true; changed(); return hit;
  };
})();
