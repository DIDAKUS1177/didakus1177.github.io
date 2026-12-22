// El juego del alto horno: la escena 3D ocupa todo y los paneles van encima. Aquí está el
// orden de las cosas (escoger misión, armar la carga, soplar, colar, leer el informe).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Clock, FastForward, ListChecks, Play, Volume2, VolumeX } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { crearSonido, type Sonido } from '../sonido';
import { guardarEn, leerGuardado, useJuegoAbierto } from '../pantalla';
import { CARGAS, calcular, type MaterialId, type Receta, type Resultado, type Viento } from './balance';
import { relato } from './consejos';
import type { Aviso, Mando, ParteJuego, Ruido } from './escena';
import Informe, { ESCORIA } from './Informe';
import { FICHAS_MATERIAL, ORDEN } from './materiales';
import { LIBRE, MISIONES, estrellas, type Mision } from './misiones';
import PanelCarga, { TOPE } from './PanelCarga';
import { Boton, Estrellas, Metas, VIDRIO, num } from './piezas';

const CLAVE = 'juego-alto-horno';
type Avance = { estrellas: Record<string, number>; toneladas: number; coladas: number };
const NADA: Avance = { estrellas: {}, toneladas: 0, coladas: 0 };
type Paso = 'misiones' | 'preparar' | 'cargar' | 'lleno' | 'colar' | 'informe';
const TODAS = [...MISIONES, LIBRE];
/** Pasos que da la escena por su cuenta. */
const SIGUE: Partial<Record<Paso, Paso>> = { cargar: 'lleno', lleno: 'colar', colar: 'informe' };
/** Entre estos niveles del crisol se debe abrir la piquera (los mismos de escena.ts). */
const A_TIEMPO: [number, number] = [1.08, 1.4];

const ZONAS: { id: ParteJuego; es: string; en: string }[] = [
  { id: 'cuba', es: 'Cuba, 200 a 950 °C', en: 'Shaft, 200 to 950 °C' },
  { id: 'cohesiva', es: 'Zona cohesiva, 1100 a 1450 °C', en: 'Cohesive zone, 1100 to 1450 °C' },
  { id: 'toberas', es: 'Toberas, más de 2000 °C', en: 'Tuyeres, above 2000 °C' },
  { id: 'crisol', es: 'Crisol', en: 'Hearth' },
  { id: 'arrabio', es: 'Arrabio', en: 'Hot metal' },
  { id: 'escoria', es: 'Escoria', en: 'Slag' },
  { id: 'torpedo', es: 'Carro torpedo', en: 'Torpedo car' },
];

/** Cómo suena cada cosa que pasa en la escena. */
function sonar(s: Sonido, r: Ruido, fuerza = 1) {
  if (r === 'piedras') for (let i = 0; i < 9; i++) s.ruido({ en: i * 0.045 + Math.random() * 0.03, dura: 0.07, gana: 0.16 * fuerza * (0.5 + Math.random()), f: 900 + Math.random() * 1700, q: 2.5 });
  if (r === 'descarga') { s.ruido({ dura: 0.9, gana: 0.34 * fuerza, tipo: 'lowpass', f: 900, hasta: 260, sube: 0.08 }); for (let i = 0; i < 12; i++) s.ruido({ en: i * 0.05, dura: 0.08, gana: 0.12 * fuerza, f: 700 + Math.random() * 1500, q: 3 }); }
  if (r === 'skip') { s.tono({ f: 62, hasta: 96, dura: 1.6, gana: 0.07, onda: 'sawtooth' }); s.ruido({ dura: 1.5, gana: 0.05, tipo: 'bandpass', f: 420, hasta: 640, sube: 0.3 }); }
  if (r === 'campana') [212, 331, 547].forEach((f, i) => s.tono({ f, dura: 0.9 - i * 0.2, gana: 0.09 / (i + 1), onda: 'triangle' }));
  if (r === 'colada') { s.ruido({ dura: 9, gana: 0.42, tipo: 'bandpass', f: 520, hasta: 300, q: 0.6, sube: 0.4 }); s.ruido({ dura: 1.2, gana: 0.4, tipo: 'lowpass', f: 1600, hasta: 200, sube: 0.02 }); }
  if (r === 'alarma') [0, 0.28].forEach((en) => s.tono({ en, f: 880, dura: 0.18, gana: 0.1, onda: 'square' }));
}

