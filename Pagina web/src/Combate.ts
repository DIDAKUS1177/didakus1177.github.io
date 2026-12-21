// Disparos y cosas que cruzan el espacio: asteroides (también uno gigante que se
// rompe por partes), cometas, satélites y platillos. Aquí viven la física, los
// choques y los efectos (balas, chispas, ondas) sobre un <canvas> 2D que va
// encima del contenido (y debajo de la barra), sin recibir clics. Los objetos en
// sí los dibuja en 3D espacio3d/flota.ts; mientras carga (o sin WebGL) se ven
// con trazos. Con la pantalla vacía no corre ningún cuadro de animación.

export type EstadoNave = { x: number; y: number; ang: number; nariz: number }; // ang en grados, hacia donde mira
export type TipoBlanco = 'roca' | 'gigante' | 'cometa' | 'satelite' | 'ovni';
export type ParteModelo = { c: [number, number, number]; r: number; nucleo?: boolean }; // en radios del blanco
type Quat = [number, number, number, number];
type Vec = [number, number, number];

export type Blanco = {
  id: number; tipo: TipoBlanco; variante: number;
  x: number; y: number; vx: number; vy: number; r: number;
  q: Quat; eje: Vec; giro: number;           // orientación y cómo gira
  edad: number; toques: number; fase: number; base: number; sacudida: number;
  partes: ParteModelo[]; vivas: boolean[];
  forma: [number, number][];                 // contorno para el dibujo sin 3D
};

export type Vista3D = {
  partes: (tipo: TipoBlanco, variante: number) => ParteModelo[];
  sincronizar: (blancos: Blanco[], t: number, dt: number) => void;
  romper: (b: Blanco, parte: number, vx: number, vy: number) => void;
  estallar: (b: Blanco) => void;
  ocupado: () => boolean;
  vaciar: () => void;
  destruir: () => void;
};

export type Combate = {
  /** Grados hacia donde saldría un disparo al hacer clic en (cx, cy). */
  apuntar: (cx: number, cy: number) => number;
  disparar: (cx: number, cy: number) => void;
  lanzar: (tipo?: TipoBlanco) => void;
  /** Con null vuelve al dibujo de trazo. */
  usar3D: (vista: Vista3D | null) => void;
  hayBlanco: (x: number, y: number) => boolean;
  /** Foto del estado, para revisar el comportamiento desde la consola. */
  estado: () => { blancos: { tipo: TipoBlanco; x: number; y: number; r: number; partes: number }[]; balas: number; particulas: number };
  destruir: () => void;
};

type Opciones = {
  lienzo: HTMLCanvasElement;
  nave: () => EstadoNave;
  pausado: () => boolean;
  alAparecer?: (tipo: TipoBlanco) => void;
};

type Bala = { x: number; y: number; px: number; py: number; vx: number; vy: number; vida: number; meta: { id: number; parte: number } | null };
type Tono = 'roca' | 'hielo' | 'oro' | 'verde' | 'lava';
type Particula = {
  clase: 'chispa' | 'trozo' | 'anillo' | 'destello' | 'fogonazo'; x: number; y: number; vx: number; vy: number;
  vida: number; max: number; r: number; r0: number; rot: number; vrot: number; tono: Tono; c: number;
};

const TAU = Math.PI * 2;
const VEL_BALA = 1700;  // px por segundo
const LARGO_BALA = 34;
const MAX_BLANCOS = 2;
const AYUDA = 38;       // un clic a menos de r + AYUDA de algo manda la bala a su encuentro
const ORDEN: TipoBlanco[] = ['roca', 'cometa', 'gigante', 'satelite', 'ovni']; // las primeras, para verlas todas
const PESOS: [TipoBlanco, number][] = [['roca', 0.34], ['cometa', 0.2], ['gigante', 0.18], ['satelite', 0.14], ['ovni', 0.14]];

