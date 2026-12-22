// Nota: aplicaciones que siguen trabajando sin internet. Orden, choques y envíos repetidos.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, Signal, SignalZero, X } from 'lucide-react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano from '../Plano';

const quieto = () => typeof document !== 'undefined' && document.documentElement.dataset.movimiento === 'off';

// --- Figura 1: qué pudo saber cada evento -------------------------------------------------------
type Evento = { id: string; carril: number; t: number; es: string; en: string };
const EVENTOS: Evento[] = [
  { id: 'a1', carril: 2, t: 4, es: 'A abre el informe', en: 'A opens the report' },
  { id: 'a2', carril: 2, t: 12, es: 'A cambia el espesor', en: 'A changes the thickness' },
  { id: 'a3', carril: 2, t: 19, es: 'A envía', en: 'A sends' },
  { id: 'a4', carril: 2, t: 47, es: 'A recibe la copia nueva', en: 'A receives the new copy' },
  { id: 'a5', carril: 2, t: 54, es: 'A cambia el estado', en: 'A changes the status' },
  { id: 's1', carril: 1, t: 24, es: 'El servidor guarda lo de A', en: 'The server saves A’s changes' },
  { id: 's2', carril: 1, t: 40, es: 'El servidor guarda lo de B', en: 'The server saves B’s changes' },
  { id: 'b1', carril: 0, t: 8, es: 'B abre el informe', en: 'B opens the report' },
  { id: 'b2', carril: 0, t: 15, es: 'B escribe una nota', en: 'B writes a note' },
  { id: 'b3', carril: 0, t: 29, es: 'B recibe lo de A', en: 'B receives A’s changes' },
  { id: 'b4', carril: 0, t: 35, es: 'B corrige y envía', en: 'B corrects and sends' },
];
const MENSAJES: [string, string][] = [['a3', 's1'], ['s1', 'b3'], ['b4', 's2'], ['s2', 'a4']];
const DESPUES: Record<string, string[]> = {};
[0, 1, 2].forEach((c) => { const l = EVENTOS.filter((e) => e.carril === c).sort((p, q) => p.t - q.t); l.forEach((e, i) => { DESPUES[e.id] = i + 1 < l.length ? [l[i + 1].id] : []; }); });
MENSAJES.forEach(([a, b]) => DESPUES[a].push(b));
const alcanza = (de: string, a: string): boolean => DESPUES[de].some((x) => x === a || alcanza(x, a));

function Antes({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [id, setId] = useState('b2');
  const elegido = EVENTOS.find((e) => e.id === id)!;
  const clase = (e: Evento) => (e.id === id ? 'este' : alcanza(e.id, id) ? 'antes' : alcanza(id, e.id) ? 'luego' : 'aparte');
  const tono = { este: '#ffffff', antes: COLOR.azul, luego: COLOR.verde, aparte: COLOR.naranja };
  const sueltos = EVENTOS.filter((e) => clase(e) === 'aparte');
  const de = (x: string) => EVENTOS.find((e) => e.id === x)!;
  return (
    <Figura
      id="antes"
      titulo={es ? 'Toca un evento y mira de qué pudo enterarse' : 'Tap an event and see what it could have known'}
      pie={es ? 'Cada fila es un aparato y las flechas son mensajes. Un evento solo puede saber lo que pasó antes en su propia fila o lo que le llegó por una flecha. Es la relación que definió Lamport[@lamport].' : 'Each row is a device and the arrows are messages. An event can only know what happened earlier in its own row or what reached it through an arrow. This is the relation Lamport defined[@lamport].'}
      controles={<>
        <p className="text-[15.5px] leading-relaxed text-white" aria-live="polite"><b className="font-semibold">{elegido[lang]}</b></p>
        <p className="text-[15px] leading-relaxed text-gray-300">
          {sueltos.length
            ? (es ? `Es simultáneo con ${sueltos.length} ${sueltos.length > 1 ? 'eventos' : 'evento'}: ninguno supo del otro, marquen lo que marquen los relojes.` : `It is concurrent with ${sueltos.length} ${sueltos.length > 1 ? 'events' : 'event'}: neither knew about the other, whatever the clocks say.`)
            : (es ? 'Todos los demás eventos quedaron antes o después de este.' : 'Every other event came either before or after this one.')}
        </p>
      </>}
    >
      <Plano x={[0, 58]} y={[-0.45, 2.45]} alto={300} altoCel={290} marcasX={[0, 10, 20, 30, 40, 50]} marcasY={[]} escribeX={(v) => `10:${String(v).padStart(2, '0')}`} nombreX={es ? 'hora verdadera' : 'true time'} margen={{ izq: 74 }}
        aria={es ? `${elegido.es}: ${sueltos.length} eventos simultáneos` : `${elegido.en}: ${sueltos.length} concurrent events`}
      >
        {({ X, Y, der }) => (
          <>
            {[es ? 'Teléfono B' : 'Phone B', es ? 'Servidor' : 'Server', es ? 'Teléfono A' : 'Phone A'].map((n, i) => (
              <g key={n}>
                <line x1={X(0)} x2={der} y1={Y(i)} y2={Y(i)} stroke="#fff" strokeOpacity={0.25} strokeWidth={1.5} />
                <text x={0} y={Y(i) + 5} className="fill-gray-200 text-[13px]">{n}</text>
              </g>
            ))}
            {MENSAJES.map(([a, b]) => {
              const [p, q] = [de(a), de(b)];
              const [x1, y1, x2, y2] = [X(p.t), Y(p.carril), X(q.t), Y(q.carril)];
              const l = Math.hypot(x2 - x1, y2 - y1);
              const [ux, uy] = [(x2 - x1) / l, (y2 - y1) / l];
              const [fx, fy] = [x2 - ux * 13, y2 - uy * 13];
              return (
                <g key={a} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.6} fill="none">
                  <line x1={x1 + ux * 12} y1={y1 + uy * 12} x2={fx} y2={fy} />
                  <path d={`M${fx - ux * 9 - uy * 5},${fy - uy * 9 + ux * 5}L${fx},${fy}L${fx - ux * 9 + uy * 5},${fy - uy * 9 - ux * 5}`} />
                </g>
              );
            })}
            {EVENTOS.map((e) => {
              const c = clase(e);
              return (
                <g key={e.id} role="button" tabIndex={0} aria-label={e[lang]} onClick={() => setId(e.id)} onKeyDown={(ev: KeyboardEvent) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setId(e.id); } }} className="cursor-pointer">
                  <circle cx={X(e.t)} cy={Y(e.carril)} r={20} fill="transparent" />
                  {c === 'aparte'
                    ? <rect x={X(e.t) - 7.5} y={Y(e.carril) - 7.5} width={15} height={15} rx={3} fill={tono[c]} stroke="#0a0e1b" strokeWidth={2} />
                    : <circle cx={X(e.t)} cy={Y(e.carril)} r={c === 'este' ? 10 : 8} fill={tono[c]} stroke="#0a0e1b" strokeWidth={2} />}
                </g>
              );
            })}
          </>
        )}
      </Plano>
      <Leyenda de={[
        { x: es ? 'Elegido' : 'Selected', color: tono.este, forma: 'punto' }, { x: es ? 'Pudo saberlo' : 'It could have known', color: tono.antes, forma: 'punto' },
        { x: es ? 'Vino después' : 'Came later', color: tono.luego, forma: 'punto' }, { x: es ? 'Simultáneo (cuadro)' : 'Concurrent (square)', color: tono.aparte, forma: 'zona' },
      ]} />
    </Figura>
  );
}

