# Simulador SENH (versión 0.8)

Abrir `index.html` en el navegador (funciona sin conexión; Three.js va incluido en `js/vendor`).

- Pestaña 1 · Esquema: dibujar y simular circuitos eléctricos, neumáticos, electroneumáticos e hidráulicos.
- Pestaña 2 · Montaje 3D: armario eléctrico (carriles DIN) y panel de neumática/hidráulica. Montar, cablear/entubar, Probar y Comprobar.
- Bloque de contactos auxiliares (53-54, 61-62, 71-72, 83-84) que se encaja en el frente del contactor.
- Temporizadores TON, TOFF y TON/TOFF: en 3D el alumno elige bloque frontal sobre contactor o relé independiente en carril.
- Botón Profesor: contraseña inicial `profesor`. Permite habilitar la ayuda, bloquear el esquema y cambiar el título.
- Nuevo: incluye ejemplos (marcha-paro, temporizador, neumática, electroneumática, hidráulica).
- Guardar / Abrir: archivo `.senh.json` con esquema, montaje y ajustes.
- Fuentes de alimentación: fuente conmutada 230 V AC / 24 V DC y transformador 230/24 V AC.
- Componentes nuevos (0.4): diferencial 2P y 4P, magnetotérmicos 2P y 3P, bornero de 12 bornes, motor trifásico de 6 bornes (detecta si los puentes están en estrella o en triángulo), finales de carrera, sensores fotoeléctrico, inductivo y capacitivo (3 hilos PNP: BN +, BU −, BK salida) y sirena con sonido.
- En simulación, clic en un sensor simula que detecta una pieza; clic en un final de carrera sin cilindro lo acciona.
- Pestaña 3 · Taller: taller en 3D con máquinas reales que se controlan con el circuito del alumno, ya sea el del esquema o el del montaje 3D. Primera máquina: la puerta enrollable del taller (motor M1, final de carrera de puerta abierta y de puerta cerrada, fotocélula de seguridad, baliza y sirena). Para enlazar los finales de carrera y la fotocélula con la puerta, en sus propiedades se elige "Lo acciona: Taller: puerta abierta / puerta cerrada / obstáculo". Ejemplo resuelto en Nuevo → "Taller: puerta automática (solución)".
- Taller (0.5): cinta transportadora (motor M2, sensores al principio y al final, cajas que avanzan, se retiran o se caen) y compresor con calderín, manómetro y presostato (para a 8 bar, arranca a 6 bar) que alimenta una prensa neumática con mando a dos manos. Nuevo componente: presostato NC/NA. Ejemplos resueltos en Nuevo → "Taller: cinta transportadora (solución)" y "Taller: compresor y prensa (solución)".
- En la pestaña Montaje 3D, el esquema se ve en una ventana flotante (botón Esquema; se mueve, se cambia de tamaño y se acerca con la rueda) y en una lámina a la izquierda de la escena.

## Gafas de realidad virtual (Meta Quest 2, Pico)

1. Sube esta carpeta a una web con https (web del centro, GitHub Pages, Netlify...).
2. Abre esa dirección en el navegador de las gafas y entra en la pestaña Montaje 3D.
3. Pulsa "Gafas VR".

Dentro de la VR: gatillo = coger aparatos, unir bornes y pulsar botones; botón de agarre = cancelar un cable a medias; joystick = acercar, alejar o desplazar el armario; menú flotante bajo el armario = Montar, Probar, Comprobar, Ayuda, color de cable, borrar cable y salir.

## Relé de seguridad ABB Sentry USR10 (0.7)

Basado en el manual original 2TLC010002M0701 y en el modelo CAD del fabricante (el 3D es el modelo real, con los bornes en su sitio).

Bornes (tal y como están impresos en el aparato):
- Arriba, fila de atrás: 13 A1 A2 23. Arriba, fila de delante: 33 X4 X1 41.
- Abajo, fila de delante: 34 T1 R1 42. Abajo, fila de atrás: 14 T2 R2 24.
- A1/A2 alimentación 24 V DC; T1/T2 salidas de prueba; R1/R2 entradas; X1 rearme; X4 luz del pulsador de rearme (o circuito de prueba X1-X4 en rearme automático).
- 13-14, 23-24 y 33-34 NA de seguridad; 41-42 NC.

