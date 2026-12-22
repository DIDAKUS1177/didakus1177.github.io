// Los dibujos de los servicios. Son SVG propios: se ven nítidos a
// cualquier tamaño y lo que fluye (las líneas punteadas) se detiene con la pausa.
import type { ComponentType } from 'react';
import type { Idioma } from '../rutas';

export type Diagrama = 'sistemas' | 'informes' | 'datos' | 'calidad';

const CAJA = 'fill-white/[0.06] stroke-white/20';
const MARCA = 'fill-brand/10 stroke-brand/60';
const TEXTO = 'fill-gray-200';
const LINEA = 'stroke-brand/70 ruta-fluye';

const Rotulo = ({ x, y, children, tam = 13, clase = TEXTO, peso = 600 }: { x: number; y: number; children: string; tam?: number; clase?: string; peso?: number }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={tam} fontWeight={peso} className={clase}>{children}</text>
);
const Flujo = ({ d }: { d: string }) => <path d={d} fill="none" strokeWidth="1.8" strokeDasharray="5 5" strokeLinecap="round" className={LINEA} />;
const Tambor = ({ x, y, w = 92, h = 74 }: { x: number; y: number; w?: number; h?: number }) => (
  <g strokeWidth="1.5" className={CAJA}>
    <path d={`M${x} ${y + 11}v${h - 22}a${w / 2} 11 0 0 0 ${w} 0v${-(h - 22)}`} />
    <ellipse cx={x + w / 2} cy={y + 11} rx={w / 2} ry="11" />
  </g>
);

const Sistemas = ({ lang }: { lang: Idioma }) => {
  const es = lang === 'es';
  return (
    <svg viewBox="0 0 520 176" className="h-auto w-full" aria-hidden="true">
      {(es ? ['Ciudadano', 'Funcionario', 'Equipo en campo'] : ['Citizen', 'Staff', 'Field team']).map((m, i) => (
        <g key={m}>
          <rect x="4" y={12 + i * 54} width="132" height="42" rx="10" strokeWidth="1.5" className={CAJA} />
          <Rotulo x={70} y={38 + i * 54}>{m}</Rotulo>
        </g>
      ))}
      <Flujo d="M138 33C164 33 160 74 188 80" />
      <Flujo d="M138 87H186" />
      <Flujo d="M138 141C164 141 160 100 188 94" />
      <rect x="190" y="38" width="138" height="98" rx="14" strokeWidth="2" className={MARCA} />
      <Rotulo x={259} y={82} tam={17} peso={700} clase="fill-brand">{es ? 'Tu sistema' : 'Your system'}</Rotulo>
      <Rotulo x={259} y={103} tam={12}>{es ? 'web y celular' : 'web and phone'}</Rotulo>
      <Flujo d="M330 72C356 72 356 46 382 42" />
      <Flujo d="M330 102C356 102 356 128 382 132" />
      <Tambor x={384} y={8} w={128} h={70} />
      <Rotulo x={448} y={54}>{es ? 'Base de datos' : 'Database'}</Rotulo>
      <rect x="384" y="110" width="128" height="44" rx="10" strokeWidth="1.5" className={CAJA} />
      <Rotulo x={448} y={137}>{es ? 'Pagos en línea' : 'Online payments'}</Rotulo>
    </svg>
  );
};

const Informes = ({ lang }: { lang: Idioma }) => {
  const es = lang === 'es';
  return (
    <svg viewBox="0 0 520 176" className="h-auto w-full" aria-hidden="true">
      {/* el celular con los datos de campo */}
      <rect x="22" y="10" width="86" height="150" rx="14" strokeWidth="1.8" className={CAJA} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="34" y={30 + i * 26} width="62" height="16" rx="4" className="fill-white/10" />
          <circle cx="42" cy={38 + i * 26} r="3.4" className="fill-brand/70" />
        </g>
      ))}
      <rect x="34" y="110" width="62" height="34" rx="6" className="fill-brand/15" />
      <path d="M40 138l14-14 10 9 8-7 18 12" fill="none" strokeWidth="1.8" strokeLinejoin="round" className="stroke-brand" />
      <Flujo d="M114 85H186" />
      {/* el botón */}
      <rect x="190" y="56" width="134" height="58" rx="29" strokeWidth="2" className={MARCA} />
      <Rotulo x={257} y={91} tam={16} peso={700} clase="fill-brand">{es ? 'Generar' : 'Generate'}</Rotulo>
      <Flujo d="M328 85H378" />
      {/* los informes que salen */}
      {([['PDF', 396, 34], ['Word', 418, 22], ['Excel', 440, 10]] as const).map(([n, x, y], i) => (
        <g key={n}>
          <path d={`M${x - 8} ${y}h50l18 18v104h-68z`} strokeWidth="1.5" strokeLinejoin="round" className={i === 0 ? MARCA : CAJA} style={{ fillOpacity: 1 }} />
        </g>
      )).reverse()}
      <g>
        <path d="M388 34h50l18 18v104h-68z" strokeWidth="1.5" strokeLinejoin="round" className={CAJA} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="398" y={66 + i * 13} width={i === 3 ? 30 : 48} height="5" rx="2.5" className="fill-white/20" />)}
        <rect x="398" y="124" width="48" height="22" rx="3" className="fill-brand/20" />
      </g>
      <Rotulo x={464} y={170} tam={12}>Excel · Word · PDF</Rotulo>
    </svg>
  );
};