// --- Figura 2: dos copias que se juntan ----------------------------------------------------------
type Campo = 'espesor' | 'estado' | 'nota';
type Cambio = { de: 'A' | 'B'; hora: string; sello: string; campo: Campo; es: string; en: string };
const CAMPOS: Record<Campo, { es: string; en: string; v: { es: string; en: string } }> = {
  espesor: { es: 'Espesor', en: 'Thickness', v: { es: '7.1 mm', en: '7.1 mm' } },
  estado: { es: 'Estado', en: 'Status', v: { es: 'Bueno', en: 'Good' } },
  nota: { es: 'Nota', en: 'Note', v: { es: 'Sin novedad', en: 'Nothing new' } },
};
const CASOS: Record<string, { es: string; en: string; cambios: [Cambio, Cambio] }> = {
  distintos: { es: 'Campos distintos', en: 'Different fields', cambios: [
    { de: 'A', hora: '10:02', sello: '10:02', campo: 'espesor', es: '6.4 mm', en: '6.4 mm' },
    { de: 'B', hora: '10:05', sello: '10:05', campo: 'nota', es: 'Fuga en la brida', en: 'Leaking flange' }] },
  mismo: { es: 'El mismo campo', en: 'The same field', cambios: [
    { de: 'A', hora: '10:02', sello: '10:02', campo: 'estado', es: 'Malo', en: 'Bad' },
    { de: 'B', hora: '10:05', sello: '10:05', campo: 'estado', es: 'Regular', en: 'Fair' }] },
  reloj: { es: 'Un reloj adelantado', en: 'A clock running fast', cambios: [
    { de: 'A', hora: '10:02', sello: '11:02', campo: 'estado', es: 'Malo', en: 'Bad' },
    { de: 'B', hora: '10:40', sello: '10:40', campo: 'estado', es: 'Reparado', en: 'Repaired' }] },
};
type Regla = 'registro' | 'campo' | 'preguntar';
const juntar = (cambios: Cambio[], regla: Regla) => {
  const orden = [...cambios].sort((a, b) => a.sello.localeCompare(b.sello));
  const ultimo = orden[orden.length - 1];
  if (regla === 'registro') return { quedan: [ultimo], choque: false };
  const mismo = cambios[0].campo === cambios[1].campo;
  if (!mismo) return { quedan: cambios, choque: false };
  return regla === 'campo' ? { quedan: [ultimo], choque: false } : { quedan: cambios, choque: true };
};
const TINTA = { A: COLOR.azul, B: COLOR.naranja };

