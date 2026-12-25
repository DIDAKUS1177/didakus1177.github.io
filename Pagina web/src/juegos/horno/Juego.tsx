// El juego del alto horno: la escena 3D ocupa todo y los paneles van encima. Aquí está el
// orden de las cosas (escoger misión, armar la carga, subirla, perforar, colar, tapar, leer el informe).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ChartColumn, Clock, FastForward, ListChecks, Play, Pointer, Volume2, VolumeX } from 'lucide-react';
import type { Idioma } from '../../rutas';
import { crearSonido, type Sonido } from '../sonido';
import { guardarEn, leerGuardado, useJuegoAbierto } from '../pantalla';
import { CARGAS, calcular, type MaterialId, type Receta, type Resultado, type Viento } from './balance';
import { camino, relato } from './consejos';
import { energia } from './energia';
import type { Aviso, Etapa, Mando, ParteJuego, Ruido, Toque } from './escena';
import Informe from './Informe';
import { DE_MUESTRA, FICHAS_MATERIAL, ORDEN } from './materiales';
import { LIBRE, MISIONES, premio, type Colada, type Mision } from './misiones';
import PanelCarga from './PanelCarga';
import PanelPiquera from './PanelPiquera';
import { Boton, Estrellas, Metas, VIDRIO, num } from './piezas';
import { FichaTolva, Histograma, tramo } from './FichaTolva';
import { mediaDe, mezclar, TAMANOS } from './tamanos';
import type { Malla } from './tamices';
import { DURA_COLADA, LISTA, SOPLA, alAbrir, alTapar, perdidaPor } from './tiempos';

const CLAVE = 'juego-alto-horno';
type Avance = { estrellas: Record<string, number>; toneladas: number; coladas: number };
const NADA: Avance = { estrellas: {}, toneladas: 0, coladas: 0 };
type Paso = 'misiones' | 'preparar' | 'subir' | 'cargar' | 'lleno' | 'perforar' | 'colar' | 'tapar' | 'informe';
const TODAS = [...MISIONES, LIBRE];
/** Pasos que da la escena por su cuenta. Un crisol helado pasa de colar al informe, sin tapar nada. */
const SIGUE: Partial<Record<Paso, Paso[]>> = {
  subir: ['preparar'], cargar: ['lleno'], lleno: ['perforar'], perforar: ['colar'], colar: ['tapar', 'informe'], tapar: ['informe'],
};
const SIN_COLAR: Omit<Colada, 'receta'> = { abierta: 'bien', tapada: 'bien', salio: 1, toberas: 0, quemada: false, sola: false };
const TAMICES: Malla[] = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];

const ZONAS: { id: ParteJuego; es: string; en: string }[] = [
  { id: 'cuba', es: 'Cuba, 200 a 950 °C', en: 'Shaft, 200 to 950 °C' },
  { id: 'cohesiva', es: 'Zona cohesiva, 1100 a 1450 °C', en: 'Cohesive zone, 1100 to 1450 °C' },
  { id: 'toberas', es: 'Toberas, más de 2000 °C', en: 'Tuyeres, above 2000 °C' },
  { id: 'crisol', es: 'Crisol', en: 'Hearth' },
  { id: 'arrabio', es: 'Arrabio', en: 'Hot metal' },
  { id: 'escoria', es: 'Escoria', en: 'Slag' },
  { id: 'quemada', es: 'Tobera quemada', en: 'Burned tuyere' },
  { id: 'basculante', es: 'Canal basculante', en: 'Tilting runner' },
  { id: 'perforadora', es: 'Perforadora', en: 'Taphole drill' },
  { id: 'taponadora', es: 'Taponadora', en: 'Mud gun' },
];