En el esquema el USR10 es un único bloque con sus 16 bornes, como en la ilustración 17 del manual: arriba A1 A2 T1 R1 T2 R2 13 23 33 41 y abajo X1 X4 14 24 34 42 (los ejercicios antiguos con las salidas en símbolos sueltos se convierten solos).

En el esquema se elige la configuración que debe tener el relé: C.01 contactos equivalentes (2 NC u OSSD), C.02 antivalentes (NA + NC), C.03 alfombra o borde sensible, C.04 mando bimanual (0,5 s); r.01 rearme manual (al soltar el pulsador) o r.02 automático; d.-- sin retardo, d.01 retardo a la desconexión, d.02 a la conexión, d.03 desvío de tiempo y d.04 reinicio de tiempo, con su tiempo t.

Programación en el Montaje 3D (modo Probar, con el relé alimentado), como en el aparato real:
- Un relé nuevo muestra P.01 parpadeando y sus salidas no se activan hasta configurarlo.
- ▲ cambia el valor. SEL corto pasa al siguiente. SEL largo (más de 0,5 s) guarda.
- P.01 a P.07 son los ajustes predeterminados: SEL corto lleva a Sto y SEL largo guarda.
- CUS es el ajuste personalizado: C, r, d, tiempo (3 cifras, en segundos enteros), contraseña PAS (000 por defecto), Sto.
- Tras guardar aparece ---: hay que quitar y volver a dar tensión (o pasar a Montar y volver a Probar).
- En funcionamiento, SEL corto muestra los ajustes guardados. Para reprogramarlo hay que volver a los valores de fábrica (botón en la lista de material; equivale a mantener los dos botones 5 s).
- Pantalla: E.51 / E.52 cortocircuito en T1 / T2, cuenta atrás durante el retardo y 8.8.8 al dar tensión. LED CH1 y CH2 en verde con el canal cerrado, MODE azul en reposo y verde con las salidas activadas.

Comprobar avisa si el relé montado no está configurado o si su programación no coincide con la del esquema. La programación se guarda con el ejercicio.

Simplificaciones: los retardos d.03 (las salidas solo se activan durante t) y d.04 (si los canales se vuelven a cerrar dentro de t, las salidas siguen sin rearmar) son una interpretación didáctica; no hay menú LoG.

Incluye una seta de emergencia de 2 canales y un ejemplo en Nuevo: parada de emergencia con dos contactores en serie y control de contactores externos (EDM) en el circuito de rearme.

## Idiomas (0.8)

El simulador está en euskera, castellano e inglés. El idioma se elige en el selector de la cabecera (EUS / ES / EN); se recuerda en el navegador y el trabajo no se pierde al cambiarlo. La primera vez se usa el idioma del navegador.

Cómo funciona: los textos están escritos en castellano en el código y se traducen al mostrarse con el diccionario `js/i18n-data.js`, que se genera desde `i18n/dict1.txt`, `dict2.txt` y `dict3.txt` (una línea por texto: `castellano ||| euskera ||| inglés`; `{0}`, `{1}`... son partes variables). Para corregir una traducción, edita esos archivos y vuelve a generar el diccionario, o corrige directamente `js/i18n-data.js`.

Los ejercicios guardados no cambian de idioma: el título que escribe el profesor se muestra tal cual.

## Regulador de caudal unidireccional

Deja pasar el aire libre de 1 a 2 (antirretorno) y lo estrangula de 2 a 1. Su apertura (de 0 a 100 %, de 1 en 1) se elige en sus propiedades con un deslizador y también se cambia al simular: al hacer clic en él, en el esquema o en el modo Probar del 3D, aparece un deslizador (el mando amarillo gira). En las gafas VR cada clic baja un 10 %. La velocidad del cilindro baja en proporción a la apertura y con 0 % el cilindro no se mueve en ese sentido. El ejemplo de neumática lleva un regulador al 50 % en la salida de aire de la cámara B (sale despacio, entra rápido).

## Fuente de alimentación ABB CP-E 24/5.0

