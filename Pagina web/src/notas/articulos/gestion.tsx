// Nota: los sistemas integrados de gestión.
import { useMemo, useRef, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import { foto } from '../Foto';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';

type Dos = { es: string; en: string };

// --- Figura 1: los apartados de las tres normas, contados en sus índices ----------------------------------
const NORMAS = ['ISO 9001', 'ISO 14001', 'ISO 45001'];
const TONO = [COLOR.azul, COLOR.verde, COLOR.naranja];
type Parte = { x: Dos; de: number[] };
const p = (es: string, en: string, de = [0, 1, 2]): Parte => ({ x: { es, en }, de });
type Capitulo = { n: number; x: Dos; tiempo?: Dos; nota: Dos; partes: Parte[] };
const [PLANIFICAR, HACER, VERIFICAR, ACTUAR]: Dos[] = [{ es: 'Planificar', en: 'Plan' }, { es: 'Hacer', en: 'Do' }, { es: 'Verificar', en: 'Check' }, { es: 'Actuar', en: 'Act' }];
const CAPITULOS: Capitulo[] = [
  { n: 4, x: { es: 'Contexto', en: 'Context' }, nota: { es: 'La 45001 nombra a los trabajadores entre las partes interesadas.', en: '45001 names workers among the interested parties.' },
    partes: [p('La organización y su contexto', 'The organization and its context'), p('Partes interesadas', 'Interested parties'), p('Alcance', 'Scope'), p('El sistema de gestión', 'The management system')] },
  { n: 5, x: { es: 'Liderazgo', en: 'Leadership' }, nota: { es: 'Cada norma pide su política. Puede ser una sola que cumpla las tres.', en: 'Each standard asks for its policy. It can be a single one that meets all three.' },
    partes: [p('Compromiso de la dirección', 'Leadership and commitment'), p('Política', 'Policy'), p('Roles y responsabilidades', 'Roles and responsibilities'), p('Participación de los trabajadores', 'Participation of workers', [2])] },
  { n: 6, x: { es: 'Planificación', en: 'Planning' }, tiempo: PLANIFICAR, nota: { es: 'Dentro de los riesgos, la 14001 pide los aspectos ambientales y la 45001, los peligros.', en: 'Under risks, 14001 asks for environmental aspects and 45001 for hazards.' },
    partes: [p('Riesgos y oportunidades', 'Risks and opportunities'), p('Objetivos', 'Objectives'), p('Planificación de los cambios', 'Planning of changes', [0, 1])] },
  { n: 7, x: { es: 'Apoyo', en: 'Support' }, tiempo: HACER, nota: { es: 'La 9001 agrega los equipos de medición y los conocimientos de la organización.', en: '9001 adds measuring resources and organizational knowledge.' },
    partes: [p('Recursos', 'Resources'), p('Competencia', 'Competence'), p('Toma de conciencia', 'Awareness'), p('Comunicación', 'Communication'), p('Información documentada', 'Documented information')] },
  { n: 8, x: { es: 'Operación', en: 'Operation' }, tiempo: HACER, nota: { es: 'Es el capítulo donde más se separan. La 9001 sigue al producto; las otras dos se preparan para emergencias.', en: 'This is where they differ the most. 9001 follows the product; the other two prepare for emergencies.' },
    partes: [p('Control de la operación', 'Operational control'), p('Emergencias', 'Emergencies', [1, 2]), p('Requisitos del cliente', 'Customer requirements', [0]), p('Diseño y desarrollo', 'Design and development', [0]), p('Proveedores', 'External providers', [0]), p('Producción', 'Production', [0]), p('Liberación', 'Release', [0]), p('Salidas no conformes', 'Nonconforming outputs', [0])] },
  { n: 9, x: { es: 'Evaluación', en: 'Evaluation' }, tiempo: VERIFICAR, nota: { es: 'La 9001 mide la satisfacción del cliente. Las otras dos evalúan el cumplimiento de la ley.', en: '9001 measures customer satisfaction. The other two evaluate legal compliance.' },
    partes: [p('Seguimiento y medición', 'Monitoring and measurement'), p('Auditoría interna', 'Internal audit'), p('Revisión por la dirección', 'Management review')] },
  { n: 10, x: { es: 'Mejora', en: 'Improvement' }, tiempo: ACTUAR, nota: { es: 'La 45001 suma los incidentes a las no conformidades.', en: '45001 adds incidents to nonconformities.' },
    partes: [p('Mejora continua', 'Continual improvement'), p('No conformidad y acción correctiva', 'Nonconformity and corrective action'), p('Generalidades', 'General', [2])] },
];
const CUANTOS = CAPITULOS.map((k) => k.partes.reduce((n, q) => n + q.de.length, 0));
const SEPARADOS = CUANTOS.reduce((n, v) => n + v, 0), JUNTOS = CAPITULOS.reduce((n, k) => n + k.partes.length, 0);
const COMUNES = CAPITULOS.reduce((n, k) => n + k.partes.filter((q) => q.de.length === 3).length, 0);

function Esqueleto({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [modo, setModo] = useState<'tres' | 'uno'>('tres');
  const [ver, setVer] = useState(4);
  const m = useRef({ u: 0 });
  const elegido = CAPITULOS[ver];
  return (
    <Figura
      id="esqueleto"
      titulo={es ? 'Tres normas, capítulo por capítulo' : 'Three standards, clause by clause'}
      pie={es ? 'Conteo propio de los apartados de dos cifras (4.1, 4.2…) en los índices públicos de ISO 9001:2026, ISO 14001:2026 e ISO 45001:2018 [@iso9001;@iso14001;@iso45001]. Los nombres van resumidos. Que un apartado sea común no quiere decir que pida lo mismo en las tres.' : 'My own count of the second-level subclauses (4.1, 4.2…) in the public tables of contents of ISO 9001:2026, ISO 14001:2026 and ISO 45001:2018 [@iso9001;@iso14001;@iso45001]. Names are shortened. A shared subclause does not mean that all three ask for the same thing in it.'}
      datos={<>
        <Dato valor={String(modo === 'tres' ? SEPARADOS : JUNTOS)} nombre={modo === 'tres' ? (es ? 'apartados que atender' : 'subclauses to deal with') : (es ? `apartados, en lugar de ${SEPARADOS}` : `subclauses instead of ${SEPARADOS}`)} />
        <Dato valor={String(COMUNES)} nombre={es ? 'están en las tres normas' : 'are in all three standards'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Cómo se llevan' : 'How they are run'} valor={modo} alElegir={setModo} de={[{ v: 'tres', x: es ? 'Tres sistemas' : 'Three systems' }, { v: 'uno', x: es ? 'Uno solo' : 'A single one' }]} />
        <Opciones nombre={es ? 'Ver el capítulo' : 'Look at clause'} valor={ver} alElegir={setVer} de={CAPITULOS.map((k, i) => ({ v: i, x: String(k.n) }))} />
      </>}
    >
      <Lienzo
        alto={396} altoCel={392}
        aria={es ? `Siete capítulos. Por separado suman ${SEPARADOS} apartados y juntos, ${JUNTOS}` : `Seven clauses. Separately they add up to ${SEPARADOS} subclauses and together, ${JUNTOS}`}
        alPunto={(_x, y, tipo) => { if (tipo !== 'mueve') setVer(Math.max(0, Math.min(6, Math.floor((y - 30) / ((m.current as { alto?: number }).alto ?? 50))))); }}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const s = m.current as { u: number; alto?: number }, meta = modo === 'uno' ? 1 : 0;
          s.u = quieto ? meta : s.u + Math.max(-dt / 1.7, Math.min(dt / 1.7, meta - s.u));
          const cabeza = 30, izq = cel ? 8 : 220, fila = (h - cabeza - 4) / 7, col = (w - izq - 6) / 3;
          s.alto = fila;
          const suave = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
          const [b0, h0] = cel ? [(col - 8) / 7 - 2.5, 14] : [Math.min(27, (col - 26) / 7 - 5), 27];
          const [b1, h1, a1] = cel ? [24, 16, 5] : [40, 30, 8];
          g.textBaseline = 'middle';
          const junto = suave(s.u * 1.4);
          g.font = letra(cel ? 13 : 14, 600); g.textAlign = 'left';
          NORMAS.forEach((x, k) => {
            g.globalAlpha = 1 - junto;
            g.fillStyle = TONO[k]; g.beginPath(); g.arc(izq + k * col + 5, 13, 5, 0, 7); g.fill();
            g.fillStyle = '#fff'; g.fillText(cel ? x.slice(4) : x, izq + k * col + 16, 14);
          });
          g.globalAlpha = junto; g.fillStyle = '#fff'; g.fillText(es ? 'Un solo sistema' : 'A single system', izq, 14); g.globalAlpha = 1;
          CAPITULOS.forEach((k, i) => {
            const arr = cabeza + i * fila, e = suave(s.u * 1.9 - i * 0.14);
            if (i === ver) { g.fillStyle = 'rgba(255,255,255,.085)'; g.beginPath(); g.roundRect(0, arr + 1, w, fila - 2, 10); g.fill(); }
            const [ly, by] = cel ? [arr + 13, arr + fila - 14] : [arr + fila / 2, arr + fila / 2];
            g.textAlign = 'left'; g.font = letra(cel ? 13.5 : 15, 600); g.fillStyle = '#fff';
            g.fillText(`${k.n}  ${k.x[lang]}`, cel ? 8 : 12, ly);
            const ancho = g.measureText(`${k.n}  ${k.x[lang]}`).width;
            if (k.tiempo) { g.font = letra(cel ? 12 : 12.5); g.fillStyle = 'rgba(180,189,208,.95)'; g.fillText(k.tiempo[lang], (cel ? 8 : 12) + ancho + 10, ly); }
            const van = [0, 0, 0];
            k.partes.forEach((q, j) => q.de.forEach((n, z) => {
              const parte = b1 / q.de.length;
              const [x0, x1] = [izq + n * col + van[n]++ * (b0 + (cel ? 2.5 : 5)), izq + j * (b1 + a1) + z * parte];
              const [an, al] = [b0 + (parte - b0) * e, h0 + (h1 - h0) * e];
              g.fillStyle = TONO[n]; g.beginPath();
              g.roundRect(x0 + (x1 - x0) * e, by - al / 2, an + (e > 0.99 && q.de.length > 1 ? 0.4 : 0), al, q.de.length > 1 ? (cel ? 3 : 5) * (1 - e) : (cel ? 3 : 5)); g.fill();
            }));
            g.globalAlpha = e; g.textAlign = 'right'; g.font = letra(cel ? 12.5 : 14); g.fillStyle = 'rgba(210,217,232,.95)';
            g.fillText(es ? `${k.partes.length} en lugar de ${CUANTOS[i]}` : `${k.partes.length} instead of ${CUANTOS[i]}`, w - 10, ly); g.globalAlpha = 1;
          });
        }}
      />
      <Leyenda de={NORMAS.map((x, k) => ({ color: TONO[k], x, forma: 'zona' as const }))} />
      <div className="mt-4 rounded-2xl border border-white/12 bg-white/[0.03] p-4" aria-live="polite">
        <p className="text-[15px] font-semibold text-white">{es ? 'Capítulo' : 'Clause'} {elegido.n}, {elegido.x[lang].toLowerCase()}{elegido.tiempo && <span className="font-normal text-gray-300">{' · '}{elegido.tiempo[lang]}</span>}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {elegido.partes.map((q) => (
            <li key={q.x.es} className="flex items-center gap-2 rounded-full bg-white/[0.07] py-1.5 pl-3 pr-3.5 text-[13.5px] text-gray-100">
              <span className="flex gap-1" role="img" aria-label={q.de.map((n) => NORMAS[n]).join(', ')}>{NORMAS.map((x, n) => <span key={x} className="h-2.5 w-2.5 rounded-full border" style={q.de.includes(n) ? { background: TONO[n], borderColor: TONO[n] } : { borderColor: 'rgba(255,255,255,.28)' }} />)}</span>
              {q.x[lang]}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[14.5px] leading-relaxed text-gray-300">{elegido.nota[lang]}</p>
      </div>
    </Figura>
  );
}

// --- Figura 2: la misma falla, dos maneras de tratarla ---------------------------------------------------
const MESES = 24;
/** Diez causas y cuántas veces al mes aparece cada una. Inventadas. */
const CAUSAS = [2.4, 1.7, 1.2, 0.8, 0.6, 0.4, 0.3, 0.2, 0.2, 0.1];
type Caso = { mes: number; causa: number; alto: number };
function dosAnios(semilla: number, porAnio: number, conCausa: boolean) {
  const azar = azarDe(semilla);
  // el mismo azar para las dos maneras: solo cambia lo que se hace con las causas
  const sorteo = Array.from({ length: MESES }, () => CAUSAS.map(() => azar()));
  const suerte = Array.from({ length: MESES }, () => azar());
  const activas = CAUSAS.map(() => true), casos: Caso[] = [], revisiones: { mes: number; causa: number; sirvio: boolean }[] = [];
  const cuenta = CAUSAS.map(() => 0);
  for (let mes = 0; mes < MESES; mes++) {
    let alto = 0;
    CAUSAS.forEach((tasa, k) => {
      if (!activas[k]) return;
      // cuántas veces cae en el mes, según Poisson
      let [n, p, suma] = [0, Math.exp(-tasa), Math.exp(-tasa)];
      while (sorteo[mes][k] > suma && n < 12) { n++; p *= tasa / n; suma += p; }
      for (let i = 0; i < n; i++) casos.push({ mes, causa: k, alto: alto++ });
      cuenta[k] += n;
    });
    if ((mes + 1) % Math.round(12 / porAnio) === 0 && mes < MESES - 1) {
      const peor = cuenta.reduce((m, v, k) => (activas[k] && v > (activas[m] ? cuenta[m] : -1) ? k : m), 0);
      const sirvio = suerte[mes] < 0.8;
      if (conCausa && sirvio) activas[peor] = false;
      revisiones.push({ mes, causa: peor, sirvio: conCausa && sirvio });
    }
  }
  return { casos, revisiones };
}

function Fallas({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [manera, setManera] = useState<'causa' | 'corregir'>('corregir');
  const [porAnio, setPorAnio] = useState(2);
  const [vuelta, setVuelta] = useState(0);
  const { casos, revisiones } = useMemo(() => dosAnios(60 + vuelta * 7, porAnio, manera === 'causa'), [vuelta, porAnio, manera]);
  const reloj = useRef({ clave: '', mes: 0 });
  const entre = (a: number, b: number) => casos.filter((c) => c.mes >= a && c.mes < b).length;
  const [primero, ultimo] = [entre(0, 6), entre(18, 24)];
  const letras = es ? ['P', 'H', 'V', 'A'] : ['P', 'D', 'C', 'A'];
  return (
    <Figura
      id="fallas"
      titulo={es ? 'Dos años de no conformidades' : 'Two years of nonconformities'}
      pie={es ? 'Simulación propia con diez causas inventadas. En cada auditoría se ataca la que más se ha repetido y la acción funciona 8 de cada 10 veces. Los colores son las tres causas más frecuentes al empezar.' : 'My own simulation with ten made-up causes. Each audit goes after the one that has repeated the most, and the action works 8 out of 10 times. The colors are the three most frequent causes at the start.'}
      datos={<>
        <Dato valor={String(casos.length)} nombre={es ? 'no conformidades en dos años' : 'nonconformities in two years'} />
        <Dato valor={<>{ultimo < primero * 0.6 ? '✓ ' : ''}{`${primero} → ${ultimo}`}</>} nombre={es ? 'del primer semestre al último' : 'from the first half-year to the last'} tono={ultimo < primero * 0.6 ? 'bien' : undefined} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Qué se hace con cada una' : 'What is done with each one'} valor={manera} alElegir={setManera} de={[{ v: 'corregir', x: es ? 'Corregirla y cerrar' : 'Fix it and close it' }, { v: 'causa', x: es ? 'Quitar la causa' : 'Remove the cause' }]} />
        <Opciones nombre={es ? 'Auditorías por año' : 'Audits per year'} valor={porAnio} alElegir={setPorAnio} de={[1, 2, 4].map((v) => ({ v, x: String(v) }))} />
        <BotonFigura onClick={() => setVuelta(vuelta + 1)}>{es ? 'Otros dos años' : 'Another two years'}</BotonFigura>
      </>}
    >
      <Lienzo
        alto={380} altoCel={330}
        aria={es ? `${primero} no conformidades en el primer semestre y ${ultimo} en el último` : `${primero} nonconformities in the first half-year and ${ultimo} in the last`}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const r = reloj.current, clave = `${manera}|${porAnio}|${vuelta}`;
          if (r.clave !== clave) { r.clave = clave; r.mes = 0; }
          r.mes = quieto ? MESES + 4 : Math.min(MESES + 4, r.mes + dt * 3.4);
          const [x0, x1, suelo] = [cel ? 4 : 26, w - (cel ? 4 : 26), h - 58];
          const paso = (x1 - x0) / MESES, d = Math.min(paso * 0.82, (suelo - 24) / 17);
          const X = (m: number) => x0 + (m + 0.5) * paso;
          g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, suelo + 2); g.lineTo(x1, suelo + 2); g.stroke();
          casos.forEach((c) => {
            const u = r.mes - c.mes - 0.02 * c.alto;
            if (u < 0) return;
            const llega = suelo - (c.alto + 0.5) * d;
            const cae = Math.min(1, u * 1.1);
            g.globalAlpha = Math.min(1, u * 4);
            g.fillStyle = TONO[c.causa] ?? COLOR.gris;
            g.beginPath(); g.arc(X(c.mes), llega - (1 - cae * cae) * llega, d * 0.42, 0, 7); g.fill();
          });
          g.globalAlpha = 1;
          // las auditorías, debajo del eje
          g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = letra(12.5);
          revisiones.forEach((v) => {
            if (r.mes < v.mes + 0.9) return;
            const x = x0 + (v.mes + 1) * paso;
            g.strokeStyle = 'rgba(255,255,255,.28)'; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(x, 20); g.lineTo(x, suelo); g.stroke(); g.setLineDash([]);
            g.fillStyle = v.sirvio ? COLOR.bien : '#c5cbe0'; g.font = letra(13, 700); g.fillText(v.sirvio ? '✓' : '·', x, suelo + 18);
          });
          g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(12.5);
          [1, 6, 12, 18, 24].forEach((m) => g.fillText(String(m), X(m - 1), suelo + 34));
          g.fillText(es ? 'mes' : 'month', w / 2, suelo + 52);
          // la rueda: una vuelta por auditoría
          const [R, cx, cy] = [cel ? 34 : 46, x1 - (cel ? 40 : 58), cel ? 44 : 58];
          const giro = (Math.min(MESES, r.mes) / (12 / porAnio)) * Math.PI * 2;
          const ahora = r.mes >= MESES ? -1 : Math.floor(((giro / (Math.PI * 2)) % 1) * 4);
          for (let k = 0; k < 4; k++) {
            const a = -Math.PI / 2 + (k * Math.PI) / 2;
            g.fillStyle = k === ahora ? '#fff' : 'rgba(255,255,255,.13)';
            g.beginPath(); g.moveTo(cx + Math.cos(a + Math.PI / 4) * 3, cy + Math.sin(a + Math.PI / 4) * 3); g.arc(cx, cy, R, a + 0.04, a + Math.PI / 2 - 0.04); g.closePath(); g.fill();
            g.fillStyle = k === ahora ? '#0a0e1b' : '#e4e9f6'; g.font = letra(cel ? 14 : 17, 700); g.textBaseline = 'middle';
            g.fillText(letras[k], cx + Math.cos(a + Math.PI / 4) * R * 0.6, cy + Math.sin(a + Math.PI / 4) * R * 0.6 + 1);
          }
          g.textBaseline = 'alphabetic';
        }}
      />
      <Leyenda de={[...(es ? ['causa A', 'causa B', 'causa C'] : ['cause A', 'cause B', 'cause C']).map((x, i) => ({ color: TONO[i], x, forma: 'punto' as const })), { color: COLOR.gris, x: es ? 'otras siete' : 'seven others', forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 3: cuántos días se ahorra una auditoría integrada --------------------------------------------
/** Rebaja en %, de la regla de acreditación. Fila: integración del sistema; columna: capacidad del equipo. */
const REBAJA = [[0, 0, 0, 0, 0], [0, 5, 5, 5, 5], [0, 5, 10, 10, 10], [0, 5, 10, 15, 15], [0, 5, 10, 15, 20]];
const TRAMOS = ['0–20', '20–40', '40–60', '60–80', '80–100'];
/** Días para 100 personas: calidad, ambiente y seguridad, las dos últimas con complejidad media. */
const DIAS = [7, 8, 8];
const SUMA = DIAS.reduce((n, d) => n + d, 0);

function Auditoria({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [sabe, setSabe] = useState([[true, true, true], [true, true, false], [true, false, false]]);
  const [nivel, setNivel] = useState(70);
  const capacidad = (100 * sabe.reduce((n, x) => n + Math.max(0, x.filter(Boolean).length - 1), 0)) / (sabe.length * (NORMAS.length - 1));
  const [f, c] = [nivel, capacidad].map((v) => Math.min(4, Math.floor(v / 20)));
  const rebaja = REBAJA[f][c], dias = SUMA * (1 - rebaja / 100);
  const falta = NORMAS.filter((_, k) => !sabe.some((x) => x[k]));
  const ciento = (x: number) => `${cifra(x, 0)}${es ? ' ' : ''}%`;
  const cambia = (i: number, k: number) => setSabe(sabe.map((x, z) => (z === i ? x.map((v, y) => (y === k ? !v : v)) : x)));
  const bloque = 'h-5 w-5 shrink-0 rounded-[5px] sm:h-6 sm:w-6';
  return (
    <Figura
      id="auditoria"
      titulo={es ? 'Los días de una auditoría integrada' : 'The days of an integrated audit'}
      pie={es ? 'Ejemplo propio: 100 personas y complejidad media. Los días de cada norma salen de la tabla de tiempos para la auditoría inicial [@md5] y la rebaja, de la regla para auditorías integradas, que también da la fórmula de la capacidad del equipo [@md11].' : 'My own example: 100 people and medium complexity. The days for each standard come from the time table for the initial audit [@md5] and the reduction from the rule for integrated audits, which also gives the formula for the capability of the team [@md11].'}
      datos={<>
        <Dato valor={`${cifra(SUMA, 0)} → ${cifra(dias, 1)}`} nombre={es ? 'días de auditoría' : 'audit days'} />
        <Dato valor={ciento(rebaja)} nombre={es ? 'de rebaja; el tope es 20' : 'reduction; the cap is 20'} />
      </>}
      controles={<>
        <div>
          <p className="text-[14px] text-gray-200">{es ? 'Qué normas domina cada auditor' : 'Which standards each auditor masters'}</p>
          <div className="mt-2 grid gap-2">
            {sabe.map((x, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2" role="group" aria-label={`Auditor ${i + 1}`}>
                <span className="w-[74px] text-[14px] text-gray-300">Auditor {i + 1}</span>
                {x.map((v, k) => (
                  <button key={NORMAS[k]} type="button" aria-pressed={v} aria-label={`Auditor ${i + 1}, ${NORMAS[k]}`} onClick={() => cambia(i, k)} className={`flex h-9 min-w-[68px] items-center justify-center gap-1.5 rounded-full border text-[13.5px] font-medium transition-colors ${v ? 'border-white bg-white text-gray-900' : 'border-white/25 text-gray-300 hover:bg-white/10'}`}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: TONO[k] }} />{NORMAS[k].slice(4)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
        <Deslizador nombre={es ? 'Qué tan integrado está el sistema' : 'How integrated the system is'} valor={nivel} min={0} max={100} paso={5} alMover={setNivel} escrito={ciento(nivel)} />
        <p className="text-[14px] leading-relaxed text-gray-300 sm:col-span-2" aria-live="polite">
          {falta.length
            ? (es ? `⚠ En este equipo nadie domina ${falta.join(' ni ')}. Hay que sumar a alguien.` : `⚠ Nobody on this team masters ${falta.join(' or ')}. Someone has to join.`)
            : (es ? `Capacidad del equipo: ${ciento(capacidad)}.` : `Team capability: ${ciento(capacidad)}.`)}
        </p>
      </>}
    >
      <div className="grid items-start gap-8 px-2 lg:grid-cols-[1fr_auto]">
        <div className="grid gap-6">
          <div>
            <p className="text-[14px] text-gray-200">{es ? `Por separado, ${SUMA} días` : `Separately, ${SUMA} days`}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{DIAS.flatMap((d, k) => Array.from({ length: d }, (_, i) => <span key={`${k}-${i}`} className={bloque} style={{ background: TONO[k] }} />))}</div>
            <Leyenda de={NORMAS.map((x, k) => ({ color: TONO[k], x: `${x}, ${DIAS[k]}`, forma: 'zona' as const }))} />
          </div>
          <div>
            <p className="text-[14px] text-gray-200">{es ? `Integrada, ${cifra(dias, 1)} días` : `Integrated, ${cifra(dias, 1)} days`}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from({ length: SUMA }, (_, i) => { const lleno = Math.max(0, Math.min(1, dias - i)) * 100; return <span key={i} className={`${bloque} border border-dashed border-white/35`} style={lleno > 0 ? { background: `linear-gradient(90deg, #dfe6f5 ${lleno}%, transparent ${lleno}%)`, borderStyle: lleno > 99 ? 'solid' : 'dashed' } : undefined} />; })}
            </div>
          </div>
        </div>
        <table className="border-separate border-spacing-1 text-center text-[13px] tabular-nums">
          <caption className="caption-top pb-1 text-left text-[13px] text-gray-300">{es ? 'Rebaja permitida, en %' : 'Reduction allowed, in %'}</caption>
          <thead><tr><th scope="col" className="pr-2 text-left font-normal text-gray-400">{es ? 'sistema \\ equipo' : 'system \\ team'}</th>{TRAMOS.map((x) => <th key={x} scope="col" className="w-12 whitespace-nowrap font-normal text-gray-400">{x}</th>)}</tr></thead>
          <tbody>
            {[4, 3, 2, 1, 0].map((i) => (
              <tr key={i}>
                <th scope="row" className="pr-2 text-left font-normal text-gray-400">{TRAMOS[i]}</th>
                {REBAJA[i].map((v, j) => { const aqui = i === f && j === c; return <td key={j} aria-current={aqui || undefined} className={`h-8 rounded-md ${aqui ? 'font-bold text-white outline outline-2 outline-white' : 'text-gray-200'}`} style={{ background: `rgba(77,143,240,${0.07 + v * 0.034})` }}>{v}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: {
    esqueleto: Esqueleto, fallas: Fallas, auditoria: Auditoria,
    foto: foto('/biblioteca/sistemas-integrados-de-gestion.webp', { es: 'Ciclo PHVA: planear, hacer, verificar y actuar', en: 'PDCA cycle: plan, do, check and act' }, { es: 'Karn G. Bulsuk (bulsuk.com), CC BY-SA 3.0, vía Wikimedia Commons (recortada)', en: 'Karn G. Bulsuk (bulsuk.com), CC BY-SA 3.0, via Wikimedia Commons (cropped)' }, 'https://commons.wikimedia.org/wiki/File:PDCA-Cycle.png'),
  },
  fuentes: {
    irca: { quien: 'IRCA', anio: '2012', titulo: 'Annex SL (previously ISO Guide 83), nota informativa', en: 'Annex SL (previously ISO Guide 83), briefing note', url: 'https://annexsite.wordpress.com/wp-content/uploads/2012/11/irca-briefing-note-annex-sl-previously-iso-guide-83.pdf' },
    iso9001: { quien: 'ISO', anio: '2026', titulo: 'ISO 9001:2026, sistemas de gestión de la calidad, muestra pública con el índice', en: 'ISO 9001:2026, quality management systems, public sample with the table of contents', url: 'https://cdn.standards.iteh.ai/sist-preview/iso/iso-9001-2026/f019c820593640a0a84140a0acb8be6d/iso-9001-2026.pdf' },
    iso14001: { quien: 'ISO', anio: '2026', titulo: 'ISO 14001:2026, sistemas de gestión ambiental, muestra pública con el índice', en: 'ISO 14001:2026, environmental management systems, public sample with the table of contents', url: 'https://cdn.standards.iteh.ai/samples/iso/iso-14001-2026/2d031b7ec92146bcbe96bbb13d649e27/iso-14001-2026.pdf' },
    iso45001: { quien: 'ISO', anio: '2018', titulo: 'ISO 45001:2018, sistemas de gestión de la seguridad y salud en el trabajo, muestra pública con el índice', en: 'ISO 45001:2018, occupational health and safety management systems, public sample with the table of contents', url: 'https://cdn.standards.iteh.ai/samples/63787/705ba302bcb44cd79660d0d684b7fbc8/ISO-45001-2018.pdf' },
    iso17025: { quien: 'ISO', anio: '2017', titulo: 'ISO/IEC 17025:2017, laboratorios de ensayo y calibración, muestra pública con el índice', en: 'ISO/IEC 17025:2017, testing and calibration laboratories, public sample with the table of contents', url: 'https://cdn.standards.iteh.ai/samples/66912/47063b25710044d7a9523b36b0258047/ISO-IEC-17025-2017.pdf' },
    moen: { quien: 'Moen, R. y Norman, C.', anio: '2010', titulo: 'Circling Back, Quality Progress, noviembre, 22', en: 'Circling Back, Quality Progress, November, 22', url: 'https://qi.elft.nhs.uk/wp-content/uploads/2026/02/ron-cliff-circling-back.pdf' },
    md5: { quien: 'Global ACI', anio: '2026', titulo: 'TECH-3-004, tiempo de auditoría (antes IAF MD 5:2023)', en: 'TECH-3-004, audit time (formerly IAF MD 5:2023)', url: 'https://sys.global-aci.org/uploads/documents/Global_ACI_TECH-3-004_(M)_v1_0.pdf' },
    md11: { quien: 'Global ACI', anio: '2026', titulo: 'TECH-3-008, auditorías de sistemas integrados (antes IAF MD 11:2023)', en: 'TECH-3-008, audits of integrated management systems (formerly IAF MD 11:2023)', url: 'https://sys.global-aci.org/uploads/documents/Global_ACI_TECH-3-008_(M)_v1_0.pdf' },
    evolucion: { quien: 'Simon, A., Karapetrovic, S. y Casadesús, M.', anio: '2012', titulo: 'Evolution of Integrated Management Systems in Spanish firms, Journal of Cleaner Production 23(1), 8-19', url: 'https://doi.org/10.1016/j.jclepro.2011.10.025' },
    bernardo: { quien: 'Bernardo, M. y otros', anio: '2015', titulo: 'Benefits of management systems integration: a literature review, Journal of Cleaner Production 94, 260-267', url: 'https://doi.org/10.1016/j.jclepro.2015.01.075' },
    beneficios: { quien: 'Simon, A., Karapetrovic, S. y Casadesús, M.', anio: '2012', titulo: 'Difficulties and benefits of integrated management systems, Industrial Management & Data Systems 112(5), 828-846', url: 'https://doi.org/10.1108/02635571211232406' },
    cambio9001: { quien: 'Global ACI', anio: '2026', titulo: 'Transición a ISO 9001:2026', en: 'Transition to ISO 9001:2026', url: 'https://sys.global-aci.org/uploads/documents/TECH-3-TR_2029-09-30_(M)_ISO_9001_2026_Transition_v1_12.pdf' },
    cambio14001: { quien: 'Global ACI', anio: '2026', titulo: 'Transición a ISO 14001:2026', en: 'Transition to ISO 14001:2026', url: 'https://sys.global-aci.org/uploads/documents/TECH-3-TR_2029-04-30_(M)_ISO_14001_2026_Transition_v1_01.pdf' },
    dnv: { quien: 'DNV', anio: '2026', titulo: 'Revisión de ISO 45001', en: 'Revision of ISO 45001', url: 'https://www.dnv.com/assurance/Management-Systems/new-iso/transition/revision-iso-45001/' },
    clima: { quien: 'IAF e ISO', anio: '2024', titulo: 'Comunicado conjunto sobre el cambio climático en las normas de gestión', en: 'Joint communiqué on climate change in management system standards', url: 'https://iaf.nu/en/news/iaf-and-iso-publish-joint-communique/' },
  },
  es: String.raw`
Una empresa certificada en calidad, ambiente y seguridad puede llevar tres manuales, tres matrices de riesgos y tres auditorías. Buena parte de las preguntas se repite, y las contestan las mismas personas.

Un sistema integrado de gestión hace ese trabajo una sola vez. Las normas se prestan para eso: desde 2012, ISO las escribe sobre el mismo esqueleto[@irca].

{{esqueleto}}

## El mismo esqueleto

Los capítulos 4 a 10 llevan los mismos números, y casi los mismos títulos, en las normas de gestión que siguen la estructura común. También comparten un texto base, que en 2012 tenía 45 frases con "debe" y 84 requisitos[@irca]. Comparé los índices de las tres más usadas. Por separado son 72 apartados; juntos quedan 30, y 20 de ellos están en las tres.

Lo que cambia es el contenido. En el capítulo de planificación, la 9001 pregunta por los riesgos para la calidad, la 14001 por los aspectos ambientales y la 45001 por los peligros. Una sola matriz puede contestarles a todas si ninguna se pierde en la mezcla.

| Norma | Qué cuida | Qué trae de más |
| ISO 9001 | que el producto o servicio cumpla lo que espera el cliente | diseño, proveedores, producción, salidas no conformes |
| ISO 14001 | los impactos y las obligaciones ambientales | aspectos ambientales, emergencias |
| ISO 45001 | que nadie se lesione ni se enferme por su trabajo | participación de los trabajadores, peligros, incidentes, emergencias |

Con la misma lógica se pueden sumar la gestión de activos (ISO 55001) o la seguridad de la información (ISO 27001). Los laboratorios van aparte. ISO 17025 no usa la estructura común y deja la gestión en su capítulo 8[@iso17025].

## Una rueda de cuatro tiempos

El orden de los capítulos sigue el ciclo PHVA. Así lo dibuja ISO en las ediciones de 2026[@iso9001;@iso14001]:

| Tiempo | Capítulo |
| Planificar | 6, planificación |
| Hacer | 7, apoyo, y 8, operación |
| Verificar | 9, evaluación del desempeño |
| Actuar | 10, mejora |
^ El liderazgo (5) va en el centro y el contexto (4) entra desde afuera.

{{foto}}

Se le suele llamar ciclo de Deming, y la historia es más enredada. Walter Shewhart dibujó en 1939 un círculo de especificar, producir e inspeccionar. Deming enseñó una rueda parecida en Japón, en 1950. El PHVA salió de ahí, por manos japonesas que nunca firmaron, y Deming escribió que no sabía de dónde venía[@moen].

## Corregir es la mitad del trabajo

Cuando algo sale mal hay que arreglarlo, y también hay que quitar la causa. Lo primero se nota enseguida. Lo segundo es lo que baja el número al año siguiente.

{{fallas}}

La figura trata a la misma empresa de las dos maneras y con la misma suerte. En la primera corrida, si solo se corrige, el último semestre termina peor que el primero: 49 no conformidades contra 45. Atacar una causa en cada auditoría lo deja en 21.

## Cuántos días ahorra

El certificador calcula los días de cada norma según la cantidad de gente, los suma y después decide cuánto rebajar[@md5;@md11]. La rebaja depende de qué tan integrado esté el sistema y de cuántas normas domine cada auditor.

{{auditoria}}

El tope es 20 %. Para 100 personas y las tres normas, la auditoría inicial suma 23 días y lo mínimo son 18.4 (cálculo propio). Mandar tres especialistas que solo conocen su norma no rebaja nada, aunque el sistema sea perfecto. La regla deja incluso alargar la auditoría si hace falta[@md11].

## Qué dicen los estudios

Tres investigadores siguieron a las mismas 76 empresas catalanas entre 2006 y 2010. Las que llevaban todo en un solo sistema pasaron del 42 al 62 %, y la dificultad más citada fue la falta de personal[@evolucion]. Una revisión de 18 estudios encontró dos beneficios que se repiten más que los otros: eficiencia hacia adentro e imagen hacia afuera[@bernardo].

Hay un resultado que no ayuda a vender la idea. Con esas mismas 76 empresas no se pudo confirmar que integrar más traiga más beneficios[@beneficios]. La muestra era pequeña, así que la pregunta sigue abierta.

## Qué edición toca

En 2026 cambiaron dos de las tres normas:

| Norma | Edición vigente | Plazo para cambiarse |
| ISO 9001 | 2026, del 16 de septiembre | 30 de septiembre de 2029 |
| ISO 14001 | 2026, del 15 de abril | 30 de abril de 2029 |
| ISO 45001 | 2018, en revisión | la nueva se espera para 2027 |
^ Consultado en diciembre de 2026[@cambio9001;@cambio14001;@dnv].

Lo nuevo es poco. La 9001 pide a la dirección promover una cultura de calidad y una conducta ética, y separa los riesgos de las oportunidades. La 14001 agrega la planificación de los cambios. Desde 2024, además, las normas de gestión piden decidir si el cambio climático es un asunto pertinente para la empresa[@clima].

## Por dónde empezar

1. Una sola política y un solo mapa de procesos.
2. Una matriz de riesgos donde quepan la calidad, los aspectos ambientales y los peligros.
3. Un control de documentos y un juego de indicadores que alguien mire cada mes.
4. Un programa de auditoría interna que recorra procesos completos y pregunte por las tres normas a la vez.
5. Una revisión por la dirección de la que salgan decisiones.

Dos cosas lo echan a perder: escribir procedimientos que nadie usa y dejárselo entero al área de calidad.

> Un sistema bien hecho se nota en que el trabajo diario ya sigue el procedimiento. Si hay que preparar la casa para la auditoría, el sistema está desconectado de la operación.

## Ejercicios

?? Tres auditores dominan 3, 3 y 2 de las tres normas, y el sistema está integrado al 85 %. ¿Cuánto se puede rebajar?
=> La capacidad del equipo es (2 + 2 + 1) / (3 × 2) = 83 %. En la tabla, sistema de 80 a 100 y equipo de 80 a 100 dan el tope, 20 %.

?? Alguien resbala en un charco de aceite y el charco se limpia. ¿Qué falta?
=> Limpiar fue la corrección. La acción correctiva es buscar de dónde salió el aceite, arreglarlo y volver después a comprobar que no gotea. En un sistema integrado también se pregunta a dónde fue a dar, porque puede haber un asunto ambiental.

?? ¿En qué tiempo de la rueda cae cada una? Comprar un detector de gas, hacer la auditoría interna, fijar la meta de accidentes del año.
=> El detector es un recurso, capítulo 7, así que va en Hacer. La auditoría interna es Verificar. La meta es un objetivo del capítulo 6, Planificar.
`,
  en: String.raw`
A company certified in quality, environment and safety can end up with three manuals, three risk matrices and three audits. Many of the questions repeat, and the same people answer them.

An integrated management system does that work once. The standards lend themselves to it: since 2012, ISO has written them on the same skeleton[@irca].

{{esqueleto}}

## The same skeleton

Clauses 4 to 10 carry the same numbers, and nearly the same titles, in the management system standards that follow the common structure. They also share a base text, which in 2012 had 45 "shall" sentences and 84 requirements[@irca]. I compared the tables of contents of the three most used ones. Separately they have 72 subclauses; together 30 are left, and 20 of those are in all three.

What changes is the content. In the planning clause, 9001 asks about risks to quality, 14001 about environmental aspects and 45001 about hazards. A single matrix can answer all of them if none gets lost in the mix.

| Standard | What it looks after | What it adds |
| ISO 9001 | that the product or service meets what the customer expects | design, providers, production, nonconforming outputs |
| ISO 14001 | environmental impacts and obligations | environmental aspects, emergencies |
| ISO 45001 | that nobody is hurt or falls ill because of their work | participation of workers, hazards, incidents, emergencies |

Asset management (ISO 55001) or information security (ISO 27001) can be added with the same logic. Laboratories are a separate case. ISO 17025 does not use the common structure and leaves management to its clause 8[@iso17025].

## A four-stroke wheel

The order of the clauses follows the PDCA cycle. This is how ISO draws it in the 2026 editions[@iso9001;@iso14001]:

| Stroke | Clause |
| Plan | 6, planning |
| Do | 7, support, and 8, operation |
| Check | 9, performance evaluation |
| Act | 10, improvement |
^ Leadership (5) goes in the center and context (4) comes in from outside.

{{foto}}

It is often called the Deming cycle, and the story is more tangled than that. In 1939 Walter Shewhart drew a circle of specifying, producing and inspecting. Deming taught a similar wheel in Japan in 1950. PDCA came out of it, by Japanese hands that never signed it, and Deming wrote that he did not know where it came from[@moen].

## Fixing is half of the job

When something goes wrong it has to be fixed, and its cause has to be removed too. The first is noticed right away. The second is what brings the number down the following year.

{{fallas}}

The figure treats the same company in both ways and with the same luck. In the first run, if things only get fixed, the last half-year ends up worse than the first: 49 nonconformities against 45. Going after one cause at each audit leaves it at 21.

## How many days it saves

The certification body works out the days for each standard from the number of people, adds them up and then decides how much to take off[@md5;@md11]. The reduction depends on how integrated the system is and on how many standards each auditor masters.

{{auditoria}}

The cap is 20%. For 100 people and the three standards, the initial audit adds up to 23 days and the minimum is 18.4 (my own calculation). Sending three specialists who only know their own standard takes nothing off, however perfect the system is. The rule even allows a longer audit if it is needed[@md11].

## What the studies say

Three researchers followed the same 76 Catalan companies between 2006 and 2010. Those running everything in one system went from 42 to 62%, and the difficulty mentioned most was the lack of staff[@evolucion]. A review of 18 studies found two benefits that come up more than the others: efficiency on the inside and image on the outside[@bernardo].

One result does not help to sell the idea. With those same 76 companies it could not be confirmed that more integration brings more benefits[@beneficios]. The sample was small, so the question is still open.

## Which edition applies

Two of the three standards changed in 2026:

| Standard | Current edition | Deadline to move |
| ISO 9001 | 2026, from 16 September | 30 September 2029 |
| ISO 14001 | 2026, from 15 April | 30 April 2029 |
| ISO 45001 | 2018, under revision | the new one is expected in 2027 |
^ Checked in December 2026[@cambio9001;@cambio14001;@dnv].

There is little new. ISO 9001 asks top management to promote a quality culture and ethical conduct, and it separates risks from opportunities. ISO 14001 adds the planning of changes. Since 2024, moreover, management system standards ask companies to decide whether climate change is a relevant issue for them[@clima].

## Where to start

1. One policy and one process map.
2. A risk matrix with room for quality, environmental aspects and hazards.
3. One document control process and one set of indicators that someone looks at every month.
4. An internal audit program that walks through whole processes and asks about the three standards at once.
5. A management review that ends in decisions.

Two things ruin it: writing procedures that nobody uses, and leaving all of it to the quality department.

> You can tell a well-made system because daily work already follows the procedure. If the house has to be tidied up for the audit, the system is disconnected from the operation.

## Exercises

?? Three auditors master 3, 3 and 2 of the three standards, and the system is 85% integrated. How much can be taken off?
=> The capability of the team is (2 + 2 + 1) / (3 × 2) = 83%. In the table, a system from 80 to 100 and a team from 80 to 100 give the cap, 20%.

?? Someone slips on a puddle of oil and the puddle is cleaned up. What is missing?
=> Cleaning was the correction. The corrective action is to find where the oil came from, repair it and come back later to check that it is not dripping. An integrated system also asks where the oil ended up, because there may be an environmental issue.

?? Which stroke of the wheel does each one belong to? Buying a gas detector, doing the internal audit, setting the accident target for the year.
=> The detector is a resource, clause 7, so it goes in Do. The internal audit is Check. The target is an objective from clause 6, Plan.
`,
};
export default nota;
