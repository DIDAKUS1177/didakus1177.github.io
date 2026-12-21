// El recaudo en 3D del Portal Tributario: en la plaza de un pueblo, cada casa paga
// su predial por PSE, la plata vuela hasta la Alcaldía y de allá vuelve el paz y
// salvo. La tienda hace lo mismo con Industria y Comercio. Montos ilustrativos.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';

export type ParteRecaudo = 'alcaldia' | 'predio' | 'comercio' | 'pse' | 'paz';
export type PasoRecaudo = 'paga' | 'llega' | 'paz';
export type Pagador = 'casa' | 'tienda';
export type Recaudo3D = Escena3D;

type Opciones = Montaje<ParteRecaudo> & {
  alPaso: (paso: PasoRecaudo, quien: Pagador) => void;
  alPago: (recaudado: number, pagos: number) => void;
};

// Tiempos de cada pago (segundos dentro del ciclo)
const CICLO = 3.4;
const T_SALE = 0.4;            // la plata sale de la puerta
const T_VUELO = 1.0;           // lo que tarda cada pieza en llegar
const ESCALON = 0.08;          // entre una pieza y la siguiente
const N_PIEZAS = 6;
const T_LLEGA = T_SALE + T_VUELO;
const T_COBRO = T_SALE + (N_PIEZAS - 1) * ESCALON + T_VUELO;   // llega la última
const T_PAPEL = T_COBRO + 0.12;
const T_PAPEL_VUELO = 1.0;
const T_CHULO = T_PAPEL + T_PAPEL_VUELO;

const ZF = -1.75;              // fachada de la Alcaldía
const BLANCO = 0xf3eee3;

const suave = (t: number) => t * t * (3 - 2 * t);
const rebote = (t: number) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const azar = (n: number) => {
  const x = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Monto ilustrativo de cada pago, en pesos */
const monto = (n: number, quien: Pagador) => {
  const [min, max] = quien === 'casa' ? [86, 640] : [240, 1480];
  return Math.round(min + azar(n) * (max - min)) * 1000;
};

/** Punto de una curva de Bézier cuadrática */
const bezier = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number, salida: THREE.Vector3) => {
  const u = 1 - t;
  return salida.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(b, 2 * u * t).addScaledVector(c, t * t);
};