La fuente es la ABB CP-E 24/5.0 (1SVR427034R0000). El modelo 3D está hecho a partir de las medidas de la hoja de datos de ABB (63,2 × 123,6 × 123,6 mm), porque ABB no publica el CAD en una descarga directa. Bornes como en el aparato: abajo entrada ⏚ (PE), L y N (115-230 V AC); arriba L-, L-, L+, L+ y el contacto 13-14 «OUTPUT OK», que se cierra cuando la salida de 24 V está bien. Los dos L+ (y los dos L-) están unidos por dentro: en el 3D se puede usar cualquiera de los dos. Tiene LED OUTPUT OK (verde), OUTPUT LOW (rojo), potenciómetro OUTPUT Adjust y conmutador single/parallel (decorativos).

## Fondo del taller en el montaje 3D

El montaje 3D está dentro de una panorámica de 360° hecha con fotos del taller del centro (img/taller.jpg), con suelo y techo, para que en el PC y en las gafas VR se vea el aula alrededor. El botón «Fondo taller» de la barra del 3D lo quita o lo vuelve a poner (se recuerda en el navegador).

## Rótulos grandes (pensados para las gafas VR)

Cada aparato montado lleva encima un rótulo oscuro grande con su nombre (KM1, Q1…), y los números de borne son más grandes y van sobre fondo blanco. Además, al apuntar a un borne con el ratón o con el mando de las gafas aparece una «lupa» amarilla con el aparato y el borne en grande (por ejemplo «KM1 : A1»), siempre visible por delante.

## Contactor Schneider TeSys D LC1D09BD (bobina 24 V DC)

El contactor del 3D es el LC1D09BD que se usa en el taller (45 × 77 × 93 mm). Los bornes están donde en el aparato: arriba del todo 1/L1, 3/L2, 5/L3 (parte blanca); debajo 13 NO, 21 NC y A1 (+); bajo la ventana azul del portacontactos 14 NO, 22 NC y A2 (−); y abajo del todo, en la base azul, 2/T1, 4/T2, 6/T3. El bloque de contactos auxiliares frontal y el temporizador frontal se colocan sobre la ventana, entre las dos filas de bornes, para que A1/A2, 13/14 y 21/22 sigan accesibles.

## Canaletas en el armario

El armario ya trae canaletas fijas: arriba y abajo, una vertical en cada lado y dos horizontales entre las filas de carriles (los carriles se han acortado para que quepan las laterales). Los cables eléctricos van solos por dentro: salen del borne hacia la canaleta más cercana (hasta 14 cm), recorren la red de canaletas por el camino más corto y salen por las ranuras junto al otro borne. Los puentes cortos (menos de 5 cm) van directos.

- **Canaleta** (barra del 3D): añade canaletas extra. Clic donde empieza y clic donde acaba (horizontal o vertical); Esc termina. En las gafas VR está en el menú.
- Una canaleta añadida se borra haciendo clic en ella y pulsando Supr (o «Borrar» en las gafas). «Quitar canaletas añadidas» las quita todas; las fijas no se pueden borrar.
- **Tapar canaletas** (panel lateral, «Tapas» en las gafas): es el último paso del montaje. Con las tapas puestas no se puede cablear ni añadir canaletas; «Quitar tapas» las vuelve a quitar. Al pulsar «Comprobar» con el cableado correcto pero sin tapas, el mensaje dice «Último paso: tapa las canaletas».

## Ejemplos bloqueados

Los ejemplos siguen en el simulador y se ven en «Nuevo», pero están bloqueados: aparecen en gris con un candado y no se pueden abrir. Al entrar por primera vez el simulador empieza con un esquema en blanco. Para que en el futuro el profesor pueda abrirlos con su contraseña basta con poner `SAMPLES_TEACHER_UNLOCK = true` en js/app.js: en modo profesor se desbloquean.

## Color de los cables en el esquema

En la barra del esquema, «Cable:» tiene seis colores: marrón, negro, gris, azul, rojo y tierra (verde-amarillo, dibujado con rayas). El color elegido se aplica a los cables nuevos; si hay un cable seleccionado, también le cambia el color (y en el panel de la derecha aparecen los mismos colores). Si se vuelve a pulsar el color activo, se quita y los cables nuevos salen sin color. En modo Simular el esquema sigue coloreando por tensión (L1, L2, L3, N, PE, 24 V…).

## Pestaña Teoría

La pestaña 4, «Teoría», tiene fichas de repaso en los tres idiomas: colores de los conductores, protecciones, contactor, marcha-paro y enclavamientos, temporizadores, parada de emergencia y relé de seguridad, fuente de 24 V y motor trifásico, neumática, electroneumática y sensores, hidráulica y nombres de los aparatos. Cada ficha acaba con preguntas «Ponte a prueba» que muestran la respuesta al pulsarlas. El contenido está en js/teoria.js.

