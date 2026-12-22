// El juego de la nave: la escena 3D ocupa todo y el tablero va encima. Aquí está el orden de
// las cosas (llegar a una galaxia, cruzar el campo, romper el planeta, seguir a la otra).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Lock, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { Idioma } from '../../rutas';
import Enlace from '../../Enlace';
import { cifra } from '../../cifra';
import { Boton, VIDRIO } from '../horno/piezas';
import { guardarEn, leerGuardado, useJuegoAbierto } from '../pantalla';
import { crearSonido, type Sonido } from '../sonido';
import type { Aviso, Fase, Mando, Ruido, Suceso } from './motor';
import { ARMAS, DATOS, DESDE, ELEMENTOS, GALAXIAS } from './niveles';

const CLAVE = 'juego-nave';
type Avance = { record: number; lejos: number; planetas: number };
const NADA: Avance = { record: 0, lejos: 0, planetas: 0 };
type Texto = { es: string; en: string };
const EN_VUELO: Fase[] = ['campo', 'llega', 'jefe', 'agujero'];

/** Cómo suena cada cosa. Las notas de los elementos suben con su número atómico. */
function sonar(s: Sonido, r: Ruido, x = 1) {
  if (r === 'laser') s.tono({ f: 1180, hasta: 300, dura: 0.09, gana: 0.028, onda: 'triangle' });
  if (r === 'plasma') { s.tono({ f: 310, hasta: 80, dura: 0.24, gana: 0.09, onda: 'sawtooth' }); s.ruido({ dura: 0.2, gana: 0.1, tipo: 'lowpass', f: 1500, hasta: 260 }); }
  if (r === 'misil') s.ruido({ dura: 0.6, gana: 0.2, f: 420, hasta: 1900, q: 0.8, sube: 0.05 });
  if (r === 'bomba') { s.tono({ f: 70, hasta: 28, dura: 2, gana: 0.34 }); s.ruido({ dura: 2, gana: 0.16, tipo: 'lowpass', f: 180, hasta: 900, sube: 1.2 }); }
  if (r === 'roca') s.ruido({ dura: 0.2 + 0.14 * x, gana: 0.1 + 0.07 * x, tipo: 'lowpass', f: 1700, hasta: 170 });
  if (r === 'grande') { s.ruido({ dura: 1.1, gana: 0.42, tipo: 'lowpass', f: 1100, hasta: 70 }); s.tono({ f: 96, hasta: 34, dura: 0.8, gana: 0.28 }); }
  if (r === 'metal') s.tono({ f: 1900 + Math.random() * 500, hasta: 1500, dura: 0.09, gana: 0.025, onda: 'triangle' });
  if (r === 'golpe') { s.ruido({ dura: 0.4, gana: 0.36, tipo: 'lowpass', f: 900, hasta: 110 }); s.tono({ f: 170, hasta: 52, dura: 0.35, gana: 0.2, onda: 'sawtooth' }); }
  if (r === 'recoge') s.tono({ f: [784, 880, 988, 1175, 1319, 1568][x] ?? 784, dura: 0.2, gana: 0.05, onda: 'triangle' });
  if (r === 'placa') { s.ruido({ dura: 0.8, gana: 0.34, tipo: 'lowpass', f: 800, hasta: 80 }); s.tono({ f: 74, hasta: 36, dura: 0.6, gana: 0.24 }); }
  if (r === 'salto') { s.ruido({ dura: 2.2, gana: 0.3, f: 170, hasta: 3000, q: 0.7, sube: 1.3 }); s.tono({ f: 58, hasta: 330, dura: 1.9, gana: 0.1, onda: 'sawtooth' }); }
  if (r === 'planeta') { s.ruido({ dura: 4.2, gana: 0.75, tipo: 'lowpass', f: 1500, hasta: 38, sube: 0.02 }); s.tono({ f: 62, hasta: 20, dura: 3.4, gana: 0.5 }); s.ruido({ en: 0.5, dura: 3, gana: 0.35, tipo: 'lowpass', f: 700, hasta: 50 }); }
  if (r === 'alarma') [0, 0.24, 0.48].forEach((en) => s.tono({ en, f: 740, dura: 0.14, gana: 0.07, onda: 'square' }));
  if (r === 'vacio') [0, 0.1].forEach((en) => s.tono({ en, f: 190, dura: 0.07, gana: 0.07, onda: 'square' }));
  if (r === 'rayo') { s.ruido({ dura: 1, gana: 0.42, f: 2600, hasta: 420, q: 0.5 }); s.tono({ f: 130, hasta: 44, dura: 0.9, gana: 0.2, onda: 'sawtooth' }); }
}

