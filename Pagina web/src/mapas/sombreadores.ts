// Los sombreadores del mapa. Lo que cambia por municipio (color, cifra, brillo, barra) viaja en una
// textura pequeña con dos casillas por municipio: así, cambiar de indicador en 28 mil puntos cuesta
// mandar unas cinco mil casillas.
//
//   casilla 1: rojo, verde y azul del municipio, y la altura de su cifra
//   casilla 2: brillo (0 apagado, 1 normal, 2 señalado), altura de la barra, si hay dato, si va del color del terreno

export const ANCHO = 64;

const DATOS = /* glsl */ `
  uniform highp sampler2D uDatos;
  void leer(float cual, out vec4 a, out vec4 b) {
    int i = int(cual + 0.5);
    ivec2 c = ivec2(i % ${ANCHO}, (i / ${ANCHO}) * 2);
    a = texelFetch(uDatos, c, 0);
    b = texelFetch(uDatos, c + ivec2(0, 1), 0);
  }
`;

const LLEGA = /* glsl */ `
  float llega(float t, float demora) {
    float x = clamp((t - demora * 0.45) / 0.55, 0.0, 1.0);
    return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
  }
`;

export const PUNTO = {
  vertice: /* glsl */ `
    ${DATOS}
    ${LLEGA}
    uniform float uPx;
    uniform float uLado;
    uniform float uBase;
    uniform float uVertical;
    uniform float uCifra;
    uniform float uOla;
    uniform float uNace;
    uniform float uVuelo;
    uniform vec3 uTapa;
    attribute float aDueno;
    attribute float aLuz;
    attribute float aAzar;
    attribute vec3 aAntes;
    varying vec3 vColor;
    varying float vFuerza;
    void main() {
      vec4 a;
      vec4 b;
      leer(aDueno, a, b);
      float terreno = (position.y - uBase) * uVertical;
      vec3 p = vec3(position.x, mix(terreno, a.w + terreno * 0.06, uCifra), position.z);
      float k = llega(uNace, aAzar);
      p = mix(aAntes, p, k);
      p.y += sin(k * 3.14159) * uVuelo * (0.35 + aAzar);
      vec4 v = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * v;
      // los de afuera de la región abierta son grandes: van al fondo para no taparle la orilla
      gl_Position.z = gl_Position.w - (gl_Position.w - gl_Position.z) * mix(0.01, 1.0, clamp(b.x * 13.0, 0.0, 1.0));

      // sin indicador, el color lo pone la altura: azul de noche abajo, claro en la nieve
      float alto = clamp(position.y / 3800.0, 0.0, 1.0);
      vec3 suelo = mix(mix(vec3(0.070, 0.118, 0.245), vec3(0.15, 0.245, 0.42), smoothstep(0.0, 0.42, alto)), vec3(0.40, 0.51, 0.70), smoothstep(0.42, 1.0, alto));
      float d = (position.z - uOla) * 0.95;
      float ola = exp(-d * d);
      vec3 c = mix(a.rgb, suelo * (1.0 + 0.7 * ola), b.w);
      c *= mix(1.0, clamp(aLuz, 0.45, 1.7), mix(0.55, 0.8, b.w) * (1.0 - 0.7 * uCifra));
      float senalado = clamp(b.x - 1.0, 0.0, 1.0);
      c = mix(c, vec3(0.92, 0.96, 1.0), senalado * 0.42);
      vColor = c;
      vFuerza = mix(0.13, 1.0, clamp(b.x, 0.0, 1.0));
      // los de la región abierta se quitan: los reemplazan los suyos, más finos
      float tapado = step(uTapa.x - 0.5, aDueno) * step(aDueno, uTapa.y - 0.5) * uTapa.z;
      float lado = uLado * mix(0.62, 1.0, max(b.z, b.w)) * (1.0 + 0.28 * senalado) * (1.0 - tapado);
      float pixeles = lado * uPx / -v.z;
      // lo que mide menos de un pixel se apaga en vez de encogerse: así no titila
      vFuerza *= clamp(pixeles, 0.0, 1.0);
      gl_PointSize = clamp(pixeles, 1.0, 40.0);
    }
  `,
  color: /* glsl */ `
    varying vec3 vColor;
    varying float vFuerza;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      // los que se apagaron tampoco pueden tapar a los que los reemplazan
      if (r > 0.5 || vFuerza < 0.004) discard;
      gl_FragColor = vec4(vColor, smoothstep(0.5, 0.36, r) * vFuerza);
      #include <colorspace_fragment>
    }
  `,
};