## Polímetro

En el montaje 3D, el botón «Polímetro» abre un polímetro que hay que configurar como uno de verdad:
- **Ruleta:** OFF, V~ (tensión alterna), V⎓ (tensión continua), Ω (resistencia), ·))) (continuidad), A⎓ y A~ (corriente).
- **Bornes:** 10A, COM y VΩ. Se elige la sonda (roja o negra), se hace clic en un borne del polímetro para enchufarla y en un borne del montaje para tocarlo con la punta. Las puntas se ven en el 3D.
- **Tensión:** se mide en «Probar». La red es de 230/400 V AC, la fuente da 24 V DC y el transformador 24 V AC. En continua, si las sondas están al revés sale negativo. Si la ruleta está en alterna midiendo continua (o al revés), marca 0 y lo avisa.
- **Resistencia y continuidad:** se miden sin tensión, en «Montar» o con la alimentación cortada. Sale lo que hay entre las puntas (cables y contactos cerrados 0 Ω, bobina del contactor 240 Ω, piloto 1,2 kΩ, devanado del motor 4 Ω…). La continuidad pita por debajo de 40 Ω. Si hay tensión entre las puntas, sale el aviso «La continuidad no se mide con tensión».
- **Corriente:** con la sonda roja en 10A y el polímetro en serie (las puntas a los dos lados de un contacto abierto o de un cable quitado). Si se pone en paralelo con la fuente, o con la sonda roja en 10A se mide tensión, se funde el fusible del polímetro y hay que pulsar «Cambiar fusible».
- Los avisos explican cada error: la sonda negra fuera de COM, la roja en el borne equivocado, las puntas sin colocar…
- **En las gafas VR:** el botón «Polímetro» del menú muestra el polímetro a la derecha del menú. Con el rayo del mando se gira la ruleta, se elige la sonda, se enchufa en 10A, COM o VΩ y se tocan los bornes del montaje, igual que en el PC. La lectura también aparece en la línea de texto del menú.

## Editor de averías (montaje 3D)
- **Profesor** (modo profesor activo): botón **Averías** en la barra del montaje 3D. Permite añadir averías ocultas al montaje final:
  - **Aparato averiado**: catálogo de averías típicas por aparato (contactor: bobina cortada, bobina en corto, espiras en corto, bloqueo mecánico, contactos soldados, polo quemado, contacto picado, auxiliar 13-14 que no cierra...; pulsadores, seta, finales de carrera, presostato, térmico, magnetotérmicos, pilotos, sirena, motores, fuente, transformador, red, sensores, electroválvulas y relé de seguridad). Las marcadas como *parcial* solo se notan a ratos o midiendo valores anormales.
  - **Cable cortado** (no se ve, no da continuidad) y **cable con falso contacto** (corta a ratos).
  - **Cable mal conectado**: el extremo del cable se lleva de verdad a otro borne.
  - **Cortocircuito** oculto entre dos bornes cualesquiera.
  - **Avería al azar**, lista de averías con su estado (pendiente / reparada) e intentos fallidos del alumnado.
- **Alumnado**: si el montaje tiene averías, Comprobar avisa de cuántas quedan y el botón **Averías** abre el diagnóstico: eligen qué han encontrado (aparato y avería, cable, cortocircuito entre dos bornes) y, si aciertan, se repara. Un cable cortado también se repara sustituyéndolo.
- El polímetro mide las averías (OL en bobinas cortadas, 80 Ω en espiras en corto, 0 Ω en cortocircuitos, falta de tensión...). Las averías se guardan con el montaje.
- Pestaña Teoría: tema «Búsqueda de averías».

## Autómata Siemens S7-1200
- Modelos (propiedad «Modelo de CPU»): **1214C DC/DC/DC**, **1214C AC/DC/Rly** y **1215C DC/DC/DC**. Tienen 14 entradas I0.0-I1.5 (común 1M), 10 salidas Q0.0-Q1.1 y fuente de sensores 24 V (L+ M).
  - AC/DC/Rly: se alimenta con L1 N a 230 V y tiene salidas por relé en dos grupos (1L: Q0.0-Q0.4; 2L: Q0.5-Q1.1).
  - DC/DC/DC: se alimenta con L+ M a 24 V y tiene salidas a transistor alimentadas por 3L+ / 3M.
  - Las entradas analógicas no se simulan.
