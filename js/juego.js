/* =====================================================================
   Juego «Adivina el grado» (tipo test)
   ---------------------------------------------------------------------
   Sale la foto de grupo de una clase y hay que elegir de qué grado es
   entre 4 opciones. 15 s por pregunta; acertar rápido da más puntos.
   Las opciones no llevan el curso (1º/2º): así 1º y 2º del mismo grado
   tienen la misma respuesta y no hay preguntas imposibles.
   ===================================================================== */
(() => {
  const PREGUNTAS_MAX = 10;
  const SEGUNDOS = 15;
  const CLAVE_RECORD = 'arbolnavidad-record-adivina';

  const $ = id => document.getElementById(id);
  const juego = $('juego');
  const btnJuego = $('btn-juego');
  const pantallas = { inicio: $('juego-inicio'), pregunta: $('juego-pregunta'), fin: $('juego-fin') };
  const img = $('juego-img');
  const opcionesEl = $('juego-opciones');
  const feedback = $('juego-feedback');
  const btnSiguiente = $('juego-siguiente');
  const barra = $('juego-barra');

  let preguntas = [];
  let actual = 0;
  let puntos = 0;
  let aciertos = 0;
  let respondida = false;
  let inicioPregunta = 0;
  let temporizador = null;

  btnJuego.disabled = true;
  const listo = () => { btnJuego.disabled = !grados().length; };
  if (window.arbol) listo(); else window.addEventListener('arbol-listo', listo);

  // ---------------- Datos ----------------
  function grados() {
    return ((window.arbol && window.arbol.grados) || []).filter(g => g.foto && !g.demo);
  }

  // "1º B Imagen para el Diagnóstico…" -> "Imagen para el Diagnóstico…"
  function nombreSinCurso(nombre) {
    return nombre.replace(/^\s*\d+\s*º\s+([A-Z]\s+)?/, '').trim();
  }

  function barajar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function crearPreguntas() {
    const todos = grados();
    const nombres = [...new Set(todos.map(g => nombreSinCurso(g.nombre)))];
    return barajar(todos).slice(0, PREGUNTAS_MAX).map(g => {
      const correcta = nombreSinCurso(g.nombre);
      const otras = barajar(nombres.filter(n => n !== correcta)).slice(0, 3);
      return { grado: g, correcta, opciones: barajar([correcta, ...otras]) };
    });
  }

  // ---------------- Pantallas ----------------
  function mostrar(nombre) {
    Object.entries(pantallas).forEach(([k, el]) => el.classList.toggle('oculta', k !== nombre));
  }

  function leerRecord() {
    return Number(localStorage.getItem(CLAVE_RECORD)) || 0;
  }

  function abrirJuego() {
    if (!grados().length) return;
    const r = leerRecord();
    $('juego-record-inicio').textContent = r ? `🏆 Tu récord: ${r} puntos` : '';
    mostrar('inicio');
    juego.classList.remove('oculto');
    juego.setAttribute('aria-hidden', 'false');
    $('juego-empezar').focus();
  }

  function cerrarJuego() {
    pararTiempo();
    juego.classList.add('oculto');
    juego.setAttribute('aria-hidden', 'true');
  }

  function empezar() {
    preguntas = crearPreguntas();
    actual = 0;
    puntos = 0;
    aciertos = 0;
    // precarga de las fotos para que no tarden en salir
    preguntas.forEach(p => { new Image().src = p.grado.foto; });
    mostrar('pregunta');
    pintarPregunta();
  }

  function pintarPregunta() {
    const p = preguntas[actual];
    respondida = false;
    $('juego-num').textContent = `Pregunta ${actual + 1} / ${preguntas.length}`;
    $('juego-puntos').textContent = `${puntos} puntos`;
    feedback.textContent = '';
    feedback.className = 'juego-feedback';
    btnSiguiente.classList.add('oculta');

    img.src = p.grado.foto;
    opcionesEl.innerHTML = '';
    p.opciones.forEach((texto, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.dataset.tecla = String(i + 1);
      b.addEventListener('click', () => responder(texto));
      opcionesEl.appendChild(b);
    });

    // el tiempo empieza cuando la foto ya se ve
    const arrancar = () => empezarTiempo();
    if (img.complete) arrancar(); else img.decode().then(arrancar, arrancar);
  }

  // ---------------- Tiempo ----------------
  function empezarTiempo() {
    pararTiempo();
    inicioPregunta = performance.now();
    const paso = () => {
      const pasado = (performance.now() - inicioPregunta) / 1000;
      const resto = Math.max(0, 1 - pasado / SEGUNDOS);
      barra.style.transform = `scaleX(${resto})`;
      barra.classList.toggle('poco', resto < 0.3);
      if (resto <= 0) return responder(null);
      temporizador = requestAnimationFrame(paso);
    };
    paso();
  }

  function pararTiempo() {
    if (temporizador) cancelAnimationFrame(temporizador);
    temporizador = null;
  }

  // ---------------- Respuesta ----------------
  function responder(texto) {
    if (respondida) return;
    respondida = true;
    pararTiempo();
    const p = preguntas[actual];
    const segundos = (performance.now() - inicioPregunta) / 1000;
    const bien = texto === p.correcta;

    [...opcionesEl.children].forEach(b => {
      b.disabled = true;
      if (b.textContent === p.correcta) b.classList.add('correcta');
      else if (b.textContent === texto) b.classList.add('incorrecta');
      else b.classList.add('apagada');
    });

    if (bien) {
      const ganados = 100 + Math.round(50 * Math.max(0, 1 - segundos / SEGUNDOS));
      puntos += ganados;
      aciertos++;
      feedback.textContent = `¡Correcto! +${ganados} puntos — es ${p.grado.nombre}`;
      feedback.classList.add('bien');
    } else {
      feedback.textContent = texto === null
        ? `⏰ ¡Se acabó el tiempo! Era ${p.grado.nombre}`
        : `¡Casi! Era ${p.grado.nombre}`;
      feedback.classList.add('mal');
    }
    $('juego-puntos').textContent = `${puntos} puntos`;

    btnSiguiente.textContent = actual + 1 < preguntas.length ? 'Siguiente ›' : 'Ver resultado';
    btnSiguiente.classList.remove('oculta');
    btnSiguiente.focus();
  }

  function siguiente() {
    actual++;
    if (actual < preguntas.length) pintarPregunta();
    else terminar();
  }

  function terminar() {
    const total = preguntas.length;
    const nota = aciertos / total;
    const [icono, titulo] =
      nota === 1 ? ['🏆', '¡Perfecto! Conoces a todo el centro'] :
      nota >= 0.7 ? ['🌟', '¡Muy bien!'] :
      nota >= 0.4 ? ['🎄', '¡No está mal!'] :
                    ['⛄', '¡Hay que darse una vuelta por los pasillos!'];
    $('juego-fin-icono').textContent = icono;
    $('juego-fin-titulo').textContent = titulo;
    $('juego-fin-texto').textContent = `Has acertado ${aciertos} de ${total} y has conseguido ${puntos} puntos.`;

    const record = leerRecord();
    if (puntos > record) {
      localStorage.setItem(CLAVE_RECORD, String(puntos));
      $('juego-fin-record').textContent = record ? '🎉 ¡Nuevo récord!' : '';
    } else {
      $('juego-fin-record').textContent = `Tu récord: ${record} puntos`;
    }
    mostrar('fin');
  }

  // ---------------- Eventos ----------------
  btnJuego.addEventListener('click', abrirJuego);
  $('juego-cerrar').addEventListener('click', cerrarJuego);
  $('juego-volver').addEventListener('click', cerrarJuego);
  $('juego-empezar').addEventListener('click', empezar);
  $('juego-otra').addEventListener('click', empezar);
  btnSiguiente.addEventListener('click', siguiente);

  window.addEventListener('keydown', ev => {
    if (juego.classList.contains('oculto')) return;
    if (ev.key === 'Escape') return cerrarJuego();
    if (pantallas.pregunta.classList.contains('oculta')) return;
    const n = Number(ev.key);
    if (!respondida && n >= 1 && n <= 4) {
      const b = opcionesEl.children[n - 1];
      if (b) b.click();
    } else if (respondida && ev.key === 'Enter' && document.activeElement !== btnSiguiente) {
      siguiente();
    }
  });
})();
