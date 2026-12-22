// Fórmulas escritas en una versión corta de TeX (\frac{a}{b}, x_{1}, x^{2}, \sqrt{x},
// \hat{y}, \text{palabras} y los símbolos de la tabla) que salen como MathML: el navegador
// las dibuja y los lectores de pantalla las leen.
import type { ReactNode } from 'react';

const SIMBOLOS: Record<string, string> = {
  cdot: '·', times: '×', le: '≤', ge: '≥', approx: '≈', to: '→', pm: '±', sum: '∑', infty: '∞', in: '∈', prop: '∝',
  lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋', ldots: '…', '%': '%', degree: '°',
};
const LETRAS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', eta: 'η', lambda: 'λ', mu: 'μ', sigma: 'σ', Phi: 'Φ', theta: 'θ',
};

export default function Formula({ x, bloque }: { x: string; bloque?: boolean; key?: number }) {
  let i = 0;
  let k = 0;
  const llave = () => `m${k++}`;
  // un paréntesis crece solo si encierra una fracción; las barras abren y cierran por turnos
  const crecen: boolean[] = [];
  let abierta = false;
  const encierra = () => {
    let [j, hondo] = [i, 1];
    while (j < x.length && hondo) { if (x[j] === '(') hondo++; if (x[j] === ')') hondo--; j++; }
    return x.slice(i, j).includes('\\frac');
  };
  const grupo = (): ReactNode => {
    while (x[i] === ' ') i++;
    if (x[i] !== '{') return atomo();
    i++;
    const hijos = fila('}');
    i++;
    return <mrow key={llave()}>{hijos}</mrow>;
  };
  const atomo = (): ReactNode => {
    if (x[i] === '\\') {
      const nombre = /^([a-zA-Z]+|.)/.exec(x.slice(i + 1))![0];
      i += nombre.length + 1;
      if (nombre === 'frac') { const [a, b] = [grupo(), grupo()]; return <mfrac key={llave()}>{a}{b}</mfrac>; }
      if (nombre === 'sqrt') return <msqrt key={llave()}>{grupo()}</msqrt>;
      if (nombre === 'hat' || nombre === 'bar') return <mover key={llave()} accent="true">{grupo()}<mo stretchy="false">{nombre === 'hat' ? '^' : '¯'}</mo></mover>;
      if (nombre === 'text') { const fin = x.indexOf('}', i); const t = x.slice(i + 1, fin); i = fin + 1; return <mtext key={llave()}>{t}</mtext>; }
      if (nombre === ',') return <mspace key={llave()} width="0.22em" />;
      if (LETRAS[nombre]) return <mi key={llave()}>{LETRAS[nombre]}</mi>;
      if (SIMBOLOS[nombre]) return <mo key={llave()}>{SIMBOLOS[nombre]}</mo>;
      return <mi key={llave()} mathvariant="normal">{nombre}</mi>;       // ln, exp, máx…
    }
    const numero = /^\d+([.,]\d+)?/.exec(x.slice(i))?.[0];
    if (numero) { i += numero.length; return <mn key={llave()}>{numero}</mn>; }
    const c = x[i++];
    if (/[a-zA-Z]/.test(c)) return <mi key={llave()}>{c}</mi>;
    if (c === '|') { abierta = !abierta; return <mo key={llave()} form={abierta ? 'prefix' : 'postfix'} lspace="0" rspace="0.05em">|</mo>; }
    if (c === '(') crecen.push(encierra());
    const crece = c === '(' ? crecen[crecen.length - 1] : c === ')' ? crecen.pop() : undefined;
    return <mo key={llave()} stretchy={crece === undefined ? undefined : String(crece)}>{c === '-' ? '−' : c}</mo>;
  };
  function fila(fin: string) {
    const hijos: ReactNode[] = [];
    while (i < x.length && x[i] !== fin) {
      if (x[i] === ' ') { i++; continue; }
      const base = atomo();
      let sub: ReactNode = null;
      let sup: ReactNode = null;
      while (x[i] === '_' || x[i] === '^') { if (x[i++] === '_') sub = grupo(); else sup = grupo(); }
      hijos.push(sub && sup ? <msubsup key={llave()}>{base}{sub}{sup}</msubsup>
        : sub ? <msub key={llave()}>{base}{sub}</msub>
          : sup ? <msup key={llave()}>{base}{sup}</msup> : base);
    }
    return hijos;
  }
  const cuerpo = fila('\0');
  return <math display={bloque ? 'block' : 'inline'}><mrow>{cuerpo}</mrow></math>;
}