export function crearRecaudo({ alPaso, alPago, ...montaje }: Opciones): Recaudo3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const { escena, camara, guardar, std, poner, foco, resplandor, suelo } = taller;
  escena.environmentIntensity = 0.32;

  // Lienzo para pintar texturas a mano
  const textura = (ancho: number, alto: number, pintar: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = ancho;
    c.height = alto;
    const g = c.getContext('2d');
    if (g) pintar(g);
    const t = guardar(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const escalarUV = (geo: THREE.BufferGeometry, su: number, sv: number) => {
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    return geo;
  };

  // --- Materiales -------------------------------------------------------------------------------
  const blanco = std(BLANCO, { roughness: 0.85, metalness: 0.02 });
  const blancoDoble = std(BLANCO, { roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
  const sombra = std(0xc9c1b1, { roughness: 0.9, metalness: 0.02 });
  const madera = std(0x4a2f1b, { roughness: 0.7, metalness: 0.05 });
  const vidrio = std(0x3a2a14, { roughness: 0.4, metalness: 0.1, emissive: 0xffbe5c, emissiveIntensity: 0.85 });
  const piedra = std(0x8b867d, { roughness: 0.95, metalness: 0.02 });
  const texTeja = textura(128, 128, (g) => {
    g.fillStyle = '#a5452a';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 8; i++) {                        // canales de teja, de la cumbrera al alero
      const gr = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0);
      gr.addColorStop(0, '#6e2a17');
      gr.addColorStop(0.5, '#c8673f');
      gr.addColorStop(1, '#6e2a17');
      g.fillStyle = gr;
      g.fillRect(i * 16, 0, 16, 128);
    }
    g.fillStyle = 'rgba(50,16,8,0.5)';
    for (let j = 0; j < 4; j++) g.fillRect(0, j * 32 + 29, 128, 3);   // hiladas
  });
  texTeja.wrapS = texTeja.wrapT = THREE.RepeatWrapping;
  const teja = std(0xffffff, { map: texTeja, roughness: 0.8, metalness: 0.02 });

  // Tejado a dos aguas: la cumbrera va a lo ancho y el alero vuela un poco
  const tejado = (padre: THREE.Object3D, ancho: number, fondo: number, alto: number, y: number) => {
    const vuelo = 0.16;
    const medio = fondo / 2 + vuelo;
    const largo = Math.hypot(medio, alto);
    const inclina = Math.atan2(alto, medio);
    [1, -1].forEach((s) => {
      const geo = escalarUV(new THREE.BoxGeometry(ancho + vuelo * 2, 0.05, largo), (ancho + vuelo * 2) / 0.8, largo / 0.8);
      const m = poner(geo, teja, padre, v3(0, y + alto / 2, (s * medio) / 2));
      m.rotation.x = s * inclina;
    });
    // los hastiales, blancos, debajo del tejado
    const borde = alto * (vuelo / medio);
    const hastial = new THREE.Shape([
      new THREE.Vector2(-fondo / 2, 0), new THREE.Vector2(fondo / 2, 0), new THREE.Vector2(fondo / 2, borde),
      new THREE.Vector2(0, alto), new THREE.Vector2(-fondo / 2, borde),
    ]);
    [1, -1].forEach((s) => {
      const m = poner(new THREE.ShapeGeometry(hastial), blancoDoble, padre, v3((s * ancho) / 2, y, 0));
      m.rotation.y = Math.PI / 2;
    });
  };

  // --- Plaza ------------------------------------------------------------------------------------
  suelo(15, 0);
  const texPlaza = textura(256, 256, (g) => {
    g.fillStyle = '#6f6a62';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const l = 92 + Math.floor(azar(x * 13 + y * 7) * 26);
        g.fillStyle = `rgb(${l + 18},${l + 12},${l})`;
        g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28);
      }
    }
  });
  texPlaza.wrapS = texPlaza.wrapT = THREE.RepeatWrapping;
  texPlaza.repeat.set(3, 1.6);
  const plaza = poner(new THREE.PlaneGeometry(6.4, 3.4), std(0xffffff, { map: texPlaza, roughness: 0.95, metalness: 0.02 }), escena, v3(0, 0.004, -0.05));
  plaza.rotation.x = -Math.PI / 2;

  // --- La Alcaldía -------------------------------------------------------------------------------
  const al = new THREE.Group();
  al.position.set(0, 0, ZF - 0.85);
  escena.add(al);
  poner(new THREE.BoxGeometry(6.0, 0.1, 2.15), piedra, al, v3(0, 0.05, 0.15));                 // plataforma
  poner(new THREE.BoxGeometry(5.6, 1.2, 1.7), blanco, al, v3(0, 1.8, 0));                       // segundo piso
  poner(new THREE.BoxGeometry(5.6, 1.2, 1.25), sombra, al, v3(0, 0.6, -0.225));                 // primer piso, detrás de los arcos
  [-1, 1].forEach((s) => poner(new THREE.BoxGeometry(0.16, 1.2, 0.45), blanco, al, v3(s * 2.72, 0.6, 0.625)));
  // arcos del portal
  const arcada = new THREE.Shape();
  arcada.moveTo(-2.8, -0.02).lineTo(2.8, -0.02).lineTo(2.8, 1.2).lineTo(-2.8, 1.2).lineTo(-2.8, -0.02);
  [-2.2, -1.1, 0, 1.1, 2.2].forEach((cx) => {
    const hueco = new THREE.Path();
    hueco.moveTo(cx - 0.33, 0).lineTo(cx - 0.33, 0.6).absarc(cx, 0.6, 0.33, Math.PI, 0, true).lineTo(cx + 0.33, 0).lineTo(cx - 0.33, 0);
    arcada.holes.push(hueco);
  });
  poner(new THREE.ExtrudeGeometry(arcada, { depth: 0.16, bevelEnabled: false, curveSegments: 16 }), blanco, al, v3(0, 0, 0.85 - 0.16));
  // cornisa entre pisos
  poner(new THREE.BoxGeometry(5.7, 0.07, 0.08), blanco, al, v3(0, 1.22, 0.87));
  // puertas al fondo del portal
  poner(new THREE.BoxGeometry(0.62, 0.92, 0.05), madera, al, v3(0, 0.46, 0.4));
  [-2.2, -1.1, 1.1, 2.2].forEach((x) => poner(new THREE.BoxGeometry(0.36, 0.5, 0.04), vidrio, al, v3(x, 0.62, 0.4)));
  // balcones del segundo piso; el del centro entrega el paz y salvo
  [-2.2, -1.1, 0, 1.1, 2.2].forEach((x) => {
    const ancho = x === 0 ? 0.56 : 0.42;
    poner(new THREE.BoxGeometry(ancho, 0.62, 0.04), vidrio, al, v3(x, 1.76, 0.86));
    poner(new THREE.BoxGeometry(ancho + 0.24, 0.05, 0.26), madera, al, v3(x, 1.43, 0.98));
    poner(new THREE.BoxGeometry(ancho + 0.24, 0.035, 0.03), madera, al, v3(x, 1.7, 1.1));
    const barrotes = Math.round((ancho + 0.24) / 0.1);
    for (let i = 0; i <= barrotes; i++) {
      poner(new THREE.BoxGeometry(0.022, 0.26, 0.022), madera, al, v3(x - (ancho + 0.24) / 2 + (i * (ancho + 0.24)) / barrotes, 1.57, 1.1));
    }
  });
  // letrero
  const texLetrero = textura(1024, 80, (g) => {
    g.fillStyle = '#3b2a1a';
    g.font = 'bold 50px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('A L C A L D Í A   M U N I C I P A L', 512, 42);
  });
  poner(new THREE.PlaneGeometry(3.5, 0.27), guardar(new THREE.MeshStandardMaterial({ map: texLetrero, transparent: true, roughness: 0.8 })), al, v3(0, 2.23, 0.852));
  tejado(al, 5.6, 1.7, 0.6, 2.4);
  // torre del reloj con la bandera
  poner(new THREE.BoxGeometry(1.0, 1.35, 1.0), blanco, al, v3(0, 3.075, 0));
  poner(new THREE.BoxGeometry(1.12, 0.08, 1.12), blanco, al, v3(0, 3.79, 0));
  const piramide = new THREE.ConeGeometry(0.8, 0.6, 4);
  piramide.rotateY(Math.PI / 4);
  poner(piramide, std(0xa5452a, { roughness: 0.75, metalness: 0.02, flatShading: true }), al, v3(0, 4.13, 0));
  const texReloj = textura(256, 256, (g) => {
    g.fillStyle = '#f8f4ea';
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = '#3b2a1a';
    g.stroke();
    g.fillStyle = '#3b2a1a';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.arc(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96, i % 3 === 0 ? 9 : 5, 0, Math.PI * 2);
      g.fill();
    }
  });
  const reloj = new THREE.Group();
  reloj.position.set(0, 3.3, 0.505);
  al.add(reloj);
  poner(new THREE.CircleGeometry(0.3, 40), std(0xffffff, { map: texReloj, roughness: 0.6, metalness: 0.05, emissive: 0xfff1c8, emissiveIntensity: 0.35, emissiveMap: texReloj }), reloj);
  const aguja = (largo: number, grueso: number) => {
    const pivote = new THREE.Group();
    pivote.position.z = 0.012;
    reloj.add(pivote);
    poner(new THREE.BoxGeometry(grueso, largo, 0.01), madera, pivote, v3(0, largo / 2 - 0.03, 0));
    return pivote;
  };
  const horario = aguja(0.15, 0.035);
  const minutero = aguja(0.23, 0.022);
  // asta y bandera de Colombia
  poner(new THREE.CylinderGeometry(0.018, 0.022, 0.75, 8), std(0xd6d3cc, { metalness: 0.7, roughness: 0.35 }), al, v3(0, 4.7, 0));
  const texBandera = textura(96, 64, (g) => {
    g.fillStyle = '#fcd116';
    g.fillRect(0, 0, 96, 32);
    g.fillStyle = '#003893';
    g.fillRect(0, 32, 96, 16);
    g.fillStyle = '#ce1126';
    g.fillRect(0, 48, 96, 16);
  });
  const ANCHO_BANDERA = 0.66;
  const telaGeo = new THREE.PlaneGeometry(ANCHO_BANDERA, 0.44, 18, 1);
  telaGeo.translate(ANCHO_BANDERA / 2, 0, 0);
  const tela = poner(telaGeo, std(0xffffff, { map: texBandera, roughness: 0.75, metalness: 0, side: THREE.DoubleSide }), al, v3(0.02, 4.84, 0));
  const telaBase = Float32Array.from(telaGeo.getAttribute('position').array);
  const luzPortal = foco(0xffc24a, 0, 5, v3(0, 0.9, 1.4), al);
  const luzBalcon = foco(0xfff1c8, 0, 4, v3(0, 1.9, 1.5), al);

  // --- Casas y tienda ---------------------------------------------------------------------------
  type Casa = { grupo: THREE.Group; puerta: THREE.MeshStandardMaterial; techo: number; xPuerta: number; frente: number; quien: Pagador };
  const casa = (x: number, z: number, giro: number, ancho: number, alto: number, tono: number, quien: Pagador = 'casa'): Casa => {
    const fondo = 1.2;
    const grupo = new THREE.Group();
    grupo.position.set(x, 0, z);
    grupo.rotation.y = giro;
    escena.add(grupo);
    poner(new THREE.BoxGeometry(ancho, alto, fondo), blanco, grupo, v3(0, alto / 2, 0));
    const color = std(tono, { roughness: 0.7, metalness: 0.05 });
    poner(new THREE.BoxGeometry(ancho + 0.02, 0.3, fondo + 0.02), color, grupo, v3(0, 0.15, 0));      // zócalo
    const frente = fondo / 2 + 0.012;
    const puerta = std(tono, { roughness: 0.55, metalness: 0.05, emissive: 0xffc24a, emissiveIntensity: 0 });
    const xPuerta = -ancho * 0.22;
    poner(new THREE.BoxGeometry(0.5, 0.86, 0.04), blanco, grupo, v3(xPuerta, 0.43, frente - 0.006));  // marco
    poner(new THREE.BoxGeometry(0.4, 0.8, 0.05), puerta, grupo, v3(xPuerta, 0.4, frente));
    const xVentana = ancho * 0.22;
    if (quien === 'tienda') {
      poner(new THREE.BoxGeometry(0.66, 0.5, 0.04), vidrio, grupo, v3(xVentana, 0.6, frente));
      // toldo de rayas y letrero
      const texToldo = textura(128, 16, (g) => {
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#f8f4ea' : '#c2342c';
          g.fillRect(i * 16, 0, 16, 16);
        }
      });
      const toldo = poner(new THREE.BoxGeometry(ancho * 0.92, 0.03, 0.46), std(0xffffff, { map: texToldo, roughness: 0.8, metalness: 0 }), grupo, v3(0, 1.08, frente + 0.2));
      toldo.rotation.x = 0.42;
      const texTienda = textura(256, 64, (g) => {
        g.fillStyle = '#1e3a5f';
        g.fillRect(0, 0, 256, 64);
        g.fillStyle = '#fcd34d';
        g.font = 'bold 40px Inter, Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('TIENDA', 128, 34);
      });
      poner(new THREE.PlaneGeometry(0.86, 0.22), std(0xffffff, { map: texTienda, roughness: 0.6, metalness: 0.05, emissive: 0xffffff, emissiveMap: texTienda, emissiveIntensity: 0.35 }), grupo, v3(0, alto - 0.2, frente + 0.004));
    } else {
      poner(new THREE.BoxGeometry(0.4, 0.42, 0.04), vidrio, grupo, v3(xVentana, 0.72, frente));
      [-1, 1].forEach((s) => poner(new THREE.BoxGeometry(0.15, 0.46, 0.03), color, grupo, v3(xVentana + s * 0.28, 0.72, frente + 0.012)));
    }
    tejado(grupo, ancho, fondo, 0.5, alto);
    return { grupo, puerta, techo: alto + 0.5, xPuerta, frente, quien };
  };
  const casas = [
    casa(-3.35, 1.45, 0.3, 1.6, 1.2, 0x2f5d9b),
    casa(3.35, 1.45, -0.3, 1.8, 1.5, 0xa63a32, 'tienda'),
    casa(-5.15, -0.75, 0.6, 1.7, 1.25, 0x2f7d4f),
    casa(5.15, -0.75, -0.6, 1.7, 1.25, 0xc28a2c),
  ];

  // --- Faroles y árboles -------------------------------------------------------------------------
  const hierro = std(0x22252c, { metalness: 0.6, roughness: 0.45 });
  const farol = std(0x3a2a14, { emissive: 0xffc46b, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.1 });
  [-1, 1].forEach((s) => {
    poner(new THREE.CylinderGeometry(0.035, 0.055, 1.55, 10), hierro, escena, v3(s * 1.95, 0.775, 0.95));
    poner(new THREE.BoxGeometry(0.17, 0.24, 0.17), farol, escena, v3(s * 1.95, 1.66, 0.95));
    poner(new THREE.ConeGeometry(0.15, 0.12, 4).rotateY(Math.PI / 4), hierro, escena, v3(s * 1.95, 1.84, 0.95));
    foco(0xffb45a, 4, 4.5, v3(s * 1.95, 1.62, 0.95));
    resplandor(v3(s * 1.95, 1.66, 0.95), 0.9, 0xffb45a, 0.55);
  });
  const hojas = std(0x2c5a34, { roughness: 0.85, metalness: 0, flatShading: true });
  const tronco = std(0x4b3423, { roughness: 0.9, metalness: 0 });
  [[-3.75, -1.55], [3.75, -1.55]].forEach(([x, z]) => {
    poner(new THREE.CylinderGeometry(0.06, 0.09, 0.8, 8), tronco, escena, v3(x, 0.4, z));
    [[0, 1.05, 0, 0.48], [0.22, 0.9, 0.1, 0.34], [-0.2, 0.95, -0.08, 0.36]].forEach(([dx, y, dz, r]) => {
      poner(new THREE.IcosahedronGeometry(r, 1), hojas, escena, v3(x + dx, y, z + dz));
    });
  });

  // --- La plata y el paz y salvo -------------------------------------------------------------------
  const texMoneda = textura(128, 128, (g) => {
    const r = g.createRadialGradient(64, 56, 8, 64, 64, 64);
    r.addColorStop(0, '#ffe58a');
    r.addColorStop(1, '#c8901c');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    g.lineWidth = 7;
    g.strokeStyle = '#9a6a10';
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#8a5d0c';
    g.font = 'bold 72px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('$', 64, 68);
  });
  const oro = std(0xf2c14e, { metalness: 0.9, roughness: 0.28, emissive: 0x6b4a00, emissiveIntensity: 0.45 });
  const cara = std(0xffffff, { map: texMoneda, metalness: 0.75, roughness: 0.32, emissive: 0x5a3d00, emissiveIntensity: 0.35 });
  const monedaGeo = guardar(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 28));
  monedaGeo.rotateX(Math.PI / 2);
  const texBillete = textura(128, 64, (g) => {
    g.fillStyle = '#3f8f5a';
    g.fillRect(0, 0, 128, 64);
    g.strokeStyle = '#c9ecd3';
    g.lineWidth = 4;
    g.strokeRect(5, 5, 118, 54);
    g.fillStyle = '#e8f7ec';
    g.beginPath();
    g.arc(64, 32, 17, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2b6b40';
    g.font = 'bold 28px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('$', 64, 34);
  });
  const billeteMat = std(0xffffff, { map: texBillete, roughness: 0.7, metalness: 0, side: THREE.DoubleSide, emissive: 0x16351f, emissiveIntensity: 0.4 });
  const piezas = Array.from({ length: N_PIEZAS }, (_, j) => {
    const billete = j === 1 || j === 4;
    const malla = billete
      ? new THREE.Mesh(guardar(new THREE.PlaneGeometry(0.48, 0.24)), billeteMat)
      : new THREE.Mesh(monedaGeo, [oro, cara, cara]);
    malla.visible = false;
    escena.add(malla);
    const brillo = resplandor(v3(), 0.75, billete ? 0x9ae6b4 : 0xffc94a, 0);
    return { malla, brillo, billete, desvio: v3((azar(j + 3) - 0.5) * 0.3, (azar(j + 9) - 0.5) * 0.2, (azar(j + 5) - 0.5) * 0.3) };
  });
  const texPapel = textura(128, 168, (g) => {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, 128, 168);
    g.fillStyle = '#1e3a5f';
    g.fillRect(0, 0, 128, 30);
    g.fillStyle = '#ffffff';
    g.font = 'bold 15px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PAZ Y SALVO', 64, 16);
    g.fillStyle = '#b8bcc6';
    [46, 58, 70, 82].forEach((y, i) => g.fillRect(14, y, i === 3 ? 60 : 100, 5));
    g.fillStyle = '#1f2937';
    for (let x = 14; x < 92; x += 3) g.fillRect(x, 130, azar(x) > 0.5 ? 2 : 1, 26);   // código de barras
    g.strokeStyle = '#16a34a';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(100, 104, 17, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(91, 104);
    g.lineTo(98, 111);
    g.lineTo(110, 96);
    g.stroke();
  });
  const papel = poner(new THREE.PlaneGeometry(0.6, 0.79), std(0xffffff, { map: texPapel, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: texPapel, emissiveIntensity: 0.25 }));
  papel.visible = false;
  const texChulo = textura(128, 128, (g) => {
    g.fillStyle = '#16a34a';
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(36, 66);
    g.lineTo(56, 86);
    g.lineTo(92, 44);
    g.stroke();
  });
  // todo lo de arriba ya está quieto: se calculan sus posiciones en el mundo una vez
  escena.updateMatrixWorld(true);
  const chulos = casas.map((c) => {
    const s = new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: texChulo, transparent: true, depthWrite: false })));
    s.position.copy(c.grupo.localToWorld(v3(0, c.techo + 0.42, 0)));
    s.scale.setScalar(0.0001);
    escena.add(s);
    return { s, y: s.position.y, desde: -1, hasta: -1 };
  });

  // --- Animación ---------------------------------------------------------------------------------
  let tiempo = 0;            // reloj de la escena
  // reloj de los pagos; si la página abre en pausa, la plata queda a medio camino
  let t = montaje.pausado() ? T_SALE + T_VUELO * 0.6 : 0;
  let n = -1;                // número del pago en curso
  let recaudado = 0;
  let pagos = 0;
  const origen = v3(), control = v3(), destino = v3(), aux = v3();
  const portal = al.localToWorld(v3(0, 0.6, 0.9));
  const balcon = al.localToWorld(v3(0, 1.72, 1.15));
  const pagador = () => casas[((n % casas.length) + casas.length) % casas.length];
  const puertaDe = (c: Casa, salida: THREE.Vector3) => c.grupo.localToWorld(salida.set(c.xPuerta, 0.5, c.frente + 0.12));
  let alPse = false;
  let alPapel = false;

  const avanzar = (dt: number) => {
    tiempo += dt;
    t += dt;
    const nuevo = Math.floor(t / CICLO);
    const antes = t - dt - nuevo * CICLO;         // dónde iba el ciclo en el cuadro anterior
    const fase = t - nuevo * CICLO;
    const cruza = (umbral: number) => dt > 0 && antes < umbral && fase >= umbral;
    if (nuevo !== n) {
      n = nuevo;
      if (n > 0 && n % casas.length === 0) chulos.forEach((c) => { if (c.desde >= 0) c.hasta = tiempo; });
      alPaso('paga', pagador().quien);
    }
    const c = pagador();
    if (cruza(T_LLEGA)) alPaso('llega', c.quien);
    if (cruza(T_COBRO)) {
      recaudado += monto(n, c.quien);
      pagos += 1;
      alPago(recaudado, pagos);
    }
    if (cruza(T_PAPEL)) alPaso('paz', c.quien);
    if (cruza(T_CHULO)) Object.assign(chulos[casas.indexOf(c)], { desde: tiempo, hasta: -1 });

    // la puerta de la casa que paga se enciende
    casas.forEach((k) => {
      const meta = k === c && fase < T_SALE + 0.7 ? 0.55 + 0.35 * Math.sin(tiempo * 9) : 0;
      k.puerta.emissiveIntensity += (meta - k.puerta.emissiveIntensity) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0));
    });

    // la plata vuela de la puerta a la Alcaldía
    puertaDe(c, origen);
    alPse = false;
    piezas.forEach((p, j) => {
      const u = (fase - T_SALE - j * ESCALON) / T_VUELO;
      const vuela = u > 0 && u < 1;
      p.malla.visible = vuela;
      p.brillo.visible = vuela;
      if (!vuela) return;
      if (j === 0) alPse = true;
      destino.copy(portal).add(p.desvio);
      // un arco alto, para que la plata cruce contra el cielo y no contra la fachada blanca
      control.addVectors(origen, destino).multiplyScalar(0.5).add(aux.set(0, 4.0 + j * 0.1, 0));
      bezier(origen, control, destino, suave(u), p.malla.position);
      const k = Math.min(1, u / 0.12, (1 - u) / 0.12);
      p.malla.scale.setScalar(Math.max(0.001, k));
      if (p.billete) p.malla.rotation.set(Math.sin(tiempo * 7 + j) * 0.6, tiempo * 2.5 + j, Math.cos(tiempo * 6 + j) * 0.4);
      else p.malla.rotation.set(0.25, tiempo * 9 + j, 0);
      p.brillo.position.copy(p.malla.position);
      p.brillo.material.opacity = 0.5 * k;
    });
    const recibe = Math.max(0, 1 - Math.abs(fase - (T_LLEGA + T_COBRO) / 2) / 0.6);
    luzPortal.intensity = 7 * recibe;

    // y vuelve el paz y salvo del balcón a la casa
    const v = (fase - T_PAPEL) / T_PAPEL_VUELO;
    alPapel = v > 0 && v < 1;
    papel.visible = alPapel;
    luzBalcon.intensity = 4 * Math.max(0, 1 - Math.abs(v) / 0.35);
    if (alPapel) {
      destino.copy(origen).add(aux.set(0, 0.45, 0));
      control.addVectors(balcon, destino).multiplyScalar(0.5).add(aux.set(0, 2.6, 0));
      bezier(balcon, control, destino, suave(v), papel.position);
      papel.lookAt(camara.position);
      papel.rotateZ(Math.sin(tiempo * 6) * 0.22);
      papel.scale.setScalar(Math.max(0.001, Math.min(1, v / 0.12, (1 - v) / 0.1)));
    }

    // los chulos verdes sobre las casas que ya pagaron
    chulos.forEach((ch) => {
      if (ch.desde < 0) { ch.s.scale.setScalar(0.0001); return; }
      const sube = THREE.MathUtils.clamp((tiempo - ch.desde) / 0.4, 0, 1);
      const baja = ch.hasta >= 0 ? THREE.MathUtils.clamp(1 - (tiempo - ch.hasta) / 0.45, 0, 1) : 1;
      ch.s.scale.setScalar(Math.max(0.0001, 0.5 * rebote(sube) * suave(baja)));
      ch.s.position.y = ch.y + Math.sin(tiempo * 2.4 + ch.desde) * 0.04;
      if (baja <= 0) { ch.desde = -1; ch.hasta = -1; }
    });

    // reloj y bandera
    minutero.rotation.z = -tiempo * 0.35;
    horario.rotation.z = -tiempo * 0.35 / 12 - 1.2;
    const pos = telaGeo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = telaBase[i * 3];
      const y = telaBase[i * 3 + 1];
      pos.setXYZ(i, x, y - x * x * 0.08, Math.sin(x * 8 - tiempo * 5) * 0.06 * (x / ANCHO_BANDERA));
    }
    pos.needsUpdate = true;
    telaGeo.computeVertexNormals();
    tela.rotation.y = Math.sin(tiempo * 0.6) * 0.2;
  };

  const rotulos: Rotulo<ParteRecaudo>[] = [
    { parte: 'alcaldia', punto: () => al.localToWorld(v3(0.5, 3.95, 0)), dx: 46, dy: -18 },
    { parte: 'predio', punto: () => casas[0].grupo.localToWorld(v3(0, casas[0].techo, 0)), dx: -40, dy: -30 },
    { parte: 'comercio', punto: () => casas[1].grupo.localToWorld(v3(0, casas[1].techo, 0)), dx: 40, dy: -30 },
    { parte: 'pse', punto: () => piezas[0].malla.position, dx: 40, dy: -22, opacidad: () => (alPse ? 1 : 0) },
    {
      parte: 'paz',
      punto: () => papel.position,
      get dx() { return pagador().grupo.position.x > 0 ? -44 : 44; },
      dy: -24,
      opacidad: () => (alPapel ? 1 : 0),
    },
  ];

  const bucle = rodar(taller, montaje, {
    nombre: 'recaudo',
    // las casas del frente quedan cerca de la cámara y bajan en la imagen
    encuadre: {
      objetivo: v3(0, 2.0, -0.2),
      medioAlto: 3.75,
      // en celular las puntas de las casas de los lados pueden quedar un poco afuera
      medioAncho: (aspecto) => (aspecto < 1.1 ? 5.5 : 6.6),
      azimut: 0,
      elevacion: 0.36,
      vaiven: 0.13,
      limite: 0.75,
    },
    rotulos,
    avanzar,
    estado: () => ({
      n, fase: t - Math.max(0, n) * CICLO, quien: pagador().quien, recaudado, pagos,
      enVuelo: piezas.filter((p) => p.malla.visible).length, papel: alPapel,
      chulos: chulos.map((c) => c.desde >= 0),
    }),
  });

  // el contador puede traer lo de la vez anterior: arranca de cero
  alPago(recaudado, pagos);
  avanzar(0);
  return bucle;
}
