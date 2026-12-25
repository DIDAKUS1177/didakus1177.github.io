// Sonidos de los juegos, hechos al vuelo con el navegador: no se baja ningún archivo.
// Nada suena hasta que alguien juega, y la elección de silencio queda guardada.
const CLAVE = 'sonido';

type Ruidito = { dura: number; gana: number; tipo?: BiquadFilterType; f?: number; hasta?: number; q?: number; sube?: number; en?: number };
type Tono = { f: number; hasta?: number; dura: number; gana: number; onda?: OscillatorType; en?: number };

export type Sonido = ReturnType<typeof crearSonido>;

export function crearSonido() {
  let ctx: AudioContext | null = null;
  let salida: GainNode | null = null;
  let blanco: AudioBuffer | null = null;
  const fondos = new Map<string, { gana: GainNode; filtro: BiquadFilterNode; quitar: () => void }>();
  let quitarMusica: (() => void) | null = null;
  let suena = true;
  let jugando = false;                                       // entre despertar y dormir
  try { suena = localStorage.getItem(CLAVE) !== 'off'; } catch { /* sin almacenamiento */ }

  const armar = () => {
    if (ctx) return ctx;
    const Audio = window.AudioContext;
    if (!Audio) return null;
    try { ctx = new Audio(); } catch { return null; }       // el navegador solo deja abrir unos cuantos: se juega sin sonido
    document.addEventListener('visibilitychange', alEsconder);
    salida = ctx.createGain();
    salida.gain.value = suena ? 0.55 : 0;
    const limite = ctx.createDynamicsCompressor();          // para que juntos no saturen
    salida.connect(limite).connect(ctx.destination);
    blanco = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = blanco.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  };
  const seguir = () => { ctx?.resume().catch(() => { /* todavía no lo deja sonar */ }); };
  /** Con la página escondida se calla. */
  const alEsconder = () => { if (!jugando) return; if (document.hidden) void ctx?.suspend(); else seguir(); };
  const listo = () => (suena && ctx && ctx.state === 'running' ? ctx : null);

  const ruido = ({ dura, gana, tipo = 'bandpass', f = 1000, hasta, q = 1, sube = 0.01, en = 0 }: Ruidito) => {
    const c = listo();
    if (!c || !salida) return;
    const t = c.currentTime + en;
    const fuente = c.createBufferSource();
    fuente.buffer = blanco;
    fuente.loop = true;
    const filtro = c.createBiquadFilter();
    filtro.type = tipo;
    filtro.Q.value = q;
    filtro.frequency.setValueAtTime(f, t);
    if (hasta) filtro.frequency.exponentialRampToValueAtTime(hasta, t + dura);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gana, t + sube);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    fuente.connect(filtro).connect(g).connect(salida);
    fuente.start(t, Math.random());
    fuente.stop(t + dura + 0.05);
  };
  const tono = ({ f, hasta, dura, gana, onda = 'sine', en = 0 }: Tono) => {
    const c = listo();
    if (!c || !salida) return;
    const t = c.currentTime + en;
    const o = c.createOscillator();
    o.type = onda;
    o.frequency.setValueAtTime(f, t);
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dura);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gana, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(salida);
    o.start(t);
    o.stop(t + dura + 0.05);
  };
  /** Un sonido que no para (el rumor del horno, el motor): se le va cambiando la fuerza y el tono. */
  const fondo = (nombre: string, gana: number, f = 200) => {
    const c = ctx;
    if (!c || !salida || !blanco) return;
    let x = fondos.get(nombre);
    if (!x) {
      if (gana <= 0) return;
      const fuente = c.createBufferSource();
      fuente.buffer = blanco;
      fuente.loop = true;
      const filtro = c.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = f;
      const g = c.createGain();
      g.gain.value = 0;
      fuente.connect(filtro).connect(g).connect(salida);
      fuente.start();
      x = { gana: g, filtro, quitar: () => fuente.stop() };
      fondos.set(nombre, x);
    }
    x.gana.gain.setTargetAtTime(gana, c.currentTime, 0.12);
    x.filtro.frequency.setTargetAtTime(f, c.currentTime, 0.12);
  };

  /**
   * Música de fondo: un colchón que cambia de acorde cada ocho segundos y notas sueltas con
   * eco. `base` es la nota más grave, en hercios. Con null se calla.
   */
  const musica = (base: number | null) => {
    quitarMusica?.();
    quitarMusica = null;
    const c = ctx;
    if (!c || !salida || base === null) return;
    const bus = c.createGain();
    bus.gain.setValueAtTime(0, c.currentTime);
    bus.gain.setTargetAtTime(1, c.currentTime, 1.6);
    bus.connect(salida);
    const eco = c.createDelay(1);
    eco.delayTime.value = 0.39;
    const vuelta = c.createGain();
    vuelta.gain.value = 0.45;
    const opaco = c.createBiquadFilter();
    opaco.frequency.value = 1700;
    eco.connect(opaco).connect(vuelta).connect(eco);
    eco.connect(bus);
    const filtro = c.createBiquadFilter();
    filtro.frequency.value = 460;
    filtro.connect(bus);
    const vaiven = c.createOscillator();
    vaiven.frequency.value = 0.06;
    const cuanto = c.createGain();
    cuanto.gain.value = 190;
    vaiven.connect(cuanto).connect(filtro.frequency);
    vaiven.start();
    const ACORDES = [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14]];
    const nota = (semitonos: number) => base * 2 ** (semitonos / 12);
    const voces = ACORDES[0].map((s, i) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = nota(s);
      o.detune.value = [-5, 4, -3, 6][i];
      const g = c.createGain();
      g.gain.value = [0.05, 0.034, 0.028, 0.022][i];
      o.connect(g).connect(filtro);
      o.start();
      return o;
    });
    let t = c.currentTime + 0.4;
    let pulso = 0;
    const seguir = () => {
      while (t < c.currentTime + 0.7) {
        const acorde = ACORDES[Math.floor(pulso / 26) % ACORDES.length];
        if (pulso % 26 === 0) voces.forEach((o, i) => o.frequency.setTargetAtTime(nota(acorde[i]), t, 0.5));
        if (Math.random() < 0.5) {
          const o = c.createOscillator();
          o.type = 'triangle';
          o.frequency.value = nota(acorde[Math.floor(Math.random() * 4)] + (Math.random() < 0.7 ? 12 : 24));
          const g = c.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.022 + 0.018 * Math.random(), t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
          o.connect(g);
          g.connect(bus);
          g.connect(eco);
          o.start(t);
          o.stop(t + 0.75);
        }
        pulso++;
        t += 0.3075;
      }
    };
    const reloj = setInterval(seguir, 220);
    quitarMusica = () => {
      clearInterval(reloj);
      bus.gain.setTargetAtTime(0, c.currentTime, 0.25);
      setTimeout(() => { voces.forEach((o) => o.stop()); vaiven.stop(); bus.disconnect(); }, 1400);
    };
  };

  return {
    ruido, tono, fondo, musica,
    /** Hay que llamarla desde un clic: el navegador no deja sonar nada antes. */
    despertar: () => { jugando = true; armar(); seguir(); },
    dormir: () => { jugando = false; quitarMusica?.(); quitarMusica = null; fondos.forEach((x) => x.quitar()); fondos.clear(); void ctx?.suspend(); },
    suena: () => suena,
    cambiar: () => {
      suena = !suena;
      try { localStorage.setItem(CLAVE, suena ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
      if (ctx && salida) salida.gain.setTargetAtTime(suena ? 0.55 : 0, ctx.currentTime, 0.03);
      return suena;
    },
    destruir: () => { document.removeEventListener('visibilitychange', alEsconder); quitarMusica?.(); quitarMusica = null; fondos.clear(); void ctx?.close(); ctx = null; },
  };
}
