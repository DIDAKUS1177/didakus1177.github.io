// Fondo de todo el sitio: una luna y un planeta con anillo en 3D, estrellas que
// titilan, cometas ocasionales y una ruta punteada. Va fijo y detrás del
// contenido, tenue para respetar la estética minimalista. Mientras carga el 3D
// (o sin WebGL) se ven sus versiones de trazo fino.
// La nave (Nave) también va al fondo, detrás del texto, en 3D, y se toca por cercanía:
// como el contenido la tapa, el clic se detecta en la ventana y se compara con su posición.
// Un clic en cualquier otro lado la hace disparar hacia ahí. Al tocarla se pilotea y
// empiezan a pasar asteroides (ver Combate.ts); si no, el cielo queda tranquilo.
import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { NaveTrazo } from './Ilustraciones';
import { crearCombate, type Combate, type TipoBlanco } from './Combate';
import Planeta3D from './espacio3d/Planeta3D';
import type { Piloto } from './espacio3d/estudio';
import { enFila, mostrada } from './espacio3d/fila';
import { puntoRonda, rondaActual } from './espacio3d/patrulla';

// Ruta de la nave en un lienzo de 1000 x 1000 que se estira a la pantalla.
const RUTA = 'M50,400 C230,300 470,340 650,240 S970,330 900,520 S400,540 240,700 S520,930 910,880';
const TRAMOS = 600;

type Punto = { x: number; y: number };
/**
 * La ruta en puntos a distancias iguales. Se calcula aquí porque preguntárselos al
 * SVG uno por uno traba un cuarto de segundo en un celular lento.
 */
const PUNTOS: Punto[] = (() => {
  const n = RUTA.match(/\d+/g)!.map(Number);
  const p = (i: number): Punto => ({ x: n[i], y: n[i + 1] });
  const finos: (Punto & { d: number })[] = [];
  let a = p(0);
  let b = p(2);
  for (let i = 4; i < n.length; i += 4) {
    const c = p(i);
    const fin = p(i + 2);
    for (let k = finos.length ? 1 : 0; k <= 200; k++) {
      const t = k / 200;
      const u = 1 - t;
      const en = (q: 'x' | 'y') => u ** 3 * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t ** 3 * fin[q];
      const x = en('x');
      const y = en('y');
      const antes = finos[finos.length - 1];
      finos.push({ x, y, d: antes ? antes.d + Math.hypot(x - antes.x, y - antes.y) : 0 });
    }
    b = { x: 2 * fin.x - c.x, y: 2 * fin.y - c.y }; // la curva que sigue arranca en la misma dirección
    a = fin;
  }
  const largo = finos[finos.length - 1].d;
  let j = 1;
  return Array.from({ length: TRAMOS + 1 }, (_, i) => {
    const d = (largo * i) / TRAMOS;
    while (j < finos.length - 1 && finos[j].d < d) j++;
    const de = finos[j - 1];
    const k = (d - de.d) / (finos[j].d - de.d);
    return { x: de.x + (finos[j].x - de.x) * k, y: de.y + (finos[j].y - de.y) * k };
  });
})();

// [x %, y %, radio, retraso s]
const ESTRELLAS: [number, number, number, number][] = [
  [6, 12, 1.6, 0], [14, 30, 1.2, 1.1], [22, 8, 1.4, 2.3], [31, 22, 1, 0.6], [38, 40, 1.5, 1.8],
  [47, 14, 1.1, 3], [55, 33, 1.6, 0.3], [63, 9, 1.2, 2.1], [71, 26, 1, 1.4], [79, 16, 1.5, 2.8],
  [88, 38, 1.2, 0.9], [94, 11, 1.4, 1.7], [9, 52, 1.3, 2.5], [18, 68, 1, 0.4], [27, 58, 1.5, 1.9],
  [35, 77, 1.2, 3.2], [44, 62, 1, 0.8], [52, 85, 1.5, 2.2], [61, 56, 1.2, 1.3], [69, 72, 1.4, 0.2],
  [77, 63, 1, 2.9], [85, 82, 1.5, 1.6], [93, 59, 1.2, 0.7], [4, 88, 1.4, 2], [13, 94, 1, 3.4],
  [24, 86, 1.2, 1.2], [41, 92, 1.5, 0.1], [58, 96, 1, 2.6], [74, 90, 1.3, 1.5], [90, 94, 1.1, 0.5],
];

