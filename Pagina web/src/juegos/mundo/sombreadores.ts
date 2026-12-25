// Los sombreadores del juego del mundo. La Tierra es una esfera de radio 1 con el centro en el origen y el
// meridiano 0 hacia +Z. `position` es la dirección de cada lugar; la altura del terreno se suma aquí, para poder
// exagerarla más o menos según qué tan lejos se mire.

const COMUN = /* glsl */ `
  attribute vec2 aGeo;               // longitud y latitud, en grados
  attribute float aAlto;             // metros
  uniform float uVertical;           // radios de la Tierra por metro, ya exagerados
  uniform vec4 uCaja;                // el recuadro: centro y medio lado, en grados
  uniform vec4 uParche;              // la zona que se ve con más detalle
  uniform float uNace;               // cuánto ha salido ese detalle
  uniform float uFoco;               // 0: importa todo el mundo; 1: solo el recuadro
  uniform float uAfuera;             // qué tanto se ve lo de afuera
  float dentro(vec2 g, vec4 c, float orilla) {
    float dx = abs(mod(g.x - c.x + 540.0, 360.0) - 180.0);
    vec2 d = vec2(dx, abs(g.y - c.y)) - c.zw;
    return 1.0 - smoothstep(-orilla, orilla, max(d.x, d.y));
  }
`;

/** Los puntos del terreno, los del globo y los del detalle. */
export const PUNTO = {
  vertice: /* glsl */ `
    ${COMUN}
    attribute float aLuz;            // sombra del relieve: 1 es terreno plano
    attribute float aGente;          // habitantes por km², de 0 a 1 en escala logarítmica
    uniform float uPropio;           // 1 en los puntos del detalle, 0 en los del globo
    uniform float uLado;
    uniform float uPx;
    uniform float uGente;
    uniform vec3 uSol;
    varying vec3 vColor;
    varying float vFuerza;
    void main() {
      vec3 p = position * (1.0 + aAlto * uVertical);
      vec4 v = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * v;

      float alto = clamp(aAlto / 4200.0, 0.0, 1.0);
      vec3 c = mix(mix(vec3(0.082, 0.142, 0.290), vec3(0.17, 0.28, 0.47), smoothstep(0.0, 0.42, alto)), vec3(0.46, 0.58, 0.78), smoothstep(0.42, 1.0, alto));
      c *= clamp(aLuz, 0.4, 1.9);
      c *= mix(0.62 + 0.62 * max(dot(position, uSol), 0.0), 1.06, uFoco);

      float adentro = dentro(aGeo, uCaja, 0.02);
      float g = aGente * aGente * uGente * adentro;
      c = mix(c, vec3(1.0, 0.60, 0.26) * (0.25 + 0.75 * aGente), clamp(g * 1.1, 0.0, 0.85));
      c *= mix(1.0, mix(uAfuera, 1.18, adentro), uFoco);

      // hacia el borde del globo los puntos se amontonan: se vuelven aire
      float mira = dot(position, normalize(cameraPosition - p));
      c = mix(vec3(0.10, 0.23, 0.46) * mix(1.0, 0.6, uFoco), c, smoothstep(0.02, 0.42, mira));
      vColor = c;

      // donde empieza el detalle, los puntos del globo se encogen y los finos crecen; si se volvieran transparentes,
      // seguirían tapando a los de atrás y dejarían manchas
      float cerca = dentro(aGeo, uParche, uParche.w * 0.16 + 0.001) * uNace;
      float talla = mix(1.0 - smoothstep(0.55, 1.0, cerca), smoothstep(0.0, 0.45, cerca), uPropio);
      float pixeles = talla * uLado * uPx / -v.z;
      // lo que mide menos de un pixel se apaga en vez de encogerse: así no titila
      vFuerza = smoothstep(0.0, 0.09, mira) * clamp(pixeles, 0.0, 1.0);
      gl_PointSize = clamp(pixeles, 1.0, 40.0);
    }
  `,
  color: /* glsl */ `
    varying vec3 vColor;
    varying float vFuerza;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      if (r > 0.5 || vFuerza < 0.01) discard;
      gl_FragColor = vec4(vColor, (1.0 - smoothstep(0.34, 0.5, r)) * vFuerza);
      #include <colorspace_fragment>
    }
  `,
};