/** Los límites son líneas finas que siguen el terreno; cuando el mapa muestra la cifra se apagan. */
export const LIMITE = {
  vertice: /* glsl */ `
    uniform float uBase;
    uniform float uVertical;
    uniform float uSobre;
    void main() {
      vec3 p = vec3(position.x, (position.y - uBase) * uVertical + uSobre, position.z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    uniform float uFuerza;
    void main() {
      gl_FragColor = vec4(uColor, uFuerza);
      #include <colorspace_fragment>
    }
  `,
};

const BARRAS = /* glsl */ `
  ${DATOS}
  attribute vec3 aSitio;
  attribute float aDueno;
  uniform float uBase;
  uniform float uVertical;
  uniform float uCifra;
  /** Desde dónde sale la barra: el terreno, o la altura de la cifra si el mapa la muestra. */
  float piso(vec4 a) {
    float terreno = (aSitio.y - uBase) * uVertical;
    return mix(terreno, a.w + terreno * 0.06, uCifra);
  }
`;

export const BARRA = {
  vertice: /* glsl */ `
    ${BARRAS}
    uniform float uRadio;
    varying float vSube;
    varying float vAlto;
    varying float vTapa;
    varying vec3 vNormal2;
    varying float vLuz;
    varying float vElegida;
    void main() {
      vec4 a;
      vec4 b;
      leer(aDueno, a, b);
      float h = b.y;
      vElegida = clamp(b.x - 1.0, 0.0, 1.0);
      float radio = h > 0.0005 ? uRadio * (1.0 + 0.4 * vElegida) : 0.0;
      vec3 p = vec3(position.x * radio, position.y * h, position.z * radio) + vec3(aSitio.x, piso(a), aSitio.z);
      vSube = position.y * h;
      vAlto = h;
      vTapa = step(0.5, normal.y);
      vNormal2 = normal;
      vLuz = mix(0.08, 1.0, clamp(b.x, 0.0, 1.0));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    varying float vSube;
    varying float vAlto;
    varying float vTapa;
    varying vec3 vNormal2;
    varying float vLuz;
    varying float vElegida;
    void main() {
      vec3 color = mix(uColor, vec3(0.93, 0.96, 1.0), vElegida * 0.7);
      float lado = 0.62 + 0.38 * dot(vNormal2, normalize(vec3(-0.55, 0.0, 0.83)));
      float sube = clamp(vSube / max(vAlto, 0.001), 0.0, 1.0);
      vec3 c = color * mix(0.14, 1.0, pow(sube, 0.8)) * lado;
      c = mix(c, mix(color, vec3(1.0), 0.45), vTapa);
      c = mix(vec3(0.010, 0.017, 0.040), c, vLuz);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }
  `,
};

/** Un punto de luz en la punta de cada barra. */
export const PUNTA = {
  vertice: /* glsl */ `
    ${BARRAS}
    uniform float uPx;
    uniform float uTalla;
    varying float vLuz;
    varying float vElegida;
    varying float vAlta;
    void main() {
      vec4 a;
      vec4 b;
      leer(aDueno, a, b);
      vec4 v = modelViewMatrix * vec4(aSitio.x, piso(a) + b.y + 0.012 * uTalla, aSitio.z, 1.0);
      gl_Position = projectionMatrix * v;
      vElegida = clamp(b.x - 1.0, 0.0, 1.0);
      vAlta = smoothstep(0.1, 1.5, b.y / uTalla);
      // las de los municipios chicos apenas se insinúan: juntas taparían la montaña
      vLuz = mix(0.05, 1.0, clamp(b.x, 0.0, 1.0)) * mix(0.3, 1.0, smoothstep(0.0, 0.16, b.y / uTalla));
      float hay = step(0.0005, b.y);
      gl_PointSize = hay * clamp((0.07 + 0.2 * vAlta + 0.15 * vElegida) * uTalla * uPx / -v.z, 2.0, 60.0);
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    varying float vLuz;
    varying float vElegida;
    varying float vAlta;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      if (r > 1.0) discard;
      float halo = pow(1.0 - r, 2.4);
      float fuerte = max(vAlta, vElegida);
      float nucleo = smoothstep(mix(0.75, 0.34, fuerte), 0.1, r);
      vec3 luz = (uColor * halo * (0.15 + 0.6 * fuerte + 0.5 * vElegida) + mix(uColor, vec3(1.0), 0.6 * fuerte) * nucleo * (0.5 + 0.3 * fuerte)) * vLuz;
      // alfa en cero: la luz se suma a lo que haya detrás sin tapar el fondo de la página
      gl_FragColor = vec4(luz, 0.0);
      #include <colorspace_fragment>
    }
  `,
};
