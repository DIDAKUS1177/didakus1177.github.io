// Nota: la teoría básica de las escorias de alto horno.
import { useRef, useState } from 'react';
import { cifra } from '../../cifra';
import { repartoAzufre, viscosidad, type EnEscoria } from '../../juegos/horno/balance';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda } from '../Figura';
import { foto } from '../Foto';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';

// --- La escoria de las figuras: lo que no es cal ni sílice se reparte entre alúmina, magnesia y el resto ----
const MOL = { CaO: 56.08, MgO: 40.3, Al2O3: 101.96, SiO2: 60.08 };
const MAGNESIA = 8, RESTO = 2;
function escoria(b2: number, alumina: number) {
  const queda = 100 - MAGNESIA - RESTO - alumina;
  const pct = { CaO: (queda * b2) / (1 + b2), SiO2: queda / (1 + b2), Al2O3: alumina, MgO: MAGNESIA };
  const n = { CaO: pct.CaO / MOL.CaO, MgO: pct.MgO / MOL.MgO, Al2O3: pct.Al2O3 / MOL.Al2O3, SiO2: pct.SiO2 / MOL.SiO2 };
  const redes = n.SiO2 + 2 * n.Al2O3;
  return { pct, rotas: (2 * (n.CaO + n.MgO - n.Al2O3)) / redes, deAluminio: (2 * n.Al2O3) / redes, viscosidad: viscosidad(pct) };
}

// --- Figura 1: la red de tetraedros ------------------------------------------------------------------------
type Nodo = { x: number; y: number; vec: number[]; dir: [number, number][]; fase: number; al: number; dx: number; dy: number; grupo: number };
type Enlace = { a: number; b: number; ka: number; kb: number; u: number };
function red(w: number, h: number, L: number) {
  const azar = azarDe(41);
  const [px, py] = [L * 0.866, L * 1.5];
  const [cols, filas] = [Math.ceil(w / px) + 4, Math.ceil(h / py) + 3];
  const nodos: Nodo[] = [], enlaces: Enlace[] = [];
  const i = (f: number, c: number) => f * cols + c;
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const baja = (c + f) % 2 === 1;
    nodos.push({ x: (c - 1.5) * px + (azar() - 0.5) * L * 0.24, y: (f - 0.8) * py + (baja ? L / 2 : 0) + (azar() - 0.5) * L * 0.24, vec: [-1, -1, -1], dir: [], fase: azar() * 7, al: azar(), dx: 0, dy: 0, grupo: 0 });
  }
  const une = (a: number, b: number, ka: number, kb: number) => { nodos[a].vec[ka] = b; nodos[b].vec[kb] = a; enlaces.push({ a, b, ka, kb, u: azar() }); };
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const baja = (c + f) % 2 === 1;
    if (c + 1 < cols) une(i(f, c), i(f, c + 1), 0, 1);
    if (baja && f + 1 < filas) une(i(f, c), i(f + 1, c), 2, 2);
  }
  nodos.forEach((n, k) => {
    const baja = (Math.floor(k / cols) + (k % cols)) % 2 === 1;
    n.dir = [0, 1, 2].map((d) => (d === 2 ? [0, baja ? 1 : -1] : [d ? -0.866 : 0.866, baja ? -0.5 : 0.5]) as [number, number]);
  });
  return { nodos, enlaces };
}

