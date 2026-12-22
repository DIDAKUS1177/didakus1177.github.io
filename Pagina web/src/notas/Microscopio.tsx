// Lo que se vería al microscopio en un punto del diagrama hierro-carbono. Es un dibujo, pero
// el área de cada pieza sí corresponde a su parte: cada campo guarda en qué orden se llena.
import { useRef } from 'react';
import { azarDe } from './azar';
import type { Pieza, Vista } from './diagrama';
import Lienzo from './Lienzo';

const L = 220;                                    // lado del dibujo, en puntos; luego se amplía
type Rgb = [number, number, number];
export const TONO: Record<Pieza, Rgb> = {
  ferrita: [147, 187, 246], perlita: [66, 98, 160], cementita: [240, 244, 251], austenita: [222, 131, 64],
  delta: [172, 142, 232], liquido: [255, 203, 104], ledeburita: [196, 208, 230],
};
const LAMINA: Rgb = [214, 225, 243];

/** Convierte un campo en su orden: el punto con el valor más bajo da 0 y el más alto, 1. */
function orden(v: Float32Array) {
  let [a, b] = [Infinity, -Infinity];
  for (const x of v) { if (x < a) a = x; if (x > b) b = x; }
  const n = 4096, k = (n - 1) / (b - a || 1), cuenta = new Float64Array(n + 1);
  for (const x of v) cuenta[Math.floor((x - a) * k) + 1]++;
  for (let i = 1; i <= n; i++) cuenta[i] += cuenta[i - 1];
  return v.map((x) => { const p = (x - a) * k, i = Math.floor(p); return (cuenta[i] + (cuenta[i + 1] - cuenta[i]) * (p - i)) / v.length; });
}

/** Granos: a cuál pertenece cada punto y qué tan lejos queda del borde. */
function granos(porLado: number, semilla: number) {
  const azar = azarDe(semilla);
  const paso = L / porLado;
  const semillas: [number, number][] = [];
  for (let j = -1; j <= porLado; j++) for (let i = -1; i <= porLado; i++) semillas.push([(i + 0.5 + (azar() - 0.5) * 0.95 + (j % 2 ? 0.25 : -0.25)) * paso, (j + 0.5 + (azar() - 0.5) * 0.95) * paso]);
  const [id, borde] = [new Uint16Array(L * L), new Float32Array(L * L)];
  const ancho = porLado + 2;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    let [m1, m2, quien] = [1e9, 1e9, 0];
    const [ci, cj] = [Math.floor(x / paso) + 1, Math.floor(y / paso) + 1];
    for (let j = Math.max(0, cj - 2); j <= Math.min(ancho - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(ancho - 1, ci + 2); i++) {
      const s = semillas[j * ancho + i];
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d < m1) { m2 = m1; m1 = d; quien = j * ancho + i; } else if (d < m2) m2 = d;
    }
    id[y * L + x] = quien;
    borde[y * L + x] = m2 - m1;
  }
  const n = semillas.length;
  // turno: en qué orden se convierten los granos completos, contado por área
  const area = new Float64Array(n);
  for (const q of id) area[q]++;
  const fila = Array.from({ length: n }, (_, i) => i).map((i) => ({ i, z: azar() })).sort((a, b) => a.z - b.z);
  const turno = new Float32Array(n);
  let suma = 0;
  fila.forEach(({ i }) => { turno[i] = (suma + area[i] / 2) / (L * L); suma += area[i]; });
  return { id, borde, rango: orden(borde), turno, giro: Array.from({ length: n }, () => azar() * Math.PI), luz: Array.from({ length: n }, () => 0.92 + azar() * 0.14) };
}

/** Trazos dibujados de grueso a delgado: el resultado crece desde el centro de cada trazo. */
function trazos(lineas: { a: [number, number]; b: [number, number]; g: number }[]) {
  const c = document.createElement('canvas');
  c.width = c.height = L;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.lineCap = 'round';
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const v = Math.round((255 * i) / n);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    for (const l of lineas) { const w = l.g * (1 - i / n) * 34; if (w < 0.3) continue; g.lineWidth = w; g.beginPath(); g.moveTo(...l.a); g.lineTo(...l.b); g.stroke(); }
  }
  const d = g.getImageData(0, 0, L, L).data;
  const azar = azarDe(5);
  return orden(Float32Array.from({ length: L * L }, (_, i) => -d[i * 4] + azar() * 2));
}
const dendritas = () => {
  const azar = azarDe(12);
  const lineas: Parameters<typeof trazos>[0] = [];
  for (let k = 0; k < 12; k++) {
    const [cx, cy, giro, largo] = [((k % 4) + 0.15 + azar() * 0.7) * (L / 4), (Math.floor(k / 4) + 0.15 + azar() * 0.7) * (L / 3), azar() * Math.PI, 84 + azar() * 46];
    const [u, v] = [Math.cos(giro), Math.sin(giro)];
    lineas.push({ a: [cx - u * largo * 0.5, cy - v * largo * 0.5], b: [cx + u * largo * 0.5, cy + v * largo * 0.5], g: 0.62 });
    for (let s = -0.46; s <= 0.47; s += 12.5 / largo) for (const lado of [-1, 1]) {
      const r = (25 + azar() * 7) * (1 - Math.abs(s) * 1.55);
      const p: [number, number] = [cx + u * largo * s, cy + v * largo * s];
      lineas.push({ a: p, b: [p[0] + (u * 0.18 - v * lado) * r, p[1] + (v * 0.18 + u * lado) * r], g: 0.46 });
    }
  }
  return trazos(lineas);
};
const placas = () => {
  const azar = azarDe(31);
  return trazos(Array.from({ length: 13 }, () => {
    const [x, y, giro, largo] = [azar() * L, azar() * L, azar() * Math.PI, 60 + azar() * 90];
    return { a: [x - Math.cos(giro) * largo * 0.5, y - Math.sin(giro) * largo * 0.5], b: [x + Math.cos(giro) * largo * 0.5, y + Math.sin(giro) * largo * 0.5], g: 0.8 + azar() * 0.4 };
  }));
};
/** La ledeburita: bolitas repartidas en la cementita. */
const bolitas = () => {
  const azar = azarDe(77);
  const paso = 7.4;
  const n = Math.ceil(L / paso) + 2;
  const p = Array.from({ length: n * n }, (_, i): [number, number] => [((i % n) - 0.5 + (Math.floor(i / n) % 2) * 0.5 + (azar() - 0.5) * 0.5) * paso, (Math.floor(i / n) - 0.5 + (azar() - 0.5) * 0.5) * paso]);
  const v = new Float32Array(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    let m = 1e9;
    const [ci, cj] = [Math.floor(x / paso), Math.floor(y / paso)];
    for (let j = Math.max(0, cj - 1); j <= Math.min(n - 1, cj + 2); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(n - 1, ci + 2); i++) { const q = p[j * n + i]; const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < m) m = d; }
    v[y * L + x] = m;
  }
  return orden(v);
};