export default function JuegoHorno({ lang, pedida, alPedir }: {
  lang: Idioma;
  /** Una misión escogida desde la página, abajo del juego. */
  pedida: { id: string; vez: number } | null;
  alPedir?: (a: Avance) => void;
}) {
  const es = lang === 'es';
  const marco = useRef<HTMLElement>(null);
  const { abierto, abrir, cerrar } = useJuegoAbierto(marco);
  const contenedor = useRef<HTMLDivElement>(null);
  const etiquetas = useRef<Partial<Record<ParteJuego, HTMLElement | null>>>({});
  const lineas = useRef<Partial<Record<ParteJuego, SVGLineElement | null>>>({});
  const mando = useRef<Mando | null>(null);
  const sonido = useRef<Sonido | null>(null);
  const [listo, setListo] = useState<'cargando' | 'si' | 'no'>('cargando');
  const [suena, setSuena] = useState(true);
  const [avance, setAvance] = useState<Avance>(NADA);

  const [paso, ponerPaso] = useState<Paso>('misiones');
  // la escena avisa muchas veces por segundo: esto dice en qué paso va sin esperar a que se pinte
  const enPaso = useRef<Paso>('misiones');
  const setPaso = (p: Paso) => { enPaso.current = p; ponerPaso(p); };
  const [mision, setMision] = useState<Mision>(MISIONES[0]);
  const [receta, setReceta] = useState<Receta>(MISIONES[0].receta);
  const [viento, setViento] = useState<Viento>(MISIONES[0].viento);
  const [r, setR] = useState<Resultado | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [aTiempo, setATiempo] = useState(false);
  const [intento, setIntento] = useState(1);
  const [prisa, setPrisa] = useState(false);
  const [leido, setLeido] = useState(false);          // en el celular, el encargo va antes que los controles

  // lo que oye la escena llega siempre con la versión al día
  const alAvisar = useRef<(a: Aviso) => void>(() => {});
  const alTocar = useRef<(m: MaterialId) => void>(() => {});

  useEffect(() => {
    setAvance(leerGuardado(CLAVE, NADA));
    const s = crearSonido();
    sonido.current = s;
    setSuena(s.suena());
    let vivo = true;
    import('./escena').then(({ crearJuegoHorno }) => {
      if (!vivo || !contenedor.current) return;
      const m = crearJuegoHorno({
        contenedor: contenedor.current,
        etiqueta: (p) => etiquetas.current[p] ?? null,
        linea: (p) => lineas.current[p] ?? null,
        avisar: (a) => alAvisar.current(a),
        tocar: (x) => alTocar.current(x),
        sonar: (x, f) => sonar(s, x, f),
        pausado: () => document.documentElement.dataset.movimiento === 'off',
      });
      mando.current = m;
      if (!m) { setListo('no'); return; }
      void m.lista.then((ok) => { if (ok && vivo) setListo('si'); });
    }).catch(() => { if (vivo) setListo('no'); });
    return () => { vivo = false; mando.current?.destruir(); mando.current = null; s.destruir(); };
  }, []);

  // --- Pasos -------------------------------------------------------------------------------
  const empezar = useCallback((m: Mision) => {
    setMision(m);
    setReceta(m.receta);
    setViento(m.viento);
    setIntento(1);
    setR(null);
    setLeido(false);
    setPaso('preparar');
    mando.current?.tolvas(ORDEN.filter((x) => m.libres.includes(x) || m.receta[x] > 0));
    mando.current?.fase('preparar');
  }, []);
  const verMisiones = () => { setPaso('misiones'); mando.current?.fase('portada'); };
  const jugar = (m?: Mision) => {
    abrir();
    sonido.current?.despertar();
    sonido.current?.fondo('horno', 0.16, 110);
    if (m) { empezar(m); return; }
    const falta = MISIONES.find((x) => !avance.estrellas[x.id]);
    if (avance.coladas === 0) empezar(MISIONES[0]);
    else if (falta) empezar(falta);
    else verMisiones();
  };
  const pedidaVez = pedida?.vez;
  useEffect(() => {
    const m = pedida && TODAS.find((x) => x.id === pedida.id);
    if (m) jugar(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidaVez]);

  useEffect(() => {
    if (abierto) return;
    mando.current?.fase('portada');
    mando.current?.margenes({ izq: 0, der: 0, arr: 0, aba: 0 });
    sonido.current?.dormir();
    setPrisa(false);
    mando.current?.prisa(1);
  }, [abierto]);

  const ponerMaterial = (m: MaterialId, kg: number) => {
    if (kg > receta[m]) mando.current?.verter(m, kg - receta[m]);
    setReceta((x) => ({ ...x, [m]: kg }));
  };
  alTocar.current = (m) => {
    if (paso !== 'preparar' || !mision.libres.includes(m)) return;
    ponerMaterial(m, Math.min(TOPE[m], receta[m] + (TOPE[m] <= 3000 ? 100 : 500)));
  };
  const cargar = () => {
    const x = calcular(receta, viento);
    if (!x) return;
    setR(x);
    setPaso('cargar');
    mando.current?.cargar(receta, x.estado);
  };
  const abrirPiquera = () => {
    if (paso !== 'lleno' || !aviso) return;
    setATiempo(aviso.nivel >= A_TIEMPO[0] && aviso.nivel <= A_TIEMPO[1]);
    mando.current?.abrir();
  };
  const terminar = () => {
    if (!r) return;
    const n = estrellas(mision, r, { receta, aTiempo });
    const nuevo: Avance = {
      estrellas: { ...avance.estrellas, [mision.id]: Math.max(avance.estrellas[mision.id] ?? 0, n) },
      toneladas: avance.toneladas + (r.estado === 'helado' ? 0 : (r.arrabio.kg * CARGAS) / 1000),
      coladas: avance.coladas + 1,
    };
    setAvance(nuevo);
    guardarEn(CLAVE, nuevo);
    alPedir?.(nuevo);
    const s = sonido.current;
    if (n > 0 || !mision.metas.length) [523, 659, 784, 1047].forEach((f, i) => s?.tono({ f, en: i * 0.11, dura: 0.5, gana: 0.1, onda: 'triangle' }));
    else [330, 262].forEach((f, i) => s?.tono({ f, en: i * 0.18, dura: 0.5, gana: 0.09, onda: 'triangle' }));
  };
  alAvisar.current = (a) => {
    setAviso(a);
    const sigue = SIGUE[enPaso.current];
    if (sigue && sigue === a.fase) {
      if (sigue === 'colar' && a.nivel > A_TIEMPO[1]) setATiempo(false);   // se desbordó solo
      setPaso(sigue);
      if (sigue === 'informe') terminar();
    }
    if (a.fase === 'lleno' || a.fase === 'colar') sonido.current?.fondo('horno', 0.22, 140);
    else sonido.current?.fondo('horno', a.fase === 'cargar' ? 0.2 : 0.14, 110);
  };
  const ajustar = () => { setIntento((i) => i + 1); setPaso('preparar'); mando.current?.fase('preparar'); };
  const siguiente = MISIONES[MISIONES.indexOf(mision) + 1] ?? (mision === LIBRE ? undefined : LIBRE);
  const darPrisa = () => { setPrisa((p) => { mando.current?.prisa(p ? 1 : 4); return !p; }); };

  // teclado: Escape sale, Enter hace lo que toca
  useEffect(() => {
    if (!abierto) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') cerrar();
      if ((ev.key === 'Enter' || ev.key === ' ') && paso === 'lleno' && !(ev.target as Element).closest?.('button')) { ev.preventDefault(); abrirPiquera(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  // la cámara centra la escena en lo que dejan libre los paneles
  useLayoutEffect(() => {
    const caja = marco.current;
    if (!abierto || !caja) return;
    const medir = () => {
      const f = caja.getBoundingClientRect();
      const m = { izq: 0, der: 0, arr: 0, aba: 0 };
      caja.querySelectorAll<HTMLElement>('[data-tapa]').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const lado = el.dataset.tapa;
        if (lado === 'arr') m.arr = Math.max(m.arr, b.bottom - f.top);
        // los que en el celular van abajo y en pantallas anchas a un lado
        else if (lado === 'aba' || b.width > f.width * 0.7) m.aba = Math.max(m.aba, f.bottom - b.top);
        else if (lado === 'der') m.der = Math.max(m.der, f.right - b.left);
        else m.izq = Math.max(m.izq, b.right - f.left);
      });
      mando.current?.margenes(m);
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(caja);
    caja.querySelectorAll('[data-tapa]').forEach((el) => ojo.observe(el));
    return () => ojo.disconnect();
  }, [abierto, paso, lang, listo, leido]);

  const total = Object.values(avance.estrellas).reduce((a: number, b: number) => a + b, 0);
  const texto = paso === 'cargar' && aviso ? relato(Math.max(1, aviso.viaje), receta) : null;
  const panel = `absolute inset-x-0 bottom-0 flex max-h-[60%] flex-col rounded-t-2xl ${VIDRIO} md:inset-x-auto md:right-4 md:top-[4.25rem] md:bottom-4 md:max-h-none md:w-[25rem] md:rounded-2xl`;

  return (
    <div className="relative h-[calc(100svh-4rem)] min-h-[560px]">
      <section
        ref={marco}
        tabIndex={-1}
        data-sin-disparo
        aria-label={es ? 'Juego del alto horno' : 'Blast furnace game'}
        className={`${abierto ? 'fixed inset-0 z-[70]' : 'absolute inset-0'} select-none overflow-hidden outline-none`}
        style={{ background: 'radial-gradient(60% 42% at 58% 84%, rgba(255,120,40,.17), transparent 72%), linear-gradient(to bottom, rgba(5,7,15,0) 0%, rgba(10,13,26,.7) 40%, #0b0d17 72%, #05070f 100%)', backgroundColor: abierto ? '#05070f' : undefined }}
      >
        <div ref={contenedor} className="absolute inset-0" />
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
          {ZONAS.map((z) => <line key={z.id} ref={(el) => { lineas.current[z.id] = el; }} stroke="rgba(255,226,190,0.6)" strokeWidth="1" style={{ opacity: 0 }} />)}
        </svg>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {ZONAS.map((z) => (
            <span key={z.id} ref={(el) => { etiquetas.current[z.id] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white sm:text-xs">{z[lang]}</span>
          ))}
          {ORDEN.map((m) => (
            <span key={m} ref={(el) => { etiquetas.current[m] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-md bg-slate-950/70 px-1 py-0.5 text-center text-[9.5px] font-semibold leading-tight text-white sm:rounded-lg sm:px-2 sm:py-1 sm:text-[11.5px]">
              {(FICHAS_MATERIAL[m].corto ?? FICHAS_MATERIAL[m])[lang]}
              <span className="hidden font-normal tabular-nums text-gray-300 sm:block">{num(receta[m])} kg</span>
            </span>
          ))}
        </div>
        {listo !== 'si' && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-300">
            {listo === 'no'
              ? (es ? 'Este equipo no tiene 3D disponible, así que el juego no puede abrirse aquí.' : 'This device has no 3D available, so the game cannot open here.')
              : (es ? 'Encendiendo el horno…' : 'Lighting the furnace…')}
          </p>
        )}

        {!abierto && (
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(5,7,15,.92),rgba(5,7,15,.35)_45%,transparent_70%)] md:bg-[linear-gradient(to_right,rgba(5,7,15,.86),rgba(5,7,15,.45)_38%,transparent_62%)]">
            <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-12 sm:px-8 md:justify-center md:pb-0">
              <h1 className="max-w-xl font-display text-[clamp(3rem,7vw,5.4rem)] leading-[0.92] tracking-[-0.015em]">{es ? 'Alto horno' : 'Blast furnace'}</h1>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-gray-200">
                {es
                  ? 'Pesa el mineral, el sínter, el coque y la caliza, súbelos en los skips y abre la piquera. Al final ves cuánto arrabio y cuánta escoria salieron, y de qué están hechos.'
                  : 'Weigh the ore, sinter, coke and limestone, send them up in the skips and open the taphole. At the end you see how much hot metal and slag came out, and what they are made of.'}
              </p>
              <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3">
                <Boton onClick={() => jugar()} disabled={listo !== 'si'} className="px-7! py-3.5! text-base!"><Play size={18} fill="currentColor" /> {avance.coladas ? (es ? 'Seguir jugando' : 'Keep playing') : (es ? 'Jugar' : 'Play')}</Boton>
                {avance.coladas > 0 && (
                  <p className="flex items-center gap-2 text-sm text-gray-300"><Estrellas n={1} de={1} /> {total} {es ? 'de' : 'of'} {MISIONES.length * 3} · {num(avance.toneladas, 0, lang)} t {es ? 'de arrabio' : 'of hot metal'}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {abierto && (
          <>
            <header data-tapa="arr" className="absolute inset-x-0 top-0 flex h-14 items-center gap-1.5 bg-[linear-gradient(to_bottom,rgba(5,7,15,.85),transparent)] px-2 sm:gap-3 sm:px-4">
              <button type="button" onClick={cerrar} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ArrowLeft size={17} /> {es ? 'Salir' : 'Exit'}</button>
              <p className="min-w-0 truncate text-sm text-gray-300">{paso === 'misiones' ? (es ? 'Misiones' : 'Missions') : mision.titulo[lang]}</p>
              <span className="ml-auto flex items-center gap-1">
                <button type="button" onClick={verMisiones} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ListChecks size={17} /> <span className="hidden sm:inline">{es ? 'Misiones' : 'Missions'}</span></button>
                <button type="button" onClick={() => setSuena(sonido.current?.cambiar() ?? false)} aria-pressed={suena} aria-label={suena ? (es ? 'Quitar el sonido' : 'Mute') : (es ? 'Poner el sonido' : 'Unmute')} className="rounded-full p-2 transition-colors hover:bg-white/10">{suena ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
              </span>
            </header>

            {paso === 'misiones' && <ListaMisiones lang={lang} avance={avance} onEscoger={empezar} />}

            {paso === 'preparar' && (
              <>
                <aside data-tapa="izq" className={`absolute left-4 top-[4.25rem] hidden w-[17.5rem] rounded-2xl p-5 lg:block ${VIDRIO}`}>
                  <h2 className="font-display text-[1.7rem]! leading-[1.05]!">{mision.titulo[lang]}</h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-gray-300">{mision.encargo[lang]}</p>
                  {mision.metas.length > 0 && <div className="mt-4 border-t border-white/10 pt-3.5"><Metas metas={mision.metas} lang={lang} r={r ?? undefined} colada={r ? { receta, aTiempo } : undefined} /></div>}
                  <p className="mt-4 border-t border-white/10 pt-3.5 text-[13px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                </aside>
                {!leido && (
                  <div data-tapa="aba" className={`absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto rounded-t-2xl px-5 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-5 lg:hidden ${VIDRIO}`}>
                    <h2 className="font-display text-[2rem]! leading-[1.05]!">{mision.titulo[lang]}</h2>
                    <p className="mt-2 text-[15px] leading-relaxed text-gray-200">{mision.encargo[lang]}</p>
                    {mision.metas.length > 0 && <div className="mt-4 border-t border-white/10 pt-3.5"><Metas metas={mision.metas} lang={lang} /></div>}
                    <p className="mt-4 border-t border-white/10 pt-3.5 text-[13.5px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                    <Boton onClick={() => setLeido(true)} className="mt-5 w-full">{es ? 'Armar la carga' : 'Build the charge'}</Boton>
                  </div>
                )}
                <div data-tapa="der" className={leido ? panel : panel.replace('flex ', 'hidden lg:flex ')}>
                  <details className="border-b border-white/10 px-4 py-2.5 lg:hidden [&[open]_svg]:rotate-90">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold"><Play size={11} fill="currentColor" className="transition-transform" /> {es ? 'Qué hay que lograr' : 'What to achieve'}</summary>
                    <p className="mt-2 text-[13px] leading-relaxed text-gray-300">{mision.encargo[lang]}</p>
                    <div className="mt-2.5"><Metas metas={mision.metas} lang={lang} /></div>
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                  </details>
                  <PanelCarga
                    lang={lang} mision={mision} receta={receta} viento={viento}
                    onMaterial={ponerMaterial} onViento={setViento}
                    onReponer={() => { setReceta(mision.receta); setViento(mision.viento); }} onCargar={cargar}
                  />
                </div>
              </>
            )}

            {paso === 'cargar' && aviso && texto && (
              <div data-tapa="aba" className={`absolute inset-x-3 bottom-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-[min(46rem,94vw)] sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`}>
                <div className="flex items-center gap-3 whitespace-nowrap text-[12.5px] tabular-nums text-gray-300 sm:gap-4">
                  <span>Skip {Math.min(aviso.viajes, Math.max(1, aviso.viaje))} {es ? 'de' : 'of'} {aviso.viajes}{aviso.sube && <span className="text-gray-400"> · {aviso.sube === 'coque' ? (es ? 'coque' : 'coke') : <>{es ? 'mineral' : 'ore'}<span className="hidden sm:inline">{es ? ' y fundentes' : ' and fluxes'}</span></>}</span>}</span>
                  <span className="ml-auto inline-flex items-center gap-1.5" title={es ? 'Tiempo real que tardaría' : 'Real time it would take'}><Clock size={13} /> {Math.floor(aviso.horas)} h {String(Math.floor((aviso.horas % 1) * 60)).padStart(2, '0')} min</span>
                  <button type="button" onClick={darPrisa} aria-pressed={prisa} className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 font-semibold text-white transition-colors hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-gray-900"><FastForward size={13} /> {es ? 'Más rápido' : 'Faster'}</button>
                </div>
                <span className="mt-3 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#ff9d45] transition-[width] duration-200" style={{ width: `${(100 * aviso.horas) / 7}%` }} /></span>
                <p key={texto.es} className="entra mt-3 text-[15px] leading-relaxed">{texto[lang]}</p>
                {texto.formula && <p className="entra mt-1.5 font-mono text-[13px] text-[#ffc98f]">{texto.formula}</p>}
              </div>
            )}

            {paso === 'lleno' && aviso && (
              <div data-tapa="aba" className={`absolute inset-x-3 bottom-3 flex items-center gap-5 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-[min(38rem,94vw)] sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`}>
                <Nivel nivel={aviso.nivel} lang={lang} />
                <div>
                  <p className="text-[15px] leading-relaxed">
                    {aviso.nivel < A_TIEMPO[0]
                      ? (es ? 'El crisol se está llenando. Espera a que el nivel entre en la franja verde.' : 'The hearth is filling. Wait until the level reaches the green band.')
                      : aviso.nivel <= A_TIEMPO[1]
                        ? (es ? 'Está lleno. Ábrelo antes de que la escoria llegue a las toberas.' : 'It is full. Open it before the slag reaches the tuyeres.')
                        : (es ? '¡La escoria está por tapar las toberas!' : 'The slag is about to block the tuyeres!')}
                  </p>
                  <Boton onClick={abrirPiquera} className={`mt-3 ${aviso.nivel >= A_TIEMPO[0] ? 'ilu-pulso-boton' : ''}`}>{es ? 'Abrir la piquera' : 'Open the taphole'}</Boton>
                </div>
              </div>
            )}

            {paso === 'colar' && r && <Analisis lang={lang} r={r} />}

            {paso === 'informe' && r && (
              <div data-tapa="der" className={panel.replace('max-h-[60%]', 'max-h-[72%]').replace('md:w-[25rem]', 'md:w-[27rem]')}>
                <Informe
                  lang={lang} mision={mision} r={r} receta={receta} viento={viento} colada={{ receta, aTiempo }} intento={intento}
                  hayOtra={!!siguiente} onAjustar={ajustar} onSeguir={() => siguiente && empezar(siguiente)}
                />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function ListaMisiones({ lang, avance, onEscoger }: { lang: Idioma; avance: Avance; onEscoger: (m: Mision) => void }) {
  return (
    <div className="absolute inset-x-0 bottom-0 top-14 overflow-y-auto px-4 pb-8 pt-2 sm:px-8">
      <ol className="mx-auto grid max-w-5xl gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {TODAS.map((m, i) => (
          <li key={m.id}>
            <button type="button" onClick={() => onEscoger(m)} className={`flex h-full w-full flex-col rounded-2xl p-4 text-left transition-colors hover:border-white/40 ${VIDRIO}`}>
              <span className="flex items-center justify-between text-[12.5px] text-gray-400">{m === LIBRE ? '∞' : i + 1}{m !== LIBRE && <Estrellas n={avance.estrellas[m.id] ?? 0} />}</span>
              <span className="mt-1.5 font-display text-2xl leading-[1.05]">{m.titulo[lang]}</span>
              <span className="mt-2 text-[13px] leading-relaxed text-gray-300">{m.encargo[lang]}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** El nivel del crisol, con la franja en la que se debe abrir. */
function Nivel({ nivel, lang }: { nivel: number; lang: Idioma }) {
  const y = (v: number) => `${Math.min(100, (v / 1.62) * 100)}%`;
  return (
    <span role="img" aria-label={`${lang === 'es' ? 'Nivel del crisol' : 'Hearth level'} ${Math.round(nivel * 100)}${porciento(lang)}`} className="relative h-28 w-9 shrink-0 overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/20">
      <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,#ff7a1c,#ffd277)]" style={{ height: y(nivel) }} />
      <span className="absolute inset-x-0 border-y-2 border-[#4be3ad] bg-[#4be3ad]/25" style={{ bottom: y(A_TIEMPO[0]), height: `calc(${y(A_TIEMPO[1])} - ${y(A_TIEMPO[0])})` }} />
    </span>
  );
}

/** Mientras cuela, los resultados del laboratorio van llegando de a uno. */
function Analisis({ lang, r }: { lang: Idioma; r: Resultado }) {
  const es = lang === 'es';
  if (r.estado === 'helado') return (
    <p data-tapa="aba" className={`absolute inset-x-3 bottom-3 rounded-2xl p-4 text-[15px] leading-relaxed sm:inset-x-auto sm:left-1/2 sm:w-[min(38rem,94vw)] sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`}>
      {es ? 'La piquera está abierta y no sale nada. El crisol se heló: al horno le faltó coque para mantener el calor.' : 'The taphole is open and nothing comes out. The hearth froze: the furnace did not have enough coke to stay hot.'}
    </p>
  );
  const metal = (['Fe', 'C', 'Si', 'Mn', 'P', 'S'] as const).map((e) => [e, num(r.arrabio.pct[e], e === 'P' || e === 'S' ? 3 : 2)] as const);
  const caja = (titulo: string, datos: readonly (readonly [string, string])[], desde: number) => (
    <div>
      <p className="text-[12.5px] text-gray-400">{titulo}</p>
      <dl className="mt-1.5 flex justify-between gap-1">
        {datos.map(([e, v], i) => (
          <div key={e} className="entra text-center tabular-nums" style={{ animationDelay: `${desde + i * 0.42}s`, animationFillMode: 'both' }}>
            <dt className="text-[12px] text-gray-400">{e}</dt>
            <dd className="text-[14px] font-semibold sm:text-[15px]">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
  return (
    <div data-tapa="aba" className={`absolute inset-x-3 bottom-3 grid gap-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-[min(50rem,94vw)] sm:-translate-x-1/2 sm:grid-cols-2 sm:gap-10 sm:p-5 ${VIDRIO}`}>
      {caja(es ? 'Muestra del arrabio, %' : 'Hot metal sample, %', metal, 0.8)}
      {caja(es ? 'Muestra de la escoria, %' : 'Slag sample, %', ESCORIA.map((x) => [x.f, num(r.escoria.pct[x.e], 1)] as const), 4)}
    </div>
  );
}
