// El juego del mundo: un recuadro cae al azar y hay que calcular cuánta gente vive adentro.
// La escena 3D ocupa todo y la ficha va encima. Aquí está el orden de las cosas y lo que se lee.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as Tecla, type RefObject } from 'react';
import { ArrowLeft, ArrowRight, LocateFixed, Minus, Pause, Play, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { cifra, cifraCorta, porciento } from '../../cifra';
import { useMovimiento } from '../../movimiento';
import type { Idioma } from '../../rutas';
import { Boton, VIDRIO } from '../horno/piezas';
import { guardarEn, leerGuardado, useJuegoAbierto } from '../pantalla';
import { crearSonido, type Sonido } from '../sonido';
import { soltarTeselas, traerCiudades, traerDetalle, traerMundo, type Ciudad, type Detalle, type Mundo } from './datos';
import type { Escena, Rotulo } from './escena';
import {
  ciudadesDentro, conAlrededores, decir, deRegla, enFrase, enLista, enRegla, ESTADIO, lugar, MAXIMO, paisesDentro, parecido, POR_PARTIDA, puntos, sortear, vecino, type Recuadro,
} from './recuadros';

const CLAVE = 'juego-mundo';
const NADA = { record: 0, partidas: 0 };
type Fase = 'portada' | 'viaje' | 'pregunta' | 'cuenta' | 'respuesta' | 'final';
type Ronda = { r: Recuadro; dijo: number; puntos: number };
const EMPIEZA = 1e7;                                 // donde aparece la barra en cada recuadro
const espera = (ms: number) => new Promise<void>((ya) => { setTimeout(ya, ms); });
const AMBAR = '#ffb15c';

const T = {
  es: {
    pregunta: '¿Cuántos habitantes hay en el recuadro?', salir: 'Salir', silencio: 'Quitar el sonido', volumen: 'Poner el sonido', puntos: 'puntos',
    pausar: 'Pausar las animaciones', mover: 'Activar las animaciones',
    responder: 'Responder', siguiente: 'Siguiente recuadro', resultado: 'Ver el resultado', otra: 'Jugar otra vez', volver: 'Volver al recuadro',
    menos: 'Un poco menos', mas: 'Un poco más', tuCalculo: 'Tu cálculo', viven: 'En el recuadro viven', contando: 'Contando la gente…',
    tarda: 'Bajando el relieve de esta zona…', conRueda: 'Arrastra para girar y usa la rueda para acercarte.', conDedos: 'Arrastra para girar y usa dos dedos para acercarte.',
  },
  en: {
    pregunta: 'How many people live in the box?', salir: 'Exit', silencio: 'Mute', volumen: 'Unmute', puntos: 'points',
    pausar: 'Pause animations', mover: 'Turn animations on',
    responder: 'Answer', siguiente: 'Next box', resultado: 'See the result', otra: 'Play again', volver: 'Back to the box',
    menos: 'A little less', mas: 'A little more', tuCalculo: 'Your estimate', viven: 'Living in the box', contando: 'Counting people…',
    tarda: 'Downloading the terrain of this area…', conRueda: 'Drag to rotate and use the wheel to zoom.', conDedos: 'Drag to rotate and use two fingers to zoom.',
  },
};

/** "millones" pide "de": 27 millones de personas, 350 000 personas. */
const gente = (x: number, lang: Idioma) => {
  const t = decir(x, lang);
  if (lang === 'en') return `${t} ${x >= 0.5 && x < 1.5 ? 'person' : 'people'}`;
  return `${t} ${/ill/.test(t) ? 'de ' : ''}${x >= 0.5 && x < 1.5 ? 'persona' : 'personas'}`;
};

/** Con qué se compara una cantidad: un país parecido o, si es muchísima gente, su parte del mundo (la respuesta ya la trae aparte). */
function comparar(m: Mundo, x: number, lang: Idioma, conMundo = true) {
  const es = lang === 'es', p = parecido(m, x);
  if (x <= ESTADIO) return x < 5000 ? '' : es ? 'Caben en un estadio grande' : 'They would fit in a large stadium';
  if (p) return `${es ? 'Más o menos como' : 'About as many as'} ${enFrase(m.paises[p][lang], lang)}`;
  if (!conMundo || x < 4e8) return '';
  const parte = `${Math.round(100 * x / m.gente)}${porciento(lang)}`;
  return es ? `Cerca del ${parte} de la población del mundo` : `About ${parte} of the world's population`;
}

/** 5.7 veces, 114 000 veces, 9.26 millones de veces. */
const tantasVeces = (x: number, lang: Idioma) => {
  const t = x < 10 ? cifraCorta(x, 1, lang) : decir(x, lang);
  return lang === 'en' ? `${t} times` : `${t} ${/ill/.test(t) ? 'de ' : ''}veces`;
};

const DOBLE = 1.95;                                  // hasta aquí se dice en porcentaje; de aquí en adelante, en veces
/** Qué tan lejos quedó la respuesta, en palabras. */
function comparado(dijo: number, hay: number, lang: Idioma) {
  const es = lang === 'es', r = dijo / hay, veces = Math.max(r, 1 / r);
  if (veces < 1.05) return es ? 'Le atinaste.' : 'Spot on.';
  if (veces < DOBLE) {
    const p = `${Math.round(100 * Math.abs(dijo - hay) / hay)}${porciento(lang)}`;
    return r < 1 ? (es ? `Te faltó el ${p}.` : `You were ${p} short.`) : (es ? `Te pasaste por el ${p}.` : `You were ${p} over.`);
  }
  const v = tantasVeces(veces, lang);
  return r < 1 ? (es ? `La cifra real es ${v} la tuya.` : `The real figure is ${v} yours.`) : (es ? `Tu cálculo es ${v} la cifra real.` : `Yours is ${v} the real figure.`);
}

/** Una parte de un total, en porcentaje: 97 %, 0.4 %, menos de 0.1 %. Solo dice 100 % cuando no falta nadie. */
const parte = (x: number, lang: Idioma) => (x < 0.0005 ? `${lang === 'es' ? 'menos de' : 'under'} 0.1` : cifraCorta(x < 1 ? Math.min(99.9, 100 * x) : 100, x < 0.0095 || x > 0.9905 ? 1 : 0, lang)) + porciento(lang);
const REDONDO = 'cursor-pointer rounded-full p-2 transition-colors hover:bg-white/10';
/** Un aviso corto sobre el mapa. */
const LETRERO = `entra pointer-events-none absolute left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-[1.1rem] px-3.5 py-1 text-center text-balance text-[13px] text-gray-200 ${VIDRIO}`;
/** El botón de abajo de la ficha no se va aunque haya que correr lo demás. */
const PIE = 'sticky -bottom-(--py) -mb-(--py) pb-(--py) bajo:bg-[linear-gradient(to_top,#090c17_75%,transparent)]';

const NOTAS = [0, 2, 4, 7, 9];
const nota = (n: number) => 2 ** ((NOTAS[n % 5] + 12 * Math.floor(n / 5)) / 12);
function sonar(s: Sonido, que: 'sube' | 'trazo' | 'gota', x: number) {
  if (que === 'sube') s.ruido({ dura: 2.1, gana: 0.1, f: 240, hasta: 1100, q: 0.6, sube: 0.8 });
  if (que === 'trazo') [0, 1, 2, 3].forEach((i) => s.tono({ f: 392 * nota(i), en: i * 0.22, dura: 0.5, gana: 0.05, onda: 'triangle' }));
  if (que === 'gota') s.tono({ f: 523 * nota(Math.floor(x * 9 + Math.random() * 3)), dura: 0.4, gana: 0.02 });
}

export default function JuegoMundo({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const t = T[lang];
  const { va, cambiar: alternar } = useMovimiento();
  const marco = useRef<HTMLElement>(null);
  const { abierto, abrir, cerrar } = useJuegoAbierto(marco);
  const contenedor = useRef<HTMLDivElement>(null);
  const capa = useRef<HTMLDivElement>(null);
  const portada = useRef<HTMLDivElement>(null);
  const ficha = useRef<HTMLDivElement>(null);
  const numero = useRef<HTMLParagraphElement>(null);
  const marca = useRef<HTMLSpanElement>(null);
  const escena = useRef<Escena | null>(null);
  const sonido = useRef<Sonido | null>(null);
  const detalles = useRef<Promise<Detalle | null>[]>([]);
  const ciudades = useRef<Ciudad[]>([]);
  const [mundo, setMundo] = useState<Mundo | null>(null);
  const [listo, setListo] = useState<'cargando' | 'si' | 'sin3d' | 'sinDatos'>('cargando');
  const [suena, setSuena] = useState(true);
  const [guardado, setGuardado] = useState(NADA);
  const [fase, setFase] = useState<Fase>('portada');
  const [partida, setPartida] = useState<Recuadro[]>([]);
  const [n, setN] = useState(0);
  const [dijo, setDijo] = useState(EMPIEZA);
  const [rondas, setRondas] = useState<Ronda[]>([]);
  const [cada, setCada] = useState(1);
  const [movida, setMovida] = useState(false);
  const [tarda, setTarda] = useState(false);
  const [perdido, setPerdido] = useState(false);
  const [esRecord, setEsRecord] = useState(false);
  const jugando = useRef(false);
  const tanda = useRef(0);                             // cambia con cada partida y al salir
  const bajo = useRef([0, 0]);                         // dónde se oprimió el globo

  useEffect(() => {
    setGuardado(leerGuardado(CLAVE, NADA));
    const s = crearSonido();
    sonido.current = s;
    setSuena(s.suena());
    let vivo = true;
    Promise.all([traerMundo(), import('./escena')]).then(([m, { crearEscena }]) => {
      if (!vivo || !contenedor.current || !capa.current) return;
      const e = crearEscena({
        contenedor: contenedor.current, capa: capa.current, mundo: m,
        pausado: () => document.documentElement.dataset.movimiento === 'off',
        alMover: setMovida,
        alPerder: setPerdido,
        sonar: (que, x) => { if (jugando.current) sonar(s, que, x); },
      });
      escena.current = e;
      setMundo(m);
      if (!e) { setListo('sin3d'); return; }
      void e.lista.then((ok) => { if (ok && vivo) setListo('si'); });
    }).catch(() => { if (vivo) setListo('sinDatos'); });
    return () => { vivo = false; escena.current?.destruir(); escena.current = null; s.destruir(); };
  }, []);

  // --- El orden del juego ----------------------------------------------------------------------------
  const r = partida[n];
  const total = rondas.reduce((s, x) => s + x.puntos, 0);
  const adentro = useMemo(() => (r && mundo ? paisesDentro(mundo, r) : []), [r, mundo]);
  const rotulo = (p: { n: number; lon: number; lat: number }): Rotulo => ({ texto: mundo!.paises[p.n][lang], lon: p.lon, lat: p.lat, clase: 'pais' });

  const irA = async (p: Recuadro[], i: number) => {
    setN(i);
    setDijo(EMPIEZA);
    setFase('viaje');
    setTarda(false);
    if (!(await escena.current?.ir(p[i], detalles.current[i], () => setTarda(true)))) return;
    escena.current?.rotular(paisesDentro(mundo!, p[i]).filter((x) => !x.chico).slice(0, 14).map(rotulo));
    setFase('pregunta');
  };
  const jugar = () => {
    if (!mundo || listo !== 'si' || perdido) return;
    abrir();
    jugando.current = true;
    sonido.current?.despertar();
    sonido.current?.musica(98);
    soltarTeselas();
    const p = sortear(mundo, Math.random, partida), mia = ++tanda.current;
    // El relieve se baja desde ya, un recuadro a la vez: así la red atiende primero al que se va a ver. Si uno se queda
    // colgado, a los cuatro segundos se pide el que sigue; el que falle se juega con lo que trae el globo.
    let turno: Promise<unknown> = Promise.resolve();
    detalles.current = p.map((x, i) => {
      const este = turno.then(() => (mia === tanda.current ? traerDetalle(mundo, conAlrededores(x), x.km) : null)).catch(() => null);
      turno = turno.then(() => Promise.race([este, espera(4000)]));
      if (!i) void turno.then(traerCiudades).then((c) => { ciudades.current = c; }, () => {});
      return este;
    });
    setPartida(p);
    setRondas([]);
    setEsRecord(false);
    void irA(p, 0);
  };
  const responder = () => {
    if (!escena.current) return;
    const hay = r.cuenta.gente;
    const { cada: porLuz, termina } = escena.current.contar((f) => {
      if (numero.current) numero.current.textContent = decir(f * hay, lang);
      if (marca.current) { marca.current.style.setProperty('--en', String(enRegla(f * hay))); marca.current.style.opacity = f > 0 ? '1' : '0'; }
    });
    setCada(porLuz);
    setFase('cuenta');
    void termina.then((ok) => {
      if (!ok) return;
      const saco = puntos(dijo, hay);
      setRondas((v) => [...v, { r, dijo, puntos: saco }]);
      setFase('respuesta');
      const lugares = ciudadesDentro(ciudades.current, r.caja).slice(0, 7).map((c): Rotulo => ({ texto: c[lang], lon: c.lon, lat: c.lat, clase: 'ciudad' }));
      // si dos nombres se estorban queda el primero: el país con más gente, las ciudades y los otros países. Los que son
      // país y ciudad a la vez, como Singapur o Túnez, van una sola vez
      const [primero, ...otros] = r.cuenta.paises.slice(0, 4).flatMap((p) => adentro.filter((x) => x.n === p.n)).map(rotulo)
        .filter((x) => !lugares.some((l) => l.texto === x.texto));
      escena.current?.rotular([...(primero ? [primero] : []), ...lugares, ...otros]);
      const acorde = saco >= 800 ? [0, 2, 3, 5, 7] : saco >= 400 ? [0, 2, 3] : [0, 1];
      acorde.forEach((k, i) => sonido.current?.tono({ f: 392 * nota(k), en: i * 0.1, dura: 0.9, gana: 0.07, onda: 'triangle' }));
    });
  };
  const seguir = () => {
    if (fase === 'viaje' || fase === 'cuenta') escena.current?.saltar();
    else if (fase === 'pregunta') responder();
    else if (fase === 'respuesta' && n + 1 < partida.length) void irA(partida, n + 1);
    else if (fase === 'respuesta') {
      setFase('final');
      const antes = leerGuardado(CLAVE, guardado);     // se lee otra vez: puede haber otra pestaña jugando
      setEsRecord(total > antes.record && antes.partidas > 0);
      const nuevo = { record: Math.max(antes.record, total), partidas: antes.partidas + 1 };
      setGuardado(nuevo);
      guardarEn(CLAVE, nuevo);
      escena.current?.mundo(partida);
      escena.current?.rotular(partida.map((x, i) => ({ texto: String(i + 1), lon: x.lon, lat: x.lat, clase: 'numero' })));
    } else if (fase === 'final') jugar();
  };
  /** Cuándo salió esta pantalla: el segundo clic de un doble clic, o un Enter de más, no se la lleva sin que se vea. */
  const salio = useRef(0);
  useLayoutEffect(() => { salio.current = performance.now(); }, [fase, n]);
  const yaSeVio = (ms = 500) => performance.now() - salio.current >= ms;
  const oprimir = () => { if (yaSeVio()) seguir(); };
  const alEnter = useRef(seguir);
  alEnter.current = () => { if (yaSeVio(fase === 'pregunta' ? 900 : 500)) seguir(); };

  useEffect(() => {
    if (abierto) return;
    jugando.current = false;
    tanda.current++;
    escena.current?.mundo();
    sonido.current?.dormir();
    setFase('portada');
    setMovida(false);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const tecla = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === 'Escape') { cerrar(); return; }
      if (ev.key === 'Enter' && !ev.repeat && !(ev.target as Element).closest?.('button, a')) alEnter.current();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierto, cerrar]);

  // el teclado va al siguiente control: la barra para calcular y luego el botón de seguir. En una pantalla táctil va a
  // la ficha, para que el lector de pantalla no se quede en un botón que ya no está
  useEffect(() => {
    if (fase !== 'pregunta' && fase !== 'respuesta' && fase !== 'final') return;
    const tactil = window.matchMedia('(pointer: coarse)').matches;
    (tactil ? ficha.current : ficha.current?.querySelector<HTMLElement>('input[type="range"], [data-foco] button'))?.focus({ preventScroll: true });
  }, [fase, n]);

  /** En el primer recuadro se dice cómo mover el globo. */
  const avisa = n === 0 && (fase === 'viaje' || fase === 'pregunta');
  // el globo se acomoda en lo que dejan libre los textos
  useLayoutEffect(() => {
    const caja = marco.current, tapa = (abierto ? ficha : portada).current;
    if (!caja || !tapa) return;
    const medir = () => {
      const a = caja.getBoundingClientRect(), b = tapa.getBoundingClientRect();
      const arr = abierto ? 56 : 8, aviso = avisa ? 34 : 0;
      if (!b.width || !a.width) return;
      // la ficha va a la izquierda o, en una pantalla angosta, centrada abajo
      escena.current?.margenes(a.right - b.right > b.left - a.left + 60
        ? { arr, der: 0, aba: aviso, izq: b.right - a.left + 12 }
        : { arr: arr + aviso, der: 0, aba: Math.min(a.height * 0.74, a.bottom - b.top), izq: 0 });
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(caja);
    ojo.observe(tapa);
    return () => ojo.disconnect();
  }, [abierto, listo, fase, avisa]);

  const ronda = fase === 'respuesta' ? rondas[n] : undefined;
  const conDonde = adentro.map((p) => enFrase(mundo!.paises[p.n][lang], lang));
  const mide = r ? `${cifra(r.km, 0, lang)} km` : '';

  return (
    <div className="relative h-[calc(100svh-4rem)] min-h-[560px] acostado:min-h-[18rem]">
      <section
        ref={marco}
        tabIndex={-1}
        data-sin-disparo
        aria-label={es ? 'Juego de los habitantes del mundo' : 'World population game'}
        className={`${abierto ? 'fixed inset-0 z-[70] bg-[#05070f]' : 'absolute inset-0'} select-none overflow-hidden outline-none`}
      >
        <div
          ref={contenedor}
          className={`absolute inset-0 ${abierto ? '' : 'mask-[linear-gradient(to_top,transparent,black_7rem)]'}`}
          onPointerDown={(ev) => { bajo.current = [ev.clientX, ev.clientY]; }}
          onClick={(ev) => {
            const arrastro = ev.detail > 0 && Math.hypot(ev.clientX - bajo.current[0], ev.clientY - bajo.current[1]) > 6;
            if ((fase === 'viaje' || fase === 'cuenta') && !arrastro) oprimir();
          }}
        />
        <div ref={capa} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${perdido ? 'invisible' : ''}`} />
        {/* en el celular, el aviso de que se fue el 3D va arriba del todo: más abajo lo taparía la ficha o el título */}
        <div className={`pointer-events-none absolute text-center text-sm text-gray-300 lado:inset-x-8 lado:left-1/2 lado:top-1/2 ${!perdido ? 'inset-x-8 top-[24%]' : `inset-x-4 z-10 ${abierto ? 'top-11 lado:acostado:left-[22.5rem]' : 'top-2'}`}`}>
          <p role="status">
            {perdido && (es ? 'El equipo apagó el 3D. Si el globo no vuelve en unos segundos, recarga la página.' : 'Your device turned off the 3D. If the globe is not back in a few seconds, reload the page.')}
            {listo === 'cargando' && !perdido && (es ? 'Poniendo a la gente en su lugar…' : 'Putting everyone in their place…')}
            {listo === 'sin3d' && (es ? 'Este equipo no tiene 3D disponible, así que el juego no puede abrirse aquí.' : 'This device has no 3D available, so the game cannot open here.')}
            {listo === 'sinDatos' && (es ? 'No se pudieron bajar los datos del mundo. Revisa la conexión y recarga la página.' : 'The world data could not be downloaded. Check your connection and reload the page.')}
          </p>
          {perdido && <Boton segundo onClick={() => window.location.reload()} className="pointer-events-auto mt-2 lado:mt-3">{es ? 'Recargar la página' : 'Reload the page'}</Boton>}
        </div>

        {!abierto && (
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,transparent,rgba(5,7,15,.8)_12%,rgba(5,7,15,.72)_38%,transparent_58%)] lado:bg-none">
            <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-10 sm:px-8 lado:justify-center lado:pb-0">
              <div ref={portada} className="w-full lado:w-[min(34rem,46%)]">
                <h1 className="font-display text-[clamp(2.7rem,5.6vw,4.9rem)] leading-[0.94] tracking-[-0.015em] text-balance acostado:text-[2.2rem]">{t.pregunta}</h1>
                <p className="mt-4 max-w-md text-pretty text-[17px] leading-relaxed text-gray-200 acostado:mt-2 acostado:text-[14.5px] acostado:leading-snug">
                  {es
                    ? 'Cinco recuadros caen al azar sobre el mundo y tú calculas cuánta gente vive en cada uno. Después la respuesta cae del cielo, convertida en luces.'
                    : 'Five boxes land at random around the world and you estimate how many people live in each one. Then the answer falls from the sky as lights.'}
                </p>
                {(listo === 'cargando' || listo === 'si') && <p className="mt-3 flex items-center gap-2.5 text-[14.5px] text-gray-300"><Luz /> {es ? 'Cada luz del globo es un millón de personas.' : 'Each light on the globe is one million people.'}</p>}
                {/* en el celular el récord va arriba del botón: a la derecha lo taparía el de WhatsApp */}
                <div className="pointer-events-auto mt-6 flex flex-col-reverse items-start gap-x-5 gap-y-3 lado:mt-7 lado:flex-row lado:items-center acostado:mt-3.5">
                  <Boton onClick={jugar} disabled={listo !== 'si' || perdido} className="px-7! py-3.5! text-base!"><Play size={18} fill="currentColor" /> {es ? 'Jugar' : 'Play'}</Boton>
                  {guardado.partidas > 0 && !perdido && (
                    <p className="text-sm tabular-nums text-gray-300">
                      {es ? 'Tu récord' : 'Your best'}: <b className="font-semibold text-white">{cifra(guardado.record, 0, lang)}</b> {es ? 'de' : 'of'} {cifra(POR_PARTIDA * MAXIMO, 0, lang)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {abierto && fase !== 'portada' && mundo && r && (
          <>
            <header className="pointer-events-none absolute inset-x-0 top-0 bg-[linear-gradient(to_bottom,rgba(5,7,15,.88),rgba(5,7,15,.66)_60%,transparent)] px-2 pb-4 sm:px-4">
              <div className="flex h-14 items-center gap-2 sm:gap-4">
                <button type="button" onClick={cerrar} className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10"><ArrowLeft size={17} /> {t.salir}</button>
                <Avance n={n} fase={fase} rondas={rondas} lang={lang} />
                <p className="ml-auto whitespace-nowrap text-right text-[17px] font-semibold tabular-nums">{cifra(total, 0, lang)} <span className="text-[13px] font-normal text-gray-200">{t.puntos}</span></p>
                <span className="pointer-events-auto flex items-center">
                  <button type="button" onClick={alternar} aria-label={va ? t.pausar : t.mover} title={va ? t.pausar : t.mover} className={REDONDO}>{va ? <Pause size={18} /> : <Play size={18} />}</button>
                  <button type="button" onClick={() => setSuena(sonido.current?.cambiar() ?? false)} aria-label={suena ? t.silencio : t.volumen} title={suena ? t.silencio : t.volumen} className={REDONDO}>{suena ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
                </span>
              </div>
            </header>

            {movida && !perdido && (fase === 'pregunta' || fase === 'respuesta') && (
              <button type="button" onClick={() => escena.current?.volver()} className={`entra absolute right-3 top-16 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors hover:bg-white/10 lado:bottom-5 lado:right-5 lado:top-auto lado:acostado:bottom-3 lado:acostado:right-3 ${VIDRIO}`}><LocateFixed size={15} /> {t.volver}</button>
            )}
            {fase === 'viaje' && tarda && <p className={`${LETRERO} top-1/3`}>{t.tarda}</p>}
            {avisa && fase === 'pregunta' && !movida && !perdido && (
              <p className={`${LETRERO} top-[3.2rem] lado:bottom-5 lado:left-auto lado:right-5 lado:top-auto lado:translate-x-0 lado:acostado:bottom-3 lado:acostado:right-3 lado:acostado:max-w-[calc(100%-23rem)]`}>
                <span className="pointer-coarse:hidden">{t.conRueda}</span><span className="hidden pointer-coarse:inline">{t.conDedos}</span>
              </p>
            )}

            <div
              ref={ficha}
              tabIndex={-1}
              inert={fase === 'viaje'}
              className={`absolute inset-x-2 bottom-[max(.5rem,env(safe-area-inset-bottom))] mx-auto max-h-[calc(100%-4rem)] max-w-[36rem] overflow-y-auto overscroll-contain rounded-2xl! px-(--px) py-(--py) [--px:1.25rem] [--py:1rem] lado:inset-x-auto lado:bottom-auto lado:left-5 lado:top-[calc(50%+1.5rem)] lado:-translate-y-1/2 lado:[--px:1.5rem] lado:[--py:1.5rem] bajo:[--py:1rem] acostado:left-3 acostado:[--px:1rem] acostado:[--py:.6rem] ${fase === 'final' ? 'lado:w-[27rem]' : 'lado:w-[23.5rem]'} acostado:w-[21rem] outline-none! ${VIDRIO} ${fase === 'viaje' ? 'invisible' : ''}`}
            >
              {(fase === 'viaje' || fase === 'pregunta') && (
                <div key={`p${n}`} className={fase === 'pregunta' ? 'entra' : ''}>
                  <h2 className="font-display text-[1.7rem]! leading-[1.02]! lado:text-[2.1rem]! acostado:text-[1.45rem]!">{t.pregunta}</h2>
                  <p className="mt-2 text-pretty text-[13.5px] leading-snug text-gray-300 lado:text-[14.5px] lado:leading-relaxed acostado:mt-1 acostado:text-[13px] acostado:leading-snug">
                    {es ? `Mide unos ${mide} de lado y toca ` : `It is about ${mide} wide and touches `}
                    {/* con poca altura van menos nombres: el renglón que ahorran es el de la barra */}
                    <span className="acostado:hidden">{enLista(conDonde, lang, 5)}.</span><span className="hidden acostado:inline">{enLista(conDonde, lang, 3)}.</span>
                  </p>
                  <p className="mt-3 text-[13px] text-gray-300 lado:mt-5 bajo:mt-2.5 acostado:hidden" aria-hidden="true">{t.tuCalculo}</p>
                  <p className="mt-0.5 font-display text-[2.7rem] leading-none lado:text-[3.4rem] acostado:mt-1.5 acostado:text-[2.1rem]" aria-hidden="true">{decir(dijo, lang)}</p>
                  <p className="mt-1.5 min-h-[1.4em] acostado:mt-0.5 [@media(height<=320px)]:hidden text-[13.5px] text-gray-300" aria-hidden="true">{comparar(mundo, dijo, lang)}</p>
                  <Barra lang={lang} dijo={dijo} cambiar={(x) => { if (x !== dijo) { setDijo(x); sonido.current?.tono({ f: 260 + 520 * enRegla(x), dura: 0.05, gana: 0.018 }); } }} valor={`${gente(dijo, lang)}. ${comparar(mundo, dijo, lang)}`} />
                  <div className={`${PIE} pt-4 lado:pt-6 bajo:pt-3 acostado:pt-1`}><Boton onClick={oprimir} className="w-full py-3! text-base! acostado:py-2.5!">{t.responder}</Boton></div>
                </div>
              )}

              {(fase === 'cuenta' || fase === 'respuesta') && (
                <Respuesta key={`r${n}`} lang={lang} mundo={mundo} r={r} dijo={dijo} ronda={ronda} cada={cada} ultimo={n + 1 === partida.length} numero={numero} marca={marca} seguir={oprimir} />
              )}

              {fase === 'final' && (
                <div className="entra">
                  <p className="text-[14px] text-gray-300">{guardado.partidas === 1 ? (es ? 'Tu primera partida' : 'Your first game') : esRecord ? (es ? 'Nuevo récord' : 'New best score') : `${es ? 'Tu récord' : 'Your best'}: ${cifra(guardado.record, 0, lang)}`}</p>
                  <h2 className="mt-1 font-display text-[3.4rem]! leading-none! tabular-nums lado:text-[4.2rem]! bajo:text-[2.9rem]!">{cifra(total, 0, lang)} <span className="text-[1.5rem] text-gray-300">{es ? 'de' : 'of'} {cifra(POR_PARTIDA * MAXIMO, 0, lang)}</span></h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-gray-300">{promedio(rondas, lang)}</p>
                  <ol className="mt-3 border-t border-white/12 lado:mt-4 bajo:mt-3">
                    {rondas.map((x, i) => (
                      <li key={i} className="border-b border-white/12">
                        {/* en el celular va en un renglón, para que el globo se alcance a ver */}
                        <button type="button" onClick={() => escena.current?.girar(x.r.lon, x.r.lat)} title={es ? 'Ver en el globo' : 'Show on the globe'} className="grid w-full cursor-pointer grid-cols-[1.4rem_1fr_auto] items-baseline gap-x-2 py-1.5 text-left transition-colors hover:bg-white/[0.05] lado:py-2.5 bajo:py-1.5">
                          <span className="text-[13px] tabular-nums text-gray-400">{i + 1}</span>
                          <span className="flex min-w-0 items-baseline justify-between gap-x-2 lado:block">
                            <b className="block truncate text-[14.5px] font-semibold">{lugar(mundo, x.r.cuenta, lang)}</b>
                            <span className="hidden shrink-0 text-[13px] tabular-nums text-gray-300 min-[380px]:inline acostado:hidden">{decir(x.r.cuenta.gente, lang)}<span className="hidden lado:inline"> · {es ? 'dijiste' : 'you said'} {decir(x.dijo, lang)}</span></span>
                          </span>
                          <span className="min-w-[2.2rem] text-right text-[17px] font-semibold tabular-nums">{x.puntos}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <div data-foco className={`${PIE} flex gap-2.5 pt-4 bajo:pt-3`}>
                    <Boton onClick={oprimir} className="grow py-3! text-base!"><RotateCcw size={17} /> {t.otra}</Boton>
                    <Boton segundo onClick={() => { if (yaSeVio()) cerrar(); }} className="py-3!">{t.salir}</Boton>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <p role="status" className="sr-only">
          {fase === 'pregunta' && r ? `${es ? `Recuadro ${n + 1} de ${partida.length}` : `Box ${n + 1} of ${partida.length}`}. ${t.pregunta} ${mide}. ${enLista(conDonde, lang, 5)}.` : ''}
          {fase === 'cuenta' ? t.contando : ''}
          {fase === 'viaje' && tarda ? t.tarda : ''}
          {ronda ? `${es ? `En el recuadro viven ${gente(ronda.r.cuenta.gente, lang)}` : `${gente(ronda.r.cuenta.gente, lang)} live in the box`}. ${comparado(ronda.dijo, ronda.r.cuenta.gente, lang)} ${ronda.puntos} ${t.puntos}.` : ''}
          {fase === 'final' ? `${es ? 'Fin de la partida' : 'Game over'}. ${total} ${es ? 'de' : 'of'} ${POR_PARTIDA * MAXIMO} ${t.puntos}. ${promedio(rondas, lang)}` : ''}
        </p>
      </section>
    </div>
  );
}

/** Qué tan lejos quedaron las respuestas: el promedio de los porcentajes o, si alguna falló por el doble o más, el promedio
 *  geométrico de las veces. */
function promedio(rondas: Ronda[], lang: Idioma) {
  const es = lang === 'es', todas = rondas.map((x) => x.dijo / x.r.cuenta.gente);
  const media = (f: (r: number) => number) => todas.reduce((s, r) => s + f(r), 0) / todas.length;
  if (todas.every((r) => Math.max(r, 1 / r) < DOBLE)) {
    const p = `${Math.round(100 * media((r) => Math.abs(r - 1)))}${porciento(lang)}`;
    return es ? `En promedio fallaste por un ${p}.` : `On average you were ${p} off.`;
  }
  const v = Math.exp(media((r) => Math.abs(Math.log(r))));
  const factor = v < 10 ? cifraCorta(v, 1, lang) : decir(v, lang);
  return es ? `En promedio fallaste por un factor de ${factor}.` : `On average you were off by a factor of ${factor}.`;
}

/** Los cinco recuadros de la partida. */
function Avance({ n, fase, rondas, lang }: { n: number; fase: Fase; rondas: Ronda[]; lang: Idioma }) {
  if (fase === 'final') return null;
  return (
    <p className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-200 sm:gap-2.5">
      <span aria-hidden="true" className="hidden gap-[3px] min-[380px]:flex sm:gap-1">
        {Array.from({ length: POR_PARTIDA }, (_, i) => {
          const x = rondas[i];
          return (
            <span key={i} className={`relative h-2.5 w-2.5 overflow-hidden rounded-[3px] border sm:h-3 sm:w-3 ${i === n ? 'border-[#9fd2ff]' : 'border-white/40'}`}>
              {x && <span className="absolute inset-x-0 bottom-0" style={{ height: `${Math.max(8, x.puntos / 10)}%`, background: AMBAR }} />}
            </span>
          );
        })}
      </span>
      <span><span className="hidden sm:inline">{lang === 'es' ? 'Recuadro' : 'Box'} </span>{n + 1} {lang === 'es' ? 'de' : 'of'} {POR_PARTIDA}</span>
    </p>
  );
}

const Luz = () => <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: AMBAR, boxShadow: `0 0 8px ${AMBAR}` }} />;

const RAYAS: [number, string, string][] = [[1e3, 'mil', '1000'], [1e4, '', ''], [1e5, '', ''], [1e6, 'un millón', '1 million'], [1e7, '', ''], [1e8, '', ''], [1e9, 'mil millones', '1 billion']];
/** El centro del botón de la barra no llega a las orillas: se queda a medio botón de cada una. */
const lugarEn = (x: number): CSSProperties => ({ left: `calc(8.5px + (100% - 17px) * ${enRegla(x)})` });

function Rayas({ lang }: { lang: Idioma }) {
  return (
    <span aria-hidden="true" className="relative mt-1 block h-6 text-[11.5px] text-gray-400">
      {RAYAS.map(([x, e, i]) => (
        <span key={x} className="absolute top-0 -translate-x-1/2" style={lugarEn(x)}>
          <span className={`mx-auto block w-px bg-white/30 ${e ? 'h-1.5' : 'h-1'}`} />
          {e && <span className={`block whitespace-nowrap leading-tight ${x === 1e3 ? 'translate-x-[calc(50%-8px)]' : ''}`}>{lang === 'es' ? e : i}</span>}
        </span>
      ))}
    </span>
  );
}

/** La barra para calcular: va de mil a cinco mil millones, y cada tramo igual multiplica por lo mismo. */
function Barra({ lang, dijo, cambiar, valor }: { lang: Idioma; dijo: number; cambiar: (x: number) => void; valor: string }) {
  const t = T[lang];
  const actual = useRef({ dijo, cambiar });
  actual.current = { dijo, cambiar };
  const reloj = useRef(0);
  const soltar = () => { window.clearTimeout(reloj.current); reloj.current = 0; };
  useEffect(() => soltar, []);
  /** Con el botón oprimido, sigue de a poco y cada vez más rápido. */
  const oprimir = (sentido: 1 | -1) => {
    let espera = 380;
    const paso = () => {
      actual.current.cambiar(vecino(actual.current.dijo, sentido));
      reloj.current = window.setTimeout(paso, espera);
      espera = Math.max(34, espera * 0.72);
    };
    soltar();
    paso();
  };
  const tecla = (ev: Tecla) => {
    const pasos: Record<string, () => number> = {
      ArrowRight: () => vecino(dijo, 1), ArrowUp: () => vecino(dijo, 1), ArrowLeft: () => vecino(dijo, -1), ArrowDown: () => vecino(dijo, -1),
      PageUp: () => deRegla(Math.min(1, enRegla(dijo * 2))), PageDown: () => deRegla(Math.max(0, enRegla(dijo / 2))),
    };
    if (!pasos[ev.key]) return;
    ev.preventDefault();
    cambiar(pasos[ev.key]());
  };
  const boton = (sentido: 1 | -1) => (
    <button
      type="button"
      aria-label={sentido > 0 ? t.mas : t.menos}
      onPointerDown={(ev) => { if (ev.button === 0) oprimir(sentido); }}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      onContextMenu={(ev) => ev.preventDefault()}
      onClick={(ev) => { if (!ev.detail) cambiar(vecino(dijo, sentido)); }}
      className="grid h-9 w-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full border border-white/25 transition-colors hover:bg-white/10 active:bg-white/20"
    >
      {sentido > 0 ? <Plus size={16} /> : <Minus size={16} />}
    </button>
  );
  return (
    <div className="mt-2.5 flex items-start gap-3 lado:mt-4 bajo:mt-2">
      {boton(-1)}
      <div className="grow pt-0.5">
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(1000 * enRegla(dijo))}
          onChange={(ev) => cambiar(deRegla(Number(ev.target.value) / 1000))}
          onKeyDown={tecla}
          aria-label={t.tuCalculo}
          aria-valuetext={valor}
          className="mando block h-8! w-full"
          style={{ '--lleno': `${100 * enRegla(dijo)}%`, '--tinte': '#9fd2ff' } as CSSProperties}
        />
        <div className="-mt-1.5"><Rayas lang={lang} /></div>
      </div>
      {boton(1)}
    </div>
  );
}

/** La cuenta mientras cae la gente y, cuando termina, qué tan cerca quedó la respuesta. */
function Respuesta({ lang, mundo, r, dijo, ronda, cada, ultimo, numero, marca, seguir }: {
  lang: Idioma; mundo: Mundo; r: Recuadro; dijo: number; ronda?: Ronda; cada: number; ultimo: boolean;
  numero: RefObject<HTMLParagraphElement | null>; marca: RefObject<HTMLSpanElement | null>; seguir: () => void; key?: string;
}) {
  const es = lang === 'es', t = T[lang];
  const { gente: hay, tierra, paises } = r.cuenta;
  const cerca = hay / tierra;
  const conGente = paises.filter((p) => p.gente >= 1);
  const saco = ronda?.puntos ?? 0;
  return (
    <div className="entra">
      <p className="flex items-center justify-between gap-3 text-[14px] text-gray-300">
        {ronda ? t.viven : t.contando}
        <span className="hidden items-center gap-1.5 text-[13px] text-gray-400 bajo:flex"><Luz /> = {gente(cada, lang)}</span>
      </p>
      <p ref={numero} className="mt-1 font-display text-[2.9rem] leading-none lado:text-[3.7rem] bajo:text-[2.8rem] acostado:mt-0 acostado:text-[2.2rem]" style={{ color: '#ffd3a1' }}>{ronda ? decir(hay, lang) : '0'}</p>
      <p className="mt-1.5 min-h-[1.4em] text-[13.5px] text-gray-300 acostado:mt-0.5">{ronda && comparar(mundo, hay, lang, false)}</p>

      <div className="mt-2.5 acostado:mt-0.5" aria-hidden="true">
        <span className="relative block h-5">
          <span className="absolute inset-x-0 top-[7.5px] h-[5px] rounded-full bg-white/13" />
          <span className="absolute top-1/2 h-[17px] w-[17px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.12)]" style={lugarEn(dijo)} />
          <span ref={marca} className="absolute top-1/2 h-7 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: 'calc(8.5px + (100% - 17px) * var(--en, 0))', background: AMBAR, boxShadow: `0 0 12px 2px ${AMBAR}88`, ...(ronda ? { '--en': enRegla(hay), opacity: 1 } : { opacity: 0 }) } as CSSProperties} />
        </span>
        <div className="bajo:hidden"><Rayas lang={lang} /></div>
      </div>

      <div className="grid grid-cols-1 transition-[grid-template-rows] duration-500 ease-out" style={{ gridTemplateRows: ronda ? '1fr' : '0fr' }}>
        <div className={`min-h-0 overflow-clip [overflow-clip-margin:6px] transition-opacity duration-300 ${ronda ? '' : 'opacity-0'}`} inert={!ronda}>
          <p className="flex items-baseline justify-between gap-4 pt-2 text-[14.5px] leading-snug text-gray-200 acostado:pt-1 acostado:text-[13.5px]">
            <span>{es ? 'Dijiste' : 'You said'} {decir(dijo, lang)}. <span className="inline-block">{comparado(dijo, hay, lang)}</span></span>
            <span className="shrink-0 text-[1.5rem] font-semibold leading-none tabular-nums text-white">{saco > 0 ? `+${saco}` : '0'}</span>
          </p>
          {hay < 30000 && dijo > 1.5 * hay && saco >= 800 && (
            <p className="mt-1.5 text-[13px] leading-snug text-gray-400">{es ? 'En un lugar tan vacío, unos miles de más casi no descuentan.' : 'In a place this empty, a few thousand too many hardly count.'}</p>
          )}
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 lado:gap-x-6 border-t border-white/12 pt-3 lado:mt-4 lado:pt-4 bajo:mt-2.5 bajo:pt-2.5 acostado:mt-1.5 acostado:pt-1.5">
            <div>
              <dt className="text-[12.5px] text-gray-400">{es ? 'Por km² de tierra' : 'Per km² of land'}</dt>
              <dd className="text-[17px] font-semibold tabular-nums acostado:text-[15.5px]">{cerca < 0.1 ? (es ? 'menos de 0.1' : 'under 0.1') : cifraCorta(cerca, cerca < 10 ? 1 : 0, lang)}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-gray-400">{es ? 'Del mundo' : 'Of the world'}</dt>
              <dd className="text-[17px] font-semibold tabular-nums acostado:text-[15.5px]">{hay >= mundo.gente / 10
                ? `${cifraCorta(100 * hay / mundo.gente, 1, lang)}${porciento(lang)}`
                : `1 ${es ? 'de cada' : 'in'} ${decir(mundo.gente / Math.max(1, hay), lang)}`}</dd>
            </div>
          </dl>
          {conGente.length > 1 && (
            <>
              <p className="mt-2.5 border-t border-white/12 pt-2.5 text-pretty text-[13.5px] leading-snug text-gray-200 lado:hidden bajo:block acostado:mt-1.5 acostado:pt-1.5">{enLista(conGente.map((p) => `${mundo.paises[p.n][lang]} ${parte(p.gente / hay, lang)}`), lang, 3)}</p>
              <ul className="mt-4 hidden space-y-1.5 border-t border-white/12 pt-4 text-[13.5px] lado:block bajo:hidden">
                {conGente.slice(0, 4).map((p) => (
                  <li key={p.n}>
                    <span className="flex justify-between gap-3 leading-tight"><span className="truncate">{mundo.paises[p.n][lang]}</span><span className="shrink-0 tabular-nums text-gray-300">{decir(p.gente, lang)}</span></span>
                    <span aria-hidden="true" className="mt-1 block h-[3px] rounded-full bg-white/10"><span className="block h-full rounded-full" style={{ width: `${Math.max(0.6, 100 * p.gente / hay)}%`, background: AMBAR }} /></span>
                  </li>
                ))}
                {conGente.length > 4 && <li className="text-[13px] text-gray-400">{es ? `y ${conGente.length - 4} más` : `and ${conGente.length - 4} more`}</li>}
              </ul>
            </>
          )}
          <p className="mt-2.5 flex items-center gap-2 text-[13px] text-gray-400 lado:mt-4 bajo:hidden"><Luz /> {cada === 1 ? (es ? 'Cada luz es una persona.' : 'Each light is one person.') : (es ? `Cada luz son ${gente(cada, lang)}.` : `Each light is ${gente(cada, lang)}.`)}</p>
          <div data-foco className={`${PIE} px-0.5 pt-3 lado:pt-5 bajo:pt-3 acostado:pt-1.5`}><Boton onClick={seguir} className="w-full py-3! text-base! acostado:py-2!">{ultimo ? t.resultado : t.siguiente} <ArrowRight size={18} /></Boton></div>
        </div>
      </div>
    </div>
  );
}