const guardado: Record<string, unknown> = {};
const una = <T,>(nombre: string, hacer: () => T) => (guardado[nombre] ??= hacer()) as T;

export default function Microscopio({ vista, caliente, aria }: { vista: Vista; caliente: boolean; aria: string }) {
  const hoja = useRef<{ c: HTMLCanvasElement; img: ImageData; clave: string } | null>(null);
  return (
    <Lienzo
      alto={300} altoCel={270} aria={aria}
      pintar={(g, { w, h, t, quieto }) => {
        if (!hoja.current) { const c = document.createElement('canvas'); c.width = c.height = L; hoja.current = { c, img: new ImageData(L, L), clave: '' }; }
        const { c, img } = hoja.current;
        const hayLiquido = vista.piezas.some((p) => p.pieza === 'liquido' && p.parte > 0.001);
        const clave = `${vista.forma}${caliente}${vista.piezas.map((p) => p.pieza + p.parte.toFixed(3))}${hayLiquido && !quieto ? Math.floor(t * 24) : ''}`;
        if (clave !== hoja.current.clave) {
          hoja.current.clave = clave;
          const grueso = una('grueso', () => granos(5, 3));
          const fino = una('fino', () => granos(13, 9));
          const lede = una('lede', bolitas);
          const [a, b] = vista.piezas;
          const campo = vista.forma === 'ramas' ? una('ramas', dendritas) : vista.forma === 'placas' ? una('placas', placas) : grueso.rango;
          const d = img.data;
          for (let i = 0; i < L * L; i++) {
            const [x, y] = [i % L, Math.floor(i / L)];
            let pieza: Pieza;
            let red = grueso;
            if (vista.forma === 'mezcla') { red = fino; pieza = fino.turno[fino.id[i]] < a.parte ? a.pieza : b.pieza; }
            else if (vista.forma === 'granos') { pieza = a.pieza; if (pieza === 'ferrita') red = fino; }
            else pieza = campo[i] < a.parte ? a.pieza : b.pieza;
            const id = red.id[i];
            let [R, G, B] = TONO[pieza];
            let luz = red.luz[id];
            let raya = red.borde[i] < (red === fino ? 1.1 : 1.5) && (vista.forma === 'granos' || vista.forma === 'mezcla' || pieza === b?.pieza);
            if (pieza === 'perlita') {
              const s = ((x * Math.cos(red.giro[id]) + y * Math.sin(red.giro[id])) / 4.6) % 1;
              if ((s < 0 ? s + 1 : s) < 0.34) [R, G, B] = LAMINA;
            } else if (pieza === 'ledeburita') {
              [R, G, B] = lede[i] < 0.52 ? (caliente ? TONO.austenita : TONO.perlita) : TONO.cementita;
              luz = 1; raya = false;
            } else if (pieza === 'liquido') {
              luz = 0.97 + 0.07 * Math.sin(x * 0.055 + t * 1.1 + 2.2 * Math.sin(y * 0.045 - t * 0.7));
              raya = false;
            } else if (pieza === 'cementita') { luz = 1; raya = false; }
            if (raya) luz *= 0.5;
            const o = i * 4;
            d[o] = R * luz; d[o + 1] = G * luz; d[o + 2] = B * luz; d[o + 3] = 255;
          }
          c.getContext('2d')!.putImageData(img, 0, 0);
        }
        const r = Math.min(w, h) / 2 - 6;
        g.save();
        g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.clip();
        g.imageSmoothingEnabled = true;
        g.drawImage(c, w / 2 - r, h / 2 - r, r * 2, r * 2);
        const sombra = g.createRadialGradient(w / 2, h / 2, r * 0.72, w / 2, h / 2, r);
        sombra.addColorStop(0, 'rgba(5,8,18,0)'); sombra.addColorStop(1, 'rgba(5,8,18,.55)');
        g.fillStyle = sombra; g.fillRect(0, 0, w, h);
        g.restore();
        g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2;
        g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke();
      }}
    />
  );
}
