// El orden en que se arman las escenas 3D. Va aparte y sin three, porque lo usan
// componentes que se cargan con la página.

/** Espera a que el navegador tenga un rato libre, para repartir trabajo pesado. */
export const ratoLibre = (maximo = 1500) => new Promise<void>((seguir) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => seguir(), { timeout: maximo });
  else window.setTimeout(seguir, 40);
});

/**
 * Se cumple cuando la página ya se mostró. Lo que solo adorna (el retrato, los planetas
 * del fondo, la nave) espera a eso, para no retrasar lo primero que se lee en un
 * celular lento. Al cambiar de página ya está cumplida.
 */
export const mostrada = new Promise<void>((listo) => {
  if (typeof document === 'undefined') return;       // al armar las páginas no hay navegador
  const luego = () => window.setTimeout(listo, 900);
  if (document.readyState === 'complete') luego();
  else window.addEventListener('load', luego, { once: true });
});

/** Lo que falta para que el elemento entre en pantalla, en px (0 si ya se ve). */
export const distancia = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect();
  return Math.max(0, top - window.innerHeight, -bottom);
};

const fila: { lejos: () => number; tarea: () => Promise<void> }[] = [];
let atendiendo = false;

async function atender() {
  if (atendiendo) return;
  atendiendo = true;
  while (fila.length) {
    await ratoLibre(250);
    const notas = fila.map((f) => f.lejos());
    const [sigue] = fila.splice(notas.indexOf(Math.min(...notas)), 1);
    await sigue.tarea();
  }
  atendiendo = false;
}

/**
 * Arma las escenas de a una, primero la que tenga menos `lejos`. Abrir un lienzo WebGL
 * mientras otro compila deja la página esperando a la tarjeta gráfica.
 */
export const enFila = <T>(lejos: () => number, tarea: () => Promise<T>) => new Promise<T>((listo, fallo) => {
  fila.push({ lejos, tarea: () => tarea().then(listo, fallo) });
  void atender();
});