/** Las dos básculas, con los kilos que van marcando. */
const BASCULAS = [
  { id: 'carro', es: 'Carro báscula', en: 'Scale car' },
  { id: 'pesadora', es: 'Tolva pesadora', en: 'Weigh hopper' },
] as const;
/** Las dos cucharas, con las toneladas que van recibiendo. */
const CUCHARAS = [
  { id: 'cuchara1', es: 'Cuchara 1', en: 'Ladle 1' },
  { id: 'cuchara2', es: 'Cuchara 2', en: 'Ladle 2' },
] as const;
const ETAPAS: Etapa[] = ['pesa', 'lleva', 'vierte', 'sube', 'campanas', 'cae'];

/** Cómo suena cada cosa que pasa en la escena. */
function sonar(s: Sonido, r: Ruido, fuerza = 1) {
  if (r === 'piedras') for (let i = 0; i < 9; i++) s.ruido({ en: i * 0.045 + Math.random() * 0.03, dura: 0.07, gana: 0.16 * fuerza * (0.5 + Math.random()), f: 900 + Math.random() * 1700, q: 2.5 });
  if (r === 'descarga') { s.ruido({ dura: 0.9, gana: 0.34 * fuerza, tipo: 'lowpass', f: 900, hasta: 260, sube: 0.08 }); for (let i = 0; i < 12; i++) s.ruido({ en: i * 0.05, dura: 0.08, gana: 0.12 * fuerza, f: 700 + Math.random() * 1500, q: 3 }); }
  if (r === 'skip') { s.tono({ f: 62, hasta: 96, dura: 1.6, gana: 0.07, onda: 'sawtooth' }); s.ruido({ dura: 1.5, gana: 0.05, tipo: 'bandpass', f: 420, hasta: 640, sube: 0.3 }); }
  if (r === 'campana') [212, 331, 547].forEach((f, i) => s.tono({ f, dura: 0.9 - i * 0.2, gana: 0.09 / (i + 1), onda: 'triangle' }));
  if (r === 'carro') { s.ruido({ dura: 0.9 * fuerza, gana: 0.16, tipo: 'lowpass', f: 260, hasta: 420, sube: 0.15 }); s.tono({ f: 74, hasta: 118, dura: 0.8 * fuerza, gana: 0.05, onda: 'sawtooth' }); }
  if (r === 'gira') { s.tono({ f: 88, hasta: 150, dura: 1.15, gana: 0.06, onda: 'sawtooth' }); s.ruido({ dura: 1.1, gana: 0.08, tipo: 'bandpass', f: 700, hasta: 980, q: 3, sube: 0.2 }); }
  if (r === 'perfora') for (let i = 0; i < 54; i++) { s.ruido({ en: i * 0.05, dura: 0.05, gana: 0.2 + i * 0.002, tipo: 'bandpass', f: 1500 + (i % 3) * 420, q: 2.2, sube: 0.004 }); if (i % 2 === 0) s.tono({ en: i * 0.05, f: 132 + i * 0.8, dura: 0.07, gana: 0.07, onda: 'square' }); }
  if (r === 'colada') { s.ruido({ dura: 1.3, gana: 0.5, tipo: 'lowpass', f: 1800, hasta: 200, sube: 0.02 }); s.tono({ f: 58, hasta: 34, dura: 0.8, gana: 0.16 }); }
  if (r === 'sopla') s.ruido({ dura: 2.4, gana: 0.3, tipo: 'highpass', f: 1500, hasta: 2600, q: 0.7, sube: 0.5 });
  if (r === 'tapa') { s.tono({ f: 70, hasta: 40, dura: 0.35, gana: 0.22 }); s.ruido({ dura: 0.3, gana: 0.35, tipo: 'lowpass', f: 700, hasta: 160, sube: 0.01 }); s.tono({ en: 0.2, f: 96, hasta: 62, dura: 1.6, gana: 0.07, onda: 'sawtooth' }); }
  if (r === 'tobera') { s.tono({ f: 190, hasta: 58, dura: 0.42, gana: 0.13 }); s.ruido({ dura: 0.55, gana: 0.2, tipo: 'lowpass', f: 1100, hasta: 140, sube: 0.01 }); }
  if (r === 'revienta') { s.ruido({ dura: 1.1, gana: 0.5, tipo: 'lowpass', f: 2600, hasta: 240, sube: 0.01 }); s.tono({ f: 92, hasta: 30, dura: 0.9, gana: 0.2 }); s.ruido({ en: 0.25, dura: 2.4, gana: 0.2, tipo: 'highpass', f: 2300, hasta: 3600, q: 0.7, sube: 0.4 }); }
  if (r === 'bascula') { s.tono({ f: 82, hasta: 126, dura: 1, gana: 0.06, onda: 'sawtooth' }); s.ruido({ en: 0.95, dura: 0.25, gana: 0.2, tipo: 'lowpass', f: 520, hasta: 150, sube: 0.01 }); }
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
  const [colada, setColada] = useState(SIN_COLAR);
  const [elegida, setElegida] = useState<MaterialId | null>(null);   // la tolva que se mira de cerca
  const [sobre, setSobre] = useState<number | null>(null);           // el tamiz señalado en su tabla
  const [porTamano, setPorTamano] = useState(false);                 // ver los tamaños de lo que sube
  const [vioTolva, setVioTolva] = useState(false);                   // ya sabe que las tolvas se tocan
  const [intento, setIntento] = useState(1);
  const [prisa, setPrisa] = useState(false);
  const [leido, setLeido] = useState(false);          // en el celular, el encargo va antes que los controles

  // lo que oye la escena llega siempre con la versión al día
  const alAvisar = useRef<(a: Aviso) => void>(() => {});
  const alTocar = useRef<(q: Toque) => void>(() => {});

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
    setElegida(null);
    setPaso('preparar');
    mando.current?.tolvas(ORDEN.filter((x) => m.libres.includes(x) || m.receta[x] > 0));
    mando.current?.fase('preparar');
  }, []);
  const verMisiones = () => { setElegida(null); setPaso('misiones'); mando.current?.fase('portada'); sonido.current?.fondo('colada', 0); };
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
    if (!m) return;
    // sin la escena no hay a quién mandarle nada: se sube a ver cómo carga y la misión empieza cuando llega
    if (listo === 'si') jugar(m); else window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidaVez, listo]);

  useEffect(() => {
    if (abierto) return;
    mando.current?.fase('portada');
    mando.current?.margenes({ izq: 0, der: 0, arr: 0, aba: 0 });
    sonido.current?.dormir();
    setPrisa(false);
    setElegida(null);
    mando.current?.prisa(1);
  }, [abierto]);

  const ponerMaterial = (m: MaterialId, kg: number) => {
    mando.current?.pesar(m, kg);
    setReceta((x) => ({ ...x, [m]: kg }));
  };
  const elegir = (m: MaterialId | null) => { setElegida(m); setSobre(null); if (m) setVioTolva(true); mando.current?.elegir(m); };
  alTocar.current = (q) => {
    if (q === 'perforadora') perforar();
    else if (q === 'taponadora') tapar();
    else if (typeof q === 'object') { if (paso === 'preparar' && (leido || window.innerWidth >= 1024)) elegir(q.tolva === elegida ? null : q.tolva); }
    else if (paso === 'cargar') setPorTamano((x) => !x);
  };
  const subir = () => {
    if (!elegida) return;
    setPaso('subir');
    mando.current?.subir(elegida, receta[elegida]);
  };
  /** El patio como al principio, con las básculas vacías y la misma tolva abierta. */
  const reposar = () => { mando.current?.fase('preparar'); mando.current?.elegir(elegida); };
  const volver = () => { setPaso('preparar'); reposar(); };
  const cargar = () => {
    const x = calcular(receta, viento);
    if (!x) return;
    setR(x);
    setElegida(null);
    setColada(SIN_COLAR);
    setPaso('cargar');
    mando.current?.cargar(receta, x.estado);
  };
  const perforar = () => { if (paso === 'lleno') mando.current?.perforar(); };
  const tapar = () => { if (paso === 'colar' && (aviso?.corre ?? 0) >= LISTA) mando.current?.tapar(); };
  /** La escoria tapó toberas: el horno pierde ese calor y todo se vuelve a calcular. */
  const perder = (toberas: number) => {
    const x = toberas ? calcular(receta, viento, undefined, perdidaPor(toberas)) : null;
    if (!x) return;
    setR(x);
    mando.current?.enfriar(x.estado);
  };
  const terminar = (salio: number) => {
    if (!r) return;
    // si alcanzó a salir todo mientras llegaba la taponadora, no se tapó antes de tiempo
    const final = { ...colada, salio, tapada: colada.tapada === 'antes' && salio >= 1 ? 'bien' as const : colada.tapada };
    setColada(final);
    const { n } = premio(mision, r, { receta, ...final }, viento);
    const nuevo: Avance = {
      estrellas: { ...avance.estrellas, [mision.id]: Math.max(avance.estrellas[mision.id] ?? 0, n) },
      toneladas: avance.toneladas + (r.estado === 'helado' ? 0 : (r.arrabio.kg * CARGAS * salio) / 1000),
      coladas: avance.coladas + 1,
    };
    setAvance(nuevo);
    guardarEn(CLAVE, nuevo);
    alPedir?.(nuevo);
    const s = sonido.current;
    if (n > 0 || (!mision.metas.length && r.estado !== 'helado')) [523, 659, 784, 1047].forEach((f, i) => s?.tono({ f, en: i * 0.11, dura: 0.5, gana: 0.1, onda: 'triangle' }));
    else [330, 262].forEach((f, i) => s?.tono({ f, en: i * 0.18, dura: 0.5, gana: 0.09, onda: 'triangle' }));
  };
  alAvisar.current = (a) => {
    setAviso(a);
    if (a.fase !== 'portada' && a.fase !== enPaso.current && SIGUE[enPaso.current]?.includes(a.fase)) {
      if (a.fase === 'perforar') { setColada((c) => ({ ...c, abierta: alAbrir(a.nivel), toberas: a.toberas, quemada: a.quemada })); perder(a.toberas); }
      if (a.fase === 'tapar') setColada((c) => ({ ...c, tapada: alTapar(a.nivel, a.corre), sola: a.corre >= DURA_COLADA + SOPLA }));
      if (a.fase === 'lleno') { setPrisa(false); mando.current?.prisa(1); }
      setPaso(a.fase);
      if (a.fase === 'informe') terminar(r?.estado === 'helado' ? 0 : a.salio);   // de un crisol helado no sale nada
    }
    const s = sonido.current;
    const cuela = a.fase === 'colar' && a.corre >= 0 && r?.estado !== 'helado';
    s?.fondo('colada', cuela ? 0.3 + 0.3 * a.sopla : 0, 520 + 1500 * a.sopla);
    s?.fondo('horno', cuela || a.fase === 'lleno' ? 0.22 : a.fase === 'cargar' ? 0.2 : 0.14, cuela || a.fase === 'lleno' ? 140 : 110);
  };
  const ajustar = () => { setIntento((i) => i + 1); setPaso('preparar'); mando.current?.fase('preparar'); };
  const siguiente = MISIONES[MISIONES.indexOf(mision) + 1] ?? (mision === LIBRE ? undefined : LIBRE);
  const darPrisa = () => { setPrisa((p) => { mando.current?.prisa(p ? 1 : 4); return !p; }); };

  // teclado: Escape sale, Enter hace lo que toca
  useEffect(() => {
    if (!abierto) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { if (elegida && paso === 'preparar') elegir(null); else if (paso === 'subir') volver(); else cerrar(); }
      if ((ev.key === 'Enter' || ev.key === ' ') && !(ev.target as Element).closest?.('button, a, input, summary')) {
        if (paso === 'lleno') { ev.preventDefault(); perforar(); }
        if (paso === 'colar') { ev.preventDefault(); tapar(); }
      }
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
  }, [abierto, paso, lang, listo, leido, elegida, porTamano]);

  const total = MISIONES.reduce((a: number, m) => a + (avance.estrellas[m.id] ?? 0), 0);
  // la segunda cuchara lleva lo que falta para el total, y así las dos suman lo que dice el informe
  const lleno = ((r?.arrabio.kg ?? 0) * CARGAS) / 2000;
  const [una, dos] = aviso?.cucharas ?? [0, 0];
  const enCuchara = [una * lleno, Math.round(10 * (una + dos) * lleno) / 10 - Math.round(10 * una * lleno) / 10];
  const texto = paso === 'cargar' && aviso && r ? relato(aviso.viaje, receta, energia(r, receta, viento).indirecta, r.reducibilidad) : null;
  /** Lo que lleva el skip que sube, material por material. */
  const enSkip = !aviso || aviso.sube === 'nada' ? null : aviso.sube === 'mena' ? { ...receta, coque: 0 } : { [aviso.sube]: receta[aviso.sube] };
  const tamanos = porTamano && enSkip ? mezclar(enSkip) : null;
  const media = aviso && aviso.sube !== 'nada' && aviso.sube !== 'mena' ? mediaDe(aviso.sube) : null;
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
          {[...ZONAS.map((z) => z.id), ...BASCULAS.map((b) => b.id), ...CUCHARAS.map((c) => c.id), 'skip' as const, ...TAMICES].map((id) => <line key={id} ref={(el) => { lineas.current[id] = el; }} stroke="rgba(255,226,190,0.6)" strokeWidth="1" style={{ opacity: 0 }} />)}
        </svg>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {ZONAS.map((z) => (
            <span key={z.id} ref={(el) => { etiquetas.current[z.id] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white sm:text-xs">{z[lang]}</span>
          ))}
          {BASCULAS.map((b) => (
            <span key={b.id} ref={(el) => { etiquetas.current[b.id] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-lg border border-[#ffd08a]/50 bg-slate-950/80 px-2.5 py-1 text-center text-[10.5px] font-semibold leading-tight text-white sm:text-xs">
              {b[lang]}
              <span className="block text-[13px] tabular-nums text-[#ffd9a8] sm:text-[15px]">{num(aviso?.[b.id] ?? 0, 0, lang)} kg</span>
            </span>
          ))}
          {CUCHARAS.map((c, i) => (
            <span key={c.id} ref={(el) => { etiquetas.current[c.id] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-lg border border-[#ffd08a]/50 bg-slate-950/80 px-2.5 py-1 text-center text-[10.5px] font-semibold leading-tight text-white sm:text-xs">
              {c[lang]}
              <span className="block text-[13px] tabular-nums text-[#ffd9a8] sm:text-[15px]">{num(enCuchara[i], 1, lang)} t</span>
            </span>
          ))}
          <span ref={(el) => { etiquetas.current.skip = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-lg border border-white/20 bg-slate-950/75 px-2.5 py-1 text-[10.5px] font-semibold leading-tight text-white sm:text-xs">
            {aviso && aviso.sube !== 'nada' && aviso.sube !== 'mena' ? <>Skip · {FICHAS_MATERIAL[aviso.sube][lang]}{media !== null && <span className="block font-normal text-gray-300">{es ? 'tamaño medio' : 'mean size'} {num(media)} mm</span>}</> : 'Skip'}
          </span>
          {TAMICES.map((t, i) => {
            const f = elegida && TAMANOS[elegida].fracciones[i];
            return (
              <span key={t} ref={(el) => { etiquetas.current[t] = el; }} style={{ opacity: 0 }} className={`absolute left-0 top-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums transition-colors ${sobre === i ? 'border-white bg-white text-gray-900' : 'border-white/20 bg-slate-950/75 text-white'}`}>
                {f ? `${tramo(f, lang)} mm` : ''}
              </span>
            );
          })}
          {ORDEN.map((m) => (
            <span key={m} ref={(el) => { etiquetas.current[m] = el; }} style={{ opacity: 0 }} className="absolute left-0 top-0 whitespace-nowrap rounded-md bg-slate-950/70 px-1 py-0.5 text-center text-[9.5px] font-semibold leading-tight text-white sm:rounded-lg sm:px-2 sm:py-1 sm:text-[11.5px]">
              {(FICHAS_MATERIAL[m].corto ?? FICHAS_MATERIAL[m])[lang]}
              <span className="hidden font-normal tabular-nums text-gray-300 sm:block">{num(receta[m], 0, lang)} kg</span>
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
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(5,7,15,.92),rgba(5,7,15,.35)_45%,transparent_70%)] md:landscape:bg-[linear-gradient(to_right,rgba(5,7,15,.86),rgba(5,7,15,.45)_38%,transparent_62%)]">
            <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-12 sm:px-8 md:landscape:justify-center md:landscape:pb-0">
              <h1 className="max-w-xl font-display text-[clamp(3rem,7vw,5.4rem)] leading-[0.92] tracking-[-0.015em]">{es ? 'Alto horno' : 'Blast furnace'}</h1>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-gray-200">
                {es
                  ? 'Pesa el coque, manda el carro báscula por el mineral, el sínter y la caliza, súbelos en los skips, perfora la piquera y vuélvela a tapar. Al final ves cuánto arrabio y cuánta escoria salieron, y de qué están hechos.'
                  : 'Weigh the coke, send the scale car for the ore, sinter and limestone, haul them up in the skips, drill the taphole and plug it again. At the end you see how much hot metal and slag came out, and what they are made of.'}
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
            {/* el velo llega hasta las letras: cuando la cámara se acerca a la cima, la bandera pasa por aquí detrás */}
            <header data-tapa="arr" className="absolute inset-x-0 top-0 flex h-14 items-center gap-1.5 bg-[linear-gradient(to_bottom,rgba(5,7,15,.88),rgba(5,7,15,.72)_62%,transparent)] px-2 [text-shadow:0_0_3px_#05070f,0_0_6px_#05070f] sm:gap-3 sm:px-4">
              <button type="button" onClick={cerrar} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ArrowLeft size={17} /> {es ? 'Salir' : 'Exit'}</button>
              <p className="min-w-0 truncate text-sm text-gray-300">{paso === 'misiones' ? (es ? 'Misiones' : 'Missions') : mision.titulo[lang]}</p>
              <span className="ml-auto flex items-center gap-1">
                <button type="button" onClick={verMisiones} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ListChecks size={17} /> <span className="hidden sm:inline">{es ? 'Misiones' : 'Missions'}</span></button>
                <button type="button" onClick={() => setSuena(sonido.current?.cambiar() ?? false)} aria-label={suena ? (es ? 'Quitar el sonido' : 'Mute') : (es ? 'Poner el sonido' : 'Unmute')} className="rounded-full p-2 transition-colors hover:bg-white/10">{suena ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
              </span>
            </header>

            {paso === 'misiones' && <ListaMisiones lang={lang} avance={avance} onEscoger={empezar} />}

            {paso === 'preparar' && (
              <>
                <aside data-tapa="izq" className={`absolute left-4 top-[4.25rem] hidden w-[17.5rem] rounded-2xl p-5 ${elegida ? '' : 'lg:block'} ${VIDRIO}`}>
                  <h2 className="font-display text-[1.7rem]! leading-[1.05]!">{mision.titulo[lang]}</h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-gray-300">{mision.encargo[lang]}</p>
                  {mision.metas.length > 0 && <div className="mt-4 border-t border-white/10 pt-3.5"><Metas metas={mision.metas} lang={lang} r={r ?? undefined} colada={r ? { receta, ...colada } : undefined} /></div>}
                  <p className="mt-4 border-t border-white/10 pt-3.5 text-[13px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                </aside>
                {!vioTolva && (
                  <p className={`entra pointer-events-none absolute inset-x-0 bottom-[61%] justify-center px-4 text-center md:bottom-7 md:right-[26.5rem] lg:left-[19rem] lg:flex ${leido ? 'flex' : 'hidden'}`}>
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#ffd08a]/45 bg-slate-950/80 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#ffd9a8] sm:text-[13.5px]"><Pointer size={15} aria-hidden="true" /> {es ? 'Toca una tolva para ver su granulometría' : 'Tap a bin to see its size distribution'}</span>
                  </p>
                )}
                {elegida && <FichaTolva lang={lang} m={elegida} sobre={sobre} onSobre={setSobre} onCerrar={() => elegir(null)} onSubir={subir} />}
                {!leido && (
                  <div data-tapa="aba" className={`absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto rounded-t-2xl px-5 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-5 lg:hidden ${VIDRIO}`}>
                    <h2 className="font-display text-[2rem]! leading-[1.05]!">{mision.titulo[lang]}</h2>
                    <p className="mt-2 text-[15px] leading-relaxed text-gray-200">{mision.encargo[lang]}</p>
                    {mision.metas.length > 0 && <div className="mt-4 border-t border-white/10 pt-3.5"><Metas metas={mision.metas} lang={lang} /></div>}
                    <p className="mt-4 border-t border-white/10 pt-3.5 text-[13.5px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                    <Boton onClick={() => setLeido(true)} className="mt-5 w-full">{es ? 'Armar la carga' : 'Build the charge'}</Boton>
                  </div>
                )}
                <div data-tapa="der" className={leido && !elegida ? panel : panel.replace('flex ', 'hidden lg:flex ')}>
                  <details className="border-b border-white/10 px-4 py-2.5 lg:hidden [&[open]_svg]:rotate-90">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold"><Play size={11} fill="currentColor" className="transition-transform" /> {es ? 'Qué hay que lograr' : 'What to achieve'}</summary>
                    <p className="mt-2 text-[13px] leading-relaxed text-gray-300">{mision.encargo[lang]}</p>
                    <div className="mt-2.5"><Metas metas={mision.metas} lang={lang} /></div>
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-gray-400">{mision.pista[lang]}</p>
                  </details>
                  <PanelCarga
                    lang={lang} mision={mision} receta={receta} viento={viento} elegida={elegida}
                    onElegir={(m) => elegir(m === elegida ? null : m)} onMaterial={ponerMaterial} onViento={setViento}
                    onReponer={() => { setReceta(mision.receta); setViento(mision.viento); reposar(); }} onCargar={cargar}
                  />
                </div>
              </>
            )}

            {paso === 'subir' && aviso && elegida && (
              <div data-tapa="aba" className={`absolute inset-x-3 bottom-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-[min(40rem,94vw)] sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`}>
                <ol className="flex gap-1" aria-hidden="true">
                  {ETAPAS.filter((e) => e !== 'lleva' || elegida !== 'coque').map((e, i, todas) => <li key={e} className={`h-1 flex-1 rounded-full transition-colors ${i <= todas.indexOf(aviso.etapa) ? 'bg-[#ff9d45]' : 'bg-white/15'}`} />)}
                </ol>
                <p key={aviso.etapa} className="entra mt-3 min-h-[3.2rem] text-[15px] leading-relaxed">{camino(aviso.etapa, elegida)[lang]}</p>
                {!receta[elegida] && (
                  <p className="mt-1.5 text-[13px] text-[#ffd9a8]">
                    {es ? `Esta carga no lleva ${FICHAS_MATERIAL[elegida].es.toLowerCase()}: lo que sube es una muestra de ${num(DE_MUESTRA[elegida], 0, lang)} kg.`
                      : `This charge has no ${FICHAS_MATERIAL[elegida].en.toLowerCase()}: what goes up is a sample of ${num(DE_MUESTRA[elegida], 0, lang)} kg.`}
                  </p>
                )}
                <Boton segundo onClick={volver} className="mt-2.5 py-2!"><ArrowLeft size={15} /> {es ? 'Volver a las tolvas' : 'Back to the bins'}</Boton>
              </div>
            )}

            {paso === 'cargar' && aviso && texto && (
              <div data-tapa="aba" className={`absolute inset-x-3 bottom-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-[min(46rem,94vw)] sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`}>
                <div className="flex items-center gap-3 whitespace-nowrap text-[12.5px] tabular-nums text-gray-300 sm:gap-4">
                  <span>Skip {Math.min(aviso.viajes, Math.max(1, aviso.viaje))} {es ? 'de' : 'of'} {aviso.viajes}{aviso.sube !== 'nada' && <span className="text-gray-400"> · {aviso.sube === 'coque' ? (es ? 'coque' : 'coke') : <>{es ? 'mineral' : 'ore'}<span className="hidden sm:inline">{es ? ' y fundentes' : ' and fluxes'}</span></>}</span>}</span>
                  <span className="ml-auto inline-flex items-center gap-1.5" title={es ? 'Tiempo real que tardaría' : 'Real time it would take'}><Clock size={13} /> {Math.floor(aviso.horas)} h {String(Math.floor((aviso.horas % 1) * 60)).padStart(2, '0')} min</span>
                  <button type="button" onClick={() => setPorTamano((x) => !x)} aria-pressed={porTamano} aria-label={es ? 'Ver los tamaños de lo que sube' : 'See the sizes of what goes up'} className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 font-semibold text-white transition-colors hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-gray-900"><ChartColumn size={13} /> <span className="hidden sm:inline">{es ? 'Tamaños' : 'Sizes'}</span></button>
                  <button type="button" onClick={darPrisa} aria-pressed={prisa} aria-label={es ? 'Más rápido' : 'Faster'} className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 font-semibold text-white transition-colors hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-gray-900"><FastForward size={13} /> <span className="hidden sm:inline">{es ? 'Más rápido' : 'Faster'}</span></button>
                </div>
                <span className="mt-3 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#ff9d45] transition-[width] duration-200" style={{ width: `${(100 * aviso.horas) / 7}%` }} /></span>
                <p key={texto.es} className="entra mt-3 text-[15px] leading-relaxed">{texto[lang]}</p>
                {texto.formula && <p className="entra mt-1.5 font-mono text-[13px] text-[#ffc98f]">{texto.formula}</p>}
                {tamanos && tamanos.fracciones.length > 0 && (
                  <div className="entra mt-3 border-t border-white/10 pt-3">
                    <p className="mb-2 flex flex-wrap justify-between gap-x-4 text-[12.5px] text-gray-300">
                      {tamanos.aproximada
                        ? (es ? 'Granulometría aproximada de lo que sube, en mm' : 'Approximate size distribution of what goes up, in mm')
                        : (es ? 'Granulometría de lo que sube, en mm' : 'Size distribution of what goes up, in mm')}
                      {tamanos.media !== null && <span>{es ? 'tamaño medio' : 'mean size'} <b className="font-semibold tabular-nums text-white">{num(tamanos.media)} mm</b></span>}
                    </p>
                    <Histograma fracciones={tamanos.fracciones} lang={lang} />
                  </div>
                )}
              </div>
            )}

            {(paso === 'lleno' || paso === 'perforar' || paso === 'colar' || paso === 'tapar') && aviso && r && (
              <PanelPiquera lang={lang} paso={paso} aviso={aviso} r={r} sola={colada.sola} onPerforar={perforar} onTapar={tapar} />
            )}

            {paso === 'informe' && r && (
              <div data-tapa="der" className={panel.replace('max-h-[60%]', 'max-h-[72%]').replace('md:w-[25rem]', 'md:w-[27rem]')}>
                <Informe
                  lang={lang} mision={mision} r={r} receta={receta} viento={viento} colada={{ receta, ...colada }} intento={intento}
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