/** Costas y fronteras: líneas finas sobre el terreno. */
export const LINEA = {
  vertice: /* glsl */ `
    ${COMUN}
    uniform float uPropio;
    uniform float uSobre;
    varying float vFuerza;
    void main() {
      vec3 p = position * (1.0 + aAlto * uVertical + uSobre);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      float cerca = dentro(aGeo, uParche, uParche.w * 0.02 + 0.001) * uNace;
      float mira = dot(position, normalize(cameraPosition - p));
      vFuerza = mix(1.0 - cerca, cerca, uPropio) * smoothstep(0.02, 0.25, mira) * mix(1.0, mix(uAfuera, 1.6, dentro(aGeo, uCaja, 0.02)), uFoco);
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    uniform float uFuerza;
    varying float vFuerza;
    void main() {
      gl_FragColor = vec4(uColor, min(1.0, uFuerza * vFuerza));
      #include <colorspace_fragment>
    }
  `,
};

/** El mar, con meridianos y paralelos apenas marcados y el recuadro un poco más claro. */
export const MAR = {
  vertice: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }
  `,
  color: /* glsl */ `
    uniform vec4 uCaja;
    uniform float uFoco;
    uniform float uTrazo;
    uniform vec3 uSol;
    varying vec3 vDir;
    void main() {
      vec3 n = normalize(vDir);
      vec2 g = vec2(atan(n.x, n.z), asin(clamp(n.y, -1.0, 1.0))) * 57.29578;
      vec2 r = g / 10.0;
      vec2 ancho = fwidth(r);
      ancho.x = min(ancho.x, 0.2);                         // en el meridiano 180 la longitud salta
      vec2 d = abs(fract(r - 0.5) - 0.5) / max(ancho, vec2(0.0001));
      float rejilla = 1.0 - clamp(min(d.x, d.y), 0.0, 1.0);
      vec3 c = mix(vec3(0.0045, 0.0105, 0.030), vec3(0.030, 0.068, 0.150), rejilla * 0.55);
      c *= mix(0.7 + 0.7 * max(dot(n, uSol), 0.0), 1.0, uFoco);
      float dx = abs(mod(g.x - uCaja.x + 540.0, 360.0) - 180.0);
      vec2 q = vec2(dx, abs(g.y - uCaja.y)) - uCaja.zw;
      float adentro = 1.0 - smoothstep(-0.01, 0.01, max(q.x, q.y));
      c = mix(c, c * mix(0.7, 1.0, adentro) + vec3(0.007, 0.018, 0.044) * adentro, uFoco * uTrazo);
      float filo = pow(1.0 - clamp(dot(n, normalize(cameraPosition - n)), 0.0, 1.0), 3.0);
      c += vec3(0.05, 0.14, 0.33) * filo * mix(1.0, 0.55, uFoco);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }
  `,
};

/** El aire que se ve alrededor del globo: depende de qué tan cerca de la Tierra pasa cada mirada. */
export const AIRE = {
  vertice: /* glsl */ `
    varying vec3 vSitio;
    void main() {
      vSitio = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }
  `,
  color: /* glsl */ `
    uniform float uFoco;
    varying vec3 vSitio;
    void main() {
      vec3 d = normalize(vSitio - cameraPosition);
      float lejos = max(length(cross(cameraPosition, d)) - 1.0, 0.0);
      float luz = exp(-lejos / mix(0.024, 0.011, uFoco)) * mix(0.62, 0.42, uFoco) + exp(-lejos / mix(0.085, 0.05, uFoco)) * mix(0.15, 0.10, uFoco);
      // se apaga antes de la orilla de la esfera donde se dibuja, para que no se vea dónde termina
      gl_FragColor = vec4(vec3(0.14, 0.36, 0.80) * luz * (1.0 - smoothstep(0.12, 0.37, lejos)), 1.0);
      #include <colorspace_fragment>
    }
  `,
};

/** La orilla del recuadro que se levanta como una cortina de luz. Se dibuja dando la vuelta. */
export const CORTINA = {
  vertice: /* glsl */ `
    attribute float aAlto;
    attribute float aLargo;
    attribute float aSube;
    uniform float uVertical;
    uniform float uAltura;
    varying float vLargo;
    varying float vSube;
    void main() {
      vLargo = aLargo;
      vSube = aSube;
      gl_Position = projectionMatrix * viewMatrix * vec4(position * (1.0 + aAlto * uVertical + aSube * uAltura), 1.0);
    }
  `,
  color: /* glsl */ `
    uniform float uTrazo;
    uniform vec3 uColor;
    varying float vLargo;
    varying float vSube;
    void main() {
      if (vLargo > uTrazo) discard;
      float punta = exp(-(uTrazo - vLargo) * 26.0) * step(uTrazo, 0.999);
      float luz = pow(1.0 - vSube, 2.2) * (0.30 + 0.9 * punta);
      gl_FragColor = vec4(uColor * luz, 1.0);
      #include <colorspace_fragment>
    }
  `,
};

const CAIDA = /* glsl */ `
  attribute float aAlto;
  attribute float aSube;             // a qué altura de su torre queda, en radios de la Tierra
  attribute float aSale;             // en qué segundo empieza a caer
  uniform float uVertical;
  uniform float uDesde;              // desde qué altura cae
  uniform float uReloj;
  uniform float uTarda;
  /** 0 mientras no sale, 1 cuando ya llegó. */
  float baja(float t) { float k = clamp((t - aSale) / uTarda, 0.0, 1.0); return k * k; }
  vec3 lugar(float k) { return position * (1.0 + aAlto * uVertical + aSube + 0.0004 + uDesde * (1.0 - k)); }