function Red({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [b2, setB2] = useState(1.15);
  const [alumina, setAlumina] = useState(12);
  const e = escoria(b2, alumina);
  const [cadena, setCadena] = useState(0);
  const m = useRef({ clave: '', red: red(10, 10, 40), bola: -40, x: 0.38, lado: 0, grupos: '' });
  const solida = b2 > 1.3;
  const dos = (x: number) => cifra(x, 2);
  return (
    <Figura
      id="red"
      titulo={es ? 'La cal corta la red' : 'Lime cuts the network'}
      pie={es ? 'Dibujo en dos dimensiones de una red que es de tres. Cada óxido de calcio o de magnesio rompe un puente de oxígeno; la proporción de puentes rotos es la que da la composición, con 8 % de MgO [@mills]. La bola cae a la velocidad que permite la viscosidad calculada a 1500 °C [@chen].' : 'A two-dimensional drawing of a three-dimensional network. Each calcium or magnesium oxide breaks one oxygen bridge; the share of broken bridges is the one given by the composition, with 8% MgO [@mills]. The ball falls at the speed allowed by the viscosity calculated at 1500 °C [@chen].'}
      datos={<>
        <Dato valor={`${dos(e.viscosidad)} Pa·s`} nombre={es ? 'viscosidad a 1500 °C' : 'viscosity at 1500 °C'} />
        <Dato valor={dos(e.rotas)} nombre={es ? 'puntas sueltas por tetraedro' : 'loose tips per tetrahedron'} />
        <Dato valor={String(cadena)} nombre={es ? 'tetraedros en el trozo más grande' : 'tetrahedra in the largest piece'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Cal por cada kilo de sílice (CaO/SiO₂)' : 'Lime per kilo of silica (CaO/SiO₂)'} valor={b2} min={0.7} max={1.4} paso={0.01} alMover={setB2} escrito={dos(b2)} />
        <Deslizador nombre={es ? 'Alúmina en la escoria' : 'Alumina in the slag'} valor={alumina} min={6} max={20} alMover={setAlumina} escrito={es ? `${alumina} %` : `${alumina}%`} />
        <p className="text-[14px] leading-relaxed text-gray-300 sm:col-span-2" aria-live="polite">
          {solida
            ? (es ? '⚠ Con tanta cal empiezan a salir cristales sólidos dentro del líquido. El cálculo de la viscosidad vale para una escoria toda líquida, así que de aquí en adelante la real es más espesa que la del número.' : '⚠ With this much lime, solid crystals start to form inside the liquid. The viscosity calculation holds for fully liquid slag, so from here on the real one is thicker than the number says.')
            : e.viscosidad > 0.5
              ? (es ? '⚠ Por encima de 0.5 Pa·s la escoria drena mal por el crisol.' : '⚠ Above 0.5 Pa·s the slag drains badly through the hearth.')
              : (es ? '✓ Entre 0.2 y 0.5 Pa·s es lo que se considera aceptable en un alto horno.' : '✓ Between 0.2 and 0.5 Pa·s is what is considered acceptable in a blast furnace.')}
        </p>
      </>}
    >
      <Lienzo
        alto={400} altoCel={330}
        aria={es ? `Red de tetraedros de sílice con ${dos(e.rotas)} puentes rotos por tetraedro` : `Network of silica tetrahedra with ${dos(e.rotas)} broken bridges per tetrahedron`}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const s = m.current, L = cel ? 34 : 45;
          if (s.clave !== `${w}x${h}`) { s.clave = `${w}x${h}`; s.red = red(w, h, L); s.grupos = ''; }
          const { nodos, enlaces } = s.red;
          const corte = e.rotas / 4;
          const clave = `${s.clave}|${corte.toFixed(4)}`;
          if (s.grupos !== clave) {
            s.grupos = clave;
            const padre = nodos.map((_, k) => k);
            const raiz = (k: number): number => { while (padre[k] !== k) k = padre[k] = padre[padre[k]]; return k; };
            enlaces.forEach((l) => { if (l.u >= corte) padre[raiz(l.a)] = raiz(l.b); });
            const cuenta: Record<number, number> = {};
            nodos.forEach((n, k) => { n.grupo = raiz(k); cuenta[n.grupo] = (cuenta[n.grupo] ?? 0) + (n.x > 0 && n.x < w && n.y > 0 && n.y < h ? 1 : 0); });
            const [grande, cuantos] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
            nodos.forEach((n) => { n.grupo = n.grupo === Number(grande) ? -Math.max(1, cuenta[n.grupo]) : Math.max(1, cuenta[n.grupo]) + (n.grupo % 97) / 100; });
            if (cuantos !== cadena) setCadena(cuantos);
          }
          // la bola baja; si llega al fondo vuelve a empezar en otro sitio
          const R = cel ? 13 : 17;
          s.bola += dt * Math.min(150, 26 / e.viscosidad) * (solida ? 0.5 : 1);
          if (s.bola > h + 60) { s.bola = -40; s.x = 0.2 + ((s.x * 7.3 + 0.31) % 0.6); }
          const [bx, by] = [w * s.x, quieto ? h * 0.45 : s.bola];
          const P = nodos.map((n) => {
            const suelto = 1 / Math.sqrt(Math.abs(n.grupo));
            const [vx, vy] = [Math.sin(t * 0.9 + n.grupo * 1.7) * 9 * suelto + Math.sin(t * 5.1 + n.fase) * 1.3, Math.cos(t * 0.7 + n.grupo * 2.3) * 9 * suelto + Math.cos(t * 4.6 + n.fase * 2) * 1.3];
            const [ex, ey] = [n.x - bx, n.y - by];
            const d = Math.hypot(ex, ey) || 1, aparta = Math.max(0, R + L * 0.55 - d);
            const k = quieto ? 1 : Math.min(1, dt * 6);
            n.dx += ((ex / d) * aparta - n.dx) * k; n.dy += ((ey / d) * aparta - n.dy) * k;
            return [n.x + vx + n.dx, n.y + vy + n.dy] as [number, number];
          });
          const punta = P.map((p, k) => nodos[k].dir.map(([ux, uy]) => [p[0] + ux * L * 0.5, p[1] + uy * L * 0.5] as [number, number]));
          const iones: [number, number][] = [], oxigenos: [number, number][] = [];
          enlaces.forEach((l) => {
            const [p, q] = [P[l.a], P[l.b]], medio: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
            if (l.u >= corte) { punta[l.a][l.ka] = punta[l.b][l.kb] = medio; oxigenos.push(medio); }
            else {
              const cerca = (z: [number, number]): [number, number] => [z[0] + (medio[0] - z[0]) * 0.56, z[1] + (medio[1] - z[1]) * 0.56];
              punta[l.a][l.ka] = cerca(p); punta[l.b][l.kb] = cerca(q);
              oxigenos.push(punta[l.a][l.ka], punta[l.b][l.kb]);
              iones.push([medio[0] + Math.sin(t * 2.2 + l.u * 40) * 2.4, medio[1] + Math.cos(t * 1.9 + l.u * 70) * 2.4]);
            }
          });
          nodos.forEach((n, k) => {
            const [a, b, c] = punta[k];
            const al = n.al < e.deAluminio;
            g.fillStyle = al ? COLOR.verde : COLOR.azul;
            g.globalAlpha = n.grupo < 0 ? 0.95 : 0.42;
            g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill();
          });
          g.globalAlpha = 1;
          const puntos = (de: [number, number][], r: number, color: string) => { g.fillStyle = color; g.beginPath(); de.forEach(([x, y]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill(); };
          puntos(oxigenos, cel ? 2 : 2.6, '#e8eefc');
          puntos(iones, cel ? 3.4 : 4.4, COLOR.naranja);
          if (solida) {
            // cristales que empiezan a salir
            const azar = azarDe(6);
            g.fillStyle = 'rgba(255,255,255,.9)';
            for (let k = 0; k < Math.round((b2 - 1.29) * 130); k++) { const [x, y, giro] = [azar() * w, azar() * h, azar() * 3]; g.save(); g.translate(x, y); g.rotate(giro); g.fillRect(-7, -3, 14, 6); g.restore(); }
          }
          const brillo = g.createRadialGradient(bx - R * 0.35, by - R * 0.4, 1, bx, by, R);
          brillo.addColorStop(0, '#fff'); brillo.addColorStop(0.45, '#c4ccda'); brillo.addColorStop(1, '#5d6678');
          g.fillStyle = brillo; g.beginPath(); g.arc(bx, by, R, 0, 7); g.fill();
        }}
      />
      <Leyenda de={[
        { color: COLOR.azul, x: es ? 'tetraedro de sílice' : 'silica tetrahedron', forma: 'zona' }, { color: COLOR.verde, x: es ? 'tetraedro de aluminio' : 'aluminum tetrahedron', forma: 'zona' },
        { color: '#e8eefc', x: es ? 'oxígeno' : 'oxygen', forma: 'punto' }, { color: COLOR.naranja, x: es ? 'calcio o magnesio' : 'calcium or magnesium', forma: 'punto' },
      ]} />
    </Figura>
  );
}

// --- Figura 2: el azufre que pasa a la escoria -------------------------------------------------------------
const ENTRA_S = 3.3;                                                  // kg de azufre por tonelada de arrabio
type Atomo = { arriba: boolean; x: number; y: number; de: [number, number]; a: [number, number]; u: number; fase: number };
function Azufre({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [b2, setB2] = useState(1.15);
  const [grados, setGrados] = useState(1490);
  const [kilos, setKilos] = useState(280);
  const { pct } = escoria(b2, 12);
  const completa: Record<EnEscoria, number> = { ...pct, S: 1.1, MnO: 0.5, FeO: 0.4 };
  let s = 0.03, reparto = 30;
  for (let k = 0; k < 12; k++) { reparto = repartoAzufre(completa, { C: 4.7, Si: 0.5, Mn: 0.3, P: 0.1, S: s }, grados); s = (ENTRA_S / (1000 + kilos * reparto)) * 100; }
  const enMetal = 1000 / (1000 + kilos * reparto);
  const m = useRef({ azar: azarDe(5), atomos: [] as Atomo[], burbujas: [] as { x: number; y: number; r: number }[], tam: '' });
  const conteo = Math.round(100 * enMetal);
  return (
    <Figura
      id="azufre"
      titulo={es ? 'Cien átomos de azufre, dos capas' : 'One hundred sulfur atoms, two layers'}
      pie={es ? 'Cálculo propio con 3.3 kg de azufre por tonelada, 12 % de alúmina y 8 % de magnesia: capacidad de sulfuros de la escoria según su basicidad óptica [@zhang], llevada a la quinta parte del equilibrio que se mide en planta [@ma].' : 'Own calculation with 3.3 kg of sulfur per tonne, 12% alumina and 8% magnesia: sulfide capacity of the slag from its optical basicity [@zhang], taken to the one fifth of equilibrium that is measured in plants [@ma].'}
      datos={<>
        <Dato valor={<>{s <= 0.04 ? '✓ ' : '✕ '}{es ? `${cifra(s, 3)} %` : `${cifra(s, 3)}%`}</>} nombre={es ? 'azufre en el arrabio' : 'sulfur in the hot metal'} tono={s <= 0.04 ? 'bien' : 'mal'} />
        <Dato valor={cifra(reparto, 0)} nombre={es ? 'veces más en la escoria' : 'times more in the slag'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Cal por kilo de sílice' : 'Lime per kilo of silica'} valor={b2} min={0.8} max={1.4} paso={0.01} alMover={setB2} escrito={cifra(b2, 2)} />
        <Deslizador nombre={es ? 'Temperatura del crisol' : 'Hearth temperature'} valor={grados} min={1400} max={1550} paso={5} alMover={setGrados} escrito={`${grados} °C`} />
        <Deslizador nombre={es ? 'Escoria por tonelada de arrabio' : 'Slag per tonne of hot metal'} valor={kilos} min={180} max={400} paso={5} alMover={setKilos} escrito={`${kilos} kg`} />
      </>}
    >
      <Lienzo
        alto={350} altoCel={300}
        aria={es ? `De cien átomos de azufre, ${conteo} se quedan en el arrabio` : `Of one hundred sulfur atoms, ${conteo} stay in the hot metal`}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const c = m.current, { azar } = c;
          const [x0, x1, arr, aba] = [cel ? 8 : 60, w - (cel ? 8 : 60), 30, h - 18];
          // el alto de cada capa va con su volumen: la escoria pesa menos por litro
          const vol = kilos / 2.6 / (kilos / 2.6 + 1000 / 6.8);
          const linea = arr + (aba - arr) * (0.12 + 0.76 * vol);
          const ola = (x: number) => linea + Math.sin(x / 46 + t * 1.3) * 2.6 + Math.sin(x / 19 - t * 2) * 1.2;
          const sitio = (arriba: boolean): [number, number] => [x0 + 16 + azar() * (x1 - x0 - 32), arriba ? arr + 16 + azar() * (linea - arr - 30) : linea + 14 + azar() * (aba - linea - 28)];
          if (!c.atomos.length || c.tam !== `${w}`) {
            c.tam = `${w}`; c.azar = azarDe(5); c.burbujas = [];
            c.atomos = Array.from({ length: 100 }, (_, k) => { const arriba = !quieto ? k % 2 === 0 : k >= conteo; const p = sitio(arriba); return { arriba, x: p[0], y: p[1], de: p, a: p, u: 1, fase: azar() * 7 }; });
          }
          if (quieto) c.atomos.forEach((a, k) => { const va = k >= conteo; if (a.arriba !== va || a.u < 1) { a.arriba = va; a.a = a.de = sitio(va); a.u = 1; } });
          const olla = () => { g.beginPath(); g.moveTo(x0, arr - 14); g.lineTo(x0, aba - 14); g.quadraticCurveTo(x0, aba, x0 + 14, aba); g.lineTo(x1 - 14, aba); g.quadraticCurveTo(x1, aba, x1, aba - 14); g.lineTo(x1, arr - 14); };
          g.save(); olla(); g.clip();
          const deEscoria = g.createLinearGradient(0, arr, 0, linea); deEscoria.addColorStop(0, '#1c3f4a'); deEscoria.addColorStop(1, '#2a6b6c');
          const deMetal = g.createLinearGradient(0, linea, 0, aba); deMetal.addColorStop(0, '#c4602a'); deMetal.addColorStop(1, '#7c3517');
          g.fillStyle = deEscoria; g.fillRect(x0, arr, x1 - x0, linea - arr + 6);
          g.fillStyle = deMetal; g.beginPath(); g.moveTo(x0, aba);
          for (let x = x0; x <= x1; x += 6) g.lineTo(x, ola(x));
          g.lineTo(x1, ola(x1)); g.lineTo(x1, aba); g.closePath(); g.fill();
          // cada salto hacia la escoria suelta una burbuja de monóxido de carbono
          const sube = 0.9, baja = (sube * enMetal) / (1 - enMetal);
          c.atomos.forEach((a) => {
            if (a.u < 1) { a.u = Math.min(1, a.u + dt / 0.9); const k = a.u * a.u * (3 - 2 * a.u); a.x = a.de[0] + (a.a[0] - a.de[0]) * k; a.y = a.de[1] + (a.a[1] - a.de[1]) * k; }
            else if (!quieto && azar() < dt * (a.arriba ? baja : sube)) {
              if (!a.arriba) c.burbujas.push({ x: a.x, y: linea, r: 3 + azar() * 3 });
              a.arriba = !a.arriba; a.de = [a.x, a.y]; a.a = sitio(a.arriba); a.a[0] = Math.max(x0 + 14, Math.min(x1 - 14, a.x + (azar() - 0.5) * 150)); a.u = 0;
            } else a.y = Math.max(arr + 8, a.arriba ? Math.min(linea - 12, a.y) : Math.min(aba - 10, Math.max(linea + 12, a.y)));
          });
          g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.4;
          c.burbujas = c.burbujas.filter((b) => { b.y -= dt * 52; b.x += Math.sin(t * 5 + b.r * 9) * 0.4; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.stroke(); return b.y > arr; });
          g.fillStyle = '#ffe07a'; g.strokeStyle = 'rgba(10,14,27,.85)'; g.lineWidth = 1.6;
          c.atomos.forEach((a) => { const [x, y] = [a.x + Math.sin(t * 1.7 + a.fase) * 2.5, a.y + Math.cos(t * 1.4 + a.fase * 2) * 2.5]; g.beginPath(); g.arc(x, y, cel ? 4.2 : 5, 0, 7); g.fill(); g.stroke(); });
          g.restore();
          g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; olla(); g.stroke();
          g.font = letra(14, 600); g.textAlign = 'left'; g.textBaseline = 'middle';
          const rotulo = (x: string, y: number) => { const an = g.measureText(x).width; g.fillStyle = 'rgba(8,11,21,.78)'; g.beginPath(); g.roundRect(x0 + 10, y - 13, an + 20, 26, 13); g.fill(); g.fillStyle = '#fff'; g.fillText(x, x0 + 20, y + 0.5); };
          rotulo(es ? `Escoria: ${100 - conteo} de 100` : `Slag: ${100 - conteo} of 100`, arr + 20);
          rotulo(es ? `Arrabio: ${conteo} de 100` : `Hot metal: ${conteo} of 100`, aba - 24);
        }}
      />
      <Leyenda de={[{ color: '#ffe07a', x: es ? 'azufre' : 'sulfur', forma: 'punto' }, { color: '#dfe6f5', x: es ? 'burbuja de CO' : 'CO bubble', forma: 'aro' }]} />
    </Figura>
  );
}

// --- Figura 3: vidrio o cristal ----------------------------------------------------------------------------
type Grano = { x: number; y: number; sx: number; sy: number; d: number; fase: number };
function granos(w: number, h: number, paso: number) {
  const azar = azarDe(77);
  // sitios de tres cristales con giros distintos; cada sitio es del cristal que tiene más cerca
  const nucleos = [[0.24, 0.26, 0.2], [0.78, 0.36, 0.75], [0.42, 0.84, 0.48]].map(([a, b, giro]) => ({ x: a * w, y: b * h, giro }));
  const sitios: { x: number; y: number; d: number }[] = [];
  nucleos.forEach((n, k) => {
    const [u, v] = [Math.cos(n.giro), Math.sin(n.giro)];
    for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) {
      const [p, q] = [(i + (j % 2 ? 0.5 : 0)) * paso, j * paso * 0.866];
      const [x, y] = [n.x + p * u - q * v, n.y + p * v + q * u];
      if (x < paso * 0.5 || y < paso * 0.5 || x > w - paso * 0.5 || y > h - paso * 0.5) continue;
      const mia = Math.hypot(x - n.x, y - n.y);
      if (nucleos.some((o, z) => z !== k && Math.hypot(x - o.x, y - o.y) < mia + paso * 0.42)) continue;
      sitios.push({ x, y, d: mia });
    }
  });
  // el líquido: las mismas partículas, separadas pero sin orden
  const libres: [number, number][] = [];
  for (let lejos = 0.86; libres.length < sitios.length; lejos *= 0.985) for (let k = 0; k < 900 && libres.length < sitios.length; k++) {
    const p: [number, number] = [paso * 0.5 + azar() * (w - paso), paso * 0.5 + azar() * (h - paso)];
    if (libres.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > paso * lejos)) libres.push(p);
  }
  return [...sitios].sort((a, b) => a.d - b.d).map((s): Grano => {
    let mejor = 0, menor = Infinity;
    libres.forEach((p, k) => { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < menor) { menor = d; mejor = k; } });
    const [p] = libres.splice(mejor, 1);
    return { x: p[0], y: p[1], sx: s.x, sy: s.y, d: s.d, fase: azar() * 7 };
  });
}