/** Si ese elemento tiene texto a la vista o es parte de un gráfico. La barra no cuenta: tiene su propio fondo. */
const conTexto = (el: Element | null) => !!el && !el.closest('nav')
  && (!!el.closest('.recharts-wrapper') || [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && !!n.nodeValue?.trim()));

// --- La nave ------------------------------------------------------------------
// Dos modos. En "ruta" avanza por la ruta punteada según el scroll, y en la portada le da
// vueltas a la figura (ver espacio3d/patrulla.ts). Si haces clic cerca de ella
// da una pirueta con chispas y pasa a "libre": te sigue el cursor (a distancia,
// para no taparlo) hasta que la sueltes con el botón o con Esc, o hasta que dejes
// el mouse quieto unos segundos; entonces vuelve sola a su ruta.
// Un clic lejos de la nave la hace girar hacia ahí y disparar. Cada tanto cruza un
// asteroide; si el disparo le atina, explota.
type Modo = 'ruta' | 'libre' | 'vuelta';
type Chispa = { id: number; dx: number; dy: number };

const grados = (r: number) => (r * 180) / Math.PI;
const quieta = () => document.documentElement.dataset.movimiento === 'off';
const giroCorto = (de: number, a: number) => ((((a - de) % 360) + 540) % 360) - 180;