`;

/** Cada luz es un grupo de personas. Cae, llega con un destello y se queda en su torre. */
export const LUZ = {
  vertice: /* glsl */ `
    ${CAIDA}
    attribute float aAzar;
    uniform float uLado;
    uniform float uPx;
    uniform float uBrillo;
    uniform float uTiempo;
    uniform float uTorre;            // lo que mide la torre más alta
    varying float vLuz;
    varying float vCalor;
    varying float vHalo;
    void main() {
      float k = baja(uReloj);
      vec3 p = lugar(k);
      vec4 v = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * v;
      float llego = uReloj - aSale - uTarda;
      float destello = step(0.0, llego) * exp(-llego * 4.0);
      float mira = dot(position, normalize(cameraPosition - p));
      // cuanto más arriba de la torre, más clara
      vCalor = clamp(destello + 0.22 * aAzar + 0.75 * smoothstep(0.0, 1.0, aSube / uTorre), 0.0, 1.0);
      vLuz = uBrillo * step(aSale, uReloj) * (0.86 + 0.14 * sin(uTiempo * (0.6 + aAzar) + aAzar * 40.0)) * smoothstep(-0.02, 0.12, mira);
      vHalo = 0.24 + 0.9 * destello + 0.3 * (1.0 - step(0.0, llego));
      float pixeles = uLado * (1.0 + 0.8 * destello) * uPx / -v.z;
      vLuz *= clamp(pixeles / 2.5, 0.3, 1.0);
      gl_PointSize = clamp(pixeles, 2.5, 60.0);
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    varying float vLuz;
    varying float vCalor;
    varying float vHalo;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      if (r > 1.0 || vLuz < 0.004) discard;
      // el centro tapa lo que tiene detrás; el halo solo le suma luz
      float centro = (1.0 - smoothstep(0.40, 0.62, r)) * vLuz;
      vec3 c = mix(uColor, vec3(1.0, 0.86, 0.60), vCalor) * mix(1.25, 0.62, smoothstep(0.0, 0.5, r));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * centro + vec3(1.0, 0.62, 0.26) * pow(1.0 - r, 2.0) * vHalo * vLuz, centro);
    }
  `,
};

/** La estela de cada luz mientras cae. */
export const ESTELA = {
  vertice: /* glsl */ `
    ${CAIDA}
    attribute float aCola;
    uniform float uBrillo;
    varying float vLuz;
    void main() {
      float k = baja(uReloj - aCola * 0.11);
      gl_Position = projectionMatrix * viewMatrix * vec4(lugar(k), 1.0);
      vLuz = uBrillo * (1.0 - aCola) * step(aSale, uReloj) * step(uReloj, aSale + uTarda + 0.11) * 0.55;
    }
  `,
  color: /* glsl */ `
    uniform vec3 uColor;
    varying float vLuz;
    void main() {
      gl_FragColor = vec4(uColor * vLuz, 1.0);
      #include <colorspace_fragment>
    }
  `,
};