function Enfriado({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [vuelta, setVuelta] = useState(0);
  const m = useRef({ clave: '', granos: [] as Grano[], t: 0, vuelta: 0 });
  return (
    <Figura
      id="enfriado"
      titulo={es ? 'La misma escoria, dos enfriados' : 'The same slag, cooled two ways'}
      pie={es ? 'Esquema. A la izquierda las partículas se quedan donde las sorprendió el frío; a la derecha tienen tiempo de acomodarse y crecen tres cristales con distinta orientación.' : 'Sketch. On the left the particles stay where the cold caught them; on the right they have time to settle, and three crystals grow with different orientations.'}
      controles={<BotonFigura onClick={() => setVuelta(vuelta + 1)}>{es ? 'Fundir y enfriar otra vez' : 'Melt and cool again'}</BotonFigura>}
    >
      <Lienzo
        alto={340} altoCel={270}
        aria={es ? 'Dos recuadros: con agua la escoria queda desordenada, como un vidrio; al aire se ordena en cristales' : 'Two boxes: with water the slag stays disordered, like glass; in air it arranges itself into crystals'}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const s = m.current, aire = cel ? 10 : 26;
          const [ancho, alto, arr] = [(w - aire) / 2, h - 52, 26];
          if (s.clave !== `${w}x${h}`) { s.clave = `${w}x${h}`; s.granos = granos(ancho, alto, cel ? 13 : 17); s.t = 0; }
          if (s.vuelta !== vuelta) { s.vuelta = vuelta; s.t = 0; }
          s.t = quieto ? 99 : s.t + dt;
          const FRIO = 2.4, frente = Math.max(0, s.t - FRIO - 0.8) * (cel ? 26 : 38);
          const caja = (x: number, calor: number, nombre: string, debajo: string, cristal: boolean) => {
            g.save(); g.beginPath(); g.roundRect(x, arr, ancho, alto, 14); g.clip();
            g.fillStyle = '#0d1424'; g.fillRect(x, arr, ancho, alto);
            g.globalAlpha = calor; g.fillStyle = '#c4501c'; g.fillRect(x, arr, ancho, alto); g.globalAlpha = 1;
            const r = cel ? 4.6 : 6.2;
            s.granos.forEach((p) => {
              const pega = cristal ? Math.max(0, Math.min(1, (frente - p.d) / 22)) : 0;
              const baile = (cristal ? Math.min(1, 0.35 + calor) * (1 - pega) : calor) * (cel ? 3.4 : 4.6);
              const [px, py] = [p.x + (p.sx - p.x) * pega + Math.sin(t * 7 + p.fase) * baile, p.y + (p.sy - p.y) * pega + Math.cos(t * 6 + p.fase * 3) * baile];
              g.fillStyle = calor > 0.5 && !pega ? '#ffd9a0' : pega > 0.9 ? COLOR.azul : cristal ? '#d9b48a' : '#a9c4f5';
              g.beginPath(); g.arc(x + px, arr + py, r, 0, 7); g.fill();
            });
            g.restore();
            g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, arr, ancho, alto, 14); g.stroke();
            g.fillStyle = '#fff'; g.font = letra(cel ? 14 : 15, 600); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(nombre, x + ancho / 2, 16);
            g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(cel ? 12.5 : 13.5); g.fillText(debajo, x + ancho / 2, h - 8);
          };
          const rapido = Math.max(0, 1 - Math.max(0, s.t - FRIO) / 0.45), lento = Math.max(0, 1 - Math.max(0, s.t - FRIO) / 9);
          const duro = s.t > FRIO + 0.5, lleno = frente > Math.max(...s.granos.map((p) => p.d)) + 22;
          caja(0, rapido, es ? 'Con agua' : 'With water', duro ? (es ? 'vidrio' : 'glass') : (es ? 'líquida' : 'liquid'), false);
          caja(ancho + aire, lento, es ? 'Al aire' : 'In air', lleno ? (es ? 'cristales' : 'crystals') : duro ? (es ? 'ordenándose' : 'settling') : (es ? 'líquida' : 'liquid'), true);
        }}
      />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: {
    red: Red, azufre: Azufre, enfriado: Enfriado,
    foto: foto('/biblioteca/escorias-de-alto-horno.webp', { es: 'Sangría de escoria en un horno experimental, con vapor y un tanque al fondo', en: 'Slag tapping at an experimental blast furnace, with steam and a tank behind' }, { es: 'Fotografía histórica, autor desconocido, dominio público, vía Wikimedia Commons (recortada)', en: 'Historical photograph, author unknown, public domain, via Wikimedia Commons (cropped)' }, 'https://commons.wikimedia.org/wiki/File:THC_2003.902.232_Tapping_Slag_from_Experimental_Blast_Furnace.tiff'),
  },
  fuentes: {
    harvey: { quien: 'Harvey, L. D. D.', anio: '2020', titulo: 'From Iron Ore to Crude Steel: Mass Flows Associated with Lump, Pellet, Sinter and Scrap Iron Inputs, ISIJ International 60(6)', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2019-239' },
    shao: { quien: 'Shao, L. y Saxén, H.', anio: '2013', titulo: 'Flow Patterns of Iron and Slag in the Blast Furnace Taphole, ISIJ International 53(10), 1756-1762', url: 'https://doi.org/10.2355/isijinternational.53.1756' },
    propiedades: { quien: 'Mills, K. C., Yuan, L. y Jones, R. T.', anio: '2011', titulo: 'Estimating the physical properties of slags, Journal of the Southern African Institute of Mining and Metallurgy 111, 649-658', url: 'https://www.pyrometallurgy.co.za/Mintek/Files/2011Mills.pdf' },
    bref: { quien: 'Remus, R. y otros', anio: '2013', titulo: 'Best Available Techniques Reference Document for Iron and Steel Production, Joint Research Centre', url: 'https://doi.org/10.2791/97469' },
    naito: { quien: 'Naito, M.', anio: '2006', titulo: 'Development of Ironmaking Technology, Nippon Steel Technical Report 94', url: 'https://www.nipponsteel.com/en/tech/report/nsc/pdf/n9402.pdf' },
    mills: { quien: 'Mills, K. C.', anio: '1993', titulo: 'The Influence of Structure on the Physico-chemical Properties of Slags, ISIJ International 33(1), 148-155', url: 'https://doi.org/10.2355/isijinternational.33.148' },
    chen: { quien: 'Chen, M. y otros', anio: '2014', titulo: 'Viscosities of Iron Blast Furnace Slags, ISIJ International 54(9)', url: 'https://doi.org/10.2355/isijinternational.54.2025' },
    shen: { quien: 'Shen, F. y otros', anio: '2020', titulo: 'Proper MgO/Al₂O₃ Ratio in Blast-Furnace Slag, Metals 10(6), 784', url: 'https://doi.org/10.3390/met10060784' },
    kokal: { quien: 'Kokal, H. R. y Ranade, M. G.', anio: '1994', titulo: 'Fluxes for Metallurgy', url: 'https://911metallurgist.com/wp-content/uploads/2016/03/FLUXES-FOR-METALLURGY.pdf' },
    satyendra: { quien: 'Satyendra', anio: '2022', titulo: 'Blast furnace slag and its role in furnace operation, IspatGuru', url: 'https://web.archive.org/web/20260722113525/https://www.ispatguru.com/blast-furnace-slag-and-its-role-in-furnace-operation/' },
    carpenter: { quien: 'Carpenter, A. M.', anio: '2006', titulo: 'Use of PCI in blast furnaces, IEA Clean Coal Centre', url: 'https://www.sustainable-carbon.org/wp-content/uploads/dlm_uploads/reports/Combustion/use-of-pci-in-blast-furnaces-ccc-116.pdf' },
    zhang: { quien: 'Zhang, G.-H., Chou, K.-C. y Pal, U.', anio: '2013', titulo: 'Estimation of Sulfide Capacities of Multicomponent Slags using Optical Basicity, ISIJ International 53(5), 761-767', url: 'https://www.jstage.jst.go.jp/article/isijinternational/53/5/53_761/_html/-char/en' },
    ma: { quien: 'Ma, X. y otros', anio: '2016', titulo: 'Sulphide Capacity of CaO–SiO₂–Al₂O₃–MgO System Relevant to Low MgO Blast Furnace Slags, ISIJ International', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2016-274' },
    kashiwaya: { quien: 'Kashiwaya, Y. y otros', anio: '2007', titulo: 'Crystallization Behaviors Concerned with TTT and CCT Diagrams of Blast Furnace Slag Using Hot Thermocouple Technique, ISIJ International 47(1), 44-52', url: 'https://doi.org/10.2355/isijinternational.47.44' },
    tobo: { quien: 'Tobo, H. y otros', anio: '2015', titulo: 'Effect of Water Granulation Conditions on Density and Grain Size of Granulated Blast Furnace Slag, ISIJ International 55(11), 2499-2508', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2015-254' },
    holcim: { quien: 'Holcim', anio: 's. f.', titulo: 'Fabricación de productos de arena de escoria, en alemán', en: 'Production of granulated slag products, in German', url: 'https://www.holcim.de/sites/germany/files/documents/Holcim_Herstellung_Huettensandprodukte_6.pdf' },
    thienel: { quien: 'Thienel, K.-C.', anio: '2017', titulo: 'Escorias y arena de escoria, apuntes de la Universidad de la Bundeswehr en Múnich, en alemán', en: 'Slags and granulated slag, lecture notes, Bundeswehr University Munich, in German', url: 'https://www.unibw.de/werkstoffe-en/teaching/master-program/schlacken-und-huttensand.pdf' },
    vdz: { quien: 'Verein Deutscher Zementwerke', anio: '2014', titulo: 'Los cementos y su fabricación, hoja B1, en alemán', en: 'Cements and how they are made, leaflet B1, in German', url: 'https://rapid-floor.de/wp-content/uploads/2024/04/B1_Zemente_und_ihre_Herstellung.pdf' },
    euroslag: { quien: 'EUROSLAG', anio: '2025', titulo: 'Figures for 2024 on the Production and Use of Ferrous Slag', url: 'https://www.asa-inc.org.au/blog/2025/12/euroslag-figures-for-2024-on-the-production-and-use-of-ferrous-slag' },
    whittle: { quien: 'Whittle, J. y otros', anio: '2026', titulo: 'From symbiosis to scarcity: evaluating disruption associated with decarbonisation to circular waste materials between the UK cement and steel sectors, Resources, Conservation and Recycling 224, 108560', url: 'https://doi.org/10.1016/j.resconrec.2025.108560' },
    usgs: { quien: 'U.S. Geological Survey', anio: '2026', titulo: 'Iron and Steel Slag, Mineral Commodity Summaries 2026', url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-iron-steel-slag.pdf' },
    aria: { quien: 'ARIA, Ministerio de Transición Ecológica de Francia', anio: '2003', titulo: 'Explosion in a blast furnace, accidente 24750', en: 'Explosion in a blast furnace, accident 24750', url: 'https://www.aria.developpement-durable.gouv.fr/accident/24750_en/?lang=en' },
  },
  es: String.raw`
Al abrir la piquera de un alto horno sale hierro líquido, y con él sale piedra líquida: unos 300 kg por cada tonelada de arrabio[@harvey]. Un litro de esa piedra pesa entre 2.5 y 2.8 kg, y uno de arrabio pesa 6.8[@shao;@propiedades]. Por eso flota, y por eso ocupa más del 40 % del volumen (cálculo propio).

Se llama escoria. Se lleva la ganga del mineral, la ceniza del coque y casi todo el azufre. Para hacerlo bien tiene que fluir sin atascarse y retener lo que recoge, y las dos cosas dependen de su receta.

{{foto}}

## La receta

Cuatro óxidos hacen casi todo el peso. Estos son los rangos de los hornos europeos[@bref]:

| Óxido | De dónde viene | Cantidad |
| Cal, CaO | la caliza, casi siempre dentro del sínter | 38 a 42 % |
| Sílice, SiO₂ | la ganga del mineral y la ceniza del coque | 33 a 37 % |
| Alúmina, Al₂O₃ | la ceniza del coque y el mineral | 9 a 14 % |
| Magnesia, MgO | la dolomita | 7 a 11 % |

El resto es azufre, entre 0.8 y 2 %, y un poco de manganeso y de hierro que no alcanzaron a reducirse. La cal dividida entre la sílice da la **basicidad**, el número que más se vigila. En los hornos grandes está entre 1.1 y 1.3[@naito;@bref]. Con qué materiales se llega ahí está en la nota del [balance de carga](/notas/balance-de-carga).

## Una red con puentes

La sílice líquida es una red. Cada silicio se rodea de cuatro oxígenos, como si ocupara el centro de una pirámide, y cada oxígeno es un puente hacia la pirámide vecina. Con todos los puentes en su sitio, el líquido casi no se mueve. El calcio y el magnesio los rompen: donde había un oxígeno compartido quedan dos puntas sueltas con carga, y el ion se acomoda entre ellas[@mills].

{{red}}

De las cuatro puntas de cada tetraedro, ¿cuántas perdieron su puente? El número sale de la receta, en moles[@propiedades;@mills]:

$$ \text{puntas sueltas} = \frac{2 (\text{CaO} + \text{MgO} - \text{Al}_{2}\text{O}_{3})}{\text{SiO}_{2} + 2 \text{Al}_{2}\text{O}_{3}} $$

Una escoria con 40 % de cal, 36 de sílice, 12 de alúmina y 9 de magnesia da 1.96 (cálculo propio). La mitad de las puntas está suelta y de la red quedan cadenas. La viscosidad se mueve por saltos enormes:

| Puntas sueltas | Qué queda de la red | Viscosidad recién fundida |
| 0 | la red entera, como en la sílice pura | 1.5 millones de Pa·s |
| 1 | láminas | 3 Pa·s |
| 2 | cadenas | 0.6 Pa·s |
| 3 | parejas | 0.1 Pa·s |
| 4 | tetraedros sueltos | 0.04 Pa·s |
^ Lectura aproximada de una gráfica de Mills[@mills], cada una a la temperatura en que termina de fundirse.

La alúmina va por su cuenta. Cuando hay cal de sobra, el aluminio entra en la red como un tetraedro más y la alarga. Además, cada dos aluminios se quedan con un calcio que ya no corta nada[@mills]. La magnesia ayuda a compensarlo: con 15 a 17 % de alúmina se recomienda que sea entre el 40 y el 50 % de esa cantidad[@shen].

## Ni poca cal ni demasiada

Con poca cal la escoria sale viscosa y deja el azufre en el metal, aunque arrastra mejor el sodio y el potasio[@kokal]. Subir la basicidad de 0.9 a 1.3 baja la viscosidad a 1500 °C de 0.49 a 0.18 Pa·s (cálculo propio con la fórmula de Chen[@chen], 13 % de alúmina y 8 % de magnesia).

Más allá la ganancia se da la vuelta. Sube la temperatura a la que la escoria termina de fundirse[@satyendra], y cuando aparecen cristales de silicato dicálcico se espesa de golpe[@kokal]. Es el mismo líquido con arena adentro.

## El azufre cruza la frontera

Casi todo el azufre entra con el coque y con el carbón que se inyecta. En el crisol, donde el arrabio y la escoria se tocan, puede cambiar de lado:

$$ [\text{S}] + (\text{CaO}) + \text{C} \to (\text{CaS}) + \text{CO} $$

Los corchetes son el metal y los paréntesis, la escoria. El azufre cruza si encuentra cal que lo reciba y carbono que se lleve el oxígeno, y el calor empuja hacia el mismo lado. En un horno francés, el 90 % terminó en la escoria[@carpenter].

{{azufre}}

En planta, la escoria termina con 30 a 40 veces más azufre que el arrabio[@ma]. Es apenas la quinta parte de lo que daría el equilibrio (cálculo propio), porque las dos capas no pasan tanto tiempo juntas. Más cal, más calor o más escoria bajan el azufre del metal, y cualquiera de los tres caminos gasta coque.

## Vidrio o piedra

Fuera del horno, la misma escoria puede acabar en dos materiales distintos. En un foso, al aire, los átomos se ordenan en cristales y queda una piedra que se usa en carreteras. Con un chorro de agua a presión se congela antes de ordenarse y queda arena de vidrio[@bref].

{{enfriado}}

Hay poco tiempo. En un ensayo, la escoria mantenida a 1090 °C empezó a cristalizar a los 4 segundos[@kashiwaya]. El agua se dosifica según lo que se quiera sacar: una planta japonesa usa 10 m³ por tonelada para obtener arena gruesa[@tobo]. En Duisburgo casi toda el agua da la vuelta y solo se reponen 0.35[@holcim].

## De estorbo a cemento

En octubre de 1861 Emil Langen, director de una siderúrgica en Troisdorf, mandó hacer morteros con escoria enfriada de golpe en agua. Cinco meses después, una comisión comprobó que con un poco de cal quedaban muy resistentes[@thienel]. El vidrio fragua con agua, pero hay que despertarlo. La cal lo hace, y el clínker del cemento también.

Hoy la norma europea permite cementos con hasta 95 % de escoria[@vdz]. Una tonelada de clínker carga con 0.8 toneladas de CO₂ y una de escoria granulada, con 0.1. En 2024, el uso de escorias le ahorró a Europa 11.4 millones de toneladas de CO₂[@euroslag].

Esa cuenta le deja al arrabio casi todo el CO₂ del alto horno. Si se reparte por masa entre los dos productos, a la escoria le tocan 0.48 kg por kilo y la ventaja se encoge[@whittle]. El asunto no es menor: en el mundo salen entre 330 y 390 millones de toneladas al año[@usgs].

## Cuidado con el agua

Al granular, el agua golpea la escoria. Al revés es peligroso. Si la escoria líquida cae sobre un charco, lo encierra, y el agua al volverse vapor ocupa unas 1600 veces más espacio (cálculo propio). En Dunkerque, en junio de 2003, un foso lanzó bloques de 1 a 3 kg a unos 100 metros. Una de las causas probables fue hierro caído en el foso junto con agua[@aria].

> Son notas de estudio. Para decidir en un horno específico hacen falta los análisis y las ventanas de operación de ese horno. Para mover la receta sin riesgo está el [juego del alto horno](/juegos/alto-horno).

## Ejercicios

?? Una escoria tiene 36 % de cal, 40 de sílice, 12 de alúmina y 9 de magnesia. ¿Cuántas puntas sueltas hay por tetraedro? ¿Fluye mejor o peor que la del ejemplo?
=> En 100 g hay 0.642 moles de cal, 0.666 de sílice, 0.118 de alúmina y 0.223 de magnesia. 2 × (0.642 + 0.223 − 0.118) / (0.666 + 0.235) = 1.66. Conserva más puentes que la de 1.96, así que fluye peor.

?? Entran 3.3 kg de azufre por tonelada de arrabio, hay 280 kg de escoria y la escoria retiene 33 veces más que el metal. ¿Con cuánto azufre queda el arrabio? ¿Y con 180 kg de escoria?
=> Lo que entra es igual a lo que queda en las dos capas: 3.3 = s × (1000 + 280 × 33). Sale s = 0.00032, o sea 0.032 %. Con 180 kg sube a 0.048 %.

?? Un cemento cambia el 40 % del clínker por escoria granulada. ¿Cuánto CO₂ se evita por tonelada de cemento? ¿Y si la escoria carga con 0.48 kg por kilo?
=> 0.4 × (0.8 − 0.1) = 0.28 toneladas. Con la otra cuenta, 0.4 × (0.8 − 0.48) = 0.13, menos de la mitad.
`,
  en: String.raw`
When a blast furnace is tapped, liquid iron comes out, and liquid stone comes out with it: about 300 kg for every tonne of hot metal[@harvey]. A liter of that stone weighs between 2.5 and 2.8 kg, and a liter of hot metal weighs 6.8[@shao;@propiedades]. That is why it floats, and why it takes up more than 40% of the volume (my own calculation).

It is called slag. It carries away the gangue of the ore, the ash of the coke and almost all of the sulfur. To do that well it has to flow without clogging and hold on to what it collects, and both things depend on its recipe.

{{foto}}

## The recipe

Four oxides make up almost all of the weight. These are the ranges for European furnaces[@bref]:

| Oxide | Where it comes from | Amount |
| Lime, CaO | limestone, almost always inside the sinter | 38 to 42% |
| Silica, SiO₂ | the gangue of the ore and the ash of the coke | 33 to 37% |
| Alumina, Al₂O₃ | the ash of the coke and the ore | 9 to 14% |
| Magnesia, MgO | dolomite | 7 to 11% |

The rest is sulfur, between 0.8 and 2%, and a little manganese and iron that did not get reduced. Lime divided by silica gives the **basicity**, the number watched most closely. In large furnaces it lies between 1.1 and 1.3[@naito;@bref]. Which materials get you there is in the note on the [burden balance](/notas/balance-de-carga).

## A network with bridges

Liquid silica is a network. Each silicon is surrounded by four oxygens, as if it sat at the center of a pyramid, and each oxygen is a bridge to the next pyramid. With all the bridges in place, the liquid hardly moves. Calcium and magnesium break them: where there was a shared oxygen, two loose, charged tips remain, and the ion settles between them[@mills].

{{red}}

Of the four tips of each tetrahedron, how many have lost their bridge? The number comes from the recipe, in moles[@propiedades;@mills]:

$$ \text{loose tips} = \frac{2 (\text{CaO} + \text{MgO} - \text{Al}_{2}\text{O}_{3})}{\text{SiO}_{2} + 2 \text{Al}_{2}\text{O}_{3}} $$

A slag with 40% lime, 36% silica, 12% alumina and 9% magnesia gives 1.96 (my own calculation). Half of the tips are loose, and chains are what is left of the network. Viscosity moves in huge jumps:

| Loose tips | What is left of the network | Viscosity when just melted |
| 0 | the whole network, as in pure silica | 1.5 million Pa·s |
| 1 | sheets | 3 Pa·s |
| 2 | chains | 0.6 Pa·s |
| 3 | pairs | 0.1 Pa·s |
| 4 | single tetrahedra | 0.04 Pa·s |
^ Approximate reading of a chart by Mills[@mills], each one at the temperature where it finishes melting.

Alumina goes its own way. When there is lime to spare, aluminum enters the network as one more tetrahedron and makes it longer. Also, every two aluminum atoms take up a calcium that no longer cuts anything[@mills]. Magnesia helps make up for it: with 15 to 17% alumina, the advice is for magnesia to be between 40 and 50% of that amount[@shen].

## Not too little lime, not too much

With little lime the slag comes out viscous and leaves the sulfur in the metal, although it carries away sodium and potassium better[@kokal]. Raising the basicity from 0.9 to 1.3 lowers the viscosity at 1500 °C from 0.49 to 0.18 Pa·s (my own calculation with Chen's formula[@chen], 13% alumina and 8% magnesia).

Beyond that the gain turns around. The temperature at which the slag finishes melting goes up[@satyendra], and when crystals of dicalcium silicate appear it thickens suddenly[@kokal]. It is the same liquid with sand in it.

## Sulfur crosses the border

Almost all of the sulfur comes in with the coke and with the injected coal. In the hearth, where hot metal and slag touch, it can change sides:

$$ [\text{S}] + (\text{CaO}) + \text{C} \to (\text{CaS}) + \text{CO} $$

Square brackets are the metal and round ones, the slag. Sulfur crosses if it finds lime to take it in and carbon to carry off the oxygen, and heat pushes the same way. In one French furnace, 90% ended up in the slag[@carpenter].

{{azufre}}

In plants, slag ends up with 30 to 40 times more sulfur than hot metal[@ma]. That is barely a fifth of what equilibrium would give (my own calculation), because the two layers do not spend that long together. More lime, more heat or more slag lower the sulfur in the metal, and any of the three routes costs coke.

## Glass or stone

Outside the furnace, the same slag can end up as two different materials. In a pit, in air, the atoms arrange themselves into crystals and leave a stone that is used in roads. Under a jet of pressurized water it freezes before getting into order and leaves a sand made of glass[@bref].

{{enfriado}}

There is little time. In one test, slag held at 1090 °C began to crystallize after 4 seconds[@kashiwaya]. The water is set by the product wanted: a Japanese plant uses 10 m³ per tonne to get coarse sand[@tobo]. In Duisburg almost all of the water goes around again and only 0.35 is topped up[@holcim].

## From nuisance to cement

In October 1861 Emil Langen, director of an ironworks in Troisdorf, had mortars made with slag that had been quenched in water. Five months later, a commission found that with a little lime they became very strong[@thienel]. The glass sets with water, but it has to be woken up. Lime does it, and so does the clinker in cement.

Today the European standard allows cements with up to 95% slag[@vdz]. A tonne of clinker carries 0.8 tonnes of CO₂ and a tonne of granulated slag, 0.1. In 2024, the use of slag saved Europe 11.4 million tonnes of CO₂[@euroslag].

That sum leaves almost all of the furnace's CO₂ to the hot metal. If it is split by mass between the two products, slag gets 0.48 kg per kilo and the advantage shrinks[@whittle]. It matters: between 330 and 390 million tonnes are produced in the world every year[@usgs].

## Careful with water

In granulation, water hits the slag. The other way round is dangerous. If liquid slag falls on a puddle, it traps it, and water turning to steam takes up about 1600 times more space (my own calculation). In Dunkirk, in June 2003, a pit threw blocks of 1 to 3 kg about 100 meters away. One of the likely causes was iron that had fallen into the pit together with water[@aria].

> These are study notes. Decisions on a specific furnace need the analyses and the operating windows of that furnace. To play with the recipe at no risk, there is the [blast furnace game](/juegos/alto-horno).

## Exercises

?? A slag has 36% lime, 40% silica, 12% alumina and 9% magnesia. How many loose tips are there per tetrahedron? Does it flow better or worse than the one in the example?
=> In 100 g there are 0.642 moles of lime, 0.666 of silica, 0.118 of alumina and 0.223 of magnesia. 2 × (0.642 + 0.223 − 0.118) / (0.666 + 0.235) = 1.66. It keeps more bridges than the one with 1.96, so it flows worse.

?? 3.3 kg of sulfur come in per tonne of hot metal, there are 280 kg of slag, and the slag holds 33 times more than the metal. How much sulfur is left in the hot metal? And with 180 kg of slag?
=> What comes in equals what stays in the two layers: 3.3 = s × (1000 + 280 × 33). That gives s = 0.00032, or 0.032%. With 180 kg it rises to 0.048%.

?? A cement swaps 40% of the clinker for granulated slag. How much CO₂ is avoided per tonne of cement? And if slag carries 0.48 kg per kilo?
=> 0.4 × (0.8 − 0.1) = 0.28 tonnes. With the other sum, 0.4 × (0.8 − 0.48) = 0.13, less than half.
`,
};
export default nota;