function Telefonos({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [caso, setCaso] = useState('distintos');
  const [regla, setRegla] = useState<Regla>('registro');
  const [paso, setPaso] = useState(4);
  const [corre, setCorre] = useState(false);
  const cambios = CASOS[caso].cambios;
  const { quedan, choque } = juntar(cambios, regla);
  const perdido = cambios.filter((c) => !quedan.includes(c));
  useEffect(() => {
    if (!corre) return;
    if (paso >= 4) { setCorre(false); return; }
    const id = setTimeout(() => setPaso(paso + 1), paso === 0 ? 900 : 1300);
    return () => clearTimeout(id);
  }, [corre, paso]);
  const empezar = () => { if (quieto()) setPaso(4); else { setPaso(0); setCorre(true); } };
  const cambia = (f: () => void) => { f(); setCorre(false); setPaso(4); };
  const senal = paso === 0 || paso === 4;
  const aviso = [
    es ? 'Los dos teléfonos y el servidor tienen la misma copia.' : 'Both phones and the server have the same copy.',
    es ? 'Se va la señal. Cada quien sigue con su copia.' : 'The signal goes. Each one carries on with their own copy.',
    ...cambios.map((c) => (es
      ? `A las ${c.hora}, ${c.de} cambia ${c.campo === 'espesor' ? 'el espesor' : c.campo === 'nota' ? 'la nota' : 'el estado'}.${c.sello !== c.hora ? ` Su reloj dice ${c.sello}.` : ''}`
      : `At ${c.hora}, ${c.de} changes the ${CAMPOS[c.campo].en.toLowerCase()}.${c.sello !== c.hora ? ` Their clock says ${c.sello}.` : ''}`)),
    choque
      ? (es ? 'Vuelve la señal. El servidor guarda los dos valores y le pregunta a una persona.' : 'The signal returns. The server keeps both values and asks a person.')
      : perdido.length
        ? (es ? `Vuelve la señal y se pierde lo que escribió ${perdido[0].de}: ${perdido[0].es}. Nadie recibe un aviso.` : `The signal returns and what ${perdido[0].de} wrote is lost: ${perdido[0].en}. Nobody gets a warning.`)
        : (es ? 'Vuelve la señal y quedan los dos cambios.' : 'The signal returns and both changes are kept.'),
  ][paso];

  const tarjeta = (quien: 'A' | 'B' | 'S') => {
    const mio = cambios.find((c) => c.de === quien);
    const hecho = mio && paso >= (quien === 'A' ? 2 : 3);
    return (
      <div className={`rounded-[1.4rem] border bg-white/[0.035] p-3.5 sm:p-4 ${quien === 'S' ? 'order-3 col-span-2 border-white/25 sm:order-2 sm:col-span-1' : `border-white/15 ${quien === 'A' ? 'order-1' : 'order-2 sm:order-3'}`}`}>
        <div className="mb-3 flex items-center justify-between gap-2 text-[13.5px]">
          <span className="font-semibold text-white">{quien === 'S' ? (es ? 'Servidor' : 'Server') : `${es ? 'Teléfono' : 'Phone'} ${quien}`}</span>
          {quien !== 'S' && (senal
            ? <span className="flex items-center gap-1 text-[#4be3ad]"><Signal size={15} aria-hidden="true" /><span className="sr-only sm:not-sr-only">{es ? 'con señal' : 'online'}</span></span>
            : <span className="flex items-center gap-1 text-[#ff8a75]"><SignalZero size={15} aria-hidden="true" /><span className="sr-only sm:not-sr-only">{es ? 'sin señal' : 'offline'}</span></span>)}
        </div>
        <dl className={quien === 'S' ? 'grid grid-cols-3 gap-3 sm:block sm:space-y-2.5' : 'space-y-2.5'}>
          {(Object.keys(CAMPOS) as Campo[]).map((k) => {
            const llegan = paso === 4 ? quedan.filter((c) => c.campo === k) : hecho && mio.campo === k ? [mio] : [];
            return (
              <div key={k}>
                <dt className="text-[12.5px] text-gray-400">{CAMPOS[k][lang]}</dt>
                <dd className="mt-0.5 flex min-h-[1.9rem] flex-wrap items-center gap-1.5 text-[15px] font-medium leading-tight">
                  {llegan.length
                    ? llegan.map((c) => (
                      <span key={c.de} className="entra-barra inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[#060a14]" style={{ background: TINTA[c.de] }}>
                        {c[lang]}<b className="text-[12px] font-bold opacity-75">{c.de}</b>
                      </span>
                    ))
                    : <span className="text-gray-200">{CAMPOS[k].v[lang]}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    );
  };

  return (
    <Figura
      id="telefonos"
      titulo={es ? 'Dos personas, el mismo informe y ninguna señal' : 'Two people, the same report and no signal'}
      pie={es ? 'Un informe con tres campos. El color y la letra dicen quién escribió cada valor.' : 'A report with three fields. The color and the letter say who wrote each value.'}
      datos={<>
        <Dato valor="2" nombre={es ? 'cambios hechos' : 'changes made'} />
        <Dato valor={String(quedan.length)} nombre={es ? 'cambios que quedan' : 'changes kept'} tono={perdido.length ? 'mal' : 'bien'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Qué cambia cada quien' : 'What each one changes'} valor={caso} alElegir={(v) => cambia(() => setCaso(v))} de={Object.entries(CASOS).map(([v, c]) => ({ v, x: c[lang] }))} />
        <Opciones nombre={es ? 'Cómo junta las copias el servidor' : 'How the server merges the copies'} valor={regla} alElegir={(v) => cambia(() => setRegla(v))}
          de={[{ v: 'registro', x: es ? 'Gana el último' : 'Last one wins' }, { v: 'campo', x: es ? 'Gana el último, por campo' : 'Last one wins, per field' }, { v: 'preguntar', x: es ? 'Por campo, y pregunta' : 'Per field, and ask' }] as { v: Regla; x: string }[]} />
        <BotonFigura onClick={empezar} disabled={corre}>{es ? 'Ver paso a paso' : 'Watch step by step'}</BotonFigura>
      </>}
    >
      <div className="grid grid-cols-2 gap-3 px-1 sm:grid-cols-3 sm:gap-4">
        {tarjeta('A')}{tarjeta('S')}{tarjeta('B')}
      </div>
      <p className="mt-4 flex min-h-[3.2rem] items-start gap-2.5 px-2 text-[16px] leading-relaxed text-white" aria-live="polite">
        {paso === 4 && (perdido.length ? <X size={20} className="mt-1 shrink-0 text-[#ff8a75]" aria-hidden="true" /> : <Check size={20} className="mt-1 shrink-0 text-[#4be3ad]" aria-hidden="true" />)}
        <span>{aviso}</span>
      </p>
      <div className="mt-1 flex gap-1.5 px-2" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= paso ? 'bg-brand' : 'bg-white/15'}`} />)}</div>
    </Figura>
  );
}

// --- Figura 3: la respuesta que se pierde -----------------------------------------------------------
const TOTAL = 100;
const CARRILES = 5;
type Viaje = { i: number; fase: 'ida' | 'vuelta' | 'espera'; u: number; carril: number; pierde: boolean };
const vacio = () => ({ viajes: [] as Viaje[], sigue: 0, listos: 0, filas: [] as { i: number; repetida: boolean; t: number }[], vistas: 0, destello: -9, azar: azarDe(8), t: 0 });
type Estado = ReturnType<typeof vacio>;
const avanzar = (s: Estado, dt: number, p: number, clave: boolean) => {
  s.t += dt;
  for (let c = 0; c < CARRILES; c++) if (s.sigue < TOTAL && !s.viajes.some((v) => v.carril === c)) s.viajes.push({ i: s.sigue++, fase: 'ida', u: -s.azar() * 0.5, carril: c, pierde: false });
  s.viajes.forEach((v) => {
    v.u += dt / (v.fase === 'espera' ? 0.3 : 0.38);
    if (v.u < 1) return;
    v.u = 0;
    if (v.fase === 'ida') {
      const ya = s.filas.some((f) => f.i === v.i);
      if (!ya || !clave) s.filas.push({ i: v.i, repetida: ya, t: s.t });
      else { s.vistas++; s.destello = s.t; }
      v.fase = 'vuelta';
      v.pierde = s.azar() < p;
    } else if (v.fase === 'vuelta') {
      if (v.pierde) v.fase = 'espera';
      else { s.listos++; v.carril = -1; }
    } else v.fase = 'ida';
  });
  s.viajes = s.viajes.filter((v) => v.carril >= 0);
};

function Reintento({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [p, setP] = useState(20);
  const [clave, setClave] = useState('no');
  const [vuelta, setVuelta] = useState(0);
  const [cuenta, setCuenta] = useState({ listos: 0, filas: 0, repetidas: 0 });
  const estado = useRef(vacio());
  const hechaCon = useRef('');
  const receta = `${p}/${clave}/${vuelta}`;
  if (hechaCon.current !== receta) { hechaCon.current = receta; estado.current = vacio(); }
  const contar = () => {
    const s = estado.current;
    const n = { listos: s.listos, filas: s.filas.length, repetidas: s.filas.filter((f) => f.repetida).length };
    setCuenta((c) => (c.listos === n.listos && c.filas === n.filas ? c : n));
  };
  return (
    <Figura
      id="reintento"
      titulo={es ? 'Cien informes por una red que pierde respuestas' : 'A hundred reports over a network that loses replies'}
      pie={es ? 'Simulación propia. El informe siempre llega; lo que se pierde es la respuesta del servidor. Sin respuesta, el teléfono vuelve a mandar el mismo informe.' : 'My own simulation. The report always arrives; what gets lost is the server’s reply. With no reply, the phone sends the same report again.'}
      datos={<>
        <Dato valor={`${cuenta.listos}/${TOTAL}`} nombre={es ? 'informes confirmados' : 'reports confirmed'} />
        <Dato valor={String(cuenta.filas)} nombre={es ? 'filas en la base' : 'rows in the database'} />
        <Dato valor={String(cuenta.repetidas)} nombre={es ? 'repetidas' : 'duplicates'} tono={cuenta.repetidas ? 'mal' : 'bien'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Respuestas que se pierden' : 'Replies that get lost'} valor={p} min={0} max={50} paso={5} alMover={setP} escrito={`${p}${es ? '\u00a0' : ''}%`} />
        <Opciones nombre={es ? '¿Cada informe lleva una clave única?' : 'Does each report carry a unique key?'} valor={clave} alElegir={setClave} de={[{ v: 'no', x: 'No' }, { v: 'si', x: es ? 'Sí' : 'Yes' }]} />
        <BotonFigura onClick={() => setVuelta(vuelta + 1)}>{es ? 'Enviar otra vez los cien' : 'Send the hundred again'}</BotonFigura>
      </>}
    >
      <Lienzo
        alto={320} altoCel={390} aria={es ? `De ${TOTAL} informes quedaron ${cuenta.filas} filas, ${cuenta.repetidas} repetidas` : `${TOTAL} reports left ${cuenta.filas} rows, ${cuenta.repetidas} duplicated`}
        pintar={(g, { w, dt, cel, quieto: parado }) => {
          const s = estado.current;
          if (parado) { let k = 0; while (s.listos < TOTAL && k++ < 9000) avanzar(s, 0.05, p / 100, clave === 'si'); s.t += 5; } else avanzar(s, dt, p / 100, clave === 'si');
          contar();
          const [x1, x2] = [cel ? 58 : 92, w - (cel ? 58 : 92)];
          const Y = (c: number) => 34 + c * 27;
          // teléfono y servidor
          g.lineWidth = 1.6; g.strokeStyle = 'rgba(200,214,240,.75)'; g.fillStyle = 'rgba(255,255,255,.04)';
          g.beginPath(); g.roundRect(x1 - 50, 14, 46, 148, 10); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(x1 - 34, 152); g.lineTo(x1 - 20, 152); g.stroke();
          const nuevo = Math.max(0, 1 - (s.t - s.destello) / 0.5);
          for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(x2 + 4, 14 + i * 38, 46, 34, 6); g.fill(); g.stroke(); g.fillStyle = COLOR.bien; g.beginPath(); g.arc(x2 + 15, 31 + i * 38, 2.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.04)'; }
          g.font = letra(12.5, 600); g.textBaseline = 'middle';
          if (nuevo > 0) { g.globalAlpha = nuevo; g.fillStyle = COLOR.bien; g.textAlign = 'right'; g.fillText(es ? 'ya lo tenía' : 'already had it', x2 + 50, 178); g.globalAlpha = 1; }
          // carriles y mensajes
          for (let c = 0; c < CARRILES; c++) { g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x1, Y(c)); g.lineTo(x2, Y(c)); g.stroke(); }
          s.viajes.forEach((v) => {
            const y = Y(v.carril);
            const u = Math.max(0, v.u);
            if (v.fase === 'ida') {
              const x = x1 + (x2 - x1) * u;
              g.fillStyle = COLOR.azul; g.beginPath(); g.roundRect(x - 13, y - 9, 26, 18, 4); g.fill();
              g.fillStyle = '#060a14'; g.textAlign = 'center'; g.font = letra(11, 700); g.fillText(String(v.i + 1), x, y + 0.5);
            } else if (v.fase === 'vuelta') {
              const cae = v.pierde && u > 0.45 ? (u - 0.45) / 0.55 : 0;
              const x = x2 - (x2 - x1) * (cae ? 0.45 : u);
              g.globalAlpha = 1 - cae;
              if (cae) {
                g.strokeStyle = COLOR.mal; g.lineWidth = 2.6; const yy = y + cae * 26;
                g.beginPath(); g.moveTo(x - 6, yy - 6); g.lineTo(x + 6, yy + 6); g.moveTo(x + 6, yy - 6); g.lineTo(x - 6, yy + 6); g.stroke();
              } else { g.fillStyle = COLOR.bien; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); }
              g.globalAlpha = 1;
            } else {
              g.strokeStyle = COLOR.mal; g.lineWidth = 2; g.beginPath(); g.arc(x1 + 10, y, 6, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke();
            }
          });
          // la base de datos: un cuadro por fila
          const y0 = 204;
          g.fillStyle = 'rgba(190,200,220,.95)'; g.font = letra(13); g.textAlign = 'left';
          g.fillText(es ? 'La base de datos, una fila por cuadro' : 'The database, one row per square', 4, y0);
          const cols = cel ? 20 : 40;
          const lado = Math.min(18, (w - 8) / cols);
          s.filas.forEach((f, i) => {
            const x = 4 + (i % cols) * lado, y = y0 + 16 + Math.floor(i / cols) * lado;
            const crece = Math.min(1, (s.t - f.t) / 0.25);
            const l = (lado - 3) * crece;
            g.fillStyle = f.repetida ? COLOR.mal : COLOR.azul;
            g.beginPath(); g.roundRect(x + (lado - 3 - l) / 2, y + (lado - 3 - l) / 2, l, l, 3); g.fill();
            if (f.repetida && crece === 1) { g.strokeStyle = '#2a0d08'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + lado - 7, y + lado - 7); g.moveTo(x + lado - 7, y + 4); g.lineTo(x + 4, y + lado - 7); g.stroke(); }
          });
        }}
      />
      <Leyenda de={[{ x: es ? 'Informe' : 'Report', color: COLOR.azul, forma: 'zona' }, { x: es ? 'Respuesta' : 'Reply', color: COLOR.bien, forma: 'punto' }, { x: es ? 'Fila repetida (con cruz)' : 'Duplicate row (crossed)', color: COLOR.mal, forma: 'zona' }]} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { antes: Antes, telefonos: Telefonos, reintento: Reintento },
  fuentes: {
    local: { quien: 'Kleppmann, M. y otros', anio: '2019', titulo: 'Local-first software: you own your data, in spite of the cloud, Onward!, 154-178', url: 'https://www.inkandswitch.com/essay/local-first/' },
    cap: { quien: 'Gilbert, S. y Lynch, N.', anio: '2002', titulo: 'Brewer’s conjecture and the feasibility of consistent, available, partition-tolerant web services, ACM SIGACT News 33(2), 51-59', url: 'https://doi.org/10.1145/564585.564601' },
    rfc677: { quien: 'Johnson, P. R. y Thomas, R. H.', anio: '1975', titulo: 'The Maintenance of Duplicate Databases, RFC 677', url: 'https://www.rfc-editor.org/rfc/rfc677.txt' },
    lamport: { quien: 'Lamport, L.', anio: '1978', titulo: 'Time, clocks, and the ordering of events in a distributed system, Communications of the ACM 21(7), 558-565', url: 'https://doi.org/10.1145/359545.359563' },
    jepsen: { quien: 'Kingsbury, K.', anio: '2013', titulo: 'Jepsen: Cassandra', url: 'https://aphyr.com/posts/294-jepsen-cassandra' },
    dynamo: { quien: 'DeCandia, G. y otros', anio: '2007', titulo: 'Dynamo: Amazon’s Highly Available Key-value Store, SOSP, 205-220', url: 'https://doi.org/10.1145/1294261.1294281' },
    crdt: { quien: 'Shapiro, M. y otros', anio: '2011', titulo: 'Conflict-Free Replicated Data Types, SSS, Springer', url: 'https://doi.org/10.1007/978-3-642-24550-3_29' },
    http: { quien: 'Fielding, R., Nottingham, M. y Reschke, J.', anio: '2022', titulo: 'HTTP Semantics, RFC 9110, sección 9.2.2', url: 'https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2' },
    stripe: { quien: 'Stripe', anio: 's. f.', titulo: 'Idempotent requests', url: 'https://docs.stripe.com/api/idempotent_requests' },
    borrador: { quien: 'Jena, J., Dalal, S. y Tishkin, D.', anio: '2026', titulo: 'The Idempotency-Key HTTP Header Field, borrador del IETF', url: 'https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-09.html' },
    estudio: { quien: 'Shapiro, M. y otros', anio: '2011', titulo: 'A comprehensive study of Convergent and Commutative Replicated Data Types, INRIA RR-7506', url: 'https://hal.inria.fr/inria-00555588' },
  },
  es: String.raw`
Dentro de un tanque de acero no entra la señal del celular. En una vereda tampoco llega siempre. El informe hay que llenarlo igual, y al final del día tiene que estar en la oficina, completo y una sola vez.

Guardar todo en el teléfono es la parte fácil. Los problemas empiezan cuando vuelve la cobertura: dos copias del mismo registro dicen cosas distintas, un envío se repite porque nadie confirmó el primero, dos informes reclaman el mismo número. Los tres tienen solución conocida desde hace décadas, y conviene escogerla antes de que pasen.

## La copia que manda está en el teléfono

Una app que necesita al servidor para guardar cada campo se detiene con la primera caída de la red. El diseño que aguanta invierte los papeles: todo se guarda primero en el dispositivo, queda en una cola de salida y viaja cuando se puede. Kleppmann y sus colegas lo llaman *local-first*, y en ese diseño la copia principal de los datos es la que cada quien tiene en la mano[@local].

El precio está demostrado. Gilbert y Lynch probaron en 2002 que, si la red puede perder mensajes, ningún sistema puede garantizar a la vez que siempre responde y que todos ven el mismo dato[@cap]. Un teléfono sin cobertura está justo en esa situación. En campo se escoge seguir trabajando y se acepta que por un rato las copias sean distintas.

## ¿Qué pasó primero?

La tentación es ordenar los cambios por la hora. Cada teléfono, sin embargo, tiene su propio reloj. Un documento técnico de ARPANET proponía en 1975 ponerle a cada cambio su hora y su origen, y ya reconocía que los relojes no coinciden[@rfc677].

Lamport le dio la vuelta al problema en 1978: importa si un cambio pudo enterarse del otro[@lamport]. Si el teléfono B recibió la edición de A antes de escribir la suya, la de A pasó antes. Si ninguno supo del otro, los dos cambios son simultáneos (concurrentes, en la jerga), aunque los relojes marquen horas distintas.

{{antes}}

Toca en la [[antes]] el momento en que B escribe su nota. A ya había cambiado el espesor tres minutos antes, y B no tenía cómo saberlo. Entre dos ediciones simultáneas la hora no esconde ninguna respuesta correcta. Hace falta una regla.

## Tres reglas para juntar dos copias

{{telefonos}}

La regla más común es que gana el último. Es fácil de programar y pierde datos sin avisar. En una prueba de 2013 con la red cortada a propósito, la base de datos Cassandra perdió 285 de 1009 escrituras que ya había confirmado sobre una misma celda, el 28 %[@jepsen]. Aplicada al registro completo borra hasta los campos que el otro ni tocó.

Juntar campo por campo resuelve la mayoría de los casos, porque el choque directo solo aparece cuando dos personas cambian la misma propiedad del mismo objeto[@local]. Para ese caso queda guardar los dos valores y preguntar. El carrito de compras de Amazon juntaba las dos versiones por su cuenta: nunca perdía un artículo agregado, aunque a veces revivía uno que el cliente había borrado[@dynamo].

Hay también estructuras de datos que se juntan solas y llegan al mismo resultado en cualquier orden, los CRDT[@crdt]. Sirven muy bien para contadores y listas. Un campo con dos valores distintos no tiene esa suerte: o se escoge uno o se guardan los dos.

| Regla | Qué conserva | Qué pierde | Cuándo usarla |
| Gana el último | Un solo cambio | Todo lo demás que se editó, sin avisar | Cada registro tiene un solo dueño |
| Gana el último, por campo | Los cambios en campos distintos | El primero de dos cambios al mismo campo | Formularios que se llenan entre varios |
| Por campo, y pregunta | Todo | Unos minutos de alguien | Datos que deciden algo, como una medida o una aprobación |

## El envío que nadie confirmó

La app manda el informe, el servidor lo guarda y la respuesta se pierde en el camino. Para el teléfono eso se ve igual que si el informe nunca hubiera llegado, así que lo manda otra vez. Ahora hay dos.

{{reintento}}

El protocolo de la web distingue las operaciones que se pueden repetir y dejan el mismo resultado. Reemplazar un dato completo (PUT) o borrarlo (DELETE) están en esa lista, y crear uno nuevo (POST) no[@http]. La salida es que el teléfono invente una clave única cuando nace el informe y la mande en todos los intentos. El servidor, al ver una clave que ya conoce, contesta lo mismo que la primera vez y no guarda nada. Si el informe se corrige entre un intento y otro, el primero se reenvía igual y la corrección va aparte, con su propia clave.

Las pasarelas de pago trabajan así. En la versión 1 de su API, Stripe guarda la respuesta de cada clave y la puede borrar cuando cumple 24 horas[@stripe]. En campo eso es muy poco: un teléfono puede pasar dos semanas sin cobertura y reintentar al volver. Hay un borrador para hacer estándar el encabezado que lleva la clave[@borrador].

## El número lo pone el servidor

Dos teléfonos sin señal no tienen cómo saber cuál es el siguiente número de informe. Si cada uno toma el 481, hay dos 481. Las reglas que dependen de todos los datos a la vez, como un consecutivo o un saldo que no puede bajar de cero, no se pueden garantizar desde una sola copia, a menos que antes se reparta algo, como un bloque de números para cada teléfono[@estudio]. Lo más sencillo es que el teléfono trabaje con su clave y muestre "sin número", y que el servidor asigne el consecutivo cuando el informe llega.

## La receta completa

1. Guardar primero en el dispositivo y anotar el envío en una cola que sobreviva a cerrar la app.
2. Crear la clave única en el momento de empezar el informe, con un identificador al azar de 128 bits (UUID).
3. Mandar solo los campos que cambiaron, junto con la versión de la que partieron.
4. Juntar campo por campo, y preguntar cuando dos personas cambiaron el mismo.
5. Dejar los consecutivos y las reglas globales en el servidor.
6. Recordar las claves usadas por más tiempo que la campaña más larga.

Después viene la prueba que ningún simulador reemplaza: poner el teléfono en modo avión, llenar un informe completo, cerrar la app a la fuerza, abrirla y volver a conectar.

## Ejercicios

?? Sin señal, A cambia el espesor a las 10:02 y B cambia la nota a las 10:05. El servidor usa "gana el último" sobre el registro completo. ¿Qué queda?
=> El registro de B completo, con su nota nueva y el espesor viejo. El cambio de A desaparece sin aviso, aunque B nunca tocó ese campo. Juntando por campo quedan los dos.

?? El reloj de B está adelantado una hora. A las 10:30 B cambia el estado, y a las 11:00 A lo vuelve a cambiar. ¿Quién gana si se ordena por hora?
=> B, porque su cambio quedó marcado a las 11:30. Gana el más viejo. Por eso conviene mandar también la versión de la que partió cada cambio, que no depende del reloj.

?? La respuesta se pierde 20 % de las veces y la app reintenta hasta recibirla. Sin clave única, ¿cuántas filas de más quedan por cada 1000 informes?
=> Cada llegada tiene 80 % de probabilidad de recibir respuesta, así que en promedio cada informe llega 1 / 0.8 = 1.25 veces. Son 1250 filas para 1000 informes: 250 de más.
`,
  en: String.raw`
Inside a steel tank there is no phone signal. Out in the countryside it does not always reach either. The report has to be filled in all the same, and by the end of the day it has to be at the office, complete and only once.

Saving everything on the phone is the easy part. The trouble starts when coverage comes back: two copies of the same record say different things, a submission is repeated because nobody confirmed the first one, two reports claim the same number. All three have had known solutions for decades, and it is better to choose one for each before the trouble starts.

## The copy that rules is on the phone

An app that needs the server to save each field stops at the first network failure. The design that holds up swaps the roles: everything is saved on the device first, waits in an outbox and travels when it can. Kleppmann and his colleagues call it *local-first*, and in that design the main copy of the data is the one each person holds in their hand[@local].

The price has been proven. In 2002 Gilbert and Lynch showed that, if the network can lose messages, no system can guarantee both that it always answers and that everyone sees the same data[@cap]. A phone without coverage is in exactly that situation. In the field the choice is to keep working and to accept that for a while the copies will differ.

## What happened first?

The temptation is to sort the changes by time. Each phone, though, has its own clock. In 1975 an ARPANET technical document proposed stamping each change with its time and origin, and it already admitted that clocks do not agree[@rfc677].

In 1978 Lamport turned the problem around: what matters is whether one change could have known about the other[@lamport]. If phone B received A’s edit before writing its own, A’s came first. If neither knew about the other, the two changes are concurrent, even if the clocks show different times.

{{antes}}

In [[antes]], tap the moment when B writes their note. A had already changed the thickness three minutes earlier, and B had no way of knowing. Between two concurrent edits, the time of day hides no correct answer. A rule is needed.

## Three rules for merging two copies

{{telefonos}}

The most common rule is that the last one wins. It is easy to program and it loses data without warning. In a 2013 test with the network cut on purpose, the Cassandra database lost 285 of 1009 writes to the same cell that it had already confirmed, 28%[@jepsen]. Applied to the whole record, it wipes even the fields the other person never touched.

Merging field by field solves most cases, because a direct conflict only appears when two people change the same property of the same object[@local]. For that case, the way out is to keep both values and ask. Amazon’s shopping cart merged both versions on its own: it never lost an item that had been added, although sometimes it brought back one the customer had deleted[@dynamo].

There are also data structures that merge by themselves and reach the same result in any order, the CRDTs[@crdt]. They work very well for counters and lists. A field with two different values is not so lucky: either one is chosen or both are kept.

| Rule | What it keeps | What it loses | When to use it |
| Last one wins | A single change | Everything else that was edited, without warning | Each record has a single owner |
| Last one wins, per field | Changes in different fields | The first of two changes to the same field | Forms filled in by several people |
| Per field, and ask | Everything | A few minutes of someone’s time | Data that decides something, like a measurement or an approval |

## The submission nobody confirmed

The app sends the report, the server saves it and the reply gets lost on the way. To the phone that looks just the same as if the report had never arrived, so it sends it again. Now there are two.

{{reintento}}

The web protocol singles out the operations that can be repeated with the same result. Replacing a whole item (PUT) and deleting it (DELETE) are on that list; creating a new one (POST) is not[@http]. The way out is for the phone to make up a unique key when the report is born and send it on every attempt. When the server sees a key it already knows, it answers the same as the first time and saves nothing. If the report is corrected between attempts, the first version is resent unchanged and the correction goes separately, with its own key.

Payment gateways work like this. In version 1 of its API, Stripe keeps the reply for each key and may delete it once it is 24 hours old[@stripe]. In the field that is far too short: a phone can spend two weeks without coverage and retry when it returns. There is a draft to standardize the header that carries the key[@borrador].

## The server hands out the number

Two phones without a signal cannot know what the next report number is. If each one takes 481, there are two 481s. Rules that depend on all the data at once, like a running number or a balance that cannot drop below zero, cannot be guaranteed from a single copy unless something is handed out beforehand, such as a block of numbers for each phone[@estudio]. The simplest way is for the phone to work with its key and show "no number yet", and for the server to assign the running number when the report arrives.

## The full recipe

1. Save on the device first, and write the submission down in a queue that survives closing the app.
2. Create the unique key the moment the report is started, with a random 128-bit identifier (UUID).
3. Send only the fields that changed, together with the version they started from.
4. Merge field by field, and ask when two people changed the same one.
5. Leave running numbers and global rules to the server.
6. Remember the used keys for longer than the longest field campaign.

Then comes the test no simulator can replace: put the phone in airplane mode, fill in a complete report, force the app to close, open it and reconnect.

## Exercises

?? With no signal, A changes the thickness at 10:02 and B changes the note at 10:05. The server uses "last one wins" on the whole record. What is left?
=> B’s complete record, with the new note and the old thickness. A’s change disappears without warning, although B never touched that field. Merging by field keeps both.

?? B’s clock is one hour fast. At 10:30 B changes the status, and at 11:00 A changes it again. Who wins if changes are sorted by time?
=> B, because that change was stamped 11:30. The older one wins. That is why it helps to also send the version each change started from, which does not depend on the clock.

?? The reply gets lost 20% of the time and the app retries until it gets one. Without a unique key, how many extra rows are left for every 1000 reports?
=> Each arrival has an 80% chance of getting a reply, so on average each report arrives 1 / 0.8 = 1.25 times. That makes 1250 rows for 1000 reports: 250 extra.
`,
};
export default nota;