- **Esquema**: grupo «Autómata» con tres símbolos de la misma etiqueta (por ejemplo KF1): CPU y alimentación, entradas DI y salidas DQ.
- **3D**: va en el carril con sus LED de entradas, salidas y RUN. Todos sus bornes se cablean; la lupa muestra el nombre del borne.
- **Botón Autómata** (esquema y montaje 3D):
  - Muestra entradas y salidas.
  - Sin conexión, las salidas se fuerzan a mano para probar el cableado.
  - Con la pasarela (`pasarela/senh_pasarela_s7.py`, ver `pasarela/LEEME.md`), el programa de TIA Portal en PLCSIM Advanced o en una CPU real recibe las entradas del simulador y mueve sus salidas.
- **Averías del autómata**: entrada averiada, salida averiada, relé con falso contacto y fuente de sensores sin tensión.

## Neumática: líneas con tomas, manómetros y método cascada
- **Línea de presión con tomas** (grupo Neumática). Es una regleta con 4 a 12 tomas unidas por dentro, y la separación entre tomas en el esquema se elige en sus propiedades.
  - Con ellas el alumnado monta a mano las líneas P, L1, L2... de los métodos **cascada** y **paso a paso**, y conecta a sus tomas las válvulas y los finales de carrera.
  - En 3D se monta en el panel de fluidos como una regleta de aluminio con sus racores numerados.
- **Manómetros**: hay uno neumático (6 bar con aire) y otro hidráulico (60 bar). En el esquema la aguja y el valor cambian al simular; en 3D la aguja de la esfera gira en modo Probar. Sirven para ver qué línea tiene aire.
- **Solución cascada** (solo con el modo profesor). El profesor escribe la secuencia y el asistente muestra los grupos y la tabla de fases, y dibuja la solución paso a paso. Al alumnado no le aparece.
- Teoría: tema «Método cascada».

## Neumática: aire comprimido y actuadores

- Grupo de paleta **Aire comprimido**: fuente de aire, compresor fijo y ajustable, unidad de mantenimiento (FRL, con manómetro que marca 6 bar) y su símbolo simplificado, depósitos vertical y horizontal, filtro (sin purga, purga manual y automática), separadores de agua, lubricador, enfriador y secador. Todos dejan pasar el aire de 1 a 2.
- Grupo **Actuadores neumáticos**: regla de distancia (solo esquema, marca los finales de carrera del cilindro elegido), simple efecto con muelle de retorno o de avance, doble efecto, sin vástago, con guía, multiposición (A1/B1 y A2/B2, 4 posiciones), motor neumático, actuador semigiratorio, tobera de aspiración (hace vacío en V) y ventosa (sujeta la pieza con vacío).
- Todos tienen modelo 3D, simulación y, los de tratamiento, averías de filtro colmatado. Nuevo tema de teoría «Producción y tratamiento del aire. Actuadores».

## Empalmes en el esquema

- Un cable o tubo puede terminar sobre otro cable: se crea un **empalme** (punto negro). También se puede sacar un cable desde uno existente: clic para elegirlo y otro clic en el punto de donde sale.
- Al borrar un empalme que une dos tramos, vuelven a ser un solo cable. En el montaje 3D no hace falta empalme: basta con unir los aparatos que quedan conectados.

## Finales de carrera: girar y detección real en 3D

- Esquema: además de **Girar (R)**, los símbolos se pueden **Voltear (F)** en espejo para poner el rodillo al otro lado.
- Montaje 3D: **Girar pieza** (o tecla R, o botón Girar en VR) gira 90° la última pieza tocada de la placa de fluidos.
- En modo Probar, una válvula de rodillo solo conmuta cuando el vástago de un cilindro toca de verdad su rodillo, y la palanca se mueve. Comprobar avisa si un final de carrera no queda en el recorrido del vástago del cilindro que tiene asignado.
- En Montar aparece un **recuadro naranja discontinuo** junto a cada cilindro en el sitio de cada final de carrera que tiene asignado (por ejemplo «1S2 · 1A1+»). Al hacer clic en el recuadro, o al acercar la válvula, encaja sola con la posición y el giro correctos, y el recuadro se pone verde.
