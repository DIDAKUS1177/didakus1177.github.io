// La página de mapas: cada país en 3D, municipio por municipio. Arriba se escoge qué se ve y el mapa ocupa
// el resto, con los controles, la leyenda y la ficha del lugar encima. En el celular van debajo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Vista } from '../paginas';
import { direccion } from '../rutas';
import { enFrase, PAISES, TEMAS } from './catalogo';
import { HOY, ordenar, traerPais, traerRegion, traerSerie, traerUltimos, valoresDe, type PaisId } from './datos';
import type { Escena, Margen, Pintura } from './escena';
import { RAMPAS, colorear, crearEscala } from './escala';
import { corta, dar } from './formato';
import { Cruce } from './Cruce';
import { Fuentes } from './Fuentes';
import { enIdioma, sinRepetir } from './geografia';
import { Leyenda, type Rango } from './Leyenda';
import { Mapa, type Rotulo } from './Mapa';
import { Buscador, mayuscula, MenuIndicador, MenuPais, MenuRegion, Opciones } from './Mandos';
import { Panel } from './Panel';
import { Tiempo } from './Tiempo';
import './mapas.css';
import { escribirUrl, leerUrl, type Estado } from './url';
import { useArchivo, useMedia } from './usar';

const TODO: Rango = [0, 1];

