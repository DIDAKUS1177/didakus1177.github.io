// Lectura de un CSV cualquiera para el Data Lab: adivina qué columna son las causas y
// cuál las cantidades, entiende números con coma o con punto decimal y archivos de Excel
// guardados con acentos a la antigua. Todo pasa en el navegador de quien carga el archivo.
import Papa from 'papaparse';

export type Tabla = {
  nombre: string;
  columnas: string[];
  /** Columnas donde casi todo son números. */
  numericas: string[];
  filas: Record<string, string>[];
  separador: string;
};
export type Fallo = 'excel' | 'grande' | 'vacio' | 'lectura';

const TOPE_MB = 25;

/** Excel en español suele guardar el CSV en Windows-1252, y a veces en UTF-16. */
function aTexto(datos: ArrayBuffer) {
  const b = new Uint8Array(datos.slice(0, 2));
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(datos);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(datos);
  } catch {
    return new TextDecoder('windows-1252').decode(datos);
  }
}

const PARECE_NUMERO = /^[-+(]?\s*[$€£]?\s*[-+]?\d[\d.,\s'’]*\s*[%)]?$/;

export function leerTexto(texto: string, nombre: string): Tabla | null {
  const { data, meta } = Papa.parse<Record<string, string>>(texto.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h, i) => h.trim() || `Columna ${i + 1}`,
    transform: (v) => v.trim(),
  });
  const columnas = (meta.fields ?? []).filter((c) => data.some((f) => f[c]));
  if (!data.length || !columnas.length) return null;
  const numericas = columnas.filter((c) => {
    const llenos = data.map((f) => f[c]).filter(Boolean);
    return llenos.filter((v) => PARECE_NUMERO.test(v)).length >= llenos.length * 0.8;
  });
  return { nombre, columnas, numericas, filas: data, separador: meta.delimiter };
}

export async function leerArchivo(archivo: File): Promise<Tabla | Fallo> {
  if (/\.(xlsx?|xlsm|ods|numbers)$/i.test(archivo.name)) return 'excel';
  if (archivo.size > TOPE_MB * 1024 * 1024) return 'grande';
  try {
    return leerTexto(aTexto(await archivo.arrayBuffer()), archivo.name) ?? 'vacio';
  } catch {
    return 'lectura';
  }
}

/** Convierte los números de una columna según cómo vienen escritos: 1.234,5 o 1,234.5. */
export function lectorDeNumeros(valores: string[], separador: string) {
  const comaDecimal = valores.some((v) => /\.\d{3},\d/.test(v) || /^[^.]*,(\d{1,2}|\d{4,})\D*$/.test(v));
  const puntoDecimal = valores.some((v) => /,\d{3}\.\d/.test(v) || /^[^,]*\.(\d{1,2}|\d{4,})\D*$/.test(v));
  // si no se sabe, manda el separador: con ";" el equipo está en español y la coma es decimal
  const coma = comaDecimal !== puntoDecimal ? comaDecimal : separador === ';';
  return (v: string) => {
    if (!PARECE_NUMERO.test(v)) return NaN;
    const digitos = v.replace(/[^\d.,]/g, '');
    const n = Number(coma ? digitos.replace(/\./g, '').replace(',', '.') : digitos.replace(/,/g, ''));
    return /^\(|-/.test(v) ? -n : n;
  };
}

/** Qué columna son las causas y cuál las cantidades ('' = contar filas). */
export function adivinar({ columnas, numericas, filas }: Tabla): { causa: string; cantidad: string } {
  const texto = columnas.filter((c) => !numericas.includes(c));
  const distintos = (c: string) => new Set(filas.map((f) => f[c])).size;
  const causa = texto.find((c) => /causa|cause|motivo|reason|defect|falla|fail/i.test(c))
    // la columna de texto que más se repite, sin contar las que siempre dicen lo mismo
    ?? texto.filter((c) => distintos(c) > 1).sort((a, b) => distintos(a) - distintos(b))[0]
    ?? texto[0] ?? columnas[0];
  const cantidad = numericas.find((c) => c !== causa && /valor|value|minut|cantidad|quantity|amount|total|costo|cost|monto|horas|hours|frecuencia|paro|downtime/i.test(c))
    ?? numericas.filter((c) => c !== causa).pop() ?? '';
  return { causa, cantidad };
}

/**
 * Recta de mínimos cuadrados sobre los valores en su orden. `clara` dice si la
 * pendiente se distingue del azar (prueba t al 95 %).
 */
export function ajustar(ys: number[]) {
  const n = ys.length;
  if (n < 3) return null;
  const mx = (n + 1) / 2;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  const sxx = (n * (n * n - 1)) / 12;
  const sxy = ys.reduce((s, y, i) => s + (i + 1 - mx) * (y - my), 0);
  const syy = ys.reduce((s, y) => s + (y - my) ** 2, 0);
  const pendiente = sxy / sxx;
  const corte = my - pendiente * mx;
  const residuo = Math.max(0, syy - pendiente * sxy);
  const r2 = syy > 0 ? 1 - residuo / syy : 0;
  const gl = n - 2;
  const error = Math.sqrt(residuo / gl / sxx);
  const critico = 1.96 + 2.372 / gl + 2.823 / gl ** 2 + 2.556 / gl ** 3;   // t(0.975; gl), Cornish-Fisher
  return { pendiente, corte, r2, clara: pendiente !== 0 && Math.abs(pendiente) > critico * error };
}

/** Agrupa las filas por causa y suma sus cantidades (o las cuenta). */
export function agrupar(tabla: Tabla, causa: string, cantidad: string, sinDato: string) {
  const leer = cantidad ? lectorDeNumeros(tabla.filas.map((f) => f[cantidad] ?? ''), tabla.separador) : () => 1;
  const registros = tabla.filas
    .map((f, i) => ({ fila: i + 1, que: f[causa] || sinDato, valor: leer(f[cantidad] ?? '') }))
    .filter((r) => Number.isFinite(r.valor));
  // "Falla de bomba" y "falla de bomba " son la misma causa
  const grupos = new Map<string, { largo: string; valor: number }>();
  registros.forEach((r) => {
    const llave = r.que.toLocaleLowerCase('es').replace(/\s+/g, ' ');
    const g = grupos.get(llave);
    if (g) g.valor += r.valor;
    else grupos.set(llave, { largo: r.que, valor: r.valor });
  });
  return { registros, causas: [...grupos.values()].map((g) => ({ corto: g.largo, ...g })) };
}
