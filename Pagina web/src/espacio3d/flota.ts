// Dibuja en 3D todo lo que se le puede disparar: asteroides (sueltos y el
// gigante por pedazos), cometas, satélites y platillos. Es un lienzo WebGL a
// pantalla completa; la física y los disparos viven en Combate.ts, y aquí solo
// se coloca cada cosa y se animan los escombros.
import * as THREE from 'three';
import { compilados, crearRender, prepararEntorno } from './comun';
import { enFila, ratoLibre } from './fila';
import { fragmentosGigante, geometriaRoca, type Fragmento } from './rocas';
import type { Blanco, ParteModelo, TipoBlanco, Vista3D } from '../Combate';

type Objeto = {
  raiz: THREE.Group;              // posición y tamaño
  cuerpo: THREE.Group;            // orientación
  piezas: THREE.Object3D[];       // una por parte
  cola?: THREE.Mesh;
  anillo?: THREE.Group;
  brillo?: THREE.Sprite;
};
type Escombro = { obj: THREE.Object3D; vel: THREE.Vector3; eje: THREE.Vector3; giro: number; vida: number; escala: THREE.Vector3 };

const azar = (a: number, b: number) => a + Math.random() * (b - a);

function lienzoTextura(w: number, h: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  pintar(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const texturaBrillo = () => lienzoTextura(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

const texturaCola = () => lienzoTextura(256, 64, (g) => {
  const datos = g.createImageData(256, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 256; x++) {
      const largo = x / 255;                       // 0 = punta de la cola, 1 = cabeza
      const ancho = 0.2 + 0.8 * (1 - largo) ** 0.6; // la cola se abre hacia atrás
      const d = Math.abs(y - 31.5) / (31.5 * ancho);
      const a = Math.max(0, 1 - d * d) * largo ** 1.7;
      datos.data.set([255, 255, 255, Math.round(a * 255)], (y * 256 + x) * 4);
    }
  }
  g.putImageData(datos, 0, 0);
});

const texturaPanel = () => lienzoTextura(256, 128, (g) => {
  g.fillStyle = '#0d2a6b';
  g.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 4; y++) {
      const celda = g.createLinearGradient(x * 32, y * 32, x * 32 + 30, y * 32 + 30);
      celda.addColorStop(0, '#2e63c9');
      celda.addColorStop(1, '#123789');
      g.fillStyle = celda;
      g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    }
  }
});

/** Las formas que cuestan, hechas por ratos para no trabar la página. */
async function armarModelos() {
  const rocas: THREE.BufferGeometry[] = [];
  for (const n of [13, 110, 207]) {
    await ratoLibre();
    rocas.push(geometriaRoca(n));
  }
  await ratoLibre();
  const hielo = geometriaRoca(401, 'hielo', 4);
  const nucleo = geometriaRoca(77, 'roca', 3);
  const gigantes: Fragmento[][] = [];
  for (const n of [5, 29]) gigantes.push(await fragmentosGigante(n, ratoLibre));
  return { rocas, hielo, nucleo, gigantes };
}

/** Prepara la flota sin trabar la página. Da null sin WebGL o si se cerró antes de terminar. */
export async function crearFlota(lienzo: HTMLCanvasElement, vivo: () => boolean): Promise<Vista3D | null> {
  const modelos = await armarModelos();
  return enFila(() => 2, async () => (vivo() ? montar(lienzo, modelos, vivo) : null));
}

