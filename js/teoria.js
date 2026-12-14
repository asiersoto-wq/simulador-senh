// Pestaña de teoría: fichas de repaso del temario SENH (sistemas eléctricos, neumáticos e hidráulicos).
// El contenido va en los tres idiomas aquí mismo (no pasa por el diccionario de i18n).
(function () {
  const S = window.SENH;
  const L = () => (S.lang === 'eu' || S.lang === 'en') ? S.lang : 'es';
  const t3 = o => (typeof o === 'string' ? o : (o[L()] || o.es));

  const TOPICS = [
    {
      id: 'colores', g: 'e',
      t: { es: 'Colores de los conductores', eu: 'Eroaleen koloreak', en: 'Conductor colours' },
      b: {
        es: `<p>Los colores identifican la función de cada conductor (norma UNE-EN 60445 / IEC 60445). Así cualquiera sabe qué es cada cable sin medirlo.</p>
<table class="tt"><tr><th>Color</th><th>Uso</th></tr>
<tr><td><i class="cw" style="background:#7a4a24"></i> Marrón</td><td>Fase L1</td></tr>
<tr><td><i class="cw" style="background:#1d1f21"></i> Negro</td><td>Fase L2</td></tr>
<tr><td><i class="cw" style="background:#8e959b"></i> Gris</td><td>Fase L3</td></tr>
<tr><td><i class="cw" style="background:#1f6fd1"></i> Azul</td><td>Neutro N (y en muchos cuadros, el 0 V / L- de la maniobra en continua)</td></tr>
<tr><td><i class="cw pe"></i> Verde-amarillo</td><td>Protección PE (tierra). Solo se usa para la tierra, nunca para otra cosa.</td></tr>
<tr><td><i class="cw" style="background:#d22d2d"></i> Rojo</td><td>Maniobra: en muchos talleres, el +24 V (L+) o la maniobra en alterna</td></tr></table>
<p>En el esquema del simulador puedes elegir el color de cada cable con los botones «Cable:» de la barra.</p>`,
        eu: `<p>Koloreek eroale bakoitzaren funtzioa adierazten dute (UNE-EN 60445 / IEC 60445 araua). Horrela edonork daki kable bakoitza zer den neurtu gabe.</p>
<table class="tt"><tr><th>Kolorea</th><th>Erabilera</th></tr>
<tr><td><i class="cw" style="background:#7a4a24"></i> Marroia</td><td>L1 fasea</td></tr>
<tr><td><i class="cw" style="background:#1d1f21"></i> Beltza</td><td>L2 fasea</td></tr>
<tr><td><i class="cw" style="background:#8e959b"></i> Grisa</td><td>L3 fasea</td></tr>
<tr><td><i class="cw" style="background:#1f6fd1"></i> Urdina</td><td>N neutroa (eta koadro askotan, korronte zuzeneko maniobraren 0 V / L-)</td></tr>
<tr><td><i class="cw pe"></i> Berde-horia</td><td>PE babesa (lurra). Lurrerako bakarrik erabiltzen da, ez beste ezertarako.</td></tr>
<tr><td><i class="cw" style="background:#d22d2d"></i> Gorria</td><td>Maniobra: tailer askotan +24 V (L+) edo korronte alternoko maniobra</td></tr></table>
<p>Simulagailuaren eskeman kable bakoitzaren kolorea aukera dezakezu barrako «Kablea:» botoiekin.</p>`,
        en: `<p>Colours identify the function of each conductor (UNE-EN 60445 / IEC 60445). Anyone can tell what a wire is without measuring it.</p>
<table class="tt"><tr><th>Colour</th><th>Use</th></tr>
<tr><td><i class="cw" style="background:#7a4a24"></i> Brown</td><td>Phase L1</td></tr>
<tr><td><i class="cw" style="background:#1d1f21"></i> Black</td><td>Phase L2</td></tr>
<tr><td><i class="cw" style="background:#8e959b"></i> Grey</td><td>Phase L3</td></tr>
<tr><td><i class="cw" style="background:#1f6fd1"></i> Blue</td><td>Neutral N (and in many panels the 0 V / L- of the DC control circuit)</td></tr>
<tr><td><i class="cw pe"></i> Green-yellow</td><td>Protective earth PE. Only ever used for earth.</td></tr>
<tr><td><i class="cw" style="background:#d22d2d"></i> Red</td><td>Control: in many workshops +24 V (L+) or AC control</td></tr></table>
<p>In the simulator's diagram you can choose each wire's colour with the «Wire:» buttons on the toolbar.</p>`
      },
      q: [
        { q: { es: '¿Para qué se puede usar un cable verde-amarillo?', eu: 'Zertarako erabil daiteke kable berde-hori bat?', en: 'What can a green-yellow wire be used for?' }, a: { es: 'Solo para el conductor de protección (tierra, PE).', eu: 'Babes-eroalerako bakarrik (lurra, PE).', en: 'Only for the protective earth conductor (PE).' } },
        { q: { es: '¿De qué color es el neutro?', eu: 'Zein koloretakoa da neutroa?', en: 'What colour is the neutral?' }, a: { es: 'Azul.', eu: 'Urdina.', en: 'Blue.' } }
      ]
    },
    {
      id: 'prot', g: 'e',
      t: { es: 'Protecciones', eu: 'Babesak', en: 'Protective devices' },
      b: {
        es: `<ul>
<li><b>Magnetotérmico (Q)</b>: protege la línea contra sobrecargas (parte térmica, lenta) y cortocircuitos (parte magnética, instantánea). Las curvas B, C y D indican a cuántas veces la intensidad nominal dispara la parte magnética (C: 5-10 In, la más habitual).</li>
<li><b>Diferencial</b>: protege a las personas. Compara la corriente que entra y la que sale; si la diferencia (fuga) supera su sensibilidad, dispara. En viviendas y talleres, 30 mA.</li>
<li><b>Guardamotor</b>: magnetotérmico pensado para motores, con la parte térmica regulable a la intensidad del motor.</li>
<li><b>Relé térmico (F)</b>: protege el motor contra sobrecargas. Va debajo del contactor; su contacto 95-96 (NC) corta la maniobra y el 97-98 (NA) puede encender un piloto de avería.</li>
<li><b>Fusible</b>: se funde con cortocircuitos o sobrecargas fuertes; hay que cambiarlo.</li></ul>`,
        eu: `<ul>
<li><b>Etengailu magnetotermikoa (Q)</b>: linea gainkargetatik (zati termikoa, motela) eta zirkuitulaburretatik (zati magnetikoa, berehalakoa) babesten du. B, C eta D kurbek adierazten dute intentsitate nominalaren zenbat aldiz jotzen duen zati magnetikoak (C: 5-10 In, ohikoena).</li>
<li><b>Diferentziala</b>: pertsonak babesten ditu. Sartzen eta irteten den korrontea alderatzen ditu; aldea (ihesa) bere sentikortasuna baino handiagoa bada, jo egiten du. Etxebizitzetan eta tailerretan, 30 mA.</li>
<li><b>Motor-babeslea</b>: motorretarako etengailu magnetotermikoa, zati termikoa motorraren intentsitatera doi daitekeena.</li>
<li><b>Errele termikoa (F)</b>: motorra gainkargetatik babesten du. Kontaktorearen azpian doa; bere 95-96 kontaktuak (NC) maniobra mozten du eta 97-98 kontaktuak (NA) matxura-pilotu bat piztu dezake.</li>
<li><b>Fusiblea</b>: zirkuitulaburrekin edo gainkarga handiekin urtu egiten da; aldatu egin behar da.</li></ul>`,
        en: `<ul>
<li><b>Circuit breaker (Q)</b>: protects the line against overloads (thermal part, slow) and short circuits (magnetic part, instant). Curves B, C and D tell at how many times the rated current the magnetic part trips (C: 5-10 In, the most common).</li>
<li><b>RCD (residual current device)</b>: protects people. It compares the current going in and out; if the difference (leakage) exceeds its sensitivity, it trips. In homes and workshops, 30 mA.</li>
<li><b>Motor protection breaker</b>: a breaker for motors, with the thermal part adjustable to the motor current.</li>
<li><b>Thermal overload relay (F)</b>: protects the motor against overloads. It sits under the contactor; its 95-96 (NC) contact cuts the control circuit and 97-98 (NO) can light a fault lamp.</li>
<li><b>Fuse</b>: melts with short circuits or heavy overloads; it must be replaced.</li></ul>`
      },
      q: [
        { q: { es: '¿Qué protege el diferencial: la instalación o las personas?', eu: 'Zer babesten du diferentzialak: instalazioa ala pertsonak?', en: 'What does an RCD protect: the installation or people?' }, a: { es: 'A las personas, frente a fugas a tierra (contactos indirectos).', eu: 'Pertsonak, lurrerako ihesen aurrean (zeharkako kontaktuak).', en: 'People, against earth leakage (indirect contact).' } },
        { q: { es: '¿Qué contacto del relé térmico se pone en serie con la bobina del contactor?', eu: 'Errele termikoaren zein kontaktu jartzen da kontaktorearen bobinarekin seriean?', en: 'Which thermal relay contact goes in series with the contactor coil?' }, a: { es: 'El 95-96, que es normalmente cerrado.', eu: '95-96, normalean itxita dagoena.', en: '95-96, the normally closed one.' } }
      ]
    },
    {
      id: 'contactor', g: 'e',
      t: { es: 'El contactor', eu: 'Kontaktorea', en: 'The contactor' },
      b: {
        es: `<p>Un contactor es un interruptor que se maneja a distancia con una <b>bobina</b> (A1-A2). Al darle tensión, el electroimán atrae los contactos y cambian todos a la vez.</p>
<ul><li><b>Contactos principales</b> (potencia): 1-2, 3-4, 5-6 (en el aparato 1/L1, 2/T1…). Entrada arriba, salida al motor abajo.</li>
<li><b>Contactos auxiliares</b> (maniobra): la segunda cifra dice el tipo: <b>3-4 normalmente abierto (NA)</b>, <b>1-2 normalmente cerrado (NC)</b>. La primera cifra es el número de orden: 13-14 (NA), 21-22 (NC), 53-54, 61-62…</li>
<li>Bloques de contactos frontales: añaden auxiliares (53-54, 61-62, 71-72, 83-84).</li>
<li>Nuestro contactor es el Schneider LC1D09BD: 9 A en AC-3 y bobina de 24 V DC (A1 +, A2 −).</li></ul>`,
        eu: `<p>Kontaktorea urrunetik <b>bobina</b> batekin (A1-A2) maneiatzen den etengailua da. Tentsioa ematean, elektroimanak kontaktuak erakartzen ditu eta denak batera aldatzen dira.</p>
<ul><li><b>Kontaktu nagusiak</b> (potentzia): 1-2, 3-4, 5-6 (aparatuan 1/L1, 2/T1…). Sarrera goian, motorrerako irteera behean.</li>
<li><b>Kontaktu laguntzaileak</b> (maniobra): bigarren zifrak mota adierazten du: <b>3-4 normalean irekita (NA)</b>, <b>1-2 normalean itxita (NC)</b>. Lehen zifra ordena-zenbakia da: 13-14 (NA), 21-22 (NC), 53-54, 61-62…</li>
<li>Aurreko kontaktu-blokeak: laguntzaileak gehitzen dituzte (53-54, 61-62, 71-72, 83-84).</li>
<li>Gure kontaktorea Schneider LC1D09BD da: 9 A AC-3n eta 24 V DCko bobina (A1 +, A2 −).</li></ul>`,
        en: `<p>A contactor is a switch operated remotely by a <b>coil</b> (A1-A2). When the coil is energised, the electromagnet pulls the contacts and they all change at once.</p>
<ul><li><b>Main contacts</b> (power): 1-2, 3-4, 5-6 (on the device 1/L1, 2/T1…). Supply at the top, motor output at the bottom.</li>
<li><b>Auxiliary contacts</b> (control): the second digit gives the type: <b>3-4 normally open (NO)</b>, <b>1-2 normally closed (NC)</b>. The first digit is the sequence number: 13-14 (NO), 21-22 (NC), 53-54, 61-62…</li>
<li>Front-mounted blocks add auxiliaries (53-54, 61-62, 71-72, 83-84).</li>
<li>Our contactor is the Schneider LC1D09BD: 9 A in AC-3 with a 24 V DC coil (A1 +, A2 −).</li></ul>`
      },
      q: [
        { q: { es: 'El contacto 43-44, ¿es NA o NC?', eu: '43-44 kontaktua NA ala NC da?', en: 'Is contact 43-44 NO or NC?' }, a: { es: 'NA: termina en 3-4.', eu: 'NA: 3-4n amaitzen da.', en: 'NO: it ends in 3-4.' } },
        { q: { es: '¿Por dónde se alimenta la bobina?', eu: 'Nondik elikatzen da bobina?', en: 'Where is the coil supplied?' }, a: { es: 'Por A1 y A2.', eu: 'A1 eta A2tik.', en: 'Through A1 and A2.' } }
      ]
    },
    {
      id: 'marcha', g: 'e',
      t: { es: 'Marcha-paro y enclavamientos', eu: 'Martxa-geldialdia eta blokeoak', en: 'Start-stop and interlocks' },
      b: {
        es: `<ul><li><b>Autorretención</b>: el pulsador de marcha (NA) se puentea con un contacto NA del propio contactor (13-14). Al soltar el pulsador, el contactor sigue alimentado por su contacto.</li>
<li>El pulsador de <b>paro</b> es NC y va en serie: al pulsarlo corta la bobina y se pierde la autorretención. Por seguridad, el paro siempre es NC (si se rompe un cable, la máquina para).</li>
<li><b>Inversión de giro</b>: se cambian dos fases con dos contactores (KM1 adelante, KM2 atrás). Nunca pueden entrar los dos a la vez: sería un cortocircuito.</li>
<li><b>Enclavamiento eléctrico</b>: un contacto NC de KM2 en serie con la bobina de KM1, y al revés. Se puede añadir enclavamiento mecánico y con pulsadores.</li>
<li><b>Pilotos</b> (H): verde = en marcha, rojo = parado o avería, naranja/ámbar = aviso.</li></ul>`,
        eu: `<ul><li><b>Autoeuspena</b>: martxako pultsadorea (NA) kontaktorearen beraren NA kontaktu batekin (13-14) zubikatzen da. Pultsadorea askatzean, kontaktorea bere kontaktutik elikatuta jarraitzen du.</li>
<li><b>Geldialdiko</b> pultsadorea NC da eta seriean doa: sakatzean bobina mozten du eta autoeuspena galtzen da. Segurtasunagatik, geldialdia beti NC da (kable bat hausten bada, makina gelditu egiten da).</li>
<li><b>Biraketa-alderantzikatzea</b>: bi fase trukatzen dira bi kontaktorerekin (KM1 aurrera, KM2 atzera). Biak ezin dira batera sartu: zirkuitulaburra izango litzateke.</li>
<li><b>Blokeo elektrikoa</b>: KM2ren NC kontaktu bat KM1en bobinarekin seriean, eta alderantziz. Blokeo mekanikoa eta pultsadoreen bidezkoa ere gehi daitezke.</li>
<li><b>Pilotuak</b> (H): berdea = martxan, gorria = geldirik edo matxura, laranja = abisua.</li></ul>`,
        en: `<ul><li><b>Self-holding (latching)</b>: the start push-button (NO) is bridged by an NO contact of the contactor itself (13-14). When the button is released, the contactor stays energised through its own contact.</li>
<li>The <b>stop</b> button is NC and in series: pressing it cuts the coil and the latch is lost. For safety, stop is always NC (if a wire breaks, the machine stops).</li>
<li><b>Reversing</b>: two phases are swapped using two contactors (KM1 forward, KM2 reverse). They must never close together: that would be a short circuit.</li>
<li><b>Electrical interlock</b>: an NC contact of KM2 in series with KM1's coil, and vice versa. Mechanical and push-button interlocks can be added.</li>
<li><b>Indicator lamps</b> (H): green = running, red = stopped or fault, amber = warning.</li></ul>`
      },
      q: [
        { q: { es: '¿Qué contacto hace la autorretención?', eu: 'Zein kontaktuk egiten du autoeuspena?', en: 'Which contact provides the self-holding?' }, a: { es: 'Un NA del contactor (13-14) en paralelo con el pulsador de marcha.', eu: 'Kontaktorearen NA bat (13-14) martxako pultsadorearekin paraleloan.', en: 'An NO contact of the contactor (13-14) in parallel with the start button.' } },
        { q: { es: '¿Por qué el paro es NC?', eu: 'Zergatik da geldialdia NC?', en: 'Why is the stop button NC?' }, a: { es: 'Porque si se corta el cable la máquina para (seguridad positiva).', eu: 'Kablea mozten bada makina gelditu egiten delako (segurtasun positiboa).', en: 'Because if the wire breaks the machine stops (fail-safe).' } }
      ]
    },
    {
      id: 'temp', g: 'e',
      t: { es: 'Temporizadores', eu: 'Tenporizadoreak', en: 'Timers' },
      b: {
        es: `<ul><li><b>TON (a la conexión)</b>: al dar tensión a la bobina, espera el tiempo T y luego cambian sus contactos. Al quitar tensión, vuelven enseguida.</li>
<li><b>TOF (a la desconexión)</b>: al dar tensión cambian enseguida; al quitarla, esperan T antes de volver.</li>
<li>Contactos temporizados: <b>55-56</b> (NC temporizado) y <b>67-68</b> (NA temporizado).</li>
<li>Pueden ser independientes (en carril, con su bobina A1-A2) o bloques frontales sobre un contactor (usan la bobina del contactor).</li>
<li>Ejemplo típico: arranque estrella-triángulo, el temporizador decide cuándo pasar de estrella a triángulo.</li></ul>`,
        eu: `<ul><li><b>TON (konexioan)</b>: bobinari tentsioa ematean, T denbora itxaroten du eta gero kontaktuak aldatzen dira. Tentsioa kentzean, berehala itzultzen dira.</li>
<li><b>TOF (deskonexioan)</b>: tentsioa ematean berehala aldatzen dira; kentzean, T itxaroten dute itzuli aurretik.</li>
<li>Kontaktu tenporizatuak: <b>55-56</b> (NC tenporizatua) eta <b>67-68</b> (NA tenporizatua).</li>
<li>Independenteak izan daitezke (errailean, beren A1-A2 bobinarekin) edo kontaktore baten gaineko aurreko blokeak (kontaktorearen bobina erabiltzen dute).</li>
<li>Adibide tipikoa: izar-triangelu abiaraztea, tenporizadoreak erabakitzen du noiz pasatu izarretik triangelura.</li></ul>`,
        en: `<ul><li><b>TON (on-delay)</b>: when the coil is energised it waits time T and then its contacts change. When de-energised, they return at once.</li>
<li><b>TOF (off-delay)</b>: contacts change at once when energised; when de-energised they wait T before returning.</li>
<li>Timed contacts: <b>55-56</b> (timed NC) and <b>67-68</b> (timed NO).</li>
<li>They can be standalone (on the rail, with their own A1-A2 coil) or front blocks on a contactor (using the contactor's coil).</li>
<li>Typical example: star-delta starting; the timer decides when to switch from star to delta.</li></ul>`
      },
      q: [
        { q: { es: 'En un TON de 5 s, ¿cuándo se cierra el 67-68?', eu: '5 s-ko TON batean, noiz ixten da 67-68?', en: 'In a 5 s TON, when does 67-68 close?' }, a: { es: '5 segundos después de dar tensión a la bobina.', eu: 'Bobinari tentsioa eman eta 5 segundora.', en: '5 seconds after the coil is energised.' } }
      ]
    },
    {
      id: 'seg', g: 'e',
      t: { es: 'Parada de emergencia y relé de seguridad', eu: 'Larrialdiko geldialdia eta segurtasun-errelea', en: 'Emergency stop and safety relay' },
      b: {
        es: `<ul><li>La <b>seta de emergencia</b> es roja sobre fondo amarillo, se queda enclavada al pulsarla y se desenclava girándola (EN ISO 13850). Sus contactos son NC.</li>
<li>Con <b>dos canales</b> (dos contactos NC independientes) un solo fallo, como un cable cortado o un contacto pegado, no impide parar.</li>
<li>El <b>relé de seguridad</b> (ABB Sentry USR10) vigila los dos canales y solo da salida si los dos están bien. Tras una parada pide <b>rearme</b> (manual con pulsador, o automático).</li>
<li>Sus salidas cortan los contactores de potencia. Se comprueba que los contactores han caído a través de sus contactos NC en el circuito de rearme (realimentación).</li>
<li>La emergencia <b>nunca</b> se hace con el programa de un autómata normal ni con un solo contacto NA.</li></ul>`,
        eu: `<ul><li><b>Larrialdiko perretxikoa</b> gorria da hondo horiaren gainean, sakatzean blokeatuta geratzen da eta biratuz askatzen da (EN ISO 13850). Bere kontaktuak NC dira.</li>
<li><b>Bi kanalekin</b> (bi NC kontaktu independente) akats bakar batek, kable moztu batek edo kontaktu itsatsi batek adibidez, ez du geldialdia eragozten.</li>
<li><b>Segurtasun-erreleak</b> (ABB Sentry USR10) bi kanalak zaintzen ditu eta biak ondo badaude bakarrik ematen du irteera. Geldialdi baten ondoren <b>berrarmatzea</b> eskatzen du (eskuzkoa pultsadorearekin, edo automatikoa).</li>
<li>Bere irteerek potentziako kontaktoreak mozten dituzte. Kontaktoreak erori direla egiaztatzen da berrarmatze-zirkuituko beren NC kontaktuen bidez (atzeraelikadura).</li>
<li>Larrialdia <b>inoiz ez</b> da egiten automata arrunt baten programarekin edo NA kontaktu bakar batekin.</li></ul>`,
        en: `<ul><li>The <b>emergency stop</b> mushroom button is red on a yellow background, latches when pressed and is released by turning it (EN ISO 13850). Its contacts are NC.</li>
<li>With <b>two channels</b> (two independent NC contacts) a single fault, such as a cut wire or a welded contact, cannot prevent stopping.</li>
<li>The <b>safety relay</b> (ABB Sentry USR10) monitors both channels and only enables its outputs if both are OK. After a stop it needs a <b>reset</b> (manual with a button, or automatic).</li>
<li>Its outputs cut the power contactors. Their NC contacts in the reset circuit check that they have dropped out (feedback loop).</li>
<li>An emergency stop is <b>never</b> made with a standard PLC program or a single NO contact.</li></ul>`
      },
      q: [
        { q: { es: '¿Por qué se usan dos canales?', eu: 'Zergatik erabiltzen dira bi kanal?', en: 'Why use two channels?' }, a: { es: 'Para que un solo fallo no impida la parada (redundancia).', eu: 'Akats bakar batek geldialdia ez eragozteko (erredundantzia).', en: 'So that a single fault cannot prevent the stop (redundancy).' } }
      ]
    },
    {
      id: 'fuente', g: 'e',
      t: { es: 'Fuente de 24 V DC y motor trifásico', eu: '24 V DCko iturria eta motor trifasikoa', en: '24 V DC supply and three-phase motor' },
      b: {
        es: `<ul><li>La maniobra se hace a <b>24 V DC</b> por seguridad: es muy baja tensión. La fuente (ABB CP-E 24/5.0) se alimenta por L, N y PE y da L+ y L-.</li>
<li>Nunca se une la salida de 24 V con la red de 230/400 V.</li>
<li><b>Motor trifásico</b>: bornes U1, V1, W1 (principios) y W2, U2, V2 (finales). En <b>estrella</b> se unen los finales; en <b>triángulo</b> cada principio con un final (U1-W2, V1-U2, W1-V2).</li>
<li>Para cambiar el sentido de giro se intercambian dos fases.</li>
<li>Potencia trifásica: P = √3 · U · I · cos φ.</li></ul>`,
        eu: `<ul><li>Maniobra <b>24 V DCn</b> egiten da segurtasunagatik: oso tentsio baxua da. Iturria (ABB CP-E 24/5.0) L, N eta PEtik elikatzen da eta L+ eta L- ematen ditu.</li>
<li>24 Vko irteera ez da inoiz 230/400 Vko sarearekin lotzen.</li>
<li><b>Motor trifasikoa</b>: U1, V1, W1 (hasierak) eta W2, U2, V2 (amaierak) bornak. <b>Izarrean</b> amaierak lotzen dira; <b>triangeluan</b> hasiera bakoitza amaiera batekin (U1-W2, V1-U2, W1-V2).</li>
<li>Biraketa-noranzkoa aldatzeko bi fase trukatzen dira.</li>
<li>Potentzia trifasikoa: P = √3 · U · I · cos φ.</li></ul>`,
        en: `<ul><li>The control circuit runs at <b>24 V DC</b> for safety: it is extra-low voltage. The supply (ABB CP-E 24/5.0) is fed by L, N and PE and gives L+ and L-.</li>
<li>The 24 V output is never connected to the 230/400 V mains.</li>
<li><b>Three-phase motor</b>: terminals U1, V1, W1 (starts) and W2, U2, V2 (ends). In <b>star</b> the ends are joined; in <b>delta</b> each start goes to an end (U1-W2, V1-U2, W1-V2).</li>
<li>To reverse the direction, swap two phases.</li>
<li>Three-phase power: P = √3 · U · I · cos φ.</li></ul>`
      },
      q: [
        { q: { es: '¿Cómo se invierte el giro de un motor trifásico?', eu: 'Nola alderantzikatzen da motor trifasiko baten biraketa?', en: 'How is a three-phase motor reversed?' }, a: { es: 'Intercambiando dos fases.', eu: 'Bi fase trukatuz.', en: 'By swapping two phases.' } }
      ]
    },
    {
      id: 'poli', g: 'e',
      t: { es: 'El polímetro', eu: 'Polimetroa', en: 'The multimeter' },
      b: {
        es: `<ul><li>La sonda <b>negra</b> va siempre en <b>COM</b>. La <b>roja</b> va en <b>VΩ</b> para tensión, resistencia y continuidad, y en <b>10A</b> (o mA) para corriente.</li>
<li><b>Tensión</b> (V~ alterna, V⎓ continua): se mide en <b>paralelo</b>, tocando los dos puntos con el circuito con tensión. En continua, si sale negativo las sondas están al revés.</li>
<li><b>Corriente</b> (A~, A⎓): se mide en <b>serie</b>. Se abre el circuito y el polímetro se pone en medio. Si se pone en paralelo con la fuente, es un cortocircuito y se funde el fusible del polímetro.</li>
<li><b>Resistencia (Ω) y continuidad (·)))</b>: siempre <b>sin tensión</b>. La continuidad pita cuando la resistencia es muy baja (un cable o un contacto cerrado). OL significa circuito abierto.</li>
<li>Antes de medir, elige la magnitud y el tipo (alterna o continua) en la ruleta. Si no sabes el valor, empieza por el rango más alto.</li></ul>`,
        eu: `<ul><li>Zunda <b>beltza</b> beti <b>COMen</b> doa. <b>Gorria VΩn</b> doa tentsiorako, erresistentziarako eta jarraitutasunerako, eta <b>10An</b> (edo mAn) korronterako.</li>
<li><b>Tentsioa</b> (V~ alternoa, V⎓ zuzena): <b>paraleloan</b> neurtzen da, bi puntuak ukituz zirkuituak tentsioa duela. Zuzenean, negatiboa ateratzen bada zundak alderantziz daude.</li>
<li><b>Korrontea</b> (A~, A⎓): <b>seriean</b> neurtzen da. Zirkuitua ireki eta polimetroa erdian jartzen da. Iturriarekin paraleloan jartzen bada, zirkuitulabur bat da eta polimetroaren fusiblea urtzen da.</li>
<li><b>Erresistentzia (Ω) eta jarraitutasuna (·)))</b>: beti <b>tentsiorik gabe</b>. Jarraitutasunak txistu egiten du erresistentzia oso txikia denean (kable bat edo kontaktu itxi bat). OLk zirkuitu irekia esan nahi du.</li>
<li>Neurtu aurretik, aukeratu gurpilean magnitudea eta mota (alternoa edo zuzena). Balioa ez badakizu, hasi eskalarik altuenetik.</li></ul>`,
        en: `<ul><li>The <b>black</b> probe always goes in <b>COM</b>. The <b>red</b> one goes in <b>VΩ</b> for voltage, resistance and continuity, and in <b>10A</b> (or mA) for current.</li>
<li><b>Voltage</b> (V~ AC, V⎓ DC): measured in <b>parallel</b>, touching both points with the circuit powered. In DC, a negative reading means the probes are reversed.</li>
<li><b>Current</b> (A~, A⎓): measured in <b>series</b>. Open the circuit and put the meter in between. In parallel with the source it is a short circuit and the meter's fuse blows.</li>
<li><b>Resistance (Ω) and continuity (·)))</b>: always <b>without power</b>. Continuity beeps when the resistance is very low (a wire or a closed contact). OL means open circuit.</li>
<li>Before measuring, choose the quantity and type (AC or DC) on the dial. If you don't know the value, start with the highest range.</li></ul>`
      },
      q: [
        { q: { es: '¿Dónde va la sonda roja para medir corriente?', eu: 'Non doa zunda gorria korrontea neurtzeko?', en: 'Where does the red probe go to measure current?' }, a: { es: 'En 10A (o mA), y el polímetro en serie.', eu: '10An (edo mAn), eta polimetroa seriean.', en: 'In 10A (or mA), with the meter in series.' } },
        { q: { es: '¿Se puede medir la continuidad con el circuito con tensión?', eu: 'Jarraitutasuna neur daiteke zirkuituak tentsioa duela?', en: 'Can continuity be measured with the circuit powered?' }, a: { es: 'No: la continuidad y la resistencia se miden siempre sin tensión.', eu: 'Ez: jarraitutasuna eta erresistentzia beti tentsiorik gabe neurtzen dira.', en: 'No: continuity and resistance are always measured without power.' } }
      ]
    },
    {
      id: 'aver', g: 'e',
      t: { es: 'Búsqueda de averías', eu: 'Matxuren bilaketa', en: 'Fault finding' },
      b: {
        es: `<ol><li><b>Observa el síntoma</b>: ¿qué hace y qué no hace? ¿El contactor cierra? ¿El motor zumba? ¿Salta la protección?</li>
<li><b>Con tensión, mide tensiones</b> siguiendo el circuito desde la fuente hacia la carga: donde la tensión desaparece, ahí está la avería. Un contacto cerrado mide 0 V; uno abierto mide la tensión de la fuente.</li>
<li><b>Quita la tensión y mide continuidad y resistencia</b> del cable o aparato sospechoso.</li>
<li><b>Repara</b> y vuelve a probar.</li></ol>
<p><b>Valores normales en el simulador</b>: bobina del contactor LC1D09BD ≈ 240 Ω · bobina del temporizador ≈ 1500 Ω · piloto ≈ 1200 Ω · devanado del motor ≈ 4 Ω (8 Ω entre dos fases) · contacto cerrado y cable ≈ 0 Ω.</p>
<ul><li><b>OL en una bobina</b>: bobina cortada. <b>Casi 0 Ω</b>: bobina en cortocircuito. <b>Menos de lo normal</b>: espiras en corto.</li>
<li><b>Falta de fase</b>: el motor zumba y no arranca. Mide las tres tensiones entre fases antes y después de cada aparato.</li>
<li><b>Contactos soldados</b>: el motor no para. <b>Auxiliar 13-14 que no cierra</b>: el motor solo funciona mientras pulsas marcha.</li>
<li><b>Falso contacto</b>: funciona a ratos. Mueve el cable mientras mides.</li></ul>`,
        eu: `<ol><li><b>Begiratu sintomari</b>: zer egiten du eta zer ez? Kontaktorea ixten da? Motorrak burrunba egiten du? Babesa jauzi da?</li>
<li><b>Tentsioarekin, neurtu tentsioak</b> zirkuituari jarraituz iturritik kargara: tentsioa desagertzen den lekuan dago matxura. Kontaktu itxi batek 0 V neurtzen ditu; ireki batek iturriaren tentsioa.</li>
<li><b>Kendu tentsioa eta neurtu jarraitutasuna eta erresistentzia</b> susmagarria den kablean edo gailuan.</li>
<li><b>Konpondu</b> eta probatu berriro.</li></ol>
<p><b>Simulagailuko balio normalak</b>: LC1D09BD kontaktorearen bobina ≈ 240 Ω · tenporizadorearen bobina ≈ 1500 Ω · pilotua ≈ 1200 Ω · motorraren harilkatua ≈ 4 Ω (8 Ω bi faseren artean) · kontaktu itxia eta kablea ≈ 0 Ω.</p>
<ul><li><b>OL bobina batean</b>: bobina etena. <b>Ia 0 Ω</b>: bobina zirkuitulaburrean. <b>Normala baino gutxiago</b>: espirak laburrean.</li>
<li><b>Fase falta</b>: motorrak burrunba egiten du eta ez da abiatzen. Neurtu faseen arteko hiru tentsioak gailu bakoitzaren aurretik eta ondoren.</li>
<li><b>Kontaktu soldatuak</b>: motorra ez da gelditzen. <b>Ixten ez den 13-14 laguntzailea</b>: motorra martxa sakatzen duzun bitartean bakarrik dabil.</li>
<li><b>Kontaktu faltsua</b>: tarteka dabil. Mugitu kablea neurtzen duzun bitartean.</li></ul>`,
        en: `<ol><li><b>Observe the symptom</b>: what does it do and not do? Does the contactor close? Does the motor hum? Does the protection trip?</li>
<li><b>With power on, measure voltages</b> following the circuit from the source to the load: where the voltage disappears, that is where the fault is. A closed contact reads 0 V; an open one reads the source voltage.</li>
<li><b>Switch off and measure continuity and resistance</b> of the suspect cable or device.</li>
<li><b>Repair</b> and test again.</li></ol>
<p><b>Normal values in the simulator</b>: LC1D09BD contactor coil ≈ 240 Ω · timer coil ≈ 1500 Ω · pilot lamp ≈ 1200 Ω · motor winding ≈ 4 Ω (8 Ω between two phases) · closed contact and cable ≈ 0 Ω.</p>
<ul><li><b>OL on a coil</b>: open coil. <b>Almost 0 Ω</b>: shorted coil. <b>Less than normal</b>: shorted turns.</li>
<li><b>Missing phase</b>: the motor hums and does not start. Measure the three phase-to-phase voltages before and after each device.</li>
<li><b>Welded contacts</b>: the motor does not stop. <b>Auxiliary 13-14 not closing</b>: the motor only runs while you hold start.</li>
<li><b>Intermittent contact</b>: it works on and off. Move the cable while measuring.</li></ul>`
      },
      q: [
        { q: { es: 'El contactor no cierra y su bobina mide OL. ¿Qué le pasa?', eu: 'Kontaktorea ez da ixten eta bobinak OL neurtzen du. Zer gertatzen zaio?', en: 'The contactor does not close and its coil reads OL. What is wrong?' }, a: { es: 'La bobina está cortada.', eu: 'Bobina etena dago.', en: 'The coil is open.' } },
        { q: { es: 'El motor solo funciona mientras se pulsa marcha. ¿Qué contacto revisas?', eu: 'Motorra martxa sakatzen den bitartean bakarrik dabil. Zein kontaktu berrikusten duzu?', en: 'The motor only runs while start is held. Which contact do you check?' }, a: { es: 'El auxiliar 13-14 del contactor (la realimentación) y sus cables.', eu: 'Kontaktorearen 13-14 laguntzailea (atxikipena) eta haren kableak.', en: 'The contactor auxiliary 13-14 (self-holding) and its cables.' } },
        { q: { es: '¿Por qué hay que medir la continuidad sin tensión?', eu: 'Zergatik neurtu behar da jarraitutasuna tentsiorik gabe?', en: 'Why must continuity be measured without power?' }, a: { es: 'Porque el polímetro inyecta su propia corriente: con tensión la medida es falsa y se puede dañar.', eu: 'Polimetroak bere korrontea injektatzen duelako: tentsioarekin neurketa faltsua da eta honda daiteke.', en: 'Because the meter injects its own current: with power the reading is wrong and it can be damaged.' } }
      ]
    },
    {
      id: 'neu', g: 'n',
      t: { es: 'Neumática básica', eu: 'Oinarrizko pneumatika', en: 'Basic pneumatics' },
      b: {
        es: `<ul><li>El <b>compresor</b> produce aire comprimido (unos 6 bar en el taller). La <b>unidad de mantenimiento</b> (0Z1) lo filtra, regula la presión y, si hace falta, lo lubrica.</li>
<li><b>Cilindro de simple efecto</b>: el aire lo saca y un muelle lo recoge. <b>Doble efecto</b>: el aire lo saca y lo recoge.</li>
<li><b>Válvulas n/m</b>: n vías y m posiciones. 3/2 para simple efecto, 5/2 para doble efecto.</li>
<li>Numeración de vías (ISO 5599): <b>1</b> presión, <b>2 y 4</b> utilización, <b>3 y 5</b> escape, <b>12 y 14</b> pilotaje.</li>
<li><b>Monoestable</b> (vuelve con muelle) o <b>biestable</b> (memoria: se queda en la última posición).</li>
<li><b>Regulador de caudal unidireccional</b>: deja pasar libre en un sentido y frena en el otro. Se suele regular el aire que <b>sale</b> del cilindro.</li>
<li><b>Selectora (función O)</b>: sale aire si entra por X o por Y. <b>Simultaneidad (función Y)</b>: solo sale si entra por X y por Y (mando a dos manos).</li></ul>`,
        eu: `<ul><li><b>Konpresoreak</b> aire konprimatua sortzen du (6 bar inguru tailerrean). <b>Mantentze-unitateak</b> (0Z1) iragazi egiten du, presioa erregulatzen du eta, behar bada, lubrifikatu.</li>
<li><b>Efektu bakuneko zilindroa</b>: aireak ateratzen du eta malguki batek biltzen du. <b>Efektu bikoitzekoa</b>: aireak atera eta biltzen du.</li>
<li><b>n/m balbulak</b>: n bide eta m posizio. 3/2 efektu bakunekoarentzat, 5/2 efektu bikoitzekoarentzat.</li>
<li>Bideen zenbakiak (ISO 5599): <b>1</b> presioa, <b>2 eta 4</b> erabilera, <b>3 eta 5</b> ihesa, <b>12 eta 14</b> pilotajea.</li>
<li><b>Monoegonkorra</b> (malgukiarekin itzultzen da) edo <b>biegonkorra</b> (memoria: azken posizioan geratzen da).</li>
<li><b>Norabide bakarreko emari-erregulagailua</b>: noranzko batean libre uzten du eta bestean balaztatu. Normalean zilindrotik <b>irteten</b> den airea erregulatzen da.</li>
<li><b>Hautagailua (EDO funtzioa)</b>: airea ateratzen da X-tik edo Y-tik sartzen bada. <b>Aldiberekotasuna (ETA funtzioa)</b>: X-tik eta Y-tik sartzen bada bakarrik (bi eskuko agintea).</li></ul>`,
        en: `<ul><li>The <b>compressor</b> produces compressed air (about 6 bar in the workshop). The <b>service unit</b> (0Z1) filters it, regulates the pressure and lubricates it if needed.</li>
<li><b>Single-acting cylinder</b>: air extends it and a spring retracts it. <b>Double-acting</b>: air extends and retracts it.</li>
<li><b>n/m valves</b>: n ports and m positions. 3/2 for single-acting, 5/2 for double-acting.</li>
<li>Port numbering (ISO 5599): <b>1</b> supply, <b>2 and 4</b> outputs, <b>3 and 5</b> exhaust, <b>12 and 14</b> pilot.</li>
<li><b>Monostable</b> (spring return) or <b>bistable</b> (memory: stays in the last position).</li>
<li><b>One-way flow control valve</b>: free flow one way, restricted the other. Usually the air <b>leaving</b> the cylinder is throttled (meter-out).</li>
<li><b>Shuttle valve (OR)</b>: air comes out if it enters at X or Y. <b>Two-pressure valve (AND)</b>: only if it enters at X and Y (two-hand control).</li></ul>`
      },
      q: [
        { q: { es: 'En una 5/2, ¿qué vías son escape?', eu: '5/2 batean, zein bide dira ihesa?', en: 'In a 5/2 valve, which ports are exhaust?' }, a: { es: 'La 3 y la 5.', eu: '3a eta 5a.', en: '3 and 5.' } },
        { q: { es: '¿Qué válvula usarías para un mando a dos manos?', eu: 'Zein balbula erabiliko zenuke bi eskuko agintea egiteko?', en: 'Which valve would you use for two-hand control?' }, a: { es: 'La de simultaneidad (función Y).', eu: 'Aldiberekotasunekoa (ETA funtzioa).', en: 'The two-pressure valve (AND function).' } }
      ]
    },
    {
      id: 'aire', g: 'n',
      t: { es: 'Producción y tratamiento del aire. Actuadores', eu: 'Airearen ekoizpena eta tratamendua. Eragingailuak', en: 'Air production and treatment. Actuators' },
      b: {
        es: `<ul><li><b>Producción</b>: el <b>compresor</b> (círculo con triángulo hacia fuera) aspira aire y lo comprime; el <b>depósito</b> lo almacena y amortigua los picos de consumo. Tras él, el <b>enfriador</b> y el <b>secador</b> quitan calor y humedad.</li>
<li>Los aparatos de tratamiento se dibujan con un <b>rombo</b>: <b>filtro</b> (línea discontinua), <b>separador de agua</b> (con purga), <b>lubricador</b>, <b>enfriador</b> (flechas de calor hacia fuera) y <b>secador</b> (triángulo relleno).</li>
<li>La <b>purga</b> puede ser <b>manual</b> (hay que abrirla a mano) o <b>automática</b> (con flotador).</li>
<li>La <b>unidad de mantenimiento</b> (FRL) agrupa filtro, regulador con manómetro y lubricador dentro de un recuadro discontinuo. Tiene también un símbolo simplificado.</li>
<li><b>Actuadores lineales</b>: simple efecto (el muelle puede recoger o sacar el vástago), doble efecto, <b>sin vástago</b> (carro que se desliza), <b>con guía</b> (no gira y aguanta cargas laterales) y <b>multiposición</b> (dos cilindros unidos: 4 posiciones).</li>
<li><b>Actuadores giratorios</b>: el <b>motor neumático</b> gira sin parar (el sentido depende de la toma que recibe aire); el <b>semigiratorio</b> gira un ángulo limitado (p. ej. 180°).</li>
<li><b>Vacío</b>: la <b>tobera de aspiración</b> (efecto Venturi) hace vacío en su toma V mientras recibe aire; la <b>ventosa</b> conectada a V sujeta la pieza.</li>
<li>La <b>regla de distancia</b> se coloca bajo un cilindro y marca dónde están sus finales de carrera.</li></ul>`,
        eu: `<ul><li><b>Ekoizpena</b>: <b>konpresoreak</b> (kanporantz begiratzen duen triangeludun zirkulua) airea xurgatu eta konprimitzen du; <b>deposituak</b> gordetzen du eta kontsumo-gailurrak leuntzen ditu. Ondoren, <b>hozgailuak</b> eta <b>lehorgailuak</b> beroa eta hezetasuna kentzen dituzte.</li>
<li>Tratamendu-gailuak <b>erronbo</b> batekin marrazten dira: <b>iragazkia</b> (marra etena), <b>ur-bereizgailua</b> (purgarekin), <b>lubrifikatzailea</b>, <b>hozgailua</b> (bero-geziak kanporantz) eta <b>lehorgailua</b> (triangelu betea).</li>
<li><b>Purga</b> <b>eskuzkoa</b> (eskuz ireki behar da) edo <b>automatikoa</b> (flotagailuarekin) izan daiteke.</li>
<li><b>Mantentze-unitateak</b> (FRL) iragazkia, manometrodun erregulagailua eta lubrifikatzailea biltzen ditu koadro eten baten barruan. Ikur sinplifikatua ere badu.</li>
<li><b>Eragingailu linealak</b>: efektu bakunekoa (malgukiak zurtoina bildu edo atera dezake), efektu bikoitzekoa, <b>zurtoinik gabea</b> (orga irristakorra), <b>gidaduna</b> (ez du biratzen eta alboko kargak jasaten ditu) eta <b>posizio anitzekoa</b> (bi zilindro elkartuta: 4 posizio).</li>
<li><b>Eragingailu birakariak</b>: <b>motor pneumatikoak</b> etengabe biratzen du (noranzkoa airea jasotzen duen hartunearen araberakoa da); <b>erdibiragarriak</b> angelu mugatu bat biratzen du (adib. 180°).</li>
<li><b>Hutsa</b>: <b>xurgatze-toberak</b> (Venturi efektua) hutsa sortzen du bere V hartunean airea jasotzen duen bitartean; V-ra konektatutako <b>bentosak</b> pieza eusten du.</li>
<li><b>Distantzia-erregela</b> zilindro baten azpian jartzen da eta bere ibilbide-amaierak non dauden adierazten du.</li></ul>`,
        en: `<ul><li><b>Production</b>: the <b>compressor</b> (circle with an outward triangle) draws in air and compresses it; the <b>air receiver</b> stores it and smooths consumption peaks. After it, the <b>cooler</b> and the <b>dryer</b> remove heat and moisture.</li>
<li>Air treatment devices are drawn with a <b>diamond</b>: <b>filter</b> (dashed line), <b>water separator</b> (with drain), <b>lubricator</b>, <b>cooler</b> (heat arrows pointing out) and <b>dryer</b> (filled triangle).</li>
<li>The <b>drain</b> can be <b>manual</b> (opened by hand) or <b>automatic</b> (float operated).</li>
<li>The <b>service unit</b> (FRL) groups filter, regulator with gauge and lubricator inside a dashed box. It also has a simplified symbol.</li>
<li><b>Linear actuators</b>: single-acting (the spring may retract or extend the rod), double-acting, <b>rodless</b> (sliding carriage), <b>guided</b> (anti-rotation, takes side loads) and <b>multi-position</b> (two cylinders joined: 4 positions).</li>
<li><b>Rotary actuators</b>: the <b>air motor</b> turns continuously (direction depends on which port gets air); the <b>semi-rotary actuator</b> turns a limited angle (e.g. 180°).</li>
<li><b>Vacuum</b>: the <b>vacuum ejector</b> (Venturi effect) makes vacuum at its port V while it gets air; the <b>suction cup</b> connected to V holds the part.</li>
<li>The <b>distance ruler</b> is placed under a cylinder and shows where its limit switches are.</li></ul>`
      },
      q: [
        { q: { es: '¿Qué diferencia hay entre el símbolo de un filtro y el de un lubricador?', eu: 'Zer desberdintasun dago iragazkiaren eta lubrifikatzailearen ikurren artean?', en: 'What is the difference between the filter and lubricator symbols?' }, a: { es: 'Los dos son un rombo; el filtro lleva una línea discontinua y el lubricador una línea continua con una gota.', eu: 'Biak erronboak dira; iragazkiak marra etena du eta lubrifikatzaileak marra jarraitua tanta batekin.', en: 'Both are diamonds; the filter has a dashed line and the lubricator a solid line with a drop.' } },
        { q: { es: '¿Cuántas posiciones tiene un cilindro multiposición de dos cilindros con carreras distintas?', eu: 'Zenbat posizio ditu ibilbide desberdineko bi zilindroko posizio anitzeko zilindro batek?', en: 'How many positions does a two-cylinder multi-position cylinder with different strokes have?' }, a: { es: 'Cuatro.', eu: 'Lau.', en: 'Four.' } }
      ]
    },
    {
      id: 'eneu', g: 'n',
      t: { es: 'Electroneumática y sensores', eu: 'Elektropneumatika eta sentsoreak', en: 'Electropneumatics and sensors' },
      b: {
        es: `<ul><li>Una <b>electroválvula</b> cambia de posición con una bobina (solenoide Y). El circuito eléctrico decide y el neumático hace la fuerza.</li>
<li><b>Final de carrera</b>: interruptor mecánico que detecta la posición del cilindro (contactos NA/NC).</li>
<li><b>Sensor magnético (reed)</b>: detecta el imán del émbolo a través de la camisa del cilindro.</li>
<li><b>Inductivo</b>: detecta metales sin contacto. <b>Capacitivo</b>: detecta casi cualquier material. <b>Fotocélula</b>: detecta cuando se corta un haz de luz.</li>
<li>Los sensores de 3 hilos suelen ser: marrón +24 V, azul 0 V y negro la salida.</li></ul>`,
        eu: `<ul><li><b>Elektrobalbula</b> bat bobina batekin (Y solenoidea) aldatzen da posizioz. Zirkuitu elektrikoak erabakitzen du eta pneumatikoak egiten du indarra.</li>
<li><b>Ibilbide-amaiera</b>: zilindroaren posizioa detektatzen duen etengailu mekanikoa (NA/NC kontaktuak).</li>
<li><b>Sentsore magnetikoa (reed)</b>: enboloaren imana detektatzen du zilindroaren zorroaren bidez.</li>
<li><b>Induktiboa</b>: metalak detektatzen ditu ukitu gabe. <b>Kapazitiboa</b>: ia edozein material detektatzen du. <b>Fotozelula</b>: argi-izpi bat mozten denean detektatzen du.</li>
<li>3 hariko sentsoreak normalean: marroia +24 V, urdina 0 V eta beltza irteera.</li></ul>`,
        en: `<ul><li>A <b>solenoid valve</b> changes position with a coil (solenoid Y). The electrical circuit decides; the pneumatic one does the work.</li>
<li><b>Limit switch</b>: mechanical switch that detects the cylinder position (NO/NC contacts).</li>
<li><b>Magnetic (reed) sensor</b>: detects the piston magnet through the cylinder barrel.</li>
<li><b>Inductive</b>: detects metal without contact. <b>Capacitive</b>: detects almost any material. <b>Photoelectric</b>: detects when a light beam is interrupted.</li>
<li>3-wire sensors are usually: brown +24 V, blue 0 V and black the output.</li></ul>`
      },
      q: [
        { q: { es: 'En un sensor de 3 hilos, ¿qué cable es la señal?', eu: '3 hariko sentsore batean, zein kable da seinalea?', en: 'In a 3-wire sensor, which wire is the signal?' }, a: { es: 'El negro.', eu: 'Beltza.', en: 'The black one.' } }
      ]
    },
    {
      id: 'casc', g: 'n',
      t: { es: 'Método cascada', eu: 'Kaskada metodoa', en: 'Cascade method' },
      b: {
        es: `<p>Con válvulas biestables, si un final de carrera sigue dando señal cuando llega la orden contraria, la válvula queda con los dos pilotajes a la vez y se bloquea. El <b>método cascada</b> lo evita: corta la secuencia en <b>grupos</b> y solo da aire a la <b>línea</b> del grupo que está trabajando.</p>
<ol><li><b>Escribe la secuencia</b>, por ejemplo A+ B+ B- A-.</li>
<li><b>Haz los grupos</b>: empieza un grupo nuevo cuando un cilindro se repetiría. A+ B+ / B- A- → 2 grupos.</li>
<li><b>Líneas y memorias</b>: una línea por grupo (L1, L2...) y una válvula de memoria 5/2 biestable menos que líneas. Solo una línea tiene aire; al empezar, la última.</li>
<li><b>Primer movimiento de cada grupo</b>: se pilota directamente desde su línea.</li>
<li><b>Resto de movimientos</b>: los da el final de carrera del movimiento anterior, alimentado desde la línea del grupo.</li>
<li><b>Cambio de grupo</b>: el final de carrera del último movimiento del grupo pilota las memorias para pasar a la línea siguiente. El del último grupo pasa por el pulsador de marcha y activa L1.</li></ol>
<p>Nombres: a0 = cilindro A dentro, a1 = A fuera. Para montarlo, cada línea (P, L1, L2...) es una <b>Línea de presión con tomas</b>: a sus tomas se conectan las válvulas y los finales de carrera de ese grupo. Pon un <b>manómetro</b> en cada línea para ver cuál tiene aire en cada momento. El método <b>paso a paso</b> se monta igual, con una línea por paso.</p>`,
        eu: `<p>Balbula biegonkorrekin, ibilbide-amaiera batek seinalea ematen jarraitzen badu kontrako agindua iristen denean, balbulak bi pilotajeak batera ditu eta blokeatu egiten da. <b>Kaskada metodoak</b> hori saihesten du: sekuentzia <b>taldetan</b> zatitzen du eta lanean ari den taldearen <b>lerroari</b> bakarrik ematen dio airea.</p>
<ol><li><b>Idatzi sekuentzia</b>, adibidez A+ B+ B- A-.</li>
<li><b>Egin taldeak</b>: hasi talde berri bat zilindro bat errepikatuko litzatekeenean. A+ B+ / B- A- → 2 talde.</li>
<li><b>Lerroak eta memoriak</b>: lerro bat talde bakoitzeko (L1, L2...) eta lerroak baino 5/2 memoria-balbula biegonkor bat gutxiago. Lerro batek bakarrik du airea; hasieran, azkenak.</li>
<li><b>Talde bakoitzeko lehen mugimendua</b>: bere lerrotik zuzenean pilotatzen da.</li>
<li><b>Gainerako mugimenduak</b>: aurreko mugimenduaren ibilbide-amaierak ematen ditu, taldearen lerrotik elikatuta.</li>
<li><b>Talde-aldaketa</b>: taldeko azken mugimenduaren ibilbide-amaierak memoriak pilotatzen ditu hurrengo lerrora pasatzeko. Azken taldekoa martxa-pultsadoretik pasatzen da eta L1 aktibatzen du.</li></ol>
<p>Izenak: a0 = A zilindroa barruan, a1 = A kanpoan. Muntatzeko, lerro bakoitza (P, L1, L2...) <b>Harguneak dituen presio-lerro</b> bat da: bere hargunetara talde horretako balbulak eta ibilbide-amaierak konektatzen dira. Jarri <b>manometro</b> bat lerro bakoitzean une bakoitzean zeinek duen airea ikusteko. <b>Urratsez urratseko</b> metodoa berdin muntatzen da, urrats bakoitzeko lerro batekin.</p>`,
        en: `<p>With bistable valves, if a limit valve is still signalling when the opposite command arrives, the valve gets both pilot signals at once and locks. The <b>cascade method</b> avoids this: it splits the sequence into <b>groups</b> and only supplies air to the <b>line</b> of the group that is working.</p>
<ol><li><b>Write the sequence</b>, e.g. A+ B+ B- A-.</li>
<li><b>Make the groups</b>: start a new group when a cylinder would repeat. A+ B+ / B- A- → 2 groups.</li>
<li><b>Lines and memories</b>: one line per group (L1, L2...) and one 5/2 bistable memory valve fewer than lines. Only one line has air; at the start, the last one.</li>
<li><b>First movement of each group</b>: piloted directly from its line.</li>
<li><b>Other movements</b>: given by the limit valve of the previous movement, supplied from the group line.</li>
<li><b>Group change</b>: the limit valve of the last movement in the group pilots the memories to switch to the next line. The one in the last group goes through the start button and activates L1.</li></ol>
<p>Names: a0 = cylinder A retracted, a1 = A extended. To build it, each line (P, L1, L2...) is a <b>Pressure line with taps</b>: the valves and limit valves of that group connect to its taps. Put a <b>pressure gauge</b> on each line to see which one has air at any time. The <b>step-by-step</b> method is built the same way, with one line per step.</p>`
      },
      q: [
        { q: { es: '¿Cuántos grupos y válvulas de memoria tiene A+ B+ B- A-?', eu: 'Zenbat talde eta memoria-balbula ditu A+ B+ B- A- sekuentziak?', en: 'How many groups and memory valves does A+ B+ B- A- have?' }, a: { es: '2 grupos (A+ B+ / B- A-), 2 líneas y 1 válvula de memoria.', eu: '2 talde (A+ B+ / B- A-), 2 lerro eta memoria-balbula 1.', en: '2 groups (A+ B+ / B- A-), 2 lines and 1 memory valve.' } },
        { q: { es: '¿Qué da el primer movimiento de cada grupo?', eu: 'Zerk ematen du talde bakoitzeko lehen mugimendua?', en: 'What triggers the first movement of each group?' }, a: { es: 'La propia línea del grupo, en cuanto recibe aire.', eu: 'Taldearen lerroak berak, airea jaso bezain laster.', en: 'The group line itself, as soon as it gets air.' } },
        { q: { es: '¿Por qué hace falta la cascada?', eu: 'Zergatik behar da kaskada?', en: 'Why is the cascade needed?' }, a: { es: 'Para que una válvula biestable no reciba a la vez el pilotaje 14 y el 12, porque se quedaría bloqueada.', eu: 'Balbula biegonkor batek 14 eta 12 pilotajeak batera jaso ez ditzan, blokeatuta geratuko litzatekeelako.', en: 'So that a bistable valve never gets pilots 14 and 12 at the same time, because it would lock.' } }
      ]
    },
    {
      id: 'hid', g: 'h',
      t: { es: 'Hidráulica básica', eu: 'Oinarrizko hidraulika', en: 'Basic hydraulics' },
      b: {
        es: `<ul><li>Trabaja con aceite, que casi no se comprime: da <b>mucha fuerza</b> y movimientos precisos (prensas, grúas, excavadoras).</li>
<li><b>Grupo hidráulico</b>: depósito, bomba, motor, filtro y <b>válvula limitadora de presión</b>, que devuelve el aceite al tanque si la presión sube demasiado.</li>
<li>Vías: <b>P</b> presión (bomba), <b>T</b> tanque (retorno), <b>A y B</b> utilización.</li>
<li><b>Válvula 4/3</b>: tres posiciones; la central puede ser cerrada, tándem (P con T) o abierta, según lo que tenga que hacer el cilindro parado.</li>
<li><b>Antirretorno</b>: deja pasar el aceite en un solo sentido.</li>
<li>Fuerza del cilindro: F = p · A (presión por superficie del émbolo).</li></ul>`,
        eu: `<ul><li>Olioarekin lan egiten du, ia ez baita konprimitzen: <b>indar handia</b> eta mugimendu zehatzak ematen ditu (prentsak, garabiak, hondeamakinak).</li>
<li><b>Talde hidraulikoa</b>: depositua, ponpa, motorra, iragazkia eta <b>presio-mugatzeko balbula</b>, presioa gehiegi igotzen bada olioa tankera itzultzen duena.</li>
<li>Bideak: <b>P</b> presioa (ponpa), <b>T</b> tankea (itzulera), <b>A eta B</b> erabilera.</li>
<li><b>4/3 balbula</b>: hiru posizio; erdikoa itxia, tandema (P T-rekin) edo irekia izan daiteke, zilindroak geldirik zer egin behar duen arabera.</li>
<li><b>Atzera-ezina</b>: olioa noranzko bakarrean pasatzen uzten du.</li>
<li>Zilindroaren indarra: F = p · A (presioa bider enboloaren azalera).</li></ul>`,
        en: `<ul><li>It works with oil, which hardly compresses: it gives <b>great force</b> and precise movements (presses, cranes, excavators).</li>
<li><b>Hydraulic power unit</b>: tank, pump, motor, filter and <b>pressure relief valve</b>, which returns oil to the tank if the pressure gets too high.</li>
<li>Ports: <b>P</b> pressure (pump), <b>T</b> tank (return), <b>A and B</b> outputs.</li>
<li><b>4/3 valve</b>: three positions; the centre can be closed, tandem (P to T) or open, depending on what the stopped cylinder must do.</li>
<li><b>Check valve</b>: lets oil flow in one direction only.</li>
<li>Cylinder force: F = p · A (pressure times piston area).</li></ul>`
      },
      q: [
        { q: { es: '¿Para qué sirve la válvula limitadora de presión?', eu: 'Zertarako balio du presio-mugatzeko balbulak?', en: 'What is the pressure relief valve for?' }, a: { es: 'Para que la presión no supere un valor: si sube, devuelve el aceite al tanque y protege la instalación.', eu: 'Presioak balio bat gaindi ez dezan: igotzen bada, olioa tankera itzultzen du eta instalazioa babesten du.', en: 'To keep the pressure below a set value: if it rises, oil returns to the tank, protecting the system.' } }
      ]
    },
    {
      id: 'ref', g: 'x',
      t: { es: 'Nombres de los aparatos', eu: 'Aparatuen izenak', en: 'Device designations' },
      b: {
        es: `<p>En los esquemas cada aparato lleva una letra (IEC 81346) y un número:</p>
<table class="tt"><tr><th>Letra</th><th>Aparato</th></tr>
<tr><td>Q</td><td>Magnetotérmico, guardamotor, interruptor</td></tr><tr><td>F</td><td>Relé térmico, fusible</td></tr>
<tr><td>KM / K</td><td>Contactor / relé (KT temporizador)</td></tr><tr><td>S</td><td>Pulsador, interruptor, final de carrera</td></tr>
<tr><td>B</td><td>Sensor</td></tr><tr><td>H</td><td>Piloto, sirena</td></tr><tr><td>M</td><td>Motor</td></tr><tr><td>G / T</td><td>Fuente / transformador</td></tr>
<tr><td>1A1, 1V1, 0Z1</td><td>Neumática: cilindro, válvula, unidad de mantenimiento (el primer número es la cadena de mando)</td></tr></table>`,
        eu: `<p>Eskemetan aparatu bakoitzak letra bat (IEC 81346) eta zenbaki bat darama:</p>
<table class="tt"><tr><th>Letra</th><th>Aparatua</th></tr>
<tr><td>Q</td><td>Magnetotermikoa, motor-babeslea, etengailua</td></tr><tr><td>F</td><td>Errele termikoa, fusiblea</td></tr>
<tr><td>KM / K</td><td>Kontaktorea / errelea (KT tenporizadorea)</td></tr><tr><td>S</td><td>Pultsadorea, etengailua, ibilbide-amaiera</td></tr>
<tr><td>B</td><td>Sentsorea</td></tr><tr><td>H</td><td>Pilotua, sirena</td></tr><tr><td>M</td><td>Motorra</td></tr><tr><td>G / T</td><td>Iturria / transformadorea</td></tr>
<tr><td>1A1, 1V1, 0Z1</td><td>Pneumatika: zilindroa, balbula, mantentze-unitatea (lehen zenbakia agintze-katea da)</td></tr></table>`,
        en: `<p>In diagrams each device has a letter (IEC 81346) and a number:</p>
<table class="tt"><tr><th>Letter</th><th>Device</th></tr>
<tr><td>Q</td><td>Circuit breaker, motor protection breaker, switch</td></tr><tr><td>F</td><td>Thermal relay, fuse</td></tr>
<tr><td>KM / K</td><td>Contactor / relay (KT timer)</td></tr><tr><td>S</td><td>Push-button, switch, limit switch</td></tr>
<tr><td>B</td><td>Sensor</td></tr><tr><td>H</td><td>Indicator lamp, siren</td></tr><tr><td>M</td><td>Motor</td></tr><tr><td>G / T</td><td>Power supply / transformer</td></tr>
<tr><td>1A1, 1V1, 0Z1</td><td>Pneumatics: cylinder, valve, service unit (the first number is the control chain)</td></tr></table>`
      },
      q: [
        { q: { es: '¿Qué letra lleva un pulsador?', eu: 'Zein letra darama pultsadore batek?', en: 'Which letter does a push-button get?' }, a: { es: 'S.', eu: 'S.', en: 'S.' } }
      ]
    }
  ];

  const GROUPS = { e: { es: 'Electricidad', eu: 'Elektrizitatea', en: 'Electrical' }, n: { es: 'Neumática', eu: 'Pneumatika', en: 'Pneumatics' }, h: { es: 'Hidráulica', eu: 'Hidraulika', en: 'Hydraulics' }, x: { es: 'Referencia', eu: 'Erreferentzia', en: 'Reference' } };
  const UI = {
    test: { es: 'Ponte a prueba', eu: 'Jarri zeure burua proban', en: 'Test yourself' },
    show: { es: 'Ver respuesta', eu: 'Ikusi erantzuna', en: 'Show answer' },
    prev: { es: '← Anterior', eu: '← Aurrekoa', en: '← Previous' },
    next: { es: 'Siguiente →', eu: 'Hurrengoa →', en: 'Next →' }
  };
  let cur = 'colores';
  S.teoria = {
    topics: TOPICS,
    show(id) {
      if (id) cur = id;
      const nav = document.getElementById('teoNav'), body = document.getElementById('teoBody'); if (!nav || !body) return;
      let h = '';
      Object.keys(GROUPS).forEach(g => {
        const list = TOPICS.filter(x => x.g === g); if (!list.length) return;
        h += `<h4>${t3(GROUPS[g])}</h4>` + list.map(x => `<button data-teo="${x.id}" aria-pressed="${x.id === cur}">${t3(x.t)}</button>`).join('');
      });
      nav.innerHTML = h;
      const i = TOPICS.findIndex(x => x.id === cur), tp = TOPICS[i];
      body.innerHTML = `<h2>${t3(tp.t)}</h2>${t3(tp.b)}` +
        (tp.q && tp.q.length ? `<h3>${t3(UI.test)}</h3>` + tp.q.map(q => `<details class="tq"><summary>${t3(q.q)}</summary><p>${t3(q.a)}</p></details>`).join('') : '') +
        `<div class="teonav">${i > 0 ? `<button data-teo="${TOPICS[i - 1].id}">${t3(UI.prev)}</button>` : '<span></span>'}${i < TOPICS.length - 1 ? `<button data-teo="${TOPICS[i + 1].id}">${t3(UI.next)}</button>` : ''}</div>`;
      document.querySelectorAll('#view-teo [data-teo]').forEach(b => b.onclick = () => { S.teoria.show(b.dataset.teo); body.scrollTop = 0; });
      try { localStorage.setItem('senh.teo', cur); } catch (e) { }
    }
  };
  try { const v = localStorage.getItem('senh.teo'); if (v && TOPICS.some(x => x.id === v)) cur = v; } catch (e) { }
})();
