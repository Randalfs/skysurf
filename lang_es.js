/* SPANISH for the screens that other files build in English (how it works: Lang.dom in lang.js).
   Left side: exactly what stands on the screen between two tags. New text in one of these screens needs its line here.
   Names of maps, worlds and knives stay as they are. Loaded right after lang.js. */
(function () {
  'use strict';
  if (!window.Lang) return;
  var N = '([\\d:.,-]+)', r = function (s, to) { return [new RegExp('^' + s + '$'), to]; };

  /* ---------- the menu with map, world and settings ---------- */
  Lang.dom('#overlay', {
    'Browser surf, mouse only': 'Surf en el navegador, solo con el ratón', 'Select map': 'Elige un mapa', Play: 'Jugar', 'Esc to pause': 'Esc para pausar', Leaderboard: 'Récords', 'How to surf': 'Cómo surfear', Multiplayer: 'Online', 'Hot seat': 'Por turnos',
    Beginner: 'Fácil', Medium: 'Medio', Hard: 'Difícil', Expert: 'Experto', Random: 'Aleatorio', 'RANDOM TRACK': 'PISTA ALEATORIA',
    Loadout: 'Equipo', Video: 'Vídeo', Audio: 'Sonido', Controls: 'Controles', World: 'Mundo', 'World theme': 'Mundo', 'Previous world': 'Mundo anterior', 'Next world': 'Mundo siguiente',
    Knife: 'Cuchillo', Finish: 'Acabado', Hands: 'Manos', Gloves: 'Guantes', 'Realistic arms': 'Brazos realistas', 'Blender grip': 'Agarre firme', 'Classic rig': 'Clásicas',
    'Skysurf (default)': 'Skysurf', Help: 'Ayuda',
    'Bare - light': 'Manos claras', 'Bare - shirt sleeve': 'Manos con manga', 'Bare - tan': 'Manos morenas', 'Bare - dark': 'Manos oscuras', 'Tactical black glove': 'Guante negro', 'Leather brown (fingerless approx.)': 'Cuero marrón', 'Sport neon': 'Deportivo neón', 'Bare hand, woodland camo sleeve': 'Manga de camuflaje', 'Arctic white glove': 'Guante blanco', 'Hazard orange glove': 'Guante naranja',
    'Tactical Black': 'Guante negro 2', 'Bare Hand': 'Mano desnuda', 'Sport Neon': 'Deportivo neón 2', 'Leather Driver': 'Cuero de piloto', 'Camo Sleeve': 'Manga de camuflaje 2', 'Hazard Orange': 'Guante naranja 2', 'Arctic White': 'Guante blanco 2', 'Rigged arms (CC0)': 'Brazos completos',
    Quality: 'Calidad', 'Auto (smooth)': 'Automática (fluida)', High: 'Alta', Low: 'Baja', '3D view (C)': 'Vista 3D (C)', 'Head bob': 'Balanceo de cámara', 'Fill whole screen (app)': 'Llenar la pantalla (app)',
    'Auto lowers resolution and effects when the frame rate drops.': 'La automática baja la resolución y los efectos si el juego va lento.',
    Master: 'General', Music: 'Música', Effects: 'Efectos', Wind: 'Viento', Skateboard: 'Monopatín', Voice: 'Voz', 'N mutes everything in game.': 'La tecla N quita todo el sonido.', Sensitivity: 'Sensibilidad',
    Mouse: 'Ratón', Space: 'Espacio', Wheel: 'Rueda', Click: 'Clic', End: 'Fin', 'aim & steer': 'apuntar y girar', 'restart run': 'reiniciar', 'A/D strafing mode': 'modo con teclas A/D', 'switch knife': 'cambiar cuchillo', inspect: 'mirar el cuchillo', 'next finish': 'acabado siguiente', 'next glove skin': 'guantes siguientes', 'slash / stab': 'cortar', 'next theme': 'mundo siguiente', 'back to checkpoint': 'volver al control', 'mute all': 'sin sonido', ghosts: 'fantasmas', minimap: 'minimapa', '3D view': 'vista 3D', pause: 'pausa', 'full screen': 'pantalla completa',
    'Mouse only.': 'Solo el ratón.', 'Aim where you want to go and move the mouse smoothly: turning makes you strafe that way automatically, and on a ramp you are pressed into the slope for you.': 'Apunta adonde quieres ir y mueve el ratón con suavidad: al girar te desplazas solo hacia ese lado, y en la rampa te quedas pegado sin hacer nada.',
    'Wide, smooth curves keep speed; jerky flicks lose it.': 'Las curvas amplias y suaves mantienen la velocidad; los tirones la pierden.', 'begins the run again,': 'empieza de nuevo,', 'puts you back at the last checkpoint. Press': 'te devuelve al último control. Pulsa', 'for classic A/D strafing.': 'para moverte con A/D, como en los clásicos.',
    /* the same help on a phone */
    'Drag anywhere': 'Desliza el dedo', 'to steer and look. Wide, smooth curves keep your speed; sharp jerks lose it.': 'por la pantalla para girar y mirar. Las curvas amplias y suaves mantienen la velocidad; los tirones la pierden.', 'SENS −': 'GIRO −', 'SENS +': 'GIRO +', SENS: 'GIRO', 'slower steering': 'giro más lento', 'faster steering': 'giro más rápido', Respawn: 'Volver', 'back on the track': 'de nuevo en la pista', Restart: 'Reiniciar', 'start the run over': 'empezar de nuevo', Drag: 'Desliza', 'steer & look': 'girar y mirar', 'steering speed': 'velocidad de giro', 'back on track': 'de nuevo en la pista', 'new run': 'empezar de nuevo', Close: 'Cerrar'
  }, [r('(Beginner|Medium|Hard|Expert|Random) · ' + N, function (m, d, t) { return { Beginner: 'Fácil', Medium: 'Medio', Hard: 'Difícil', Expert: 'Experto', Random: 'Aleatorio' }[d] + ' · ' + t; })]);

  /* ---------- while riding ---------- */
  var RIDE = {
    Respawn: 'De vuelta', 'Moved ahead': 'Un poco más adelante', 'Back on the ramp': 'De vuelta a la rampa', Boost: 'Impulso', 'Next stage': 'Siguiente fase', 'SOUND OFF': 'SIN SONIDO', 'SOUND ON': 'CON SONIDO',
    'MOUSE-ONLY CONTROLS': 'SOLO CON EL RATÓN', 'KEYBOARD STRAFE (A/D)': 'CON LAS TECLAS A/D', 'POINTER LOCK BLOCKED: free-mouse mode (ESC to pause)': 'RATÓN LIBRE (ESC para pausar)', 'FULLSCREEN BLOCKED HERE · OPENING FULL GAME IN A NEW TAB': 'SIN PANTALLA COMPLETA AQUÍ · ABRO EL JUEGO EN OTRA PESTAÑA',
    'DRONE DOWN +100': 'DRON DERRIBADO +100', '3D VIEW': 'VISTA 3D', 'FIRST PERSON': 'PRIMERA PERSONA', 'TIME UP · FINISH THIS RUN': 'SE ACABÓ EL TIEMPO · TERMINA ESTA BAJADA', 'No restarts, turn over': 'No se puede reiniciar, fin del turno',
    'GHOST SAVED': 'FANTASMA GUARDADO', 'GHOSTS ON': 'CON FANTASMAS', 'GHOSTS OFF': 'SIN FANTASMAS', 'Not enough players': 'Faltan jugadores', 'Left the room': 'Has salido de la sala'
  }, RULES = [r('Checkpoint (\\d+/\\d+)', 'Control $1'), r('THEME: (.+)', 'MUNDO: $1'), r('(.+) picks the next track', '$1 elige la próxima pista'), r('Round best ' + N, 'Tu mejor tiempo: $1'), r('Time ' + N + ' \\(best ' + N + '\\)', 'Tiempo $1 (mejor $2)')];
  ['#toast', '#mpToast', '#ghToast'].forEach(function (s) { Lang.dom(s, RIDE, RULES); });
  Lang.dom('#speed>span', { 'units per second': 'unidades por segundo' });
  Lang.dom('#state', { AIRBORNE: 'EN EL AIRE', 'On ground': 'En el suelo', Surfing: 'Surfeando', Airborne: 'En el aire' });
  Lang.dom('#help', { 'MOUSE aim & steer · SPACE restart · R checkpoint': 'RATÓN girar · ESPACIO reiniciar · R último control', 'ESC pause · 1-9 knife · V finish': 'ESC pausa · 1-9 cuchillo · V acabado', 'F inspect · CLICK slash · M A/D keys · G theme · C 3D view': 'F mirar · CLIC cortar · M teclas A/D · G mundo · C vista 3D' });
  Lang.dom('#best', {}, [r('BEST ' + N, 'RÉCORD $1'), r('Best ' + N, 'Récord $1')]);
  Lang.dom('#tc', { Restart: 'Reiniciar', Respawn: 'Volver', RESTART: 'REINICIAR', RESPAWN: 'VOLVER', STEERING: 'GIRO', Steering: 'Giro', 'Drag anywhere to steer': 'Desliza el dedo para girar', '3D view': 'Vista 3D' }, [r('Steering sensitivity (.+)', 'Velocidad de giro $1')]);
  Lang.dom('#fin', { 'FINISH!': '¡META!', 'New personal best': 'Nuevo récord personal', 'Press SPACE to run again': 'Pulsa ESPACIO para repetir', Restart: 'Reiniciar', Menu: 'Menú' }, [r('Best ' + N, 'Récord $1')]);
  Lang.dom('#cin', {
    'tap / any key to skip': 'toca o pulsa una tecla para saltar', 'GO!': '¡YA!', FINISH: 'META', 'new personal best': 'nuevo récord personal', 'last run · still last': 'última bajada · sigues último', 'time logged · out of last': 'tiempo guardado · ya no eres último', 'new best · still last, go again': 'mejor tiempo · aún eres último, otra vez', 'still last · go again': 'sigues último · otra vez'
  }, [r('Hot seat · (\\d+) players · (.+) drives first', 'Por turnos · $1 jugadores · empieza $2'), r('Round · room (.+)', function (m, c) { return c === 'PUBLIC' ? 'Partida rápida' : 'Ronda · sala ' + c; })]);
  Lang.dom('#cu', { 'New round': 'Nueva ronda', Loading: 'Cargando' }, [r('(.+) · Quick match', function (m, a) { return track(a) + ' · Partida rápida'; }), r('(.+) · room (.+)', function (m, a, b) { return track(a) + ' · sala ' + b; })]);
  function track(a) { return a === 'Random track' ? 'Pista aleatoria' : a; }

  /* ---------- the end of a run ---------- */
  Lang.dom('#rsRoot', {
    Menu: 'Menú', STANDINGS: 'CLASIFICACIÓN', Standings: 'Clasificación', 'Change map': 'Otro mapa', Rematch: 'Repetir', Space: 'Espacio', Finish: 'Meta', 'New personal best': 'Nuevo récord personal', 'Best time counts · tap STANDINGS for the round ranking': 'Cuenta tu mejor tiempo · toca CLASIFICACIÓN para ver la ronda',
    SEGMENT: 'TRAMO', SPLIT: 'TOTAL', 'VS PB': 'VS RÉCORD', PLAYER: 'JUGADOR', BEST: 'MEJOR', GAP: 'DIFERENCIA', 'No times': 'Sin tiempos'
  }, [r('CP (\\d+)', 'Control $1'), r('(.+) · online round', '$1 · ronda online'), r('(.+) · hot seat final', '$1 · final por turnos'), r('New personal best · (.+)', 'Nuevo récord personal · $1'), r('PB ' + N + ' ·', 'Récord $1 ·'), r('(.+) wins', 'Gana $1')]);
  Lang.dom('#lb', {
    Worldwide: 'Todo el mundo', 'This device only': 'Solo en este dispositivo', 'loading…': 'cargando…', 'Worldwide scores unavailable, showing this device': 'Sin conexión: se ven los tiempos de este dispositivo', 'New high score. Enter your name': 'Estás entre los 10 mejores. Escribe tu nombre', OK: 'Vale', Close: 'Cerrar', 'Choose map': 'Elige un mapa',
    'TYPE A NAME': 'ESCRIBE UN NOMBRE', 'NAME NOT ALLOWED': 'ESE NOMBRE NO SE PUEDE USAR', 'BAD NAME': 'ESE NOMBRE NO VALE', 'SAVING…': 'GUARDANDO…', 'SCORE SAVED': 'TIEMPO GUARDADO', 'COULD NOT SAVE': 'NO SE HA PODIDO GUARDAR', 'SERVER ERROR, TRY AGAIN': 'FALLO DEL SERVIDOR, PRUEBA OTRA VEZ', 'BUSY, TRY AGAIN': 'HAY MUCHA GENTE, PRUEBA OTRA VEZ', REJECTED: 'NO ACEPTADO', 'IMPLAUSIBLE TIME': 'ESE TIEMPO NO ES POSIBLE', 'UNKNOWN MAP': 'MAPA DESCONOCIDO', 'FAILED TO FETCH': 'SIN CONEXIÓN', 'LOAD FAILED': 'SIN CONEXIÓN'
  }, [r('Your time ' + N + ', not in the top 10', 'Tu tiempo $1, fuera de los 10 mejores'), r('Your time ' + N + ' · rank (\\d+)', 'Tu tiempo $1 · puesto $2'), r('Your time ' + N + ' · rank unknown, worldwide scores offline', 'Tu tiempo $1 · sin conexión, puesto desconocido')]);

  /* ---------- taking turns on one device ---------- */
  Lang.dom('#hsRoot', {
    'Hot seat': 'Por turnos', '+ Add player': '+ Añadir jugador', 'Time each': 'Tiempo por jugador', Back: 'Atrás', Start: 'Empezar', 'End game': 'Terminar', 'GO!': '¡YA!', 'bank empty': 'sin tiempo', 'out of last place!': '¡ya no eres último!', Menu: 'Menú', Rematch: 'Revancha', 'Slowest player now · pass the device to': 'Ahora va el más lento · pásale el móvil a'
  }, [r('pass the device · (.+) · the slowest player always plays', 'de mano en mano · $1 · siempre juega el más lento'), r('(.+) · slowest player drives', '$1 · juega el más lento'), r('set a time · (.+) left in your bank', 'marca un tiempo · te quedan $1'), r('beat ' + N + ' to get out of last · (.+) left in your bank', 'baja de $1 para no ser último · te quedan $2'),
    r('(.+) · OUT OF TIME', '$1 · SIN TIEMPO'), r('🏆 (.+) WINS · (.+)', '🏆 GANA $1 · $2')]);
  Lang.dom('#hsHud', { 'Last run': 'Última', 'time up · finish this run': 'se acabó el tiempo · termina esta bajada', 'set a time': 'marca un tiempo' }, [r('beat ' + N + ' to get out of last', 'baja de $1 para no ser último')]);

  /* ---------- online rooms ---------- */
  Lang.dom('#mpPanel', {
    Multiplayer: 'Online', 'random track every time · best time wins': 'cada vez una pista distinta · gana el mejor tiempo', 'host picks the track · best time wins': 'el anfitrión elige la pista · gana el mejor tiempo', 'YOUR NAME': 'TU NOMBRE', 'Create room': 'Crear sala', 'Quick match': 'Partida rápida', 'ROOM CODE': 'CÓDIGO', Join: 'Entrar', Close: 'Cerrar',
    'Quick match:': 'Partida rápida:', 'starts from 2 players, always on a random track.': 'desde 2 jugadores, siempre en una pista aleatoria.', 'Room:': 'Sala:',
    "everyone races the same track (the host's menu map and theme, or a generated one if the host picked Random) for a timed round (4 min by default). Restart as often as you like, your best time counts. A new track starts automatically after results.": 'todos corren en la misma pista, la que el anfitrión tenga elegida en el menú. La ronda dura 4 minutos si no se cambia. Reinicia las veces que quieras: cuenta tu mejor tiempo. Después de los resultados empieza otra pista.',
    'QUICK MATCH': 'PARTIDA RÁPIDA', HOST: 'ANFITRIÓN', '★ HOST': '★ ANFITRIÓN', '★ Be the party host': '★ Ser el anfitrión', 'Back to race': 'Volver a la carrera', 'Random track · starts in': 'Pista aleatoria · empieza en',
    'Track length': 'Longitud', 'Short track': 'Pista corta', 'Medium track': 'Pista media', 'Long track': 'Pista larga', Difficulty: 'Dificultad', Hard: 'Difícil', 'Round time': 'Duración', World: 'Mundo', Go: 'Empezar', 'is picking the settings…': 'está eligiendo…', 'Nobody is party host yet. The first to tap picks the settings.': 'Todavía no hay anfitrión. Elige el primero que toque.',
    'Waiting for one more player…': 'Falta un jugador más…', 'You are the party host. You pick the settings after Start.': 'Eres el anfitrión. Eliges la pista después de Empezar.', 'picks the settings after Start.': 'elige la pista después de Empezar.', 'The party host picks the settings after Start.': 'El anfitrión elige la pista después de Empezar.', 'Give up party host': 'Dejar de ser anfitrión', Start: 'Empezar', 'Start (2 players needed)': 'Empezar (hacen falta 2)',
    'SKYSURF (DEFAULT)': 'SKYSURF', 'Skysurf (default)': 'Skysurf', Track: 'Pista', 'Next track': 'Próxima pista', '· World': '· Mundo', 'RANDOM TRACK': 'ALEATORIA', 'PLAYER CHOICE': 'EL DE CADA UNO', 'Player choice': 'El de cada uno', 'Change map or theme in the menu before starting.': 'Cambia el mapa o el mundo en el menú antes de empezar.', 'Start round': 'Empezar ronda', 'Start new round now': 'Empezar otra ronda ya', 'Waiting for the host to start…': 'Esperando a que empiece el anfitrión…', 'Round in progress, next track follows the results.': 'Ronda en marcha. Después de los resultados, otra pista.',
    'No connection. Still trying.': 'Sin conexión. Sigue probando.', 'Nobody else is in this room yet. Is the code right?': 'Todavía no hay nadie más en esta sala. ¿El código está bien?', 'A room code has at least 4 letters.': 'El código tiene al menos 4 letras.', 'Type your name first.': 'Escribe primero tu nombre.',
    'Leave room': 'Salir de la sala', 'New round': 'Otra ronda', 'Restart for all?': '¿Reiniciar para todos?'
  }, [r('(Connected|Connection refused, retrying…|Reconnecting…|Connecting…) · (\\d+) players?( · share this code)?', function (m, s, n, c) { return { C: 'Conectado', o: 'No conecta, probando otra vez…', R: 'Conectando otra vez…', g: 'Conectando…' }[s === 'Connected' ? 'C' : s[0] === 'R' ? 'R' : s === 'Connecting…' ? 'g' : 'o'] + ' · ' + n + (n === '1' ? ' jugador' : ' jugadores') + (c ? ' · comparte este código' : ''); }),
    r('Random track · (.+)', function (m, w) { return 'Pista aleatoria · ' + (w === 'Player choice' ? 'el mundo de cada uno' : w); }), r('(.+) \\(you\\)', '$1 (tú)')]);
  Lang.dom('#mpHud', { 'Time is up · finish this run': 'Se acabó el tiempo · termina esta bajada', 'Get ready': 'Prepárate', 'random map not loaded': 'la pista aleatoria no ha cargado' }, [r('Round time left · room (.+)', function (m, c) { return c === 'PUBLIC' ? 'Queda · partida rápida' : 'Queda · sala ' + c; }), r('(.+) not loaded', '$1 no ha cargado')]);
  Lang.dom('#mpRes', { RESULTS: 'RESULTADOS', Results: 'Resultados', 'The party host picks the next track · Esc menu → Multiplayer to leave': 'El anfitrión elige la próxima pista · Para salir: menú → Online', 'Next track starting… · Esc menu → Multiplayer to leave': 'Empieza la próxima pista… · Para salir: menú → Online' }, [r('(.+) is finishing the last run · Esc menu → Multiplayer to leave', '$1 está terminando su última bajada · Para salir: menú → Online'), r('(\\d+) players are finishing their last run · Esc menu → Multiplayer to leave', '$1 jugadores están terminando su última bajada · Para salir: menú → Online'), r('Next track in (\\d+)s · Esc menu → Multiplayer to leave', 'Próxima pista en $1 s · Para salir: menú → Online')]);
  Lang.dom('#mpBig', { 'GO!': '¡YA!', 'starting on a shared random track': 'la misma pista aleatoria para todos' }, [r('starting on (.+)', 'empieza en $1')]);
  Lang.dom('#mpEnter', { 'Click to enter the race': 'Toca para entrar en la carrera', 'round in progress': 'ronda en marcha' }, [r('starts in (\\d+)s', 'empieza en $1 s')]);
  Lang.dom('#mpBack', { 'Back to race': 'Volver a la carrera' });

  /* ---------- small things ---------- */
  Lang.dom('#a2hs', { 'Play fullscreen': 'Juega a pantalla completa', 'iPhone Safari can’t go fullscreen. Add Skysurf to your Home Screen and open it from there: no browser bars.': 'Safari en el iPhone no tiene pantalla completa. Añade Skysurf a la pantalla de inicio y ábrelo desde ahí.', Tap: 'Toca', Share: 'Compartir', 'in Safari’s toolbar': 'en la barra de Safari', Choose: 'Elige', 'Add to Home Screen': 'Añadir a pantalla de inicio', Open: 'Abre', 'from your Home Screen': 'desde la pantalla de inicio', 'Got it': 'Vale' });
  Lang.dom('#muteBtn', { 'Mute (N)': 'Quitar sonido (N)', 'Mute (N / End)': 'Quitar sonido (N / Fin)', 'Unmute (N / End)': 'Poner sonido (N / Fin)' });
  Lang.dom('#fsBtn', { Fullscreen: 'Pantalla completa', 'Exit fullscreen': 'Salir de pantalla completa' });
  Lang.dom('#inpSw', { 'Switch between phone and PC controls': 'Cambiar entre móvil y PC' });
})();