async function montar(
  lienzo: HTMLCanvasElement,
  { rocas, hielo, nucleo, gigantes }: Awaited<ReturnType<typeof armarModelos>>,
  vivo: () => boolean,
): Promise<Vista3D | null> {
  const render = crearRender({ canvas: lienzo, alpha: true, antialias: true });
  if (!render) return null;
  render.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));

  const escena = new THREE.Scene();
  const camara = new THREE.OrthographicCamera(-1, 1, 1, -1, -3000, 3000);
  camara.position.z = 1000;
  const sol = new THREE.DirectionalLight(0xfff1da, 2.6);
  sol.position.set(-0.6, 0.8, 1);
  const contra = new THREE.DirectionalLight(0x6fa8ff, 1.5);
  contra.position.set(0.9, -0.4, -0.35);
  escena.add(sol, contra, new THREE.HemisphereLight(0x9db4ff, 0x33241a, 1.0));
  const entorno = prepararEntorno(render);

  let ancho = 1;
  let alto = 1;
  const medir = () => {
    ancho = lienzo.clientWidth || window.innerWidth;
    alto = lienzo.clientHeight || window.innerHeight;
    render.setSize(ancho, alto, false);
    camara.left = -ancho / 2;
    camara.right = ancho / 2;
    camara.top = alto / 2;
    camara.bottom = -alto / 2;
    camara.updateProjectionMatrix();
  };
  window.addEventListener('resize', medir);
  medir();

  // --- Modelos ------------------------------------------------------------------
  const desechar: { dispose: () => void }[] = [entorno, hielo, nucleo, ...rocas, ...gigantes.flat().map((f) => f.geo)];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };
  const std = (p: THREE.MeshStandardMaterialParameters) => guardar(new THREE.MeshStandardMaterial(p));
  const cerrar = () => {
    window.removeEventListener('resize', medir);
    desechar.forEach((d) => d.dispose());
    render.dispose();
    // se puede apagar y volver a encender: hay que soltar el contexto
    render.forceContextLoss();
  };

  const matRoca = std({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
  const matPedazo = std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  const matHielo = std({ vertexColors: true, roughness: 0.3, metalness: 0.15, emissive: 0x123a66, emissiveIntensity: 0.8 });
  const matNucleo = std({ color: 0x3a0f05, emissive: 0xff6a12, emissiveIntensity: 1.7, roughness: 0.6 });

  const brillo = guardar(texturaBrillo());
  const sprite = (color: number, escala: number, opacidad = 0.9) => {
    const m = guardar(new THREE.SpriteMaterial({ map: brillo, color, transparent: true, opacity: opacidad, depthWrite: false }));
    const s = new THREE.Sprite(m);
    s.scale.setScalar(escala);
    return s;
  };


  const colaTex = guardar(texturaCola());
  const colaGeo = guardar(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0));
  const matCola = guardar(new THREE.MeshBasicMaterial({ map: colaTex, transparent: true, depthWrite: false }));

  // Satélite
  const oro = std({ color: 0xd9a94b, metalness: 0.85, roughness: 0.32 });
  const metal = std({ color: 0xb8c2d6, metalness: 0.8, roughness: 0.3 });
  const panelTex = guardar(texturaPanel());
  const panel = std({ map: panelTex, metalness: 0.45, roughness: 0.28, emissive: 0x0a1c4a, emissiveIntensity: 0.5 });
  const rojo = guardar(new THREE.MeshBasicMaterial({ color: 0xff5566 }));
  const geoCaja = guardar(new THREE.BoxGeometry(0.72, 0.6, 0.6));
  const geoPanel = guardar(new THREE.BoxGeometry(1.15, 0.52, 0.04));
  const geoVara = guardar(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8).rotateZ(Math.PI / 2));
  const geoPlato = guardar(new THREE.LatheGeometry(
    Array.from({ length: 10 }, (_, i) => new THREE.Vector2((i / 9) * 0.36, ((i / 9) ** 2) * 0.17)), 28,
  ));
  const geoAntena = guardar(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6));
  const geoBola = guardar(new THREE.SphereGeometry(0.055, 10, 8));
  const platoMat = std({ color: 0xe8edf7, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide });

  // Platillo
  const casco = std({ color: 0xa9b6cc, metalness: 0.9, roughness: 0.24 });
  const vidrio = std({ color: 0x8ae2ff, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.42, depthWrite: false });
  const piel = std({ color: 0x6ee787, roughness: 0.6 });
  const negro = guardar(new THREE.MeshBasicMaterial({ color: 0x0b1020 }));
  const lucesOvni = [0x5eead4, 0xfbbf24, 0xf472b6].map((c) => guardar(new THREE.MeshBasicMaterial({ color: c })));
  const geoDisco = guardar(new THREE.LatheGeometry(
    [[0, -0.26], [0.4, -0.24], [0.92, -0.12], [1.18, 0], [1.0, 0.07], [0.55, 0.18], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 40,
  ));
  const geoCupula = guardar(new THREE.SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2));
  const geoCabeza = guardar(new THREE.SphereGeometry(0.19, 16, 12));
  const geoOjo = guardar(new THREE.SphereGeometry(0.055, 10, 8));
  const geoFoco = guardar(new THREE.SphereGeometry(0.075, 10, 8));

  // --- Piezas de cada tipo ----------------------------------------------------
  const PARTES_SATELITE: ParteModelo[] = [
    { c: [0, 0, 0], r: 0.45, nucleo: true },
    { c: [-1.15, 0, 0], r: 0.52 },
    { c: [1.15, 0, 0], r: 0.52 },
    { c: [0, 0.62, 0], r: 0.32 },
  ];
  const partes = (tipo: TipoBlanco, variante: number): ParteModelo[] => {
    if (tipo === 'satelite') return PARTES_SATELITE;
    if (tipo === 'gigante') {
      return [
        ...gigantes[variante % 2].map((f): ParteModelo => ({ c: [f.centro.x, f.centro.y, f.centro.z], r: f.radio })),
        { c: [0, 0, 0], r: 0.36, nucleo: true },
      ];
    }
    return [{ c: [0, 0, 0], r: tipo === 'cometa' ? 1.15 : tipo === 'ovni' ? 1.1 : 0.95 }];
  };

  const malla = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    return m;
  };

  function construir(b: Pick<Blanco, 'tipo' | 'variante'>): Objeto {
    const raiz = new THREE.Group();
    const cuerpo = new THREE.Group();
    raiz.add(cuerpo);
    const o: Objeto = { raiz, cuerpo, piezas: [] };
    if (b.tipo === 'roca') {
      const m = malla(rocas[b.variante % 3], matRoca);
      cuerpo.add(m);
      o.piezas = [m];
    } else if (b.tipo === 'gigante') {
      o.piezas = gigantes[b.variante % 2].map((f) => malla(f.geo, matPedazo, f.centro.x, f.centro.y, f.centro.z));
      const centro = new THREE.Group();
      const bola = malla(nucleo, matNucleo);
      bola.scale.setScalar(0.38);
      const halo = sprite(0xff8a2a, 1.25, 0.75);
      centro.add(bola, halo);
      o.brillo = halo;
      o.piezas.push(centro);
      cuerpo.add(...o.piezas);
    } else if (b.tipo === 'cometa') {
      const m = malla(hielo, matHielo);
      cuerpo.add(m);
      o.piezas = [m];
      o.cola = malla(colaGeo, matCola.clone());
      guardar(o.cola.material as THREE.Material);
      o.cola.position.z = -2;
      o.cola.scale.set(13, 3.4, 1);
      o.brillo = sprite(0x9fdcff, 4.2, 0.7);
      o.brillo.position.z = -1.5;
      raiz.add(o.cola, o.brillo);
    } else if (b.tipo === 'satelite') {
      const centro = new THREE.Group();
      centro.add(malla(geoCaja, oro));
      const antena = malla(geoAntena, metal, 0.2, -0.5, 0);
      centro.add(antena, malla(geoBola, rojo, 0.2, -0.73, 0));
      const lados = [-1, 1].map((s) => {
        const g = new THREE.Group();
        g.position.set(s * 1.15, 0, 0);
        g.add(malla(geoPanel, panel), malla(geoVara, metal, -s * 0.66, 0, 0));
        return g;
      });
      const plato = new THREE.Group();
      plato.position.set(0, 0.55, 0.05);
      const disco = malla(geoPlato, platoMat);
      disco.rotation.x = 0.5;
      plato.add(disco, malla(geoBola, metal, 0, 0.14, 0.08));
      o.piezas = [centro, lados[0], lados[1], plato];
      cuerpo.add(...o.piezas);
    } else {
      const nave = new THREE.Group();
      nave.add(malla(geoDisco, casco), malla(geoCabeza, piel, 0, 0.3, 0));
      [-0.075, 0.075].forEach((x) => {
        const ojo = malla(geoOjo, negro, x, 0.33, 0.16);
        ojo.scale.set(1, 1.5, 1);
        nave.add(ojo);
      });
      nave.add(malla(geoCupula, vidrio, 0, 0.17, 0));
      const anillo = new THREE.Group();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        anillo.add(malla(geoFoco, lucesOvni[i % 3], Math.cos(a) * 1.06, -0.03, Math.sin(a) * 1.06));
      }
      nave.add(anillo);
      const resplandor = sprite(0x5eead4, 1.9, 0.55);
      resplandor.position.y = -0.45;
      resplandor.scale.set(2.1, 0.9, 1);
      nave.add(resplandor);
      o.anillo = anillo;
      o.piezas = [nave];
      cuerpo.add(nave);
    }
    escena.add(raiz);
    return o;
  }

  // --- Escombros ---------------------------------------------------------------
  const objetos = new Map<number, Objeto>();
  const escombros: Escombro[] = [];

  const lanzar = (obj: THREE.Object3D, vx: number, vy: number, desde: THREE.Vector3, fuerza = 1) => {
    const hacia = obj.position.clone().sub(desde);
    hacia.z *= 0.3;
    if (hacia.lengthSq() < 1) hacia.set(azar(-1, 1), azar(-1, 1), azar(0, 1));
    hacia.normalize();
    escombros.push({
      obj,
      vel: hacia.multiplyScalar(azar(80, 190) * fuerza).add(new THREE.Vector3(vx * 0.4, -vy * 0.4, 0)),
      eje: new THREE.Vector3().randomDirection(),
      giro: azar(2, 7),
      vida: azar(1.1, 1.9),
      escala: obj.scale.clone(),
    });
    escena.add(obj);
  };

  // Copia una pieza tal como está en pantalla y la suelta
  const soltarPieza = (o: Objeto, i: number, vx: number, vy: number, fuerza = 1) => {
    const pieza = o.piezas[i];
    if (!pieza || !pieza.visible) return;
    o.raiz.updateMatrixWorld(true);
    const copia = pieza.clone();
    pieza.matrixWorld.decompose(copia.position, copia.quaternion, copia.scale);
    lanzar(copia, vx, vy, o.raiz.position, fuerza);
  };

  const trocitos = (o: Objeto, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, r: number, vx: number, vy: number) => {
    for (let i = 0; i < n; i++) {
      const m = malla(geo, mat);
      const d = new THREE.Vector3().randomDirection().multiplyScalar(r * 0.5);
      m.position.copy(o.raiz.position).add(d);
      m.scale.setScalar(r * azar(0.14, 0.32));
      m.quaternion.setFromAxisAngle(new THREE.Vector3().randomDirection(), azar(0, 6));
      lanzar(m, vx, vy, o.raiz.position, 1.3);
    }
  };

  const objetoDe = (b: Blanco) => {
    let o = objetos.get(b.id);
    if (!o) {
      o = construir(b);
      objetos.set(b.id, o);
    }
    return o;
  };

  const colocar = (o: Objeto, b: Blanco, t: number) => {
    const temblor = b.sacudida > 0 ? Math.sin(t * 90) * b.sacudida * 12 : 0;
    o.raiz.position.set(b.x - ancho / 2 + temblor, alto / 2 - b.y, 0);
    o.raiz.scale.setScalar(b.r);
    o.cuerpo.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    o.piezas.forEach((p, i) => { p.visible = b.vivas[i]; });
  };

  const api: Vista3D = {
    partes,
    sincronizar: (blancos, t, dt) => {
      const oscuro = document.documentElement.classList.contains('dark');
      const vivos = new Set<number>();
      blancos.forEach((b) => {
        const o = objetoDe(b);
        vivos.add(b.id);
        colocar(o, b, t);
        if (o.cola) {
          o.cola.rotation.z = Math.atan2(-b.vy, b.vx);
          const m = o.cola.material as THREE.MeshBasicMaterial;
          m.color.set(oscuro ? 0x9fd8ff : 0x2f7ee6);
          m.blending = oscuro ? THREE.AdditiveBlending : THREE.NormalBlending;
          o.cola.scale.set(12 + Math.sin(t * 13 + b.id) * 1.2, 3.2, 1);
        }
        if (o.anillo) o.anillo.rotation.y = t * 3.2;
        if (b.tipo === 'gigante' && o.brillo) o.brillo.material.opacity = 0.6 + 0.25 * Math.sin(t * 5);
      });
      objetos.forEach((o, id) => {
        if (vivos.has(id)) return;
        escena.remove(o.raiz);
        objetos.delete(id);
      });
      for (let i = escombros.length - 1; i >= 0; i--) {
        const e = escombros[i];
        e.vida -= dt;
        if (e.vida <= 0) { escena.remove(e.obj); escombros.splice(i, 1); continue; }
        e.vel.multiplyScalar(Math.exp(-0.9 * dt));
        e.obj.position.addScaledVector(e.vel, dt);
        e.obj.rotateOnWorldAxis(e.eje, e.giro * dt);
        e.obj.scale.copy(e.escala).multiplyScalar(Math.min(1, e.vida / 0.6));
      }
      render.render(escena, camara);
    },
    romper: (b, parte, vx, vy) => {
      const o = objetoDe(b);
      colocar(o, b, 0);
      soltarPieza(o, parte, vx, vy);
      if (b.tipo === 'gigante') trocitos(o, rocas[1], matRoca, 3, b.r * 0.55, vx * 0.2, vy * 0.2);
    },
    estallar: (b) => {
      const o = objetoDe(b);
      colocar(o, b, 0);
      if (b.tipo === 'roca') trocitos(o, rocas[b.variante % 3], matRoca, 11, b.r, b.vx, b.vy);
      else if (b.tipo === 'cometa') trocitos(o, hielo, matHielo, 12, b.r * 1.3, b.vx * 0.5, b.vy * 0.5);
      else if (b.tipo === 'ovni') {
        o.raiz.updateMatrixWorld(true);
        o.piezas[0].children.forEach((hijo) => {
          if ((hijo as THREE.Sprite).isSprite) return;
          const copia = hijo.clone();
          hijo.matrixWorld.decompose(copia.position, copia.quaternion, copia.scale);
          lanzar(copia, b.vx, b.vy, o.raiz.position, 1.2);
        });
      } else {
        o.piezas.forEach((_, i) => soltarPieza(o, i, b.vx, b.vy, 1.4));
        if (b.tipo === 'gigante') trocitos(o, rocas[2], matRoca, 14, b.r * 0.7, b.vx, b.vy);
      }
      escena.remove(o.raiz);
      objetos.delete(b.id);
    },
    ocupado: () => escombros.length > 0,
    vaciar: () => {
      objetos.forEach((o) => escena.remove(o.raiz));
      objetos.clear();
      escombros.splice(0).forEach((e) => escena.remove(e.obj));
      render.clear();
    },
    destruir: () => {
      api.vaciar();
      cerrar();
    },
  };

  // Una muestra de cada cosa, para que todo quede compilado antes de que pase la primera
  const metales = [oro, metal, platoMat, casco, vidrio];
  metales.forEach((m) => { m.envMap = entorno.provisional; });
  const muestras = (['roca', 'gigante', 'cometa', 'satelite', 'ovni'] as const).map((tipo) => construir({ tipo, variante: 0 }));
  const materiales = render.compile(escena, camara);
  const ok = await compilados(render, [...materiales, ...entorno.materiales], vivo);
  muestras.forEach((o) => escena.remove(o.raiz));
  if (!ok) { api.destruir(); return null; }
  const mapa = entorno.armar();
  metales.forEach((m) => { m.envMap = mapa; });
  return api;
}