// Colores como "r,g,b" para poder darles transparencia. En oscuro todo suma luz.
const PALETA = {
  claro: {
    roca: '51,65,85', halo: '255,255,255', bala: '13,148,136', nucleo: '29,78,216', anillo: '29,78,216', destello: '29,78,216', aditivo: false,
    tonos: {
      roca: ['180,83,9', '120,72,40', '29,78,216'], hielo: ['14,116,194', '8,145,178', '29,78,216'], oro: ['180,120,10', '202,138,4', '29,78,216'],
      verde: ['13,148,136', '21,128,61', '126,34,206'], lava: ['220,38,38', '234,88,12', '202,138,4'],
    } satisfies Record<Tono, string[]>,
  },
  oscuro: {
    roca: '203,213,225', halo: '11,20,38', bala: '94,234,212', nucleo: '255,255,255', anillo: '103,232,249', destello: '103,232,249', aditivo: true,
    tonos: {
      roca: ['251,191,36', '214,160,120', '255,255,255'], hielo: ['186,230,253', '103,232,249', '255,255,255'], oro: ['253,224,71', '251,191,36', '255,255,255'],
      verde: ['94,234,212', '134,239,172', '232,121,249'], lava: ['255,122,30', '251,191,36', '255,236,180'],
    } satisfies Record<Tono, string[]>,
  },
};
type Paleta = typeof PALETA.claro;

const rgba = (rgb: string, a: number) => `rgba(${rgb},${a})`;
const suave = (t: number) => 1 - (1 - t) * (1 - t);
const azar = (a: number, b: number) => a + Math.random() * (b - a);

// --- Giros en 3D --------------------------------------------------------------
const normal = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const producto = ([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];
const giroEje = (eje: Vec, ang: number): Quat => {
  const s = Math.sin(ang / 2);
  return [eje[0] * s, eje[1] * s, eje[2] * s, Math.cos(ang / 2)];
};
const rotar = ([x, y, z, w]: Quat, [vx, vy, vz]: Vec): Vec => {
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)];
};

/** Dónde se ve en pantalla la parte i de un blanco (z > 0: del lado de quien mira). */
const proyectar = (b: Blanco, i: number) => {
  const p = b.partes[i];
  const [x, y, z] = rotar(b.q, p.c);
  return { x: b.x + x * b.r, y: b.y - y * b.r, z, r: p.r * b.r };
};

function distSegmento(cx: number, cy: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l2)) : 0;
  return Math.hypot(cx - (ax + t * dx), cy - (ay + t * dy));
}