const T = {
  es: {
    salir: 'Salir', pausa: 'Pausa', seguir: 'Seguir', silencio: 'Quitar el sonido', volumen: 'Poner el sonido', puntos: 'puntos',
    escudo: 'Escudo', energia: 'Energía', corteza: 'Corteza', nucleo: 'Núcleo', campo: 'Campo de asteroides', impulso: 'Impulso para salir',
    sinEnergia: 'Se acabó la energía. Recoge elementos y dispara con el láser mientras se recarga.',
  },
  en: {
    salir: 'Exit', pausa: 'Pause', seguir: 'Resume', silencio: 'Mute', volumen: 'Unmute', puntos: 'points',
    escudo: 'Shield', energia: 'Energy', corteza: 'Crust', nucleo: 'Core', campo: 'Asteroid field', impulso: 'Thrust to escape',
    sinEnergia: 'You are out of energy. Collect elements and shoot the laser while it recharges.',
  },
};

export default function JuegoNave({ lang, pedida }: {
  lang: Idioma;
  /** Una galaxia escogida desde la página, abajo del juego. */
  pedida: { n: number; vez: number } | null;
}) {
  const es = lang === 'es';
  const t = T[lang];
  const marco = useRef<HTMLElement>(null);
  const { abierto, abrir, cerrar } = useJuegoAbierto(marco);
  const contenedor = useRef<HTMLDivElement>(null);
  const mando = useRef<Mando | null>(null);
  const sonido = useRef<Sonido | null>(null);
  const [listo, setListo] = useState<'cargando' | 'si' | 'no'>('cargando');
  const [suena, setSuena] = useState(true);
  const [avance, setAvance] = useState<Avance>(NADA);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [pausa, setPausa] = useState(false);
  const [golpe, setGolpe] = useState(0);
  const [dato, setDato] = useState<{ texto: Texto; vez: number } | null>(null);
  const [nuevoRecord, setNuevoRecord] = useState(false);
  const vistos = useRef(new Set<string>());
  const cola = useRef<Texto[]>([]);
  const alAvisar = useRef<(a: Aviso) => void>(() => {});
  const alContar = useRef<(s: Suceso) => void>(() => {});
  const antes = useRef<Fase>('portada');

  useEffect(() => {
    setAvance(leerGuardado(CLAVE, NADA));
    const s = crearSonido();
    sonido.current = s;
    setSuena(s.suena());
    let vivo = true;
    const zumbido = { motor: -1, haz: -1 };
    import('./motor').then(({ crearJuegoNave }) => {
      if (!vivo || !contenedor.current) return;
      const m = crearJuegoNave({
        contenedor: contenedor.current,
        avisar: (a) => alAvisar.current(a),
        contar: (x) => alContar.current(x),
        sonar: (r, x) => { if (antes.current !== 'portada') sonar(s, r, x); },
        zumbar: (motor, haz) => {
          if (Math.abs(motor - zumbido.motor) > 0.05) { zumbido.motor = motor; s.fondo('motor', 0.09 * motor, 90 + 170 * motor); }
          if (haz !== zumbido.haz) { zumbido.haz = haz; s.fondo('haz', 0.2 * haz, 1500); }
        },
        pausado: () => document.documentElement.dataset.movimiento === 'off',
      });
      mando.current = m;
      if (!m) { setListo('no'); return; }
      void m.lista.then((ok) => { if (ok && vivo) setListo('si'); });
    }).catch(() => { if (vivo) setListo('no'); });
    return () => { vivo = false; mando.current?.destruir(); mando.current = null; s.destruir(); };
  }, []);

  const guardarAvance = (a: Aviso, rompio: boolean) => {
    setNuevoRecord(a.puntos > avance.record && avance.record > 0);
    const nuevo = { record: Math.max(avance.record, a.puntos), lejos: Math.max(avance.lejos, a.galaxia + (rompio ? 1 : 0)), planetas: avance.planetas + (rompio && GALAXIAS[a.galaxia].jefe ? 1 : 0) };
    setAvance(nuevo);
    guardarEn(CLAVE, nuevo);
  };
  alAvisar.current = (a) => {
    if (a.fase !== antes.current) {
      antes.current = a.fase;
      if (a.fase === 'lograda' || a.fase === 'final') guardarAvance(a, true);
      if (a.fase === 'perdida') guardarAvance(a, false);
      if (a.fase === 'lograda' || a.fase === 'final') [523, 659, 784, 1047].forEach((f, i) => sonido.current?.tono({ f, en: i * 0.12, dura: 0.6, gana: 0.09, onda: 'triangle' }));
    }
    if (a.fase !== 'portada' || aviso) setAviso(a.fase === 'portada' ? null : a);
  };

  // --- Los datos que van saliendo mientras se juega: de a uno, y cada uno una sola vez -----------
  const llega = aviso?.fase === 'llega';             // el aviso del jefe usa el mismo lugar
  const decir = (texto: Texto) => {
    if (dato) { if (cola.current.length < 2) cola.current.push(texto); return; }
    setDato((d) => ({ texto, vez: (d?.vez ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!dato || pausa || llega) return;
    const reloj = setTimeout(() => {
      const otro = cola.current.shift();
      setDato(otro ? { texto: otro, vez: dato.vez + 1 } : null);
    }, 6800);
    return () => clearTimeout(reloj);
  }, [dato, pausa, llega]);
  const pausar = useCallback((si: boolean) => { setPausa(si); mando.current?.pausa(si); }, []);
  alContar.current = (s) => {
    if (antes.current === 'portada') return;
    if (s === 'golpe') { setGolpe((n) => n + 1); navigator.vibrate?.(35); return; }
    if (s === 'oculto') { pausar(true); return; }
    if (s === 'sin-energia') { if (!dato) decir({ es: T.es.sinEnergia, en: T.en.sinEnergia }); return; }
    if (vistos.current.has(s)) return;
    vistos.current.add(s);
    decir(DATOS[s]);
  };

  // --- El orden del juego ----------------------------------------------------------------------------
  const viajar = (n: number, desdeCero = false) => {
    cola.current = [];
    setDato(null);
    setPausa(false);
    if (aviso && DESDE[aviso.arma] > n) mando.current?.arma(0);
    sonido.current?.musica(GALAXIAS[n].nota);
    mando.current?.viajar(n, desdeCero);
  };
  const jugar = (n = 0) => {
    abrir();
    sonido.current?.despertar();
    vistos.current.clear();
    mando.current?.arma(0);
    viajar(n, true);
  };
  const vez = pedida?.vez;
  useEffect(() => { if (pedida && listo === 'si') jugar(pedida.n); /* solo cuando lo piden */ }, [vez]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (abierto) return;
    antes.current = 'portada';
    mando.current?.portada();
    sonido.current?.dormir();
    setAviso(null);
    setDato(null);
    setPausa(false);
  }, [abierto]);

  const fase = aviso?.fase;
  const n = aviso?.galaxia ?? 0;
  const G = GALAXIAS[n];
  const volando = !!fase && EN_VUELO.includes(fase);
  const hayArma = (i: number) => DESDE[i] <= n;
  const elegir = (i: number) => { if (hayArma(i)) mando.current?.arma(i); };
  /** Lo que hace el botón grande de cada ficha, también con Enter. */
  const seguir = () => {
    if (pausa) pausar(false);
    else if (fase === 'llegada') { antes.current = 'llegada'; mando.current?.empezar(); }
    else if (fase === 'lograda') viajar(n + 1);
    else if (fase === 'perdida') viajar(n);
    else if (fase === 'final') viajar(0, true);
  };

  const rueda = useRef(0);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (ev.key === 'Escape' || ev.code === 'KeyP') { if (pausa) pausar(false); else if (volando) pausar(true); else if (ev.key === 'Escape') cerrar(); return; }
      if (ev.key === 'Enter' && !(ev.target as Element).closest?.('button, a')) { seguir(); return; }
      const i = Number(ev.key) - 1;
      if (i >= 0 && i < ARMAS.length) elegir(i);
    };
    const girar = (ev: WheelEvent) => {
      const ahora = performance.now();
      if (!volando || pausa || ahora - rueda.current < 140) return;
      rueda.current = ahora;
      const hay = ARMAS.map((_, i) => i).filter(hayArma);
      elegir(hay[(hay.indexOf(aviso!.arma) + (ev.deltaY > 0 ? 1 : hay.length - 1)) % hay.length]);
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('wheel', girar, { passive: true });
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('wheel', girar); };
  });

  const nueva = ARMAS.findIndex((_, i) => DESDE[i] === n && n > 0);
  const lado = G.sitio[0] < 0 ? 'der' : 'izq';

  return (
    <div className="relative h-[calc(100svh-4rem)] min-h-[560px]">
      <section
        ref={marco}
        tabIndex={-1}
        data-sin-disparo
        aria-label={es ? 'Juego de la nave espacial' : 'Spaceship game'}
        onContextMenu={(ev) => { if (abierto) ev.preventDefault(); }}
        className={`${abierto ? 'fixed inset-0 z-[70]' : 'absolute inset-0'} select-none overflow-hidden outline-none bg-[#05070f] ${volando && !pausa ? 'cursor-none touch-none' : ''}`}
      >
        <div ref={contenedor} className="absolute inset-0" />
        {listo !== 'si' && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-300">
            {listo === 'no'
              ? (es ? 'Este equipo no tiene 3D disponible, así que el juego no puede abrirse aquí.' : 'This device has no 3D available, so the game cannot open here.')
              : (es ? 'Encendiendo los motores…' : 'Starting the engines…')}
          </p>
        )}

        {!abierto && (
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#05070f_2%,rgba(5,7,15,.6)_34%,transparent_66%)] md:bg-[linear-gradient(to_top,#05070f,transparent_16%),linear-gradient(to_right,rgba(5,7,15,.82),rgba(5,7,15,.35)_40%,transparent_62%)]">
            <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-12 sm:px-8 md:justify-center md:pb-0">
              <h1 className="max-w-xl font-display text-[clamp(3rem,7vw,5.4rem)] leading-[0.92] tracking-[-0.015em]">{es ? 'De galaxia en galaxia' : 'Galaxy to galaxy'}</h1>
              <p className="mt-4 max-w-md text-pretty text-[17px] leading-relaxed text-gray-200">
                {es
                  ? 'Cruza seis galaxias que existen, rompe asteroides con cinco armas y desarma cinco planetas copiados de mundos reales. La última tiene un agujero negro del que hay que salir.'
                  : 'Cross six galaxies that exist, break asteroids with five weapons and take apart five planets copied from real worlds. The last one has a black hole you have to get out of.'}
              </p>
              <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Boton onClick={() => jugar()} disabled={listo !== 'si'} className="px-7! py-3.5! text-base!"><Play size={18} fill="currentColor" /> {es ? 'Jugar' : 'Play'}</Boton>
                {avance.record > 0 && (
                  <p className="text-sm tabular-nums text-gray-300">
                    {es ? 'Tu récord' : 'Your best'}: <b className="font-semibold text-white">{cifra(avance.record, 0, lang)}</b> · {cifra(avance.planetas, 0, lang)} {avance.planetas === 1 ? (es ? 'planeta roto' : 'planet broken') : (es ? 'planetas rotos' : 'planets broken')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {abierto && aviso && (
          <>
            {golpe > 0 && volando && <span key={golpe} aria-hidden="true" className="golpe pointer-events-none absolute inset-0" />}

            <header className="pointer-events-none absolute inset-x-0 top-0 bg-[linear-gradient(to_bottom,rgba(5,7,15,.75),transparent)] px-2 pb-6 sm:px-4">
              <div className="flex h-14 items-center gap-1.5 sm:gap-3">
                <button type="button" onClick={cerrar} className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ArrowLeft size={17} /> {t.salir}</button>
                <p className="hidden min-w-0 truncate text-sm text-gray-300 sm:block">{fase === 'viaje' ? '' : G.nombre[lang]}</p>
                <p className="ml-auto text-right text-[17px] font-semibold tabular-nums">
                  {aviso.multiplica > 1 && <span className="mr-2 text-[15px] text-[#ffc46b]">×{aviso.multiplica}</span>}{cifra(aviso.puntos, 0, lang)} <span className="hidden text-[13px] font-normal text-gray-400 sm:inline">{t.puntos}</span>
                </p>
                <span className="pointer-events-auto flex items-center gap-1">
                  {volando && <button type="button" onClick={() => pausar(!pausa)} aria-label={pausa ? t.seguir : t.pausa} className="cursor-pointer rounded-full p-2 transition-colors hover:bg-white/10">{pausa ? <Play size={18} /> : <Pause size={18} />}</button>}
                  <button type="button" onClick={() => setSuena(sonido.current?.cambiar() ?? false)} aria-pressed={suena} aria-label={suena ? t.silencio : t.volumen} className="cursor-pointer rounded-full p-2 transition-colors hover:bg-white/10">{suena ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
                </span>
              </div>
              {volando && (
                <div className="mx-auto w-[min(34rem,92%)]">
                  {fase === 'campo' && <Barra nombre={t.campo} otro={G.jefe?.nombre} v={aviso.avance} color="#9fb8ff" fina />}
                  {fase === 'agujero' && <Barra nombre={t.impulso} v={aviso.avance} color="#7cc4ff" />}
                  {(fase === 'jefe' || fase === 'llega') && aviso.jefe && G.jefe && (
                    <>
                      <p className="mb-1.5 text-center text-[13px] text-gray-200"><b className="font-semibold text-white">{G.jefe.nombre}</b> · {G.jefe.apodo[lang]}</p>
                      <div className="grid grid-cols-2 gap-3">
                        <Barra nombre={t.corteza} v={aviso.jefe.corteza} color="#c3ccdd" />
                        <Barra nombre={t.nucleo} v={aviso.jefe.nucleo} color="#ff8b3d" />
                      </div>
                    </>
                  )}
                </div>
              )}
            </header>

            {volando && (
              <>
                {/* el dato de turno */}
                <div role="status" className="pointer-events-none absolute inset-x-3 top-[7.4rem] sm:inset-x-auto sm:left-5 sm:top-[8.5rem] sm:w-[19rem]">
                  {dato && !pausa && !llega && <p key={dato.vez} className={`entra rounded-xl px-4 py-3 text-[13.5px] leading-relaxed text-gray-100 ${VIDRIO} bg-[#090c17]/75!`}>{dato.texto[lang]}</p>}
                </div>
                {fase === 'llega' && G.jefe && (
                  <p className="entra pointer-events-none absolute inset-x-4 top-[8.2rem] mx-auto max-w-xl text-center text-[clamp(1.05rem,1.9vw,1.35rem)] font-semibold leading-snug [text-shadow:0_2px_18px_#05070f] max-sm:text-[1.05rem]">{G.jefe.aviso[lang]}</p>
                )}
                <footer className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-[linear-gradient(to_top,rgba(5,7,15,.8),transparent)] px-3 pb-[max(.8rem,env(safe-area-inset-bottom))] pt-8 md:flex-row md:items-end md:justify-between md:px-6 md:pb-5">
                  <div className="grid grid-cols-2 gap-3 md:w-60 md:grid-cols-1 md:gap-2">
                    <Barra nombre={t.escudo} v={aviso.escudo / 100} color={aviso.escudo < 30 ? '#ff6b5e' : '#4fd8ff'} numero />
                    <Barra nombre={t.energia} v={aviso.energia / 100} color="#ffd166" numero />
                  </div>
                  <Arsenal lang={lang} arma={aviso.arma} energia={aviso.energia} hay={hayArma} elegir={elegir} />
                  <p className="hidden w-60 justify-end gap-3 text-[13px] tabular-nums text-gray-300 md:flex">
                    {ELEMENTOS.map((e, i) => <span key={e.s}><b className="font-semibold" style={{ color: e.color }}>{e.s}</b> {aviso.elementos[i]}</span>)}
                  </p>
                </footer>
              </>
            )}

            {fase === 'llegada' && (
              <Ficha lado={lado}>
                <p className="text-[13px] text-gray-400">{es ? `Galaxia ${n + 1} de ${GALAXIAS.length}` : `Galaxy ${n + 1} of ${GALAXIAS.length}`}</p>
                <h2 className="mt-1 font-display text-[clamp(2.4rem,4.4vw,3.4rem)]! leading-[0.95]!">{G.nombre[lang]}{G.catalogo && G.catalogo !== G.nombre[lang] && <span className="ml-3 font-sans text-base font-normal text-gray-400">{G.catalogo}</span>}</h2>
                <ul className="mt-3 space-y-0.5 text-[14.5px] leading-relaxed text-gray-200">
                  <li>{G.clase[lang]}</li>
                  <li>{G.distancia[lang]}</li>
                  <li>{G.tamano[lang]}</li>
                  {G.estrellas && <li>{G.estrellas[lang]}</li>}
                </ul>
                <p className="mt-3 border-t border-white/10 pt-3 text-[14.5px] leading-relaxed text-gray-300">{G.dato[lang]}</p>
                {n === 0 && <Controles lang={lang} />}
                {nueva > 0 && (
                  <p className="mt-3 flex items-start gap-3 border-t border-white/10 pt-3 text-[14px] leading-relaxed text-gray-200">
                    <span className="mt-0.5 shrink-0" style={{ color: ARMAS[nueva].color }}><Glifo i={nueva} /></span>
                    <span><b className="font-semibold text-white">{es ? 'Arma nueva' : 'New weapon'}: {ARMAS[nueva][lang].toLowerCase()}.</b> {ARMAS[nueva].hace[lang]}</span>
                  </p>
                )}
                {!G.jefe && (
                  <p className="mt-3 border-t border-white/10 pt-3 text-[14.5px] leading-relaxed text-gray-200">
                    {es ? 'Contra un agujero negro no sirve disparar. Junta hidrógeno y helio para llenar el motor, esquiva los chorros y sal de ahí.' : 'Shooting is no use against a black hole. Collect hydrogen and helium to fill the engine, dodge the jets and get out of there.'}
                  </p>
                )}
                <Boton onClick={seguir} className="mt-5 w-full sm:w-auto">{es ? 'Empezar' : 'Start'}</Boton>
              </Ficha>
            )}

            {fase === 'lograda' && G.jefe && (
              <Ficha lado={lado}>
                <p className="text-[13px] text-gray-400">{G.nombre[lang]}</p>
                <h2 className="mt-1 font-display text-[clamp(2.2rem,4vw,3.1rem)]! leading-[0.98]!">{es ? 'Rompiste' : 'You broke'} {G.jefe.nombre}</h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-gray-300">{es ? 'El de verdad sigue entero.' : 'The real one is still in one piece.'} {G.jefe.dato[lang]}</p>
                <Cosecha lang={lang} aviso={aviso} record={nuevoRecord} />
                <Boton onClick={seguir} className="mt-5 w-full sm:w-auto">{es ? 'Siguiente' : 'Next'}: {GALAXIAS[n + 1].nombre[lang]}</Boton>
              </Ficha>
            )}

            {fase === 'perdida' && (
              <Ficha lado="centro" espera={1500}>
                <h2 className="font-display text-[clamp(2.2rem,4vw,3.1rem)]! leading-[0.98]!">{es ? 'La nave no aguantó' : 'The ship did not make it'}</h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-gray-300">
                  {fase === 'perdida' && !G.jefe
                    ? (es ? 'Los chorros avisan con una línea fina antes de pasar. Muévete en cuanto la veas y sigue los caminos de hidrógeno.' : 'The jets warn you with a thin line before they fire. Move as soon as you see it and follow the hydrogen trails.')
                    : (es ? 'El escudo se recupera solo si pasas cuatro segundos sin golpes. El hidrógeno y el helio lo ayudan un poco.' : 'The shield recovers by itself after four seconds without a hit. Hydrogen and helium help it a little.')}
                </p>
                <Cosecha lang={lang} aviso={aviso} record={nuevoRecord} />
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Boton onClick={seguir}><RotateCcw size={16} /> {es ? 'Repetir' : 'Retry'} {G.nombre[lang]}</Boton>
                  <Boton segundo onClick={cerrar}>{t.salir}</Boton>
                </div>
              </Ficha>
            )}

            {fase === 'final' && (
              <Ficha lado="izq">
                <h2 className="font-display text-[clamp(2.3rem,4.4vw,3.4rem)]! leading-[0.96]!">{es ? 'Saliste del agujero negro' : 'You escaped the black hole'}</h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-gray-300">
                  {es
                    ? 'Estás de vuelta en la Vía Láctea. M87 queda a 54 millones de años luz: cuando salió de allá la luz que hoy vemos, en la Tierra todavía no había personas.'
                    : 'You are back in the Milky Way. M87 is 54 million light-years away: when the light we see today left it, there were still no people on Earth.'}
                </p>
                <Cosecha lang={lang} aviso={aviso} record={nuevoRecord} />
                <p className="mt-3 border-t border-white/10 pt-3 text-[14.5px] leading-relaxed text-gray-300">
                  {es ? 'El hierro se hace en las estrellas. En la Tierra lo sacamos del mineral.' : 'Iron is made in stars. On Earth we get it out of ore.'}{' '}
                  <Enlace a={{ pagina: 'horno' }} className="cursor-pointer font-semibold text-brand hover:underline">{es ? 'Así se hace en un alto horno' : 'This is how a blast furnace does it'}</Enlace>
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Boton onClick={seguir}><RotateCcw size={16} /> {es ? 'Jugar otra vez' : 'Play again'}</Boton>
                  <Boton segundo onClick={cerrar}>{t.salir}</Boton>
                </div>
              </Ficha>
            )}

            {pausa && volando && (
              <div className="absolute inset-0 overflow-y-auto bg-[#05070f]/70 px-4 pb-8 pt-16 backdrop-blur-sm">
                <div className={`entra mx-auto max-w-3xl rounded-2xl p-5 sm:p-7 ${VIDRIO}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="mr-auto font-display text-[2.3rem]! leading-none!">{t.pausa}</h2>
                    <Boton onClick={() => pausar(false)}><Play size={15} fill="currentColor" /> {t.seguir}</Boton>
                    <Boton segundo onClick={() => viajar(n)}>{es ? 'Reiniciar la galaxia' : 'Restart the galaxy'}</Boton>
                  </div>
                  <ul className="mt-6 divide-y divide-white/10 border-t border-white/10">
                    {ARMAS.map((a, i) => (
                      <li key={a.es} className={`grid grid-cols-[1.9rem_1fr] gap-x-3 py-3.5 sm:grid-cols-[1.9rem_9.5rem_1fr] ${hayArma(i) ? '' : 'opacity-55'}`}>
                        <span style={{ color: a.color }}><Glifo i={i} /></span>
                        <p className="text-[15px] font-semibold">{a[lang]}<span className="block text-[12.5px] font-normal text-gray-400">{hayArma(i) ? (a.gasto ? `${es ? 'Gasta' : 'Uses'} ${a.gasto} ${i === 3 ? (es ? 'por segundo' : 'per second') : (es ? 'de energía' : 'energy')}` : (es ? 'No gasta energía' : 'Uses no energy')) : `${es ? 'Desde' : 'From'} ${GALAXIAS[DESDE[i]].nombre[lang]}`}</span></p>
                        <p className="col-start-2 mt-1 text-[14px] leading-relaxed text-gray-300 sm:col-start-3 sm:mt-0">{a.hace[lang]} <span className="text-gray-400">{a.real[lang]}</span></p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/** Una ficha encima de la escena. Tarda un momento en responder, para que un disparo de más no la cierre. */
function Ficha({ lado, espera = 650, children }: { lado: 'izq' | 'der' | 'centro'; espera?: number; children: ReactNode }) {
  const [sale, setSale] = useState(espera <= 650);
  const [responde, setResponde] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setSale(true), espera - 650);
    const b = setTimeout(() => setResponde(true), espera);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [espera]);
  if (!sale) return null;
  const sitio = { izq: 'md:left-[max(1.5rem,6vw)] md:right-auto', der: 'md:left-auto md:right-[max(1.5rem,6vw)]', centro: 'md:left-1/2 md:right-auto md:-translate-x-1/2' }[lado];
  return (
    <div className={`entra absolute inset-x-3 bottom-3 max-h-[calc(100%-4.5rem)] overflow-y-auto rounded-2xl p-5 sm:p-6 md:bottom-auto md:top-1/2 md:w-[27rem] md:-translate-y-1/2 ${sitio} ${VIDRIO} bg-[#090c17]/85! ${responde ? '' : 'pointer-events-none'}`}>
      {children}
    </div>
  );
}

function Barra({ nombre, otro, v, color, fina, numero }: { nombre: string; otro?: string; v: number; color: string; fina?: boolean; numero?: boolean }) {
  const p = Math.max(0, Math.min(100, v * 100));
  return (
    <div role="meter" aria-label={nombre} aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <p className="mb-1 flex justify-between text-[12px] text-gray-300"><span>{nombre}</span>{otro && <span className="text-gray-400">{otro}</span>}{numero && <span className="tabular-nums">{Math.round(p)}</span>}</p>
      <span className={`block overflow-hidden rounded-full bg-white/15 ${fina ? 'h-[3px]' : 'h-[6px]'}`}><span className="block h-full rounded-full transition-[width] duration-150" style={{ width: `${p}%`, background: color }} /></span>
    </div>
  );
}

function Arsenal({ lang, arma, energia, hay, elegir }: { lang: Idioma; arma: number; energia: number; hay: (i: number) => boolean; elegir: (i: number) => void }) {
  return (
    <div className="pointer-events-auto">
      <p className="mb-1.5 hidden text-center text-[13px] font-semibold md:block" style={{ color: ARMAS[arma].color }}>{ARMAS[arma][lang]}</p>
      <ul className="flex justify-center gap-2" role="radiogroup" aria-label={lang === 'es' ? 'Armas' : 'Weapons'}>
        {ARMAS.map((a, i) => {
          const alcanza = energia >= (i === 3 ? 2 : a.gasto);
          return (
            <li key={a.es}>
              <button
                type="button" role="radio" aria-checked={i === arma} disabled={!hay(i)} onClick={() => elegir(i)}
                aria-label={hay(i) ? a[lang] : `${a[lang]}, ${lang === 'es' ? 'desde' : 'from'} ${GALAXIAS[DESDE[i]].nombre[lang]}`}
                className={`relative grid h-[52px] w-[52px] cursor-pointer place-items-center rounded-xl border transition-[background-color,border-color,opacity] md:h-12 md:w-12 ${i === arma ? 'border-white bg-white/15' : 'border-white/15 bg-[#090c17]/70 hover:border-white/50'} ${hay(i) && !alcanza ? 'opacity-50' : ''}`}
                style={{ color: hay(i) ? a.color : '#6b7280' }}
              >
                {hay(i) ? <Glifo i={i} /> : <Lock size={16} />}
                <span aria-hidden="true" className="absolute right-1.5 top-0.5 hidden text-[10.5px] tabular-nums text-gray-400 md:block">{i + 1}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** El dibujo de cada arma. */
function Glifo({ i }: { i: number }) {
  const linea = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" {...linea}>
      {i === 0 && <><path d="M7 20V13M7 9V4M17 20v-7M17 9V4" /></>}
      {i === 1 && <><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" /><path d="M12 3.2a8.8 8.8 0 0 1 8.8 8.8M12 20.8A8.8 8.8 0 0 1 3.2 12" /></>}
      {i === 2 && <><path d="M12 2.8c2.6 2.4 3.6 5.2 3.6 8.4v4.6H8.4v-4.6c0-3.2 1-6 3.6-8.4Z" /><path d="M8.4 12.4 5 16v3l3.4-1.6M15.6 12.4 19 16v3l-3.4-1.6M12 19v2.2" /></>}
      {i === 3 && <><path d="M12 2.5v19" strokeWidth="3.6" /><path d="M6.6 6.5c2 3.6 2 7.4 0 11M17.4 6.5c-2 3.6-2 7.4 0 11" /></>}
      {i === 4 && <><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" /><path d="M12 5.2a6.8 6.8 0 1 1-6.8 6.8" /><path d="M12 1.8A10.2 10.2 0 0 1 22.2 12" /></>}
    </svg>
  );
}

function Controles({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const tecla = 'rounded border border-white/30 px-1.5 py-px text-[12px] font-semibold text-white';
  return (
    <div className="mt-3 border-t border-white/10 pt-3 text-[14px] leading-relaxed text-gray-200">
      <p className="hidden pointer-fine:block">
        {es
          ? <>Apunta con el ratón y mantén el clic para disparar. También puedes mover la nave con las flechas y disparar con <span className={tecla}>espacio</span>. Cambias de arma con <span className={tecla}>1</span> a <span className={tecla}>5</span> o la rueda, y <span className={tecla}>P</span> pausa.</>
          : <>Aim with the mouse and hold the button to shoot. You can also move the ship with the arrow keys and shoot with <span className={tecla}>space</span>. Switch weapons with <span className={tecla}>1</span> to <span className={tecla}>5</span> or the wheel, and <span className={tecla}>P</span> pauses.</>}
      </p>
      <p className="pointer-fine:hidden">
        {es ? 'Desliza el dedo por cualquier parte para mover la nave. Mientras la tocas, dispara sola. Abajo cambias de arma.' : 'Slide your finger anywhere to move the ship. It shoots by itself. Switch weapons at the bottom.'}
      </p>
    </div>
  );
}

/** Lo que se juntó hasta ahora. */
function Cosecha({ lang, aviso, record }: { lang: Idioma; aviso: Aviso; record: boolean }) {
  const es = lang === 'es';
  return (
    <div className="mt-4 border-t border-white/10 pt-3.5">
      <p className="text-[2rem] font-semibold leading-none tabular-nums">{cifra(aviso.puntos, 0, lang)} <span className="text-sm font-normal text-gray-400">{es ? 'puntos' : 'points'}{record && <span className="ml-2 font-semibold text-[#ffc46b]">{es ? 'tu récord' : 'your best'}</span>}</span></p>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] tabular-nums text-gray-300">
        {ELEMENTOS.map((e, i) => aviso.elementos[i] > 0 && <li key={e.s} className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: e.color }} />{e[lang]} {aviso.elementos[i]}</li>)}
      </ul>
    </div>
  );
}