const Mapas: Vista = ({ lang }) => {
  const es = lang === 'es';
  const [e, setE] = useState<Estado>(leerUrl);
  const actual = useRef(e);
  const mando = useRef<Escena | null>(null);
  const ancho = useMedia('(min-width: 1024px)');
  const [senalado, setSenalado] = useState<number | null>(null);
  const [rango, setRango] = useState<Rango>(TODO);
  const [corriendo, setCorriendo] = useState(false);

  /** Cambia lo que se ve y lo deja escrito en la dirección. Con `paso`, "atrás" vuelve a lo anterior. */
  const cambiar = useCallback((parcial: Partial<Estado>, paso = false) => {
    const nuevo = { ...actual.current, ...parcial };
    actual.current = nuevo;
    setE(nuevo);
    window.history[paso ? 'pushState' : 'replaceState'](null, '', escribirUrl(nuevo));
  }, []);
  useEffect(() => {
    const alVolver = () => {
      // "atrás" también puede ir a otra página del sitio: esa dirección no es de aquí
      if (window.location.pathname !== direccion({ pagina: 'mapas' })) return;
      actual.current = leerUrl();
      setE(actual.current);
      setCorriendo(false);
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  // ── Datos ───────────────────────────────────────────────────────────────
  const p = PAISES[e.pais];
  const indicador = p.indicadores.find((x) => x.id === e.i) ?? p.indicadores[0];
  // el país y la cifra entran juntos: mientras llegan se sigue viendo lo de antes, completo
  const base = useArchivo(`${e.pais}/${indicador.id}`, () => Promise.all([traerPais(e.pais), traerSerie(e.pais, indicador.id)]));
  const resumen = useArchivo(e.pais, () => traerUltimos(e.pais));
  const [pais, idDeLaSerie] = (base.clave?.split('/') ?? [null, null]) as [PaisId, string] | [null, null];
  const [tierra, serie] = base.dato ?? [null, null];
  const territorio = useMemo(() => tierra && enIdioma(tierra, lang), [tierra, lang]);
  const visto = pais === null ? null : PAISES[pais].indicadores.find((x) => x.id === idDeLaSerie) ?? null;
  const ultimos = resumen.clave === pais ? resumen.dato : null;

  const region = useMemo(() => {
    if (!territorio || pais !== e.pais || !e.r) return null;
    const k = territorio.regiones.findIndex((x) => x.codigo === e.r);
    return k < 0 ? null : k;
  }, [territorio, pais, e.pais, e.r]);
  const elegido = useMemo(() => {
    if (!territorio || pais !== e.pais || !e.m || region === null) return null;
    const k = territorio.municipios.codigo.indexOf(e.m);
    return k < 0 ? null : k;
  }, [territorio, pais, e.pais, e.m, region]);
  const codigo = region === null ? null : territorio!.regiones[region].codigo;
  const fino = useArchivo(codigo === null ? null : `${pais}/${codigo}`, () => traerRegion(pais!, codigo!));
  const detalle = codigo !== null && fino.clave === `${pais}/${codigo}` ? fino.dato : null;

  const regionDe = useMemo(() => {
    const salida = new Int16Array(territorio?.municipios.codigo.length ?? 0);
    territorio?.regiones.forEach((x, k) => salida.fill(k, x.desde, x.hasta));
    return salida;
  }, [territorio]);

  // ── Lo que se pinta ─────────────────────────────────────────────────────
  const hoy = serie ? serie.anios.reduce((mejor, a, i) => (a <= HOY ? i : mejor), 0) : 0;
  const pedido = serie && e.a !== null ? serie.anios.indexOf(e.a) : -1;
  const k = pedido >= 0 ? pedido : hoy;
  const porRegiones = e.nivel === 'regiones' && region === null;
  const tono = TEMAS[(visto ?? indicador).tema].tono;
  const conBarras = !!visto && (!!visto.cuenta || (e.barras && !!visto.barras));

  const valores = useMemo(() => (serie && visto ? valoresDe(serie, k, visto.factor) : null), [serie, visto, k]);
  const escala = useMemo(() => {
    if (!serie || !visto) return null;
    const todos = porRegiones
      ? serie.regiones.flat().filter((v): v is number => v !== null)
      : serie.anios.flatMap((_, i) => Array.from(valoresDe(serie, i, visto.factor)));
    return crearEscala(todos, porRegiones && visto.forma === 'raiz' ? 'lineal' : visto.forma ?? 'lineal', visto.unidad === 'pct' ? 100 : undefined);
  }, [serie, visto, porRegiones]);
  /** Lo que muestra cada municipio: su cifra o la de su región. */
  const enMapa = useMemo<Float64Array | null>(() => {
    if (!valores || !serie || !porRegiones) return valores;
    return Float64Array.from(regionDe as Int16Array, (r) => serie.regiones[k][r] ?? NaN);
  }, [valores, serie, porRegiones, regionDe, k]);

  const pasa = useCallback((v: number) => {
    if (!escala) return true;
    const t = escala.t(v);
    return Number.isFinite(v) && t >= rango[0] - 1e-9 && t <= rango[1] + 1e-9;
  }, [escala, rango]);

  const pintura = useMemo<Pintura | null>(() => {
    if (!enMapa || !valores || !escala || !visto || !serie || !territorio || enMapa.length !== territorio.municipios.codigo.length) return null;
    const n = enMapa.length;
    const filtra = !visto.cuenta && (rango[0] > 0 || rango[1] < 1);
    let barras: Float32Array | null = null;
    if (conBarras) {
      barras = new Float32Array(n);
      const { regiones } = territorio;
      if (porRegiones) {
        // una barra por región, en su municipio más poblado. Si es una cuenta vale la de la región, que está aunque falten municipios
        const suma = (i: number, r: number) => {
          if (visto.cuenta) return serie.regiones[i][r] ?? 0;
          let s = 0;
          for (let j = regiones[r].desde; j < regiones[r].hasta; j++) s += serie.num[i][j] ?? 0;
          return s;
        };
        const tope = Math.max(...serie.anios.flatMap((_, i) => regiones.map((_, r) => suma(i, r))));
        regiones.forEach((x, r) => {
          let mayor = x.desde;
          for (let j = x.desde; j < x.hasta; j++) if ((serie.num[k][j] ?? 0) > (serie.num[k][mayor] ?? 0)) mayor = j;
          barras![mayor] = Math.max(0, suma(k, r)) / tope;
        });
      } else {
        const desde = region === null ? 0 : regiones[region].desde;
        const hasta = region === null ? n : regiones[region].hasta;
        // la escala es la misma todos los años: así se ve crecer
        let tope = 1;
        for (const fila of serie.num) for (let j = desde; j < hasta; j++) tope = Math.max(tope, fila[j] ?? 0);
        for (let j = desde; j < hasta; j++) barras[j] = Math.max(0, serie.num[k][j] ?? 0) / tope;
      }
    }
    return {
      colores: colorear(enMapa, escala, tono),
      niveles: Float32Array.from(enMapa as Float64Array, (v) => (Number.isFinite(v) ? Math.min(1.2, Math.max(0, v / escala.hi)) : 0)),
      hay: Uint8Array.from(enMapa as Float64Array, (v) => (Number.isFinite(v) ? 1 : 0)),
      barras,
      colorBarras: RAMPAS[tono][4],
      terreno: !!visto.cuenta,
      pasan: filtra ? Uint8Array.from(enMapa as Float64Array, (v) => (pasa(v) ? 1 : 0)) : null,
    };
  }, [enMapa, valores, escala, visto, serie, territorio, tono, conBarras, porRegiones, region, k, rango, pasa]);

  // ── Rótulos ─────────────────────────────────────────────────────────────
  const cifraDe = useCallback((i: number) => {
    const v = enMapa?.[i];
    if (v === undefined || !visto) return undefined;
    return Number.isFinite(v) ? dar(v, visto.unidad, lang) : es ? 'sin dato' : 'no data';
  }, [enMapa, visto, lang, es]);
  const describir = useCallback((i: number) => {
    if (!territorio) return { titulo: '' };
    const r = territorio.regiones[regionDe[i]];
    if (porRegiones) return { titulo: r.nombre, valor: cifraDe(i) };
    const m = territorio.municipios.nombre[i];
    return { titulo: region === null ? `${m}, ${r.nombre}` : m, valor: cifraDe(i) };
  }, [territorio, regionDe, porRegiones, region, cifraDe]);

  /** En qué municipio va la barra de cada región: el más poblado. */
  const cabecera = useMemo(() => territorio?.regiones.map((x) => {
    let mayor = x.desde;
    const gente = serie?.num[k];
    for (let j = x.desde; gente && j < x.hasta; j++) if ((gente[j] ?? 0) > (gente[mayor] ?? 0)) mayor = j;
    return mayor;
  }) ?? [], [territorio, serie, k]);

  const unicos = useMemo(() => (territorio ? sinRepetir(territorio) : []), [territorio]);
  const rotulos = useMemo<Rotulo[]>(() => {
    if (!territorio || !enMapa || !valores || !visto || !serie) return [];
    const { regiones, municipios } = territorio;
    const lista: Rotulo[] = [];
    const nombres = region === null ? unicos : municipios.nombre;
    const poner = (i: number, tenue = false) => lista.push({ clave: `m${i}`, ancla: { municipio: i }, titulo: nombres[i], valor: tenue ? undefined : cifraDe(i), tenue });
    if (elegido !== null) poner(elegido);
    if (porRegiones) {
      serie.regiones[k].map((v, r) => ({ v, r })).filter((x) => x.v !== null && pasa(x.v)).sort((a, b) => b.v! - a.v!)
        .forEach(({ v, r }, puesto) => lista.push({ clave: `r${r}`, ancla: conBarras ? { municipio: cabecera[r] } : { region: r }, titulo: regiones[r].nombre, valor: puesto < 6 ? corta(v!, visto.unidad, lang) : undefined, tenue: puesto >= 6 }));
      return lista;
    }
    const orden = (region === null ? ordenar(valores) : ordenar(valores, regiones[region].desde, regiones[region].hasta)).filter((i) => visto.cuenta || pasa(valores[i]));
    const altos = orden.slice(0, region === null ? (visto.cuenta ? 9 : 4) : 5);
    // en el dinero los más bajos son casi cero, y muchos, errores de reporte: no se rotulan
    const bajos = visto.cuenta || visto.forma === 'raiz' ? [] : orden.slice(-2).filter((i) => !altos.includes(i));
    [...altos, ...bajos].forEach((i) => { if (i !== elegido) poner(i); });
    if (region === null) regiones.forEach((x, r) => lista.push({ clave: `r${r}`, ancla: { region: r }, titulo: x.nombre, tenue: true }));
    else {
      // los más poblados de la región, para ubicarse
      const gente = ultimos?.poblacion?.v;
      const { desde, hasta } = regiones[region];
      Array.from({ length: hasta - desde }, (_, j) => desde + j)
        .filter((i) => i !== elegido && !altos.includes(i) && !bajos.includes(i))
        .sort((a: number, b: number) => (gente ? (gente[b] ?? 0) - (gente[a] ?? 0) : 0))
        .slice(0, 26).forEach((i) => poner(i, true));
    }
    return lista;
  }, [territorio, unicos, enMapa, valores, visto, serie, k, elegido, region, porRegiones, conBarras, cabecera, pasa, cifraDe, ultimos, lang]);

  // ── Moverse ─────────────────────────────────────────────────────────────
  /** Abre un lugar y dice si cambió algo. */
  const ir = useCallback((r: number | null, m: number | null) => {
    // con el otro país en camino, lo que se toque todavía es del de antes
    if (!territorio || pais !== actual.current.pais) return false;
    const lugar = { r: r === null ? null : territorio.regiones[r].codigo, m: m === null ? null : territorio.municipios.codigo[m] };
    if (lugar.r === actual.current.r && lugar.m === actual.current.m) return false;
    cambiar(lugar, true);
    return true;
  }, [territorio, pais, cambiar]);
  const alElegir = useCallback((i: number | null) => {
    if (i === null) { if (elegido !== null) ir(region, null); else if (region !== null) ir(null, null); return; }
    const r = regionDe[i];
    if (r !== region) ir(r, null); else ir(r, i === elegido ? null : i);
  }, [elegido, region, regionDe, ir]);

  const correr = () => {
    if (!serie) return;
    if (!corriendo && k === serie.anios.length - 1) cambiar({ a: serie.anios[0] });
    setCorriendo((c) => !c);
  };
  useEffect(() => {
    if (!corriendo || !serie) return;
    if (k >= serie.anios.length - 1) { setCorriendo(false); return; }
    const reloj = window.setTimeout(() => cambiar({ a: serie.anios[k + 1] }), serie.anios.length > 8 ? 1000 : 1500);
    return () => window.clearTimeout(reloj);
  }, [corriendo, serie, k, cambiar]);
  useEffect(() => { setRango(TODO); }, [idDeLaSerie, pais, porRegiones]);

  const margen = useMemo<Margen>(() => (ancho ? { izq: 0, der: 388, arr: 80, aba: 0 } : { izq: 0, der: 0, arr: 0, aba: 0 }), [ancho]);
  const enVista = useMemo(() => {
    if (!enMapa || !serie) return [];
    if (porRegiones) return serie.regiones[k].filter((v): v is number => v !== null);
    const x = region === null ? null : territorio!.regiones[region];
    return Array.from(x ? enMapa.subarray(x.desde, x.hasta) : enMapa).filter(Number.isFinite);
  }, [enMapa, serie, porRegiones, region, territorio, k]);
  const cuantos = !territorio ? 0 : porRegiones ? territorio.regiones.length : region === null ? regionDe.length : territorio.regiones[region].hasta - territorio.regiones[region].desde;
  const valorSenalado = senalado !== null && enMapa && Number.isFinite(enMapa[senalado]) ? enMapa[senalado] : elegido !== null && enMapa && Number.isFinite(enMapa[elegido]) ? enMapa[elegido] : null;
  const [uno, varios] = p.unidad[lang];
  const [laRegion, lasRegiones] = p.region[lang];
  // el del mapa que se ve, no el que se acaba de pedir
  const aLaDerecha = !!pais && !!PAISES[pais].aLaDerecha;
  const sinLlegar = (clase: string, role?: 'alert') => (
    <p role={role} className={clase}>
      {es ? 'No llegaron los datos.' : 'The data did not arrive.'}{' '}
      <button type="button" onClick={() => { base.reintentar(); resumen.reintentar(); }} className="font-semibold text-brand underline underline-offset-4">{es ? 'Intentar otra vez' : 'Try again'}</button>
    </p>
  );
  // lo de abajo del mapa no cambia con cada movimiento del ratón
  const cruce = useMemo(() => (territorio && ultimos && pais ? (
    <Cruce lang={lang} pais={pais} territorio={territorio} ultimos={ultimos} region={region} elegido={elegido} alIr={(r, m) => { ir(r, m); window.scrollTo({ top: 0 }); }} />
  ) : null), [lang, pais, territorio, ultimos, region, elegido, ir]);
  const fuentes = useMemo(() => (
    <Fuentes lang={lang} pais={pais ?? e.pais} territorio={territorio} indicador={visto ?? indicador} serie={serie} ultimos={ultimos} />
  ), [lang, pais, e.pais, territorio, visto, indicador, serie, ultimos]);

  return (
    <div>
      <section className="relative isolate lg:h-[calc(100svh-4rem)] lg:min-h-[36rem]">
        <div className="relative z-30 grid gap-2.5 p-4 sm:grid-cols-2 lg:absolute lg:left-0 lg:right-[388px] lg:top-0 lg:grid-cols-[auto_minmax(11rem,22rem)_minmax(9rem,15rem)] lg:items-stretch lg:justify-start">
          <div className="flex items-stretch gap-3 sm:col-span-2 lg:col-span-1 lg:mr-1">
            <h1 className="flex items-center">
              {/* con la pantalla justa, el título les deja el lugar a los menús */}
              <span className="font-display text-[2.1rem] leading-none lg:max-[1180px]:sr-only">{es ? 'Mapas de' : 'Maps of'}</span>
              <span className="sr-only">{` ${enFrase(p, lang)} ${es ? 'por' : 'by'} ${uno}`}</span>
            </h1>
            <div className="min-w-0 flex-1 lg:w-[11.5rem] lg:flex-none">
              <MenuPais lang={lang} pais={e.pais} alCambiar={(x) => { setCorriendo(false); cambiar({ pais: x, r: null, m: null, a: null, i: PAISES[x].indicadores.some((y) => y.id === e.i) ? e.i : 'poblacion' }, true); }} />
            </div>
          </div>
          <MenuIndicador lang={lang} pais={e.pais} indicador={indicador} alCambiar={(i) => { setCorriendo(false); cambiar({ i, a: null }); }} />
          <MenuRegion lang={lang} pais={e.pais} territorio={pais === e.pais ? territorio : null} region={region} alCambiar={(r) => ir(r, null)} />
        </div>

        <div className="relative h-[58svh] min-h-[22rem] lg:absolute lg:inset-0 lg:h-auto">
          <Mapa
            lang={lang}
            territorio={tierra}
            pintura={pintura}
            region={region}
            detalle={detalle}
            elegido={elegido}
            cifra={e.cifra && !visto?.cuenta}
            porRegiones={porRegiones}
            margen={margen}
            rotulos={rotulos}
            describir={describir}
            alSenalar={setSenalado}
            alElegir={alElegir}
            mando={mando}
            sinDatos={base.falla}
            descripcion={es ? `Mapa en relieve de ${enFrase(p, lang)} por ${porRegiones ? laRegion : uno}: ${indicador.nombre.es}. La cifra de cada lugar sale al buscarlo por su nombre, y más abajo se descargan todas.`
              : `Relief map of ${enFrase(p, lang)} by ${porRegiones ? laRegion : uno}: ${indicador.nombre.en}. Search for a place by name to get its figure; all of them can be downloaded further down.`}
          />
          {base.falla && sinLlegar('glass absolute left-1/2 top-1/2 z-20 w-max max-w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-xl px-5 py-4 text-center text-gray-200', 'alert')}
        </div>

        {serie && visto && escala && (
          <>
            <div data-encima className={`relative z-10 mx-4 mt-3 rounded-2xl lg:absolute lg:right-[400px] lg:mx-0 lg:mt-0 lg:w-[16.5rem] lg:bg-[#05070f]/72 lg:p-3 lg:backdrop-blur-sm min-[1700px]:w-[19.5rem] ${aLaDerecha ? 'lg:bottom-[10rem]' : 'lg:top-[5.4rem]'}`}>
              <p className="text-[14px] leading-snug text-gray-200">{visto.que[lang]}</p>
              {!visto.cuenta && (
                <div className="mt-2.5">
                  <Leyenda lang={lang} indicador={visto} escala={escala} tono={tono} valores={enVista} quien={porRegiones ? p.region[lang] : p.unidad[lang]} senalado={valorSenalado} rango={rango} alCambiar={setRango} sinDato={cuantos - enVista.length} />
                </div>
              )}
            </div>
            <div data-encima className={`glass relative z-10 mx-4 mt-3 rounded-2xl px-3.5 py-3 lg:absolute lg:bottom-4 lg:mx-0 lg:mt-0 lg:w-max lg:min-w-[21rem] ${aLaDerecha ? 'lg:right-[460px]' : 'lg:left-4'}`}>
              {serie.anios.length > 1 && (
                <Tiempo lang={lang} anios={serie.anios} k={k} alCambiar={(j) => { setCorriendo(false); cambiar({ a: serie.anios[j] }); }} corriendo={corriendo} alCorrer={correr} color={RAMPAS[tono][4]} proyecta={visto.proyecta} censos={visto.censos} />
              )}
              <div className={`flex flex-wrap items-center gap-1.5 ${serie.anios.length > 1 ? 'mt-2' : ''}`}>
                {region === null && (
                  <Opciones chico className={visto.cuenta ? 'max-sm:flex-1' : 'max-sm:basis-full'} titulo={es ? 'Qué se pinta' : 'What is painted'} valor={e.nivel} alCambiar={(nivel) => cambiar({ nivel })} opciones={[{ valor: 'municipios', nombre: mayuscula(varios) }, { valor: 'regiones', nombre: mayuscula(lasRegiones) }]} />
                )}
                {!visto.cuenta && (
                  <Opciones chico className="max-sm:flex-1" titulo={es ? 'Qué dice la altura' : 'What height shows'} valor={e.cifra ? 'cifra' : 'terreno'} alCambiar={(x) => cambiar({ cifra: x === 'cifra' })} opciones={[{ valor: 'terreno', nombre: es ? 'Relieve' : 'Terrain' }, { valor: 'cifra', nombre: es ? 'Cifra' : 'Value' }]} />
                )}
                {visto.barras && (
                  <button type="button" aria-pressed={e.barras} title={(es ? 'Barras: ' : 'Bars: ') + visto.barras[lang]} onClick={() => cambiar({ barras: !e.barras })} className="min-h-[2.6rem] rounded-xl border border-white/12 bg-white/[0.04] px-2.5 text-[13px] font-medium text-gray-300 transition-colors hover:text-white aria-pressed:bg-white aria-pressed:text-gray-900">
                    {es ? 'Barras' : 'Bars'}
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {(serie || !base.falla) && (
          <aside aria-labelledby="lugar" className="glass relative z-10 mx-4 mt-3 flex flex-col overflow-hidden rounded-2xl lg:absolute lg:bottom-4 lg:right-4 lg:top-4 lg:mx-0 lg:mt-0 lg:w-[372px]">
            {territorio && serie && visto && valores && escala && pais ? (
              <Panel
                lang={lang}
                pais={pais}
                territorio={territorio}
                indicador={visto}
                serie={serie}
                k={k}
                valores={valores}
                escala={escala}
                ultimos={ultimos}
                region={region}
                elegido={elegido}
                porRegiones={porRegiones}
                sinUltimos={resumen.falla && sinLlegar('px-2 py-3 text-sm text-gray-300')}
                alIr={ir}
                alIndicador={(i) => { setCorriendo(false); cambiar({ i, a: null }); }}
                alAnio={(j) => { setCorriendo(false); cambiar({ a: serie.anios[j] }); }}
              >
                <Buscador lang={lang} pais={e.pais} territorio={pais === e.pais ? territorio : null} tierra={tierra} gente={ultimos?.poblacion.v ?? null} alElegir={ir} />
              </Panel>
            ) : <p className="animate-pulse p-5 text-gray-400">{es ? 'Cargando las cifras…' : 'Loading the figures…'}</p>}
          </aside>
        )}
      </section>

      {cruce ?? (resumen.falla && !base.falla && sinLlegar('px-4 py-14 text-center text-gray-300', 'alert'))}
      {fuentes}
    </div>
  );
};

export default Mapas;