/** En qué punto (0 a 1) el tramo entra al círculo; null si no lo toca. */
function entrada(cx: number, cy: number, r: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  if (!a) return null;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

// Tiempo en que una bala que sale de (ox, oy) alcanza algo que está en (x, y) y se mueve; null si no.
function interceptar(ox: number, oy: number, x: number, y: number, vx: number, vy: number) {
  const dx = x - ox;
  const dy = y - oy;
  const a = vx * vx + vy * vy - VEL_BALA * VEL_BALA;
  const b = 2 * (dx * vx + dy * vy);
  const c = dx * dx + dy * dy;
  const disc = b * b - 4 * a * c;
  if (Math.abs(a) < 1e-6 || disc < 0) return null;
  const s = Math.sqrt(disc);
  const t = [(-b - s) / (2 * a), (-b + s) / (2 * a)].filter((v) => v > 0).sort((p, q) => p - q)[0];
  return t === undefined ? null : t;
}

// Sin 3D las partes se inventan aquí, parecidas a las del modelo
function partesDeTrazo(tipo: TipoBlanco): ParteModelo[] {
  if (tipo === 'gigante') {
    const n = 14;
    return [
      ...Array.from({ length: n }, (_, k): ParteModelo => {
        const y = 1 - (2 * (k + 0.5)) / n;
        const r = Math.sqrt(1 - y * y);
        return { c: [Math.cos(k * 2.39996) * r * 0.74, y * 0.74, Math.sin(k * 2.39996) * r * 0.74], r: 0.4 };
      }),
      { c: [0, 0, 0], r: 0.36, nucleo: true },
    ];
  }
  if (tipo === 'satelite') {
    return [{ c: [0, 0, 0], r: 0.45, nucleo: true }, { c: [-1.15, 0, 0], r: 0.52 }, { c: [1.15, 0, 0], r: 0.52 }, { c: [0, 0.62, 0], r: 0.32 }];
  }
  return [{ c: [0, 0, 0], r: tipo === 'cometa' ? 1.15 : tipo === 'ovni' ? 1.1 : 0.95 }];
}

const TONO_DE: Record<TipoBlanco, Tono> = { roca: 'roca', gigante: 'lava', cometa: 'hielo', satelite: 'oro', ovni: 'verde' };

let consulta: ((x: number, y: number) => boolean) | null = null;
/** true si en ese punto de la pantalla hay algo a lo que disparar. */
export const blancoEn = (x: number, y: number) => consulta?.(x, y) ?? false;

export function crearCombate(opc: Opciones): Combate {
  const { lienzo } = opc;
  const ctx = lienzo.getContext('2d') as CanvasRenderingContext2D;
  let vista: Vista3D | null = null;
  let ancho = 0;
  let alto = 0;
  const balas: Bala[] = [];
  const blancos: Blanco[] = [];
  const parts: Particula[] = [];
  let raf = 0;
  let ultimo = 0;
  let temporizador = 0;
  let proximo = 0;           // cuándo toca el siguiente (ms)
  let ultimoLanzamiento = 0;
  let turno = 0;
  let ultimoId = 0;

  const medir = () => {
    const dpr = Math.min(1.75, window.devicePixelRatio || 1);
    ancho = lienzo.clientWidth;
    alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const fuera = (x: number, y: number, m: number) => x < -m || x > ancho + m || y < -m || y > alto + m;

  // --- Qué hay bajo un punto ------------------------------------------------------
  const alcance = (b: Blanco) => (b.tipo === 'gigante' ? b.r * 1.05 : b.tipo === 'satelite' ? b.r * 1.75 : b.r + AYUDA);

  /** La pieza que está en (x, y): la de más adelante; si ninguna, la más cercana. */
  const piezaEn = (b: Blanco, x: number, y: number) => {
    let dentro = -1, frente = -Infinity, cerca = -1, falta = Infinity;
    b.partes.forEach((_, i) => {
      if (!b.vivas[i]) return;
      const p = proyectar(b, i);
      const d = Math.hypot(x - p.x, y - p.y) - p.r;
      if (d <= 0 && p.z > frente) { frente = p.z; dentro = i; }
      if (d < falta) { falta = d; cerca = i; }
    });
    return dentro >= 0 ? dentro : cerca;
  };

  const hayBlanco = (x: number, y: number) => blancos.some((b) => {
    if (b.partes.length === 1) return Math.hypot(x - b.x, y - b.y) < b.r * b.partes[0].r + 14;
    return b.partes.some((_, i) => {
      if (!b.vivas[i]) return false;
      const p = proyectar(b, i);
      return Math.hypot(x - p.x, y - p.y) < p.r + 8;
    });
  });

  // --- Disparo ---------------------------------------------------------------------
  // Sale de la punta de la nave hacia el clic. Si el clic cae sobre algo, la bala va
  // a donde estará cuando llegue; si ese algo tiene partes, va a la parte tocada.
  const objetivo = (cx: number, cy: number) => {
    const n = opc.nave();
    let tx = cx, ty = cy;
    let meta: Bala['meta'] = null;
    let elegido: Blanco | null = null;
    let mejor = 1;
    for (const b of blancos) {
      const k = Math.hypot(cx - b.x, cy - b.y) / alcance(b);
      if (k < mejor) { mejor = k; elegido = b; }
    }
    if (elegido) {
      tx = elegido.x;
      ty = elegido.y;
      if (elegido.partes.length > 1) {
        const i = piezaEn(elegido, cx, cy);
        if (i >= 0) {
          const p = proyectar(elegido, i);
          tx = p.x;
          ty = p.y;
          meta = { id: elegido.id, parte: i };
        }
      }
      const t = interceptar(n.x, n.y, tx, ty, elegido.vx, elegido.vy);
      if (t !== null) { tx += elegido.vx * t; ty += elegido.vy * t; }
    }
    const ang = Math.atan2(ty - n.y, tx - n.x);
    return { ang, ox: n.x + Math.cos(ang) * n.nariz, oy: n.y + Math.sin(ang) * n.nariz, meta };
  };

  const nueva = (p: Partial<Particula> & Pick<Particula, 'clase' | 'x' | 'y' | 'vida'>): Particula => ({
    vx: 0, vy: 0, max: p.vida, r: 0, r0: 0, rot: 0, vrot: 0, tono: 'roca', c: 0, ...p,
  });

  const disparar = (cx: number, cy: number) => {
    if (opc.pausado() || !ancho) return;
    const { ang, ox, oy, meta } = objetivo(cx, cy);
    balas.push({ x: ox, y: oy, px: ox, py: oy, vx: Math.cos(ang) * VEL_BALA, vy: Math.sin(ang) * VEL_BALA, vida: 1.7, meta });
    parts.push(nueva({ clase: 'fogonazo', x: ox, y: oy, vida: 0.11, r: 17 }));
    acelerar();
    encender();
  };

  // --- Lo que cruza la pantalla -------------------------------------------------------
  const elegirTipo = (): TipoBlanco => {
    let tipo: TipoBlanco | undefined = ORDEN[turno++];
    if (!tipo) {
      let suerte = Math.random();
      tipo = PESOS.find(([, p]) => (suerte -= p) <= 0)?.[0] ?? 'roca';
    }
    return tipo === 'gigante' && blancos.some((b) => b.tipo === 'gigante') ? 'roca' : tipo;
  };

  const lanzar = (forzado?: TipoBlanco) => {
    if (!ancho || (!forzado && blancos.length >= MAX_BLANCOS)) return;
    const tipo = forzado ?? elegirTipo();
    const esc = Math.max(0.7, Math.min(1.15, ancho / 1280));
    const variante = Math.floor(Math.random() * 3);
    const r = { roca: azar(24, 44), gigante: azar(76, 96), cometa: azar(13, 18), satelite: azar(30, 36), ovni: azar(34, 40) }[tipo] * esc;
    const m = r * (tipo === 'satelite' ? 1.8 : 1) + 36;
    const izq = Math.random() < 0.5;
    let x = izq ? -m : ancho + m;
    let tx = izq ? ancho + m : -m;
    let y = alto * azar(0.12, 0.8);
    let ty = alto * azar(0.1, 0.9);
    let v: number;
    if (tipo === 'gigante') {
      y = alto * azar(0.32, 0.66);
      ty = y + alto * azar(-0.14, 0.14);
      v = azar(36, 52);
    } else if (tipo === 'cometa') {
      y = alto * azar(0, 0.3);
      ty = alto * azar(0.6, 1);
      v = azar(230, 320);
    } else if (tipo === 'ovni') {
      y = alto * azar(0.2, 0.55);
      ty = alto * azar(0.2, 0.6);
      v = azar(80, 120);
    } else {
      // roca y satélite también pueden entrar desde arriba
      if (Math.random() < 0.24) {
        x = ancho * azar(0.12, 0.88);
        y = -m;
        tx = ancho * azar(0.1, 0.9);
        ty = alto + m;
      }
      v = tipo === 'satelite' ? azar(55, 95) : Math.max(48, Math.min(165, Math.hypot(tx - x, ty - y) / azar(9, 15)));
    }
    const d = Math.hypot(tx - x, ty - y);
    const signo = Math.random() < 0.5 ? -1 : 1;
    const eje: Vec = tipo === 'satelite' ? normal([azar(-0.3, 0.3), azar(-0.6, 0.6), 1]) : normal([azar(-1, 1), azar(-1, 1), azar(-0.6, 0.6)]);
    const giro = signo * { roca: azar(0.5, 1.1), gigante: azar(0.12, 0.22), cometa: 1.6, satelite: azar(0.25, 0.5), ovni: 0 }[tipo];
    const q: Quat = tipo === 'satelite' ? producto(giroEje([1, 0, 0], 0.35), giroEje([0, 0, 1], azar(-0.5, 0.5))) : giroEje(normal([azar(-1, 1), azar(-1, 1), azar(-1, 1)]), azar(0, TAU));
    const partes = vista?.partes(tipo, variante) ?? partesDeTrazo(tipo);
    const nv = 9 + Math.floor(Math.random() * 4);
    blancos.push({
      id: ++ultimoId, tipo, variante, x, y, vx: ((tx - x) / d) * v, vy: ((ty - y) / d) * v, r, q, eje, giro,
      edad: 0, toques: 0, fase: azar(0, TAU), base: y, sacudida: 0, partes, vivas: partes.map(() => true),
      forma: Array.from({ length: nv }, (_, i): [number, number] => [(i / nv) * TAU + azar(-0.15, 0.15), azar(0.78, 1.14)]),
    });
    ultimoLanzamiento = Date.now();
    opc.alAparecer?.(tipo);
    encender();
  };

  const programar = (ms: number) => {
    window.clearTimeout(temporizador);
    proximo = Date.now() + ms;
    temporizador = window.setTimeout(() => {
      if (!document.hidden && !opc.pausado()) lanzar();
      programar(azar(14000, 26000));
    }, ms);
  };

  // Quien dispara quiere ver más: si no hay nada en pantalla, lo siguiente llega pronto.
  const acelerar = () => {
    if (blancos.length > 0 || Date.now() - ultimoLanzamiento < 7000) return;
    if (proximo - Date.now() > 4500) programar(azar(2400, 4000));
  };

  // --- Efectos ----------------------------------------------------------------------
  const chispas = (x: number, y: number, n: number, tono: Tono, vx = 0, vy = 0, fuerza = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = azar(140, 400) * fuerza;
      parts.push(nueva({ clase: 'chispa', x, y, vida: azar(0.4, 0.95), vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy, tono, c: Math.floor(Math.random() * 3) }));
    }
  };
  const onda = (x: number, y: number, r0: number, r: number, vida: number) => parts.push(nueva({ clase: 'anillo', x, y, vida, r0, r }));
  const destello = (x: number, y: number, r: number, tono: Tono, vida = 0.28) => parts.push(nueva({ clase: 'destello', x, y, vida, r, tono }));
  const trozos = (x: number, y: number, n: number, r: number, vx: number, vy: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = azar(70, 230);
      parts.push(nueva({ clase: 'trozo', x, y, vida: azar(0.9, 1.5), vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy, vrot: azar(-7, 7), r: r * azar(0.16, 0.34) }));
    }
  };

  const explotar = (b: Blanco) => {
    const tono = TONO_DE[b.tipo];
    const grande = b.tipo === 'gigante';
    destello(b.x, b.y, b.r * (grande ? 2.4 : 2.7), tono, grande ? 0.5 : 0.28);
    onda(b.x, b.y, b.r * 0.5, b.r * 3.1, grande ? 0.9 : 0.66);
    onda(b.x, b.y, b.r * 0.3, b.r * 1.9, 0.44);
    chispas(b.x, b.y, Math.round(grande ? 80 : 18 + b.r * 0.6), tono, b.vx * 0.3, b.vy * 0.3, grande ? 1.4 : 1);
    if (grande) chispas(b.x, b.y, 40, 'roca');
    if (vista) vista.estallar(b);
    else trozos(b.x, b.y, grande ? 22 : 10, b.r, b.vx * 0.4, b.vy * 0.4);
    const i = blancos.indexOf(b);
    if (i >= 0) blancos.splice(i, 1);
  };

  const golpear = (b: Blanco, i: number, x: number, y: number, bala: Bala) => {
    const u = Math.hypot(bala.vx, bala.vy) || 1;
    const dx = bala.vx / u, dy = bala.vy / u;
    if (b.tipo === 'ovni' && ++b.toques < 3) {
      b.sacudida = 0.35;
      b.vx *= 1.18;
      chispas(x, y, 12, 'verde', 0, 0, 0.7);
      destello(x, y, 34, 'verde', 0.18);
      return;
    }
    if (b.tipo === 'roca' || b.tipo === 'cometa' || b.tipo === 'ovni' || b.partes[i].nucleo) {
      explotar(b);
      return;
    }
    // Se desprende solo la parte golpeada; lo demás sigue ahí
    const p = proyectar(b, i);
    if (vista) vista.romper(b, i, dx * 220 + b.vx, dy * 220 + b.vy);
    else trozos(p.x, p.y, 4, b.r * 0.8, dx * 120, dy * 120);
    b.vivas[i] = false;
    b.toques++;
    b.sacudida = 0.16;
    const tono: Tono = b.tipo === 'satelite' ? 'oro' : 'lava';
    chispas(x, y, 18, tono, -dx * 90, -dy * 90, 0.8);
    chispas(x, y, 8, 'roca', 0, 0, 0.5);
    destello(x, y, p.r * 1.5, tono, 0.2);
    onda(x, y, 4, p.r * 1.6, 0.35);
    if (b.tipo === 'gigante') {
      // el golpe lo frena, pero nunca lo deja parado encima del texto
      const v = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / v, uy = b.vy / v;
      b.vx += dx * 5;
      b.vy += dy * 5;
      const falta = 32 - (b.vx * ux + b.vy * uy);
      if (falta > 0) { b.vx += ux * falta; b.vy += uy * falta; }
      b.giro *= 1.07;
      b.eje = normal([b.eje[0] + azar(-0.25, 0.25), b.eje[1] + azar(-0.25, 0.25), b.eje[2] + azar(-0.25, 0.25)]);
      if (b.vivas.filter((viva, k) => viva && !b.partes[k].nucleo).length <= 3) explotar(b);
    }
  };

  // --- Bucle ---------------------------------------------------------------------------
  const actualizar = (dt: number) => {
    for (let i = blancos.length - 1; i >= 0; i--) {
      const b = blancos[i];
      b.edad += dt;
      b.sacudida = Math.max(0, b.sacudida - dt);
      b.x += b.vx * dt;
      if (b.tipo === 'ovni') {
        b.base += b.vy * dt;
        b.y = b.base + Math.sin(b.fase + b.edad * 2.1) * 34;
        b.q = producto(giroEje([1, 0, 0], 0.42), giroEje([0, 0, 1], Math.sin(b.fase + b.edad * 3) * 0.16));
      } else {
        b.y += b.vy * dt;
        b.q = producto(giroEje(b.eje, b.giro * dt), b.q);
      }
      if (b.tipo === 'cometa' && Math.random() < dt * 26) {
        parts.push(nueva({ clase: 'chispa', x: b.x - b.vx * 0.04, y: b.y - b.vy * 0.04, vida: azar(0.35, 0.8), vx: -b.vx * 0.2 + azar(-30, 30), vy: -b.vy * 0.2 + azar(-30, 30), tono: 'hielo', c: Math.floor(Math.random() * 3) }));
      }
      if (b.edad > 1 && fuera(b.x, b.y, b.r * 2 + 80)) blancos.splice(i, 1);
    }

    for (let i = balas.length - 1; i >= 0; i--) {
      const bala = balas[i];
      bala.vida -= dt;
      bala.px = bala.x;
      bala.py = bala.y;
      if (bala.meta) {
        // Va a una parte concreta: la sigue hasta dar en ella
        const b = blancos.find((o) => o.id === bala.meta!.id);
        if (b && b.vivas[bala.meta.parte]) {
          const p = proyectar(b, bala.meta.parte);
          const d = Math.hypot(p.x - bala.x, p.y - bala.y);
          if (d <= VEL_BALA * dt + 4) {
            golpear(b, bala.meta.parte, p.x, p.y, bala);
            balas.splice(i, 1);
            continue;
          }
          bala.vx = ((p.x - bala.x) / d) * VEL_BALA;
          bala.vy = ((p.y - bala.y) / d) * VEL_BALA;
        } else {
          bala.meta = null;
        }
      }
      bala.x += bala.vx * dt;
      bala.y += bala.vy * dt;
      if (!bala.meta) {
        // La primera parte que se cruce; entre las que coinciden, la de más adelante
        let mejor: { b: Blanco; i: number; nota: number; t: number } | null = null;
        for (const b of blancos) {
          if (distSegmento(b.x, b.y, bala.px, bala.py, bala.x, bala.y) > b.r * 1.8 + 6) continue;
          b.partes.forEach((_, k) => {
            if (!b.vivas[k]) return;
            const p = proyectar(b, k);
            const t = entrada(p.x, p.y, p.r + 3, bala.px, bala.py, bala.x, bala.y);
            if (t === null) return;
            const nota = t - p.z * 0.6;
            if (!mejor || nota < mejor.nota) mejor = { b, i: k, nota, t };
          });
        }
        if (mejor) {
          const { b, i: k, t } = mejor as { b: Blanco; i: number; nota: number; t: number };
          golpear(b, k, bala.px + (bala.x - bala.px) * t, bala.py + (bala.y - bala.py) * t, bala);
          balas.splice(i, 1);
          continue;
        }
      }
      if (bala.vida <= 0 || fuera(bala.x, bala.y, 90)) balas.splice(i, 1);
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vida -= dt;
      if (p.vida <= 0) { parts.splice(i, 1); continue; }
      if (p.clase === 'chispa' || p.clase === 'trozo') {
        const f = Math.exp(-(p.clase === 'chispa' ? 3.2 : 1.5) * dt);
        p.vx *= f; p.vy *= f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vrot * dt;
      }
    }
  };

  // --- Dibujo sin 3D (mientras carga o sin WebGL) -----------------------------------------
  const poligono = (x: number, y: number, r: number, rot: number, forma: [number, number][], P: Paleta) => {
    ctx.beginPath();
    forma.forEach(([a, k], i) => {
      const px = x + Math.cos(a + rot) * r * k;
      const py = y + Math.sin(a + rot) * r * k;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = rgba(P.halo, 0.55);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(P.roca, 0.9);
    ctx.stroke();
  };

  const dibujarTrazo = (b: Blanco, P: Paleta) => {
    const rot = b.fase + b.edad * b.giro;
    if (b.tipo === 'gigante') {
      b.partes.map((_, i) => ({ i, p: proyectar(b, i) }))
        .filter(({ i }) => b.vivas[i])
        .sort((a, c) => a.p.z - c.p.z)
        .forEach(({ i, p }) => poligono(p.x, p.y, p.r, rot + i, b.forma, P));
    } else if (b.tipo === 'satelite') {
      b.partes.forEach((_, i) => {
        if (!b.vivas[i]) return;
        const p = proyectar(b, i);
        ctx.fillStyle = rgba(i ? P.nucleo : P.roca, 0.75);
        ctx.fillRect(p.x - p.r, p.y - p.r * 0.5, p.r * 2, p.r);
      });
    } else if (b.tipo === 'ovni') {
      ctx.fillStyle = rgba(P.roca, 0.8);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 1.1, b.r * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(P.bala, 0.7);
      ctx.beginPath();
      ctx.arc(b.x, b.y - b.r * 0.15, b.r * 0.45, Math.PI, TAU);
      ctx.fill();
    } else {
      if (b.tipo === 'cometa') {
        const u = Math.hypot(b.vx, b.vy) || 1;
        const x0 = b.x - (b.vx / u) * b.r * 9, y0 = b.y - (b.vy / u) * b.r * 9;
        const g = ctx.createLinearGradient(x0, y0, b.x, b.y);
        g.addColorStop(0, rgba(P.bala, 0));
        g.addColorStop(1, rgba(P.bala, 0.85));
        ctx.strokeStyle = g;
        ctx.lineWidth = b.r * 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      poligono(b.x, b.y, b.r, rot, b.forma, P);
    }
  };

  const dibujarBala = (b: Bala, P: Paleta) => {
    const v = Math.hypot(b.vx, b.vy) || 1;
    const x0 = b.x - (b.vx / v) * LARGO_BALA;
    const y0 = b.y - (b.vy / v) * LARGO_BALA;
    const g = ctx.createLinearGradient(x0, y0, b.x, b.y);
    g.addColorStop(0, rgba(P.bala, 0));
    g.addColorStop(1, rgba(P.bala, 1));
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = rgba(P.nucleo, 1);
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.2, 0, TAU);
    ctx.fill();
  };

  const dibujarParticula = (p: Particula, P: Paleta) => {
    const k = p.vida / p.max; // 1 al nacer, 0 al morir
    if (p.clase === 'trozo') {
      ctx.globalAlpha = Math.min(1, k * 1.5);
      poligono(p.x, p.y, p.r, p.rot, [[0, 1], [2.1, 0.8], [4.2, 1]], P);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalCompositeOperation = P.aditivo ? 'lighter' : 'source-over';
    if (p.clase === 'destello' || p.clase === 'fogonazo') {
      const rad = p.clase === 'destello' ? p.r * (0.45 + 0.55 * (1 - k)) : p.r * (0.6 + 0.4 * (1 - k));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
      const col = p.clase === 'fogonazo' ? P.bala : p.tono === 'roca' ? P.destello : P.tonos[p.tono][0];
      g.addColorStop(0, rgba(col, (p.clase === 'destello' ? 0.6 : 0.85) * k));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, TAU);
      ctx.fill();
    } else if (p.clase === 'anillo') {
      const rad = p.r0 + (p.r - p.r0) * suave(1 - k);
      ctx.globalAlpha = k * 0.9;
      ctx.lineWidth = 0.8 + 2.4 * k;
      ctx.strokeStyle = rgba(P.anillo, 1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, TAU);
      ctx.stroke();
    } else {
      ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = rgba(P.tonos[p.tono][p.c], 1);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  const dibujar = (t: number, dt: number) => {
    ctx.clearRect(0, 0, ancho, alto);
    const P = document.documentElement.classList.contains('dark') ? PALETA.oscuro : PALETA.claro;
    if (vista) vista.sincronizar(blancos, t, dt);
    else blancos.forEach((b) => dibujarTrazo(b, P));
    if (balas.length) {
      ctx.globalCompositeOperation = P.aditivo ? 'lighter' : 'source-over';
      ctx.shadowColor = rgba(P.bala, 0.9);
      ctx.shadowBlur = P.aditivo ? 12 : 4;
      for (const b of balas) dibujarBala(b, P);
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const p of parts) dibujarParticula(p, P);
  };

  const vaciar = () => {
    balas.length = 0; blancos.length = 0; parts.length = 0;
    ctx.clearRect(0, 0, ancho, alto);
    vista?.vaciar();
  };

  const paso = (t: number) => {
    raf = 0;
    // El primer cuadro puede traer una marca de tiempo anterior a la de "ultimo"
    const dt = Math.max(0.001, Math.min(0.08, (t - ultimo) / 1000 || 0.016));
    ultimo = t;
    if (opc.pausado()) { vaciar(); return; }
    actualizar(dt);
    dibujar(t / 1000, dt);
    if (balas.length || blancos.length || parts.length || vista?.ocupado()) raf = requestAnimationFrame(paso);
  };

  const encender = () => {
    if (raf) return;
    ultimo = performance.now();
    raf = requestAnimationFrame(paso);
  };

  medir();
  window.addEventListener('resize', medir);
  programar(azar(6500, 10000)); // el primero llega pronto, para que se note
  consulta = hayBlanco;

  const api: Combate = {
    apuntar: (cx, cy) => (objetivo(cx, cy).ang * 180) / Math.PI,
    disparar,
    lanzar,
    usar3D: (v) => {
      if (!v) vista?.destruir();
      vista = v;
      // lo que ya estaba en pantalla pasa a usar las partes del modelo
      blancos.forEach((b) => {
        b.partes = v?.partes(b.tipo, b.variante) ?? partesDeTrazo(b.tipo);
        b.vivas = b.partes.map(() => true);
      });
      balas.forEach((b) => { b.meta = null; });
    },
    hayBlanco,
    estado: () => ({
      blancos: blancos.map((b) => ({ tipo: b.tipo, x: b.x, y: b.y, r: b.r, partes: b.vivas.filter(Boolean).length })),
      balas: balas.length,
      particulas: parts.length,
    }),
    destruir: () => {
      window.clearTimeout(temporizador);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', medir);
      vaciar();
      vista?.destruir();
      if (consulta === hayBlanco) consulta = null;
    },
  };
  (lienzo as unknown as Record<string, unknown>).__combate = { ...api, piezas: () => blancos.map((b) => b.partes.map((_, i) => ({ ...proyectar(b, i), viva: b.vivas[i] }))) };
  return api;
}
