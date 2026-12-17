/* Simulador SENH · aplicación: pestañas, profesor, archivos, comprobación */
(function () {
  const S = window.SENH;
  const KEY = 'senh.v1';
  const esc = S.esc;
  const listeners = {};
  S.on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
  S.emit = ev => (listeners[ev] || []).forEach(fn => fn());

  // Hash sencillo (cyrb53). Sirve para no guardar la contraseña en claro; no es seguridad real.
  S.hash = (str, seed = 7) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  const DEFAULT_PW = 'profesor';

  // ---------- ejercicios de ejemplo ----------
  // sy: [clave, símbolo, x, y, etiqueta, props, giro]   wr: [[clave, borne], [clave, borne], puntos]
  function make(title, sy, wr) {
    const ids = {}, symbols = sy.map(([key, k, x, y, tag, p, r], i) => { ids[key] = 's' + (i + 1); return { id: 's' + (i + 1), k, x, y, r: r || 0, tag, p: p || {} }; });
    const wires = wr.map(([a, b, wp], i) => ({ id: 'w' + (i + 1), a: [ids[a[0]], a[1]], b: [ids[b[0]], b[1]], wp: wp || [] }));
    return { title, symbols, wires };
  }
  S.SAMPLES = {
    marcha: { name: 'Arranque directo con marcha-paro', build: () => make('Arranque directo con marcha-paro', [
      ['l1', 'red', 100, 60, 'RED', { term: 'L1' }], ['l2', 'red', 140, 60, 'RED', { term: 'L2' }], ['l3', 'red', 180, 60, 'RED', { term: 'L3' }],
      ['q1', 'q3', 140, 160, 'Q1'], ['kmp', 'km_pot', 140, 280, 'KM1'], ['ftp', 'ft_pot', 140, 400, 'F1'], ['m1', 'm3', 140, 540, 'M1'],
      ['cl1', 'red', 320, 60, 'RED', { term: 'L1' }], ['cn', 'red', 360, 60, 'RED', { term: 'N' }],
      ['q2', 'q2', 340, 160, 'Q2'], ['f95', 'ft_95', 320, 280, 'F1'], ['s0', 'pnc', 320, 400, 'S0', { color: 'rojo' }], ['s1', 'pna', 320, 520, 'S1', { color: 'verde' }],
      ['k13', 'km_na', 420, 520, 'KM1', { pair: '13-14' }], ['kb', 'km_bob', 320, 660, 'KM1'], ['h1', 'h', 420, 660, 'H1', { color: 'verde' }],
      ['f97', 'ft_97', 520, 280, 'F1'], ['h2', 'h', 520, 660, 'H2', { color: 'rojo' }]
    ], [
      [['l1', 'L1'], ['q1', '1']], [['l2', 'L2'], ['q1', '3']], [['l3', 'L3'], ['q1', '5']],
      [['q1', '2'], ['kmp', '1']], [['q1', '4'], ['kmp', '3']], [['q1', '6'], ['kmp', '5']],
      [['kmp', '2'], ['ftp', '1']], [['kmp', '4'], ['ftp', '3']], [['kmp', '6'], ['ftp', '5']],
      [['ftp', '2'], ['m1', 'U']], [['ftp', '4'], ['m1', 'V']], [['ftp', '6'], ['m1', 'W']],
      [['cl1', 'L1'], ['q2', '1']], [['cn', 'N'], ['q2', '3']], [['q2', '2'], ['f95', '95']], [['f95', '95'], ['f97', '97']],
      [['f95', '96'], ['s0', '11']], [['s0', '12'], ['s1', '13']], [['s1', '13'], ['k13', '13']], [['s1', '14'], ['k13', '14']],
      [['s1', '14'], ['kb', 'A1']], [['k13', '14'], ['h1', 'X1']], [['f97', '98'], ['h2', 'X1']],
      [['kb', 'A2'], ['h1', 'X2']], [['h1', 'X2'], ['h2', 'X2']], [['q2', '4'], ['h2', 'X2'], [[600, 200], [600, 740]]]
    ]) },
    temporizador: { name: 'Temporizador TON y bloque auxiliar', build: () => make('Marcha con temporizador TON y bloque auxiliar', [
      ['l1', 'red', 100, 40, 'RED', { term: 'L1' }], ['s0', 'pnc', 100, 140, 'S0', { color: 'rojo' }], ['s1', 'pna', 100, 260, 'S1', { color: 'verde' }],
      ['k13', 'km_na', 200, 260, 'KM1', { pair: '13-14' }], ['kb', 'km_bob', 100, 400, 'KM1'], ['tb', 'kt_bob', 200, 400, 'KT1', { mode: 'TON', T: 5 }],
      ['t67', 'kt_na', 300, 260, 'KT1', { mode: 'TON', T: 5 }], ['h1', 'h', 300, 400, 'H1', { color: 'amarillo' }],
      ['k53', 'km_na', 400, 260, 'KM1', { pair: '53-54' }], ['h2', 'h', 400, 400, 'H2', { color: 'verde' }], ['n', 'red', 500, 380, 'RED', { term: 'N' }]
    ], [
      [['l1', 'L1'], ['s0', '11']], [['s0', '12'], ['s1', '13']], [['s1', '13'], ['k13', '13']], [['k13', '13'], ['t67', '67']], [['t67', '67'], ['k53', '53']],
      [['s1', '14'], ['k13', '14']], [['s1', '14'], ['kb', 'A1']], [['k13', '14'], ['tb', 'A1']],
      [['t67', '68'], ['h1', 'X1']], [['k53', '54'], ['h2', 'X1']],
      [['kb', 'A2'], ['tb', 'A2']], [['tb', 'A2'], ['h1', 'X2']], [['h1', 'X2'], ['h2', 'X2']], [['h2', 'X2'], ['n', 'N'], [[500, 440]]]
    ]) },
    neumatica: { name: 'Neumática: cilindro con 5/2 biestable', build: () => make('Mando directo de cilindro de doble efecto', [
      ['a1', 'cda', 300, 80, '1A1'], ['v1', 'v52', 240, 220, '1V1', { mando: 'biestable-piloto' }],
      ['v2', 'v32', 80, 360, '1V2', { mando: 'pulsador' }], ['v3', 'v32', 400, 360, '1V3', { mando: 'pulsador' }], ['z1', 'src_p', 280, 480, '0Z1'],
      ['r1', 'vrc', 440, 160, '1V4', { ap: '50' }]
    ], [
      [['v1', '4'], ['a1', 'A']], [['v1', '2'], ['r1', '1'], [[300, 150], [390, 150], [390, 225], [440, 225]]], [['r1', '2'], ['a1', 'B']], [['v2', '2'], ['v1', '14']], [['v3', '2'], ['v1', '12']],
      [['z1', '1'], ['v1', '1']], [['z1', '1'], ['v2', '1']], [['z1', '1'], ['v3', '1']]
    ]) },
    electro: { name: 'Electroneumática: electroválvula y final de carrera', build: () => make('Cilindro con electroválvula 5/2 y final de carrera', [
      ['a1', 'cda', 300, 80, '1A1'], ['v1', 'v52', 240, 220, '1V1', { mando: 'solenoide' }], ['z1', 'src_p', 280, 340, '0Z1'],
      ['l1', 'red', 600, 40, 'RED', { term: 'L1' }], ['s1', 'pna', 600, 160, 'S1', { color: 'verde' }], ['y', 'sol', 600, 300, '1V1', { side: '14' }],
      ['n', 'red', 600, 420, 'RED', { term: 'N' }, 180], ['b2', 'fc_na', 720, 160, '1S2', { at: '1A1+' }], ['h1', 'h', 720, 300, 'H1', { color: 'verde' }]
    ], [
      [['v1', '4'], ['a1', 'A']], [['v1', '2'], ['a1', 'B']], [['z1', '1'], ['v1', '1']],
      [['l1', 'L1'], ['s1', '13']], [['s1', '14'], ['y', 'A1']], [['y', 'A2'], ['n', 'N']],
      [['l1', 'L1'], ['b2', '13']], [['b2', '14'], ['h1', 'X1']], [['h1', 'X2'], ['n', 'N']]
    ]) },
    hidraulica: { name: 'Hidráulica: cilindro con 4/3', build: () => make('Cilindro hidráulico con válvula 4/3 de palanca', [
      ['a1', 'hcd', 300, 80, '1A1'], ['v1', 'v43', 240, 220, '1V1', { mando: 'palanca' }], ['p1', 'src_h', 260, 400, '0P1'], ['lp', 'hlp', 420, 300, '0V1']
    ], [
      [['v1', 'A'], ['a1', 'A']], [['v1', 'B'], ['a1', 'B']], [['p1', 'P'], ['v1', 'P']], [['p1', 'T'], ['v1', 'T']],
      [['lp', 'P'], ['p1', 'P']], [['lp', 'T'], ['v1', 'T']]
    ]) },
    puerta: { name: 'Taller: puerta automática (solución)', build: () => make('Puerta del taller: inversor de giro con finales de carrera y fotocélula', [
      ['l1', 'red', 100, 60, 'RED', { term: 'L1' }], ['l2', 'red', 140, 60, 'RED', { term: 'L2' }], ['l3', 'red', 180, 60, 'RED', { term: 'L3' }],
      ['q1', 'q3m', 140, 160, 'Q1'], ['k1p', 'km_pot', 140, 300, 'KM1'], ['k2p', 'km_pot', 340, 300, 'KM2'], ['ftp', 'ft_pot', 140, 440, 'F1'], ['m1', 'm3', 140, 600, 'M1'],
      ['cl1', 'red', 500, 60, 'RED', { term: 'L1' }], ['cn', 'red', 540, 60, 'RED', { term: 'N' }], ['q2', 'q2', 520, 160, 'Q2'],
      ['f95', 'ft_95', 500, 280, 'F1'], ['s0', 'pnc', 500, 400, 'S0', { color: 'rojo' }],
      ['s1', 'pna', 500, 520, 'S1', { color: 'verde' }], ['k1a', 'km_na', 600, 520, 'KM1', { pair: '13-14' }], ['sq1', 'fc_nc', 500, 640, 'SQ1', { at: '@puerta+' }],
      ['k2c', 'km_nc', 500, 760, 'KM2', { pair: '21-22' }], ['k1b', 'km_bob', 500, 1000, 'KM1'],
      ['s2', 'pna', 700, 520, 'S2', { color: 'azul' }], ['k2a', 'km_na', 800, 520, 'KM2', { pair: '13-14' }], ['sq2', 'fc_nc', 700, 640, 'SQ2', { at: '@puerta-' }],
      ['kac', 'km_nc', 700, 760, 'KA1', { pair: '21-22' }], ['k1c', 'km_nc', 700, 880, 'KM1', { pair: '21-22' }], ['k2b', 'km_bob', 700, 1000, 'KM2'],
      ['k1x', 'km_na', 900, 520, 'KM1', { pair: '83-84' }], ['k2x', 'km_na', 1000, 520, 'KM2', { pair: '83-84' }],
      ['h1', 'h', 900, 1000, 'H1', { color: 'amarillo' }], ['ha1', 'ha', 1000, 1000, 'HA1'],
      ['gl', 'red', 1280, 40, 'RED', { term: 'L1' }], ['gn', 'red', 1320, 40, 'RED', { term: 'N' }], ['g1', 'fa', 1300, 140, 'G1'],
      ['b1', 'sfe', 1460, 320, 'B1', { at: '@obst' }], ['kab', 'km_bob', 1320, 460, 'KA1', {}, 180]
    ], [
      [['l1', 'L1'], ['q1', '1']], [['l2', 'L2'], ['q1', '3']], [['l3', 'L3'], ['q1', '5']],
      [['q1', '2'], ['k1p', '1']], [['q1', '4'], ['k1p', '3']], [['q1', '6'], ['k1p', '5']],
      [['q1', '2'], ['k2p', '1'], [[100, 220], [300, 220]]], [['q1', '4'], ['k2p', '3'], [[140, 230], [340, 230]]], [['q1', '6'], ['k2p', '5'], [[180, 240], [380, 240]]],
      [['k1p', '2'], ['ftp', '1']], [['k1p', '4'], ['ftp', '3']], [['k1p', '6'], ['ftp', '5']],
      [['k2p', '2'], ['ftp', '5'], [[300, 360], [180, 360]]], [['k2p', '4'], ['ftp', '3'], [[340, 370], [140, 370]]], [['k2p', '6'], ['ftp', '1'], [[380, 380], [100, 380]]],
      [['ftp', '2'], ['m1', 'U']], [['ftp', '4'], ['m1', 'V']], [['ftp', '6'], ['m1', 'W']],
      [['cl1', 'L1'], ['q2', '1']], [['cn', 'N'], ['q2', '3']], [['q2', '2'], ['f95', '95']], [['f95', '96'], ['s0', '11']], [['s0', '12'], ['s1', '13']],
      [['s1', '13'], ['k1a', '13']], [['s1', '14'], ['k1a', '14']], [['s1', '14'], ['sq1', '21']], [['sq1', '22'], ['k2c', '21']], [['k2c', '22'], ['k1b', 'A1']],
      [['k1a', '13'], ['s2', '13']], [['s2', '13'], ['k2a', '13']], [['s2', '14'], ['k2a', '14']], [['s2', '14'], ['sq2', '21']], [['sq2', '22'], ['kac', '21']],
      [['kac', '22'], ['k1c', '21']], [['k1c', '22'], ['k2b', 'A1']],
      [['k2a', '13'], ['k1x', '83']], [['k1x', '83'], ['k2x', '83']], [['k1x', '84'], ['k2x', '84']], [['k1x', '84'], ['h1', 'X1']], [['k2x', '84'], ['ha1', 'X1']],
      [['k1b', 'A2'], ['k2b', 'A2']], [['k2b', 'A2'], ['h1', 'X2']], [['h1', 'X2'], ['ha1', 'X2']], [['ha1', 'X2'], ['q2', '4'], [[1160, 1040], [1160, 220]]],
      [['gl', 'L1'], ['g1', 'L']], [['gn', 'N'], ['g1', 'N']], [['g1', 'L-'], ['kab', 'A2']], [['g1', 'L+'], ['b1', 'BN']], [['b1', 'BU'], ['kab', 'A2']],
      [['b1', 'BK'], ['kab', 'A1'], [[1480, 540], [1320, 540]]]
    ]) },
    cinta: { name: 'Taller: cinta transportadora (solución)', build: () => make('Cinta transportadora: marcha-paro y parada con sensor al final', [
      ['l1', 'red', 100, 60, 'RED', { term: 'L1' }], ['l2', 'red', 140, 60, 'RED', { term: 'L2' }], ['l3', 'red', 180, 60, 'RED', { term: 'L3' }],
      ['q1', 'q3m', 140, 160, 'Q1'], ['kmp', 'km_pot', 140, 300, 'KM1'], ['ftp', 'ft_pot', 140, 440, 'F1'], ['m', 'm3', 140, 600, 'M2'],
      ['cl1', 'red', 500, 60, 'RED', { term: 'L1' }], ['cn', 'red', 540, 60, 'RED', { term: 'N' }], ['q2', 'q2', 520, 160, 'Q2'],
      ['f95', 'ft_95', 500, 280, 'F1'], ['s0', 'pnc', 500, 400, 'S0', { color: 'rojo' }],
      ['s1', 'pna', 500, 520, 'S1', { color: 'verde' }], ['ka', 'km_na', 600, 520, 'KA1', { pair: '13-14' }], ['kab', 'km_bob', 500, 680, 'KA1'],
      ['ka5', 'km_na', 700, 520, 'KA1', { pair: '53-54' }],
      ['k2c', 'km_nc', 700, 640, 'KA2', { pair: '21-22' }], ['kmb', 'km_bob', 700, 800, 'KM1'],
      ['k2a', 'km_na', 840, 640, 'KA2', { pair: '13-14' }], ['h2', 'h', 840, 800, 'H2', { color: 'amarillo' }],
      ['gl', 'red', 1060, 40, 'RED', { term: 'L1' }], ['gn', 'red', 1100, 40, 'RED', { term: 'N' }], ['g1', 'fa', 1080, 140, 'G1'],
      ['b2', 'sfe', 1240, 320, 'B2', { at: '@cinta_fin' }], ['k2b', 'km_bob', 1100, 460, 'KA2', {}, 180]
    ], [
      [['l1', 'L1'], ['q1', '1']], [['l2', 'L2'], ['q1', '3']], [['l3', 'L3'], ['q1', '5']],
      [['q1', '2'], ['kmp', '1']], [['q1', '4'], ['kmp', '3']], [['q1', '6'], ['kmp', '5']],
      [['kmp', '2'], ['ftp', '1']], [['kmp', '4'], ['ftp', '3']], [['kmp', '6'], ['ftp', '5']],
      [['ftp', '2'], ['m', 'U']], [['ftp', '4'], ['m', 'V']], [['ftp', '6'], ['m', 'W']],
      [['cl1', 'L1'], ['q2', '1']], [['cn', 'N'], ['q2', '3']], [['q2', '2'], ['f95', '95']], [['f95', '96'], ['s0', '11']], [['s0', '12'], ['s1', '13']],
      [['s1', '13'], ['ka', '13']], [['s1', '14'], ['ka', '14']], [['s1', '14'], ['kab', 'A1']], [['ka', '13'], ['ka5', '53']],
      [['ka5', '54'], ['k2c', '21']], [['k2c', '22'], ['kmb', 'A1']], [['ka5', '53'], ['k2a', '13'], [[840, 480]]], [['k2a', '14'], ['h2', 'X1']],
      [['kab', 'A2'], ['kmb', 'A2'], [[500, 880], [700, 880]]], [['kmb', 'A2'], ['h2', 'X2'], [[700, 880], [840, 880]]], [['h2', 'X2'], ['q2', '4'], [[920, 840], [920, 220]]],
      [['gl', 'L1'], ['g1', 'L']], [['gn', 'N'], ['g1', 'N']], [['g1', 'L-'], ['k2b', 'A2']], [['g1', 'L+'], ['b2', 'BN']], [['b2', 'BU'], ['k2b', 'A2']],
      [['b2', 'BK'], ['k2b', 'A1'], [[1260, 540], [1100, 540]]]
    ]) },
    prensa: { name: 'Taller: compresor y prensa (solución)', build: () => make('Compresor con presostato y prensa con mando a dos manos', [
      ['l1', 'red', 100, 60, 'RED', { term: 'L1' }], ['l2', 'red', 140, 60, 'RED', { term: 'L2' }], ['l3', 'red', 180, 60, 'RED', { term: 'L3' }],
      ['q1', 'q3m', 140, 160, 'Q1'], ['kmp', 'km_pot', 140, 300, 'KM1'], ['ftp', 'ft_pot', 140, 440, 'F1'], ['m', 'm3', 140, 600, 'M3'],
      ['cl1', 'red', 500, 60, 'RED', { term: 'L1' }], ['cn', 'red', 540, 60, 'RED', { term: 'N' }], ['q2', 'q2', 520, 160, 'Q2'],
      ['f95', 'ft_95', 500, 280, 'F1'], ['s0', 'pnc', 500, 400, 'S0', { color: 'rojo' }],
      ['s1', 'pna', 500, 520, 'S1', { color: 'verde' }], ['ka', 'km_na', 600, 520, 'KA1', { pair: '13-14' }], ['kab', 'km_bob', 500, 680, 'KA1'],
      ['ka5', 'km_na', 700, 520, 'KA1', { pair: '53-54' }],
      ['sp', 'prs_nc', 700, 640, 'SP1', { at: '@presion' }], ['kmb', 'km_bob', 700, 800, 'KM1'],
      ['s2', 'pna', 840, 520, 'S2', { color: 'verde' }], ['s3', 'pna', 840, 640, 'S3', { color: 'verde' }], ['k2', 'km_na', 940, 580, 'KA2', { pair: '13-14' }],
      ['sq', 'fc_nc', 840, 800, '1S2', { at: '1A1+' }], ['k2b', 'km_bob', 840, 920, 'KA2'], ['k25', 'km_na', 1000, 800, 'KA2', { pair: '53-54' }], ['y', 'sol', 1000, 920, '1V1', { side: '14' }],
      ['a1', 'cda', 1300, 100, '1A1'], ['v1', 'v52', 1240, 260, '1V1', { mando: 'solenoide' }], ['z1', 'src_p', 1280, 400, '0Z1']
    ], [
      [['l1', 'L1'], ['q1', '1']], [['l2', 'L2'], ['q1', '3']], [['l3', 'L3'], ['q1', '5']],
      [['q1', '2'], ['kmp', '1']], [['q1', '4'], ['kmp', '3']], [['q1', '6'], ['kmp', '5']],
      [['kmp', '2'], ['ftp', '1']], [['kmp', '4'], ['ftp', '3']], [['kmp', '6'], ['ftp', '5']],
      [['ftp', '2'], ['m', 'U']], [['ftp', '4'], ['m', 'V']], [['ftp', '6'], ['m', 'W']],
      [['cl1', 'L1'], ['q2', '1']], [['cn', 'N'], ['q2', '3']], [['q2', '2'], ['f95', '95']], [['f95', '96'], ['s0', '11']], [['s0', '12'], ['s1', '13']],
      [['s1', '13'], ['ka', '13']], [['s1', '14'], ['ka', '14']], [['s1', '14'], ['kab', 'A1']], [['ka', '13'], ['ka5', '53']],
      [['ka5', '54'], ['sp', '11']], [['sp', '12'], ['kmb', 'A1']],
      [['ka5', '53'], ['s2', '13']], [['s2', '14'], ['s3', '13']], [['s2', '13'], ['k2', '13'], [[940, 480]]], [['k2', '14'], ['s3', '14'], [[940, 700], [840, 700]]],
      [['s3', '14'], ['sq', '21']], [['sq', '22'], ['k2b', 'A1']], [['k2', '13'], ['k25', '53'], [[1000, 540]]], [['k25', '54'], ['y', 'A1']],
      [['kab', 'A2'], ['kmb', 'A2'], [[500, 1000], [700, 1000]]], [['kmb', 'A2'], ['k2b', 'A2'], [[700, 1000], [840, 1000]]], [['k2b', 'A2'], ['y', 'A2'], [[840, 1000], [1000, 1000]]],
      [['y', 'A2'], ['q2', '4'], [[1080, 960], [1080, 220]]],
      [['v1', '4'], ['a1', 'A']], [['v1', '2'], ['a1', 'B']], [['z1', '1'], ['v1', '1']]
    ]) },
    seguridad: { name: 'Seguridad: parada de emergencia con relé USR10', build: () => make('Parada de emergencia de 2 canales con relé de seguridad USR10 y dos contactores', [
      ['l1', 'red', 100, 60, 'RED', { term: 'L1' }], ['l2', 'red', 140, 60, 'RED', { term: 'L2' }], ['l3', 'red', 180, 60, 'RED', { term: 'L3' }],
      ['q1', 'q3', 140, 160, 'Q1'], ['k1p', 'km_pot', 140, 300, 'KM1'], ['k2p', 'km_pot', 140, 440, 'KM2'], ['m1', 'm3', 140, 600, 'M1'],
      ['gl', 'red', 500, 40, 'RED', { term: 'L1' }], ['gn', 'red', 540, 40, 'RED', { term: 'N' }], ['g1', 'fa', 520, 140, 'G1'],
      ['s1', 'pna', 820, 160, 'S1', { color: 'azul' }], ['k1c', 'km_nc', 820, 280, 'KM1', { pair: '21-22' }], ['k2c', 'km_nc', 820, 400, 'KM2', { pair: '21-22' }],
      ['k', 'usr', 880, 600, 'K1', { ucfg: 'C.01', ureset: 'r.01', udelay: 'd.--' }], ['e1', 'pse_1', 1180, 420, 'S0'], ['e2', 'pse_2', 1280, 420, 'S0'],
      ['h1', 'h', 740, 780, 'H1', { color: 'azul' }],
      ['c1', 'km_bob', 940, 800, 'KM1'], ['c2', 'km_bob', 1040, 800, 'KM2']
    ], [
      [['l1', 'L1'], ['q1', '1']], [['l2', 'L2'], ['q1', '3']], [['l3', 'L3'], ['q1', '5']],
      [['q1', '2'], ['k1p', '1']], [['q1', '4'], ['k1p', '3']], [['q1', '6'], ['k1p', '5']],
      [['k1p', '2'], ['k2p', '1']], [['k1p', '4'], ['k2p', '3']], [['k1p', '6'], ['k2p', '5']],
      [['k2p', '2'], ['m1', 'U']], [['k2p', '4'], ['m1', 'V']], [['k2p', '6'], ['m1', 'W']],
      [['gl', 'L1'], ['g1', 'L']], [['gn', 'N'], ['g1', 'N']],
      [['g1', 'L+'], ['s1', '13'], [[500, 220], [660, 220], [660, 80], [820, 80]]], [['g1', 'L+'], ['k', 'A1'], [[500, 220], [700, 220]]],
      [['s1', '14'], ['k1c', '21']], [['k1c', '22'], ['k2c', '21']], [['k2c', '22'], ['k', 'X1'], [[820, 470], [640, 470], [640, 690], [700, 690]]],
      [['g1', 'L-'], ['k', 'A2'], [[540, 520], [740, 520]]],
      [['k', 'T1'], ['e1', '11'], [[780, 340], [1180, 340]]], [['e1', '12'], ['k', 'R1'], [[1180, 500], [820, 500]]],
      [['k', 'T2'], ['e2', '21'], [[860, 320], [1280, 320]]], [['e2', '22'], ['k', 'R2'], [[1280, 530], [900, 530]]],
      [['k', 'X4'], ['h1', 'X1']], [['h1', 'X2'], ['g1', 'L-'], [[740, 860], [540, 860]]],
      [['k', '13'], ['s1', '13'], [[940, 100], [820, 100]]], [['k', '13'], ['k', '23'], [[940, 545], [980, 545]]],
      [['k', '14'], ['c1', 'A1']], [['k', '24'], ['c2', 'A1'], [[980, 700], [1040, 700]]],
      [['c1', 'A2'], ['c2', 'A2']], [['c1', 'A2'], ['h1', 'X2'], [[940, 880], [740, 880]]]
    ]) }
  };
  const sample = () => S.SAMPLES.marcha.build();
  // Ejemplos bloqueados: se ven en «Nuevo» pero no se pueden abrir.
  // Para que el profesor los abra con su contraseña, poner SAMPLES_TEACHER_UNLOCK a true.
  const SAMPLES_TEACHER_UNLOCK = false;
  S.samplesOpen = () => SAMPLES_TEACHER_UNLOCK && S.teacher;
  S.sample = sample;

  // ---------- estado y guardado ----------
  S.settings = { helpEnabled: false, lockSchematic: false, showCount: true };
  S.pwHash = S.hash(DEFAULT_PW);
  S.teacher = false;
  S.isLocked = () => S.settings.lockSchematic && !S.teacher;
  function pack() { return { app: 'Simulador SENH', version: 1, doc: S.doc, settings: S.settings, pwHash: S.pwHash, asm: S.asm }; }
  function unpack(o) {
    if (!o || !o.doc || !Array.isArray(o.doc.symbols)) throw new Error('El archivo no es un ejercicio del simulador.');
    S.doc = o.doc; S.doc.wires = S.doc.wires || [];
    S.settings = Object.assign({ helpEnabled: false, lockSchematic: false, showCount: true }, o.settings || {});
    S.pwHash = o.pwHash || S.hash(DEFAULT_PW);
    S.asm = o.asm && o.asm.pos ? o.asm : { pos: {}, cables: [] }; S.asm.variant = S.asm.variant || {};
    // ejercicios de la versión 0.6: el USR10 tenía «rearme manual/automático»
    S.doc.symbols.forEach(sy => { if (S.SYM[sy.k] && S.SYM[sy.k].dev === 'usr' && sy.p && sy.p.reset) { sy.p.ureset = sy.p.reset === 'auto' ? 'r.02' : 'r.01'; sy.p.ucfg = sy.p.ucfg || 'C.01'; sy.p.udelay = sy.p.udelay || 'd.--'; delete sy.p.reset; delete sy.p.inp; } });
    // versión 0.8: las salidas 13-14 ... 41-42 forman parte del símbolo del USR10 (como en el manual)
    S.doc.symbols.filter(sy => sy.k === 'usr_na' || sy.k === 'usr_nc').forEach(sy => {
      const blk = S.doc.symbols.find(b => b.k === 'usr' && b.tag === sy.tag); if (!blk) return;
      S.doc.wires.forEach(w => ['a', 'b'].forEach(e => { if (w[e][0] === sy.id) w[e] = [blk.id, w[e][1]]; }));
      S.doc.symbols = S.doc.symbols.filter(o => o !== sy);
    });
    // versión 0.9: la fuente es la ABB CP-E 24/5.0 y sus salidas se llaman L+ y L-
    const faTags = new Set();
    S.doc.symbols.filter(sy => sy.k === 'fa').forEach(sy => { faTags.add(sy.tag); S.doc.wires.forEach(w => ['a', 'b'].forEach(e => { if (w[e][0] === sy.id && (w[e][1] === '+' || w[e][1] === '-')) w[e] = [sy.id, 'L' + w[e][1]]; })); });
    (S.asm.cables || []).forEach(c => ['a', 'b'].forEach(e => { const [t, x] = c[e].split(':'); if (faTags.has(t) && (x === '+' || x === '-')) c[e] = t + ':L' + x; }));
    if (S.usrFw) S.usrFw.menus = {};
  }
  let saveT;
  S.saveNow = () => { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) { } };
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) { } }, 300); }
  function load() { try { const v = localStorage.getItem(KEY); if (v) { unpack(JSON.parse(v)); return true; } } catch (e) { } return false; }

  // ---------- sonido de la sirena (Web Audio, sin archivos) ----------
  const sirenOn = {}; let actx = null, sgain = null;
  S.muted = false;
  S.audioUnlock = () => { try { if (!actx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; actx = new A(); const o = actx.createOscillator(), lfo = actx.createOscillator(), lg = actx.createGain(); sgain = actx.createGain(); o.type = 'sawtooth'; o.frequency.value = 820; lfo.frequency.value = 1.6; lg.gain.value = 260; lfo.connect(lg).connect(o.frequency); o.connect(sgain).connect(actx.destination); sgain.gain.value = 0; o.start(); lfo.start(); } if (actx.state === 'suspended') actx.resume(); } catch (e) { } };
  S.siren = (src, on) => {
    if (src) sirenOn[src] = !!on;
    const want = !S.muted && !!sirenOn[S.activeTab];
    if (want && !actx) S.audioUnlock();
    if (sgain && actx) sgain.gain.setTargetAtTime(want ? 0.05 : 0, actx.currentTime, 0.03);
  };
  document.addEventListener('pointerdown', () => { if (actx && actx.state === 'suspended') actx.resume(); });

  // ---------- UI comunes ----------
  S.toast = msg => {
    const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on');
    if (S.m3 && S.m3.vrSay) S.m3.vrSay(msg);
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 3200);
  };
  function modal(title, body, buttons) {
    const m = document.getElementById('modal');
    m.querySelector('h2').textContent = title;
    m.querySelector('.body').innerHTML = body;
    const b = m.querySelector('.btns'); b.innerHTML = '';
    (buttons || [{ label: 'Cerrar' }]).forEach(o => {
      const x = document.createElement('button'); x.textContent = o.label; if (o.cls) x.className = o.cls;
      x.onclick = () => { if (o.fn && o.fn() === false) return; m.hidden = true; }; b.appendChild(x);
    });
    m.hidden = false;
    const f = m.querySelector('input,textarea,button'); if (f) setTimeout(() => f.focus(), 30);
    return m;
  }
  S.modal = modal;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('modal').hidden = true; });

  S.setTab = t => setTab(t);
  // ---------- esquema flotante en la pestaña 3D ----------
  const ov = { vb: null, auto: true };
  function drawOverlay() {
    const b = document.getElementById('schOvB'); if (!b || document.getElementById('schOv').hidden) return;
    const ex = S.exportSVG(false);
    if (!ex) { b.innerHTML = '<p class="pad muted">No hay esquema.</p>'; return; }
    if (ov.auto || !ov.vb) ov.vb = ex.vb.slice();
    b.innerHTML = `<svg viewBox="${ov.vb.join(' ')}" preserveAspectRatio="xMidYMid meet">${ex.inner}</svg>`;
  }
  S.drawOverlay = drawOverlay;
  function initOverlay() {
    const box = document.getElementById('schOv'), b = document.getElementById('schOvB'), h = document.getElementById('schOvH');
    const toggle = on => { box.hidden = !on; document.getElementById('btnSch').setAttribute('aria-pressed', on); try { localStorage.setItem(KEY + '.ov', on ? '1' : '0'); } catch (e) { } drawOverlay(); };
    document.getElementById('btnSch').onclick = () => toggle(box.hidden);
    document.getElementById('schOvX').onclick = () => toggle(false);
    document.getElementById('schOvFit').onclick = () => { ov.auto = true; drawOverlay(); };
    try { if (localStorage.getItem(KEY + '.ov') === '0') toggle(false); } catch (e) { }
    b.addEventListener('wheel', e => {
      e.preventDefault(); if (!ov.vb) return; ov.auto = false;
      const r = b.getBoundingClientRect(), k = Math.exp(e.deltaY * 0.0015);
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const [x, y, w, hh] = ov.vb; const nw = Math.max(80, w * k), nh = hh * nw / w;
      ov.vb = [x + (w - nw) * fx, y + (hh - nh) * fy, nw, nh]; drawOverlay();
    }, { passive: false });
    let pan = null;
    b.addEventListener('pointerdown', e => { if (!ov.vb) return; pan = { x: e.clientX, y: e.clientY, vb: ov.vb.slice() }; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', e => {
      if (!pan) return; ov.auto = false; const r = b.getBoundingClientRect(), s = Math.max(pan.vb[2] / r.width, pan.vb[3] / r.height);
      ov.vb = [pan.vb[0] - (e.clientX - pan.x) * s, pan.vb[1] - (e.clientY - pan.y) * s, pan.vb[2], pan.vb[3]]; drawOverlay();
    });
    b.addEventListener('pointerup', () => pan = null);
    let mv = null;
    h.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; mv = { x: e.clientX, y: e.clientY, l: box.offsetLeft, t: box.offsetTop }; h.setPointerCapture(e.pointerId); });
    h.addEventListener('pointermove', e => { if (!mv) return; box.style.left = Math.max(0, mv.l + e.clientX - mv.x) + 'px'; box.style.top = Math.max(0, mv.t + e.clientY - mv.y) + 'px'; });
    h.addEventListener('pointerup', () => mv = null);
  }
  // ---------- gafas de realidad virtual ----------
  function vrDialog() {
    const tip = '<p class="vrnote">En las gafas (Meta Quest 2 o Pico), abre el simulador en su navegador desde una dirección https propia (por ejemplo, la web del centro o GitHub Pages) y pulsa "Gafas VR". Dentro de la VR: gatillo para coger aparatos y unir bornes, botón de agarre para cancelar, joystick para acercar o alejar el armario, y el menú flotante bajo el armario para Montar, Probar, Comprobar y elegir color.</p>';
    const go = () => S.enterVR().catch(err => modal('Gafas VR', `<p><b>No se ha podido entrar en VR:</b> ${esc(err.message || String(err))}</p>` + tip));
    if (S.vrOK) return go();
    S.xrSupported().then(ok => {
      if (!ok) return modal('Gafas VR', '<p><b>Este navegador no puede abrir la realidad virtual aquí.</b> Ocurre en ordenadores sin gafas conectadas y cuando el simulador está incrustado en otra página, como la vista previa de Claude.</p>' + tip);
      S.enterVR().catch(err => modal('Gafas VR', `<p><b>No se ha podido entrar en VR:</b> ${esc(err.message || String(err))}</p>` + tip));
    });
  }
  function setTab(t) {
    S.activeTab = t;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + t));
    if (t === 'm3d') { if (!S.m3.ready) S.init3D(); else S.m3.sync(); drawOverlay(); }
    if (t === 'tal') S.tal.show();
    if (t === 'teo' && S.teoria) S.teoria.show();
    S.siren(null);
    try { localStorage.setItem(KEY + '.tab', t); } catch (e) { }
  }

  function refreshTeacherUI() {
    document.body.classList.toggle('is-teacher', S.teacher);
    const b = document.getElementById('btnTeacher');
    b.textContent = S.teacher ? 'Profesor: activo' : 'Profesor';
    document.getElementById('lockNote').hidden = !S.isLocked();
    document.getElementById('btnHelp').hidden = !(S.teacher || S.settings.helpEnabled);
    S.renderProps(); S.renderSchematic();
    if (S.averias) S.averias.ui();
    if (S.plc) S.plc.ui();
    const bc = document.getElementById('btnCasc'); bc.hidden = !S.teacher; if (!S.teacher && S.cascada) S.cascada.show(false);
  }
  function teacherDialog() {
    if (!S.teacher) {
      modal('Modo profesor', `<label>Contraseña <input id="pw" type="password" autocomplete="off"></label><p class="muted small" id="pwMsg">Si es la primera vez, la contraseña es <b>profesor</b>. Cámbiala después.</p>`, [
        { label: 'Cancelar' },
        { label: 'Entrar', cls: 'primary', fn: () => { const v = document.getElementById('pw').value; if (S.hash(v) !== S.pwHash) { document.getElementById('pwMsg').innerHTML = '<b class="bad">Contraseña incorrecta.</b>'; return false; } S.teacher = true; refreshTeacherUI(); setTimeout(teacherDialog, 50); } }
      ]);
      const pw = document.getElementById('pw'); pw.onkeydown = e => { if (e.key === 'Enter') document.querySelector('#modal .btns .primary').click(); };
      return;
    }
    const st = S.settings;
    modal('Modo profesor', `
      <label class="chk"><input type="checkbox" id="oHelp" ${st.helpEnabled ? 'checked' : ''}> Permitir a los alumnos ver la ayuda (qué cables están mal)</label>
      <label class="chk"><input type="checkbox" id="oCount" ${st.showCount ? 'checked' : ''}> Decir al alumno cuántas diferencias hay al comprobar</label>
      <label class="chk"><input type="checkbox" id="oLock" ${st.lockSchematic ? 'checked' : ''}> Bloquear la edición del esquema para los alumnos</label>
      <label>Título del ejercicio <input id="oTitle" value="${esc(S.doc.title || '')}" maxlength="80"></label>
      <label>Nueva contraseña (opcional) <input id="oPw" type="password" autocomplete="new-password"></label>
      <p class="muted small">Prepara el esquema, guarda el ejercicio y repártelo. Al abrirlo, los alumnos tendrán estos ajustes. Mientras el modo profesor está activo, la ayuda siempre está disponible.</p>`, [
      { label: 'Salir del modo profesor', fn: () => { S.teacher = false; refreshTeacherUI(); } },
      { label: 'Guardar ajustes', cls: 'primary', fn: () => {
        st.helpEnabled = document.getElementById('oHelp').checked; st.showCount = document.getElementById('oCount').checked; st.lockSchematic = document.getElementById('oLock').checked;
        S.doc.title = document.getElementById('oTitle').value.trim(); document.getElementById('exTitle').textContent = S.doc.title || '';
        const np = document.getElementById('oPw').value; if (np) { S.pwHash = S.hash(np); S.toast('Contraseña cambiada.'); }
        save(); refreshTeacherUI();
      } }
    ]);
  }

  // ---------- archivos ----------
  function fileName() { return ((S.doc.title || 'ejercicio').toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'ejercicio') + '.senh.json'; }
  function saveDialog() {
    const json = JSON.stringify(pack());
    let downloaded = false;
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = fileName();
      document.body.appendChild(a); a.click(); a.remove(); downloaded = true;
    } catch (e) { }
    modal('Guardar ejercicio', `<p>${downloaded ? `Se ha intentado descargar <b>${esc(fileName())}</b>. ` : ''}Si tu navegador no ha descargado nada, copia este texto y pégalo en un archivo de texto con extensión <b>.senh.json</b>.</p>
      <textarea id="jsonOut" readonly rows="6">${esc(json)}</textarea>
      <p class="muted small">El archivo incluye el esquema, el montaje 3D y los ajustes del profesor. Sirve tanto para repartir el ejercicio como para entregar el trabajo del alumno.</p>`, [
      { label: 'Copiar', fn: () => { const t = document.getElementById('jsonOut'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(json) : Promise.reject()).then(() => S.toast('Copiado.'), () => { try { document.execCommand('copy'); S.toast('Copiado.'); } catch (e) { } }); return false; } },
      { label: 'Cerrar', cls: 'primary' }
    ]);
  }
  function openDialog() {
    modal('Abrir ejercicio', `<p>Elige un archivo <b>.senh.json</b> o pega aquí su contenido.</p>
      <div class="row"><button id="pickFile">Elegir archivo…</button></div>
      <textarea id="jsonIn" rows="5" placeholder="Pega aquí el contenido del ejercicio"></textarea><p id="openMsg" class="small"></p>`, [
      { label: 'Cancelar' },
      { label: 'Abrir texto pegado', cls: 'primary', fn: () => tryOpen(document.getElementById('jsonIn').value) }
    ]);
    document.getElementById('pickFile').onclick = () => document.getElementById('fileIn').click();
  }
  function tryOpen(text) {
    try { unpack(JSON.parse(text)); } catch (e) { const m = document.getElementById('openMsg'); if (m) m.innerHTML = `<b class="bad">No se ha podido abrir:</b> ${esc(e.message)}`; return false; }
    S.teacher = false; afterLoad(); save(); document.getElementById('modal').hidden = true; S.toast('Ejercicio abierto.'); return true;
  }
  function afterLoad() {
    S.sch.sel = null; S.sch.undo = []; S.sch.setMode('edit');
    document.getElementById('exTitle').textContent = S.doc.title || '';
    if (S.m3.ready) { S.m3.clearHelp(); S.m3.st = {}; S.m3.sync(); S.m3.front(); }
    refreshTeacherUI(); setTimeout(S.sch.fit, 30);
  }
  function newDialog() {
    if (S.isLocked()) return S.toast('Solo el profesor puede crear un esquema nuevo.');
    const open = S.samplesOpen();
    const m = modal('Nuevo', `<p>Empieza con un esquema en blanco.</p><h4 class="samplesH">Ejemplos</h4><p class="muted small">${open ? 'Modo profesor: puedes abrir los ejemplos.' : 'Los ejemplos están bloqueados.'}</p><div class="samples${open ? '' : ' locked'}">${Object.entries(S.SAMPLES).map(([k, v]) => `<button data-sample="${k}" ${open ? '' : 'disabled aria-disabled="true" title="Bloqueado"'}>${open ? '' : '<span class="lock" aria-hidden="true">🔒</span> '}${esc(v.name)}</button>`).join('')}</div>`, [
      { label: 'Cancelar' },
      { label: 'Esquema en blanco', cls: 'primary', fn: () => load2({ title: '', symbols: [], wires: [] }) }
    ]);
    m.querySelectorAll('[data-sample]').forEach(b => b.onclick = () => { if (!S.samplesOpen()) return S.toast('Los ejemplos están bloqueados.'); load2(S.SAMPLES[b.dataset.sample].build()); m.hidden = true; });
  }
  function load2(doc) { S.doc = doc; S.asm = { pos: {}, cables: [], variant: {} }; afterLoad(); save(); }
  S.loadDoc = load2;

  // ---------- comprobar ----------
  function check() {
    if (!S.m3.ready) return;
    const r = S.m3.check();
    const fb = document.getElementById('feedback');
    const canHelp = S.teacher || S.settings.helpEnabled;
    if (!S.schemWires().length) { fb.className = 'feedback bad on'; fb.innerHTML = '<b>No hay esquema con el que comparar.</b> Dibuja o abre un esquema en la pestaña 1.'; return; }
    if (r.schemErrors.length) { fb.className = 'feedback bad on'; fb.innerHTML = `<b>El esquema tiene errores.</b> ${esc(r.schemErrors[0])}`; return; }
    if (S.averias.hidden()) { const n = S.averias.active().length; fb.className = 'feedback bad on'; fb.innerHTML = `<b>Montaje con averías.</b> ${n === 1 ? 'Queda 1 avería por encontrar.' : `Quedan ${n} averías por encontrar.`} Búscalas con el polímetro y anótalas en <button id="fbFault" class="mini">Averías</button>`; document.getElementById('fbFault').onclick = () => S.averias.diag(); S.m3.clearHelp(); return; }
    const rw = (r.rollers || []).map(([v, c, sg]) => `<br><small>⚠ ${esc(S.tr(`${v}: el vástago de ${c} no lo toca con el cilindro ${sg === '+' ? 'fuera (+)' : 'dentro (−)'}. Colócalo en el recorrido del vástago (gíralo con R si hace falta).`))}</small>`).join('');
    if (r.ok && !S.asm.covered) { fb.className = 'feedback good on'; fb.innerHTML = '<b>El cableado es correcto.</b> Último paso: tapa las canaletas.' + rw; S.m3.clearHelp(); return; }
    if (r.ok) { fb.className = 'feedback good on'; fb.innerHTML = '<b>Correcto.</b> El montaje coincide con el esquema y las canaletas están tapadas.' + rw; S.m3.clearHelp(); return; }
    fb.className = 'feedback bad on';
    fb.innerHTML = `<b>El montaje no coincide con el esquema.</b> ${S.settings.showCount || S.teacher ? `${r.total} ${r.total === 1 ? 'diferencia' : 'diferencias'}.` : ''} ${canHelp ? '<button id="fbHelp" class="mini">Ver qué está mal</button>' : 'Revisa tu cableado.'}`;
    fb.innerHTML += rw;
    const h = document.getElementById('fbHelp'); if (h) h.onclick = () => S.m3.showHelp(r);
    S.m3.clearHelp();
  }

  // ---------- arranque ----------
  function boot() {
    if (!load()) { S.doc = { title: '', symbols: [], wires: [] }; S.asm = { pos: {}, cables: [], variant: {} }; }
    S.initSchematic();
    document.getElementById('exTitle').textContent = S.doc.title || '';
    document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => setTab(b.dataset.tab));
    document.getElementById('btnTeacher').onclick = teacherDialog;
    const ls = document.getElementById('langSel'); ls.value = S.lang; ls.onchange = () => S.setLang(ls.value);
    document.getElementById('btnSave').onclick = saveDialog;
    document.getElementById('btnOpen').onclick = openDialog;
    document.getElementById('btnNew').onclick = newDialog;
    document.getElementById('fileIn').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(tryOpen); e.target.value = ''; };
    document.querySelectorAll('[data-mmode]').forEach(b => b.onclick = () => S.m3.setMode(b.dataset.mmode));
    document.getElementById('btnRot3d').onclick = () => S.m3.rotatePiece();
    document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => S.m3.ready && S.m3.view(b.dataset.view));
    document.getElementById('btnMeter').onclick = () => { if (!S.m3.ready) return; S.meter.show(!S.meter.on); };
    document.getElementById('pmX').onclick = () => S.meter.show(false);
    document.getElementById('btnDuct').onclick = () => S.m3.ready && S.m3.setDuctMode(!S.m3.ductMode);
    document.getElementById('btnCover').onclick = () => S.m3.ready && S.m3.setCovered(!S.asm.covered);
    document.getElementById('btnClrDuct').onclick = () => S.m3.ready && modal('Quitar canaletas', '<p>Se quitarán todas las canaletas que has añadido. Los cables seguirán conectados.</p>', [{ label: 'Cancelar' }, { label: 'Quitar canaletas añadidas', cls: 'danger', fn: () => S.m3.clearDucts() }]);
    document.getElementById('btnBg').onclick = e => S.m3.ready && S.m3.setBackdrop(e.currentTarget.getAttribute('aria-pressed') !== 'true');
    document.getElementById('btnCheck').onclick = check;
    document.querySelectorAll('.btnPlc').forEach(b => b.onclick = () => S.plc.show(document.getElementById('plcBox').hidden));
    document.getElementById('btnCasc').onclick = () => S.cascada.show(document.getElementById('cascBox').hidden);
    document.getElementById('cascX').onclick = () => S.cascada.show(false);
    document.getElementById('plcX').onclick = () => S.plc.show(false);
    S.on('doc', () => S.plc.ui());
    document.getElementById('btnFault').onclick = () => S.m3.ready && S.averias.editor();
    S.on('asm', () => S.averias.ui());
    document.getElementById('btnHelp').onclick = () => { if (!S.m3.ready) return; check(); if (S.m3.last) S.m3.showHelp(S.m3.last); };
    document.getElementById('btnClear').onclick = () => modal('Quitar todos los cables', '<p>Se borrarán todos los cables del montaje 3D. Los aparatos se quedan donde están.</p>', [{ label: 'Cancelar' }, { label: 'Quitar cables', cls: 'danger', fn: () => S.m3.clearCables() }]);
    document.getElementById('colors').innerHTML = Object.entries(S.CABLE).map(([k, c]) => `<button class="swatch" data-color="${k}" title="${k}" aria-pressed="${k === 'marron'}"><i style="background:${c}"></i><span>${k}</span></button>`).join('');
    document.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { S.m3.color = b.dataset.color; document.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    initOverlay();
    document.getElementById('btnMute').onclick = e => { S.muted = !S.muted; e.target.textContent = S.muted ? 'Sonido: no' : 'Sonido: sí'; e.target.setAttribute('aria-pressed', S.muted); S.siren(null); };
    document.getElementById('btnVR').onclick = vrDialog;
    S.xrSupported().then(ok => { S.vrOK = ok; document.getElementById('btnVR').classList.toggle('primary', !!ok); });
    S.on('doc', () => { save(); document.getElementById('feedback').className = 'feedback'; });
    S.on('asm', () => { save(); document.getElementById('feedback').className = 'feedback'; });
    refreshTeacherUI();
    let tab = 'esq'; try { tab = localStorage.getItem(KEY + '.tab') || 'esq'; } catch (e) { }
    setTab(tab);
    requestAnimationFrame(S.sch.fit);
  }
  boot();
})();