const Datos = ({ lang }: { lang: Idioma }) => {
  const es = lang === 'es';
  return (
    <svg viewBox="0 0 520 176" className="h-auto w-full" aria-hidden="true">
      {['Excel', 'Sheets', es ? 'Sensores' : 'Sensors', es ? 'Formularios' : 'Forms'].map((m, i) => (
        <g key={m}>
          <rect x="4" y={6 + i * 42} width="112" height="33" rx="9" strokeWidth="1.5" className={CAJA} />
          <Rotulo x={60} y={27 + i * 42}>{m}</Rotulo>
          <Flujo d={`M118 ${22 + i * 42}C152 ${22 + i * 42} 158 86 190 86`} />
        </g>
      ))}
      <Tambor x={192} y={42} w={112} h={88} />
      <Rotulo x={248} y={92}>{es ? 'Una sola base' : 'One database'}</Rotulo>
      <Flujo d="M308 86H348" />
      <rect x="352" y="12" width="162" height="148" rx="12" strokeWidth="1.8" className={MARCA} />
      {[34, 58, 44, 82, 66].map((h, i) => (
        <rect key={i} x={372 + i * 26} y={142 - h} width="16" height={h} rx="3" className={i === 3 ? 'fill-brand' : 'fill-brand/35'} />
      ))}
      <polyline points="380,96 406,74 432,84 458,46 484,54" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="stroke-orange-400" />
      <Rotulo x={433} y={32} tam={12}>{es ? 'Tablero' : 'Dashboard'}</Rotulo>
    </svg>
  );
};

const Calidad = ({ lang }: { lang: Idioma }) => {
  const es = lang === 'es';
  const etapas = es ? ['Planear', 'Hacer', 'Verificar', 'Actuar'] : ['Plan', 'Do', 'Check', 'Act'];
  const arcos = [
    { d: 'M133 32A56 56 0 0 1 163 62', x: 186, y: 34 },
    { d: 'M163 114A56 56 0 0 1 133 144', x: 186, y: 152 },
    { d: 'M89 144A56 56 0 0 1 59 114', x: 34, y: 152 },
    { d: 'M59 62A56 56 0 0 1 89 32', x: 34, y: 34 },
  ];
  return (
    <svg viewBox="0 0 520 176" className="h-auto w-full" aria-hidden="true">
      <circle cx="111" cy="88" r="56" fill="none" strokeWidth="1.8" strokeDasharray="5 5" className={LINEA} />
      {arcos.map((a, i) => (
        <g key={i}>
          <path d={a.d} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-brand" />
          <Rotulo x={a.x} y={a.y} clase="fill-brand" peso={700}>{etapas[i]}</Rotulo>
        </g>
      ))}
      <Rotulo x={111} y={85} tam={13}>{es ? 'Mejora' : 'Continuous'}</Rotulo>
      <Rotulo x={111} y={101} tam={13}>{es ? 'continua' : 'improvement'}</Rotulo>
      {['ISO 9001', 'ISO 17025', 'API 580 / 581', 'API 570'].map((n, i) => (
        <g key={n}>
          <rect x={272 + (i % 2) * 124} y={34 + Math.floor(i / 2) * 58} width="114" height="44" rx="10" strokeWidth="1.5" className={i < 2 ? CAJA : MARCA} />
          <Rotulo x={329 + (i % 2) * 124} y={61 + Math.floor(i / 2) * 58}>{n}</Rotulo>
        </g>
      ))}
    </svg>
  );
};

export const DIAGRAMAS: Record<Diagrama, ComponentType<{ lang: Idioma }>> = { sistemas: Sistemas, informes: Informes, datos: Datos, calidad: Calidad };