function Nave() {
  const posEl = useRef<HTMLDivElement>(null);
  const rotEl = useRef<HTMLDivElement>(null);
  const topEl = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const lienzo3d = useRef<HTMLCanvasElement>(null);
  const lienzoNave = useRef<HTMLCanvasElement>(null);
  const combate = useRef<Combate | null>(null);
  const piloto = useRef<Piloto | null>(null);
  const tocarRef = useRef<() => void>(() => {});
  const dispararRef = useRef<(x: number, y: number) => void>(() => {});
  const { scrollYProgress } = useScroll();
  const progreso = useSpring(scrollYProgress, { stiffness: 55, damping: 22, mass: 0.6 });

  // apunta: giro temporal hacia donde dispara; regresa: vuelve al angulo de la ruta
  const est = useRef({
    modo: 'ruta' as Modo, x: 0, y: 0, ang: 0, tx: 0, ty: 0, mov: 0, raf: 0,
    apunta: null as { ang: number; hasta: number } | null, regresa: false, ultimoDisparo: 0, disparado: false,
    acrobacia: 0, tresD: false, escala: 1, vuelta: -2.4, antes: 0, miro: 0, mirara: 0,
  });
  const capa = useRef<HTMLDivElement>(null);
  const [libre, setLibre] = useState(false);
  const [girando, setGirando] = useState(false);
  const [encima, setEncima] = useState(false);
  const [chispas, setChispas] = useState<Chispa[]>([]);
  const [aviso, setAviso] = useState<TipoBlanco | null>(null);
  const [nave3d, setNave3d] = useState(false);
  // En pantallas tactiles se "toca", no se hace clic
  const [tactil] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  const [lang, setLang] = useState<'es' | 'en'>(document.documentElement.lang === 'en' ? 'en' : 'es');

  useEffect(() => {
    const alCambiar = () => setLang(document.documentElement.lang === 'en' ? 'en' : 'es');
    window.addEventListener('idioma', alCambiar);
    return () => window.removeEventListener('idioma', alCambiar);
  }, []);

  // Punto de la ruta que corresponde a un avance (0 a 1), en pixeles de pantalla
  const puntoRuta = (v: number) => {
    const en = (k: number) => {
      const i = Math.min(TRAMOS - 1, Math.floor(k));
      const [de, hasta] = [PUNTOS[i], PUNTOS[i + 1]];
      return { x: de.x + (hasta.x - de.x) * (k - i), y: de.y + (hasta.y - de.y) * (k - i) };
    };
    const t = Math.max(0, Math.min(1, v)) * TRAMOS;
    const p = en(t);
    const a = en(Math.max(0, t - 1));
    const b = en(Math.min(TRAMOS, t + 1));
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      x: (p.x / 1000) * w,
      y: (p.y / 1000) * h,
      ang: grados(Math.atan2(((b.y - a.y) / 1000) * h, ((b.x - a.x) / 1000) * w)),
    };
  };

  /** Dónde le toca ir ahora: en la ronda de la portada o en su ruta. */
  const puesto = () => {
    const r = rondaActual();
    return r ? puntoRonda(r, est.current.vuelta) : { ...puntoRuta(progreso.get()), escala: 1 };
  };

  // Sobre un texto se atenúa, igual que la luna, para que se pueda leer
  const mirar = () => {
    const e = est.current;
    const ahora = performance.now();
    if (!capa.current) return;
    if (ahora - e.miro < 170) {
      // y una última vez cuando se detiene
      if (!e.mirara) e.mirara = window.setTimeout(() => { e.mirara = 0; mirar(); }, 200);
      return;
    }
    e.miro = ahora;
    const [dx, dy] = window.innerWidth < 640 ? [30, 18] : [52, 30];
    // piloteada o en la ronda de la portada siempre se ve completa
    const suelta = e.modo === 'libre' || rondaActual() !== null;
    capa.current.toggleAttribute('data-tapado', !suelta && [-1, -0.33, 0.33, 1].some((i) => [-1, 0, 1].some((j) => conTexto(document.elementFromPoint(e.x + dx * i, e.y + dy * j)))));
  };

  const pintar = () => {
    const e = est.current;
    mirar();
    if (posEl.current) posEl.current.style.transform = `translate(${e.x}px, ${e.y}px) scale(${e.escala.toFixed(3)})`;
    if (rotEl.current) rotEl.current.style.transform = `rotate(${e.ang}deg)`;
    if (topEl.current) topEl.current.style.transform = `translate(${e.x}px, ${e.y}px)`;
    piloto.current?.mover();
  };

  const detener = () => cancelAnimationFrame(est.current.raf);

  const bucle = () => {
    const e = est.current;
    const ahora = performance.now();
    const dt = e.antes ? Math.min(0.05, (ahora - e.antes) / 1000) : 0.016;
    e.antes = ahora;
    const ronda = rondaActual() !== null;
    if (quieta()) {
      // en pausa no vuela: queda en su sitio
      Object.assign(e, puesto());
      e.modo = 'ruta';
      e.apunta = null;
      e.regresa = false;
      setLibre(false);
      combate.current?.jugar(false);
      e.antes = 0;
      pintar();
      return;
    }
    if (ronda) e.vuelta += dt * 0.42;
    if (e.modo !== 'ruta') e.escala += (1 - e.escala) * 0.08;
    if (e.modo === 'libre') {
      // Se coloca a 90 px del cursor, del lado por el que llegó, y lo mira
      const dx = e.x - e.tx;
      const dy = e.y - e.ty;
      const d = Math.hypot(dx, dy) || 1;
      const metaX = e.tx + (dx / d) * 90;
      const metaY = e.ty + (dy / d) * 90;
      e.x += (metaX - e.x) * 0.07;
      e.y += (metaY - e.y) * 0.07;
      const mira = grados(Math.atan2(e.ty - e.y, e.tx - e.x));
      e.ang += giroCorto(e.ang, mira) * 0.1;
      if (performance.now() - e.mov > 9000) volver();
    } else if (e.modo === 'vuelta') {
      const r = puesto();
      const falta = Math.hypot(r.x - e.x, r.y - e.y);
      e.x += (r.x - e.x) * 0.08;
      e.y += (r.y - e.y) * 0.08;
      e.escala += (r.escala - e.escala) * 0.08;
      // de lejos mira hacia donde va; al llegar toma el rumbo que sigue
      e.ang += giroCorto(e.ang, falta > 90 ? grados(Math.atan2(r.y - e.y, r.x - e.x)) : r.ang) * 0.12;
      // en la ronda el sitio se va moviendo: basta con alcanzarlo
      if (falta < (ronda ? 14 : 6)) e.modo = 'ruta';
    } else {
      if (ronda) {
        const r = puesto();
        e.x = r.x; e.y = r.y; e.escala = r.escala;
        if (!e.apunta && !e.regresa) e.ang += giroCorto(e.ang, r.ang) * 0.2;
      }
      // En su ruta: gira hacia donde dispara y, al terminar, retoma el rumbo de la ruta
      if (e.apunta) {
        if (performance.now() < e.apunta.hasta) {
          e.ang += giroCorto(e.ang, e.apunta.ang) * 0.32;
        } else {
          e.apunta = null;
          e.regresa = true;
        }
      }
      if (!e.apunta && e.regresa) {
        const r = puesto();
        const d = giroCorto(e.ang, r.ang);
        e.ang += d * 0.16;
        if (Math.abs(d) < 0.6) { e.ang = r.ang; e.regresa = false; }
      }
    }
    pintar();
    if (e.modo !== 'ruta' || e.apunta || e.regresa || ronda) e.raf = requestAnimationFrame(bucle);
    else e.antes = 0;
  };

  const volver = () => {
    const e = est.current;
    if (e.modo === 'ruta') return;
    e.modo = 'vuelta';
    setLibre(false);
    combate.current?.jugar(false);
    detener();
    e.raf = requestAnimationFrame(bucle);
  };

  // Posicion segun el scroll (solo en modo ruta)
  useEffect(() => {
    const colocar = (v: number) => {
      const e = est.current;
      if (e.modo !== 'ruta' || rondaActual()) return;
      const r = puntoRuta(v);
      e.x = r.x; e.y = r.y; e.escala = 1;
      if (!e.apunta && !e.regresa) e.ang = r.ang; // si esta apuntando, el giro lo lleva el bucle
      pintar();
    };
    colocar(progreso.get());
    const quitar = progreso.on('change', colocar);
    const alRedimensionar = () => {
      if (rondaActual() && quieta()) bucle();
      else colocar(progreso.get());
    };
    // Al entrar a la portada empieza la ronda; al salir vuelve a su ruta
    let enRonda = false;
    const alRondar = () => {
      const e = est.current;
      const hay = rondaActual() !== null;
      if (hay === enRonda) return;
      const recien = e.antes === 0 && !enRonda && !e.mov;
      enRonda = hay;
      detener();
      if (e.modo === 'ruta' && !recien && !quieta()) e.modo = 'vuelta';
      if (recien) Object.assign(e, puesto());
      e.raf = requestAnimationFrame(bucle);
    };
    alRondar();
    window.addEventListener('ronda', alRondar);
    window.addEventListener('scroll', alRondar, { passive: true });
    window.addEventListener('resize', alRedimensionar);
    return () => {
      quitar();
      window.removeEventListener('ronda', alRondar);
      window.removeEventListener('scroll', alRondar);
      window.removeEventListener('resize', alRedimensionar);
      window.clearTimeout(est.current.mirara);
      est.current.mirara = 0;
      detener();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progreso]);

  // El cursor (o el dedo) es la meta de la nave en modo libre. Como la nave va
  // detras del contenido, la cercania se mide aqui y no con eventos del elemento;
  // un enlace, boton o campo nunca cuenta como toque a la nave ni como disparo.
  useEffect(() => {
    const CONTROL = 'a, button, input, select, textarea, summary, label, [role="button"], [contenteditable="true"]';
    const esInteractivo = (el: Element | null) => !!el?.closest?.(`${CONTROL}, [data-sin-disparo]`);
    const cerca = (ev: MouseEvent | PointerEvent) => {
      const e = est.current;
      if (Math.hypot(ev.clientX - e.x, ev.clientY - e.y) > (e.tresD ? 62 : 52)) return false;
      return !esInteractivo(ev.target as Element | null);
    };
    const mover = (ev: PointerEvent) => {
      const e = est.current;
      e.tx = ev.clientX;
      e.ty = ev.clientY;
      e.mov = performance.now();
      const sobre = !quieta() && cerca(ev);
      setEncima((prev) => (prev === sobre ? prev : sobre));
      document.body.classList.toggle('sobre-nave', sobre);
    };
    // Un "toque" es pulsar y soltar casi en el mismo punto. Se mide con eventos de
    // puntero y no con "click": Safari en iPhone no manda "click" desde zonas en blanco.
    let toque: { id: number; x: number; y: number; t: number } | null = null;
    const abajo = (ev: PointerEvent) => {
      toque = ev.button === 0 ? { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now() } : null;
    };
    const arriba = (ev: PointerEvent) => {
      const t0 = toque;
      toque = null;
      if (!t0 || t0.id !== ev.pointerId) return;
      if (Math.hypot(ev.clientX - t0.x, ev.clientY - t0.y) > 10 || performance.now() - t0.t > 800) return;
      if (quieta()) return; // en pausa ni se pilotea ni se dispara
      // si lo que se toca es algo que vuela junto a la nave, es un disparo
      const junto = cerca(ev);
      if (junto && !combate.current?.hayBlanco(ev.clientX, ev.clientY)) { tocarRef.current(); return; }
      // Dispara con cualquier toque en zona libre. No cuenta un enlace o boton, un
      // texto recien seleccionado ni algo con cursor de mano (tarjetas que se abren al tocarlas).
      // Las escenas 3D (data-sin-disparo) se manejan solas, salvo que se toque algo que vuela.
      const el = ev.target as Element | null;
      if (!el || el.closest(CONTROL)) return;
      const escena = el.closest('[data-sin-disparo]');
      if (escena && !combate.current?.hayBlanco(ev.clientX, ev.clientY)) return;
      if (window.getSelection()?.toString()) return;
      // (junto a la nave el cursor siempre es de mano: ahí no dice nada)
      if (!escena && !junto && getComputedStyle(el).cursor === 'pointer') return;
      dispararRef.current(ev.clientX, ev.clientY);
    };
    const cancelar = () => { toque = null; };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') volver(); };
    window.addEventListener('pointermove', mover, { passive: true });
    window.addEventListener('pointerdown', mover, { passive: true });
    window.addEventListener('pointerdown', abajo, { passive: true });
    window.addEventListener('pointerup', arriba, { passive: true });
    window.addEventListener('pointercancel', cancelar, { passive: true });
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerdown', mover);
      window.removeEventListener('pointerdown', abajo);
      window.removeEventListener('pointerup', arriba);
      window.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('keydown', tecla);
      document.body.classList.remove('sobre-nave');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Disparos y lo que cruza la pantalla. El lienzo va encima del contenido pero sin
  // recibir clics; la nave solo le da su posicion y su rumbo. Un aviso anuncia lo
  // primero que pasa (y las novedades: el gigante y el ovni).
  useEffect(() => {
    const el = lienzo.current;
    if (!el) return;
    const vistos = new Set<TipoBlanco>();
    let quitarAviso = 0;
    const c = crearCombate({
      lienzo: el,
      nave: () => {
        const e = est.current;
        const ancho = lienzoNave.current?.clientWidth ?? 0;
        return { x: e.x, y: e.y, ang: e.ang, nariz: e.tresD && ancho ? ancho * 0.39 : 36 };
      },
      pausado: quieta,
      alAparecer: (tipo) => {
        if (vistos.has(tipo)) return;
        const primero = vistos.size === 0 && !est.current.disparado;
        vistos.add(tipo);
        if (!primero && tipo !== 'gigante' && tipo !== 'ovni') return;
        window.clearTimeout(quitarAviso);
        setAviso(tipo);
        quitarAviso = window.setTimeout(() => setAviso(null), 6500);
      },
    });
    combate.current = c;
    const lanzar = () => c.lanzar('roca');
    window.addEventListener('lanzar-asteroide', lanzar);
    // Los modelos 3D se cargan cuando la página ya está lista; lo primero llega
    // a los pocos segundos y para entonces suelen estar
    let vivo = true;
    const cargar3d = window.setTimeout(() => {
      import('./espacio3d/flota')
        .then(({ crearFlota }) => (vivo && lienzo3d.current ? crearFlota(lienzo3d.current, () => vivo) : null))
        .then((vista) => {
          if (!vista || !vivo) { vista?.destruir(); return; }
          c.usar3D(vista);
          // si el equipo le quita el 3D (un celular guarda pocos a la vez), sigue con los de trazo
          lienzo3d.current?.addEventListener('webglcontextlost', () => { if (vivo) c.usar3D(null); }, { once: true });
        })
        .catch(() => {});
    }, 2500);
    return () => {
      vivo = false;
      window.clearTimeout(cargar3d);
      window.removeEventListener('lanzar-asteroide', lanzar);
      window.clearTimeout(quitarAviso);
      c.destruir();
      combate.current = null;
    };
  }, []);

  // La nave 3D; hasta que carga (o sin WebGL) se ve la de trazo
  useEffect(() => {
    let vivo = true;
    mostrada
      .then(() => import('./espacio3d/estudio'))
      .then(({ pilotar }) => enFila(() => 1, async () => {
        if (!vivo || !lienzoNave.current) return;
        piloto.current = pilotar(
          lienzoNave.current,
          () => ({ x: est.current.x, y: est.current.y, ang: est.current.ang, acrobacia: est.current.acrobacia }),
          () => { if (vivo) { est.current.tresD = true; setNave3d(true); } },
        );
        await piloto.current?.lista;
      }))
      .catch(() => {});
    return () => {
      vivo = false;
      piloto.current?.quitar();
      piloto.current = null;
    };
  }, []);

  const alDisparar = (x: number, y: number) => {
    const c = combate.current;
    const e = est.current;
    const ahora = performance.now();
    if (!c || ahora - e.ultimoDisparo < 140) return;
    e.ultimoDisparo = ahora;
    e.disparado = true;
    setAviso(null);
    // En su ruta la nave gira hacia el blanco; en modo libre ya mira al cursor
    if (e.modo === 'ruta') {
      e.apunta = { ang: c.apuntar(x, y), hasta: ahora + 450 };
      e.regresa = false;
      detener();
      e.raf = requestAnimationFrame(bucle);
    }
    window.setTimeout(() => combate.current?.disparar(x, y), 90);
  };

  dispararRef.current = alDisparar;

  const alTocar = () => {
    const e = est.current;
    // Pirueta y chispas
    e.acrobacia = performance.now();
    setGirando(false);
    requestAnimationFrame(() => setGirando(true));
    window.setTimeout(() => setGirando(false), 1000);
    const nuevas = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const r = 40 + Math.random() * 46;
      return { id: performance.now() + i, dx: Math.cos(a) * r, dy: Math.sin(a) * r };
    });
    setChispas(nuevas);
    window.setTimeout(() => setChispas([]), 900);
    // Alterna el modo
    if (e.modo === 'ruta' || e.modo === 'vuelta') {
      e.modo = 'libre';
      e.apunta = null;
      e.regresa = false;
      e.mov = performance.now();
      if (!e.tx && !e.ty) { e.tx = e.x + 120; e.ty = e.y + 80; }
      setLibre(true);
      combate.current?.jugar(true);
      detener();
      e.raf = requestAnimationFrame(bucle);
    } else {
      volver();
    }
  };

  tocarRef.current = alTocar;

  const disparo = lang === 'es' ? (tactil ? 'toca para dispararle' : 'haz clic para dispararle') : (tactil ? 'tap to shoot it' : 'click to shoot it');
  const texto = {
    es: {
      pista: libre ? 'Haz clic para soltarme' : '¡Haz clic y pilotéame!', soltar: 'Devolver la nave a su ruta',
      avisos: {
        roca: `Pasa un asteroide: ${disparo}`, cometa: `Pasa un cometa: ${disparo}`, satelite: `Pasa un satélite viejo: ${disparo}`,
        gigante: 'Asteroide gigante: rómpelo parte por parte', ovni: '¡Un ovni! Necesita tres disparos',
      },
    },
    en: {
      pista: libre ? 'Click to let me go' : 'Click and fly me!', soltar: 'Send the ship back to its route',
      avisos: {
        roca: `An asteroid is passing: ${disparo}`, cometa: `A comet is passing: ${disparo}`, satelite: `An old satellite drifts by: ${disparo}`,
        gigante: 'Giant asteroid: break it piece by piece', ovni: 'A UFO! It takes three hits',
      },
    },
  }[lang];

  return (
    <>
      {/* Capa de fondo: la nave va detras del contenido y no tapa el texto. Queda un
          poco por delante del resto del fondo y de la franja oscura de Proyectos */}
      <div ref={capa} aria-hidden="true" className="fondo-espacial fixed inset-0 -z-[8] pointer-events-none print:hidden text-brand transition-opacity duration-300 data-tapado:opacity-30">
        <div ref={posEl} className="absolute left-0 top-0 will-change-transform">
          <div className="-translate-x-1/2 -translate-y-1/2 relative w-[96px] h-[64px] flex items-center justify-center">
            {!nave3d && (
              <div ref={rotEl} className={`absolute inset-0 flex items-center justify-center ${girando ? 'nave-pirueta' : ''}`}>
                <svg
                  viewBox="-40 -26 80 52"
                  width="92"
                  height="60"
                  className={`nave-bob overflow-visible transition-[filter,scale] duration-200 ${encima ? 'scale-[1.18] nave-caliente' : ''}`}
                  style={{ opacity: 0.85 }}
                >
                  <NaveTrazo />
                </svg>
              </div>
            )}
            <div className="nave-bob absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <canvas
                ref={lienzoNave}
                className={`block w-[96px] h-[96px] sm:w-[164px] sm:h-[164px] transition-[filter,scale] duration-200 ${encima ? 'scale-[1.14] nave-caliente' : ''} ${nave3d ? '' : 'opacity-0'}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Capa superior, sin clics: lo que cruza y los disparos (encima del contenido,
          debajo de la barra), la pista, las chispas y el boton para soltarla */}
      <div className="fondo-espacial fixed inset-0 z-50 pointer-events-none print:hidden text-brand">
        <canvas ref={lienzo3d} aria-hidden="true" className="absolute inset-0 w-full h-full" />
        <canvas ref={lienzo} aria-hidden="true" className="absolute inset-0 w-full h-full" />
        <div ref={topEl} className="absolute left-0 top-0 will-change-transform">
          {chispas.map((c) => (
            <span key={c.id} className="chispa" style={{ ['--dx' as string]: `${c.dx}px`, ['--dy' as string]: `${c.dy}px` }} />
          ))}
          {encima && (
            <span className="absolute left-0 top-0 -translate-x-1/2 -translate-y-[58px] whitespace-nowrap rounded-full bg-white text-gray-900 text-[11px] font-semibold px-3 py-1 shadow-lg">
              {texto.pista}
            </span>
          )}
        </div>

        {aviso && (
          <div
            aria-hidden="true"
            className={`fixed left-5 ${libre ? 'bottom-[4.5rem]' : 'bottom-5'} max-w-[calc(100vw-6.5rem)] rounded-full bg-white text-gray-900 text-[13px] sm:text-sm font-semibold leading-tight px-4 py-2 shadow-lg`}
          >
            {texto.avisos[aviso]}
          </div>
        )}

        {libre && (
          <button
            type="button"
            onClick={volver}
            className="pointer-events-auto fixed bottom-5 left-5 rounded-full bg-white text-gray-900 text-sm font-semibold px-4 py-2 shadow-lg hover:opacity-85 transition-opacity"
          >
            {texto.soltar} · Esc
          </button>
        )}
      </div>
    </>
  );
}

// --- Fondo ---------------------------------------------------------------------
// La luna y Saturno van detrás del contenido. Cuando les pasa texto por encima se
// atenúan para que se lea, y al quedar libres vuelven a verse.
function useAtenuar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let reloj = 0;
    let final = 0;
    // una cuadrícula de puntos, con los bordes incluidos
    const tapado = (r: DOMRect) => {
      const filas = Math.ceil(r.height / 14);
      const columnas = Math.ceil(r.width / 26);
      for (let i = 0; i <= filas; i++) {
        for (let j = 0; j <= columnas; j++) {
          if (conTexto(document.elementFromPoint(r.left + (r.width * j) / columnas, r.top + (r.height * i) / filas))) return true;
        }
      }
      return false;
    };
    const mirar = () => {
      reloj = 0;
      const r = ref.current?.getBoundingClientRect();
      if (r?.width) ref.current!.toggleAttribute('data-tapado', tapado(r));
    };
    const pedir = () => {
      if (!reloj) reloj = window.setTimeout(mirar, 110);
      // lo que entra con animación termina de acomodarse después de parar
      window.clearTimeout(final);
      final = window.setTimeout(mirar, 900);
    };
    pedir();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    // al cambiar de página o cargar algo cambia el alto del documento
    const alto = new ResizeObserver(pedir);
    alto.observe(document.body);
    return () => {
      window.clearTimeout(reloj);
      window.clearTimeout(final);
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
      alto.disconnect();
    };
  }, []);
  return ref;
}

/** `calma`: solo las estrellas, para las páginas de lectura. */
export function FondoEspacial({ nave, calma }: { nave: boolean; calma?: boolean }) {
  const { scrollYProgress } = useScroll();
  const yLuna = useTransform(scrollYProgress, [0, 1], ['0vh', '-45vh']);
  const yPlaneta = useTransform(scrollYProgress, [0, 1], ['0vh', '-25vh']);
  const luna = useAtenuar();
  const planeta = useAtenuar();

  return (
    <>
      <div aria-hidden="true" className="fondo-espacial fixed inset-0 -z-10 overflow-hidden pointer-events-none print:hidden text-white">
        {/* Ruta punteada de la nave */}
        {nave && (
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="fondo-suelto absolute inset-0 w-full h-full">
            <path
              d={RUTA}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.13"
              strokeWidth="1.3"
              strokeDasharray="2 10"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}

        {/* Estrellas */}
        <svg className="absolute inset-0 w-full h-full">
          {ESTRELLAS.map(([x, y, r, d], i) => (
            <circle key={i} className="ilu-titila" cx={`${x}%`} cy={`${y}%`} r={r} fill="currentColor" style={{ animationDelay: `${d}s` }} />
          ))}
        </svg>

        {/* Luna */}
        <motion.div ref={luna} style={{ y: yLuna }} hidden={calma} className="fondo-suelto absolute right-[5vw] top-[16vh] w-[96px] sm:w-[150px] opacity-50 sm:opacity-70 data-tapado:opacity-[0.22] transition-opacity duration-500">
          <Planeta3D cuerpo="luna" className="w-full aspect-square">
            <svg viewBox="0 0 160 160" className="absolute inset-0 w-full h-full" fill="none" stroke="currentColor" strokeWidth="1.3">
              <circle cx="80" cy="80" r="62" fill="currentColor" fillOpacity="0.045" strokeOpacity="0.4" />
              <path d="M80 18a62 62 0 0 1 0 124a46 62 0 0 0 0 -124z" fill="currentColor" fillOpacity="0.06" stroke="none" />
              <circle cx="58" cy="62" r="11" strokeOpacity="0.28" />
              <circle cx="96" cy="100" r="15" strokeOpacity="0.28" />
              <circle cx="104" cy="50" r="6" strokeOpacity="0.28" />
              <circle cx="62" cy="108" r="5" strokeOpacity="0.28" />
            </svg>
          </Planeta3D>
        </motion.div>

        {/* Planeta con anillo */}
        <motion.div ref={planeta} style={{ y: yPlaneta }} hidden={calma} className="fondo-suelto absolute left-[3vw] top-[62vh] w-[120px] sm:w-[220px] opacity-40 sm:opacity-60 data-tapado:opacity-20 transition-opacity duration-500">
          <Planeta3D cuerpo="saturno" className="w-full aspect-[2/1]">
            <svg viewBox="0 0 200 140" className="absolute inset-0 w-full h-full" fill="none" stroke="currentColor" strokeWidth="1.3">
              <circle cx="100" cy="70" r="38" fill="currentColor" fillOpacity="0.045" strokeOpacity="0.4" />
              <path d="M70 58q30 10 60 0M66 76q34 12 68 0" strokeOpacity="0.22" />
              <ellipse cx="100" cy="70" rx="86" ry="20" transform="rotate(-16 100 70)" strokeOpacity="0.4" />
            </svg>
          </Planeta3D>
        </motion.div>

        {/* Cometas ocasionales */}
        {nave && <span className="cometa" style={{ top: '14%', animationDelay: '2s' }} />}
        {nave && <span className="cometa" style={{ top: '48%', animationDelay: '9s', animationDuration: '13s' }} />}
      </div>

      {nave && typeof document !== 'undefined' && <Nave />}
    </>
  );
}
