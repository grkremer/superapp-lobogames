// O mundo: salas enfileiradas, portas entre elas e uma física simples de
// caixas alinhadas aos eixos (AABB). Tudo é caixa: chão, paredes, plataformas,
// caixotes e o próprio mascote. Isso basta para empurrar, empilhar, subir e
// puxar, e roda leve no celular.
//
// Cada sala guarda o que criou (malhas, corpos, materiais, texturas) e pode
// ser descarregada inteira. As salas ficam uma atrás da outra no eixo -Z,
// separadas por um vão de 1 m, onde fica a porta de correr que as liga.
import * as THREE from "../vendor/three.module.min.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import * as tex from "./texturas.js";
import { criarAmbiente, comFresnel } from "./graficos.js";
import { sons } from "./sons.js";

export const GRAVIDADE = 26;
export const ALT = 5;                         // pé-direito das salas
export const VAO = 1;                         // espessura entre duas salas (onde corre a porta)
export const PORTA = { larg: 2.6, alt: 3.2 }; // vão da porta

/** Corpo físico: centro, meia-medida em cada eixo, velocidade. */
export class Corpo {
  constructor({ pos, tam, tipo, malha = null }) {
    this.pos = new THREE.Vector3(...pos);
    this.meia = new THREE.Vector3(tam[0] / 2, tam[1] / 2, tam[2] / 2);
    this.vel = new THREE.Vector3();
    this.tipo = tipo; // "fixo" | "caixa" | "ancora" | "botao" | "jogador"
    this.malha = malha;
    this.noChao = false;
    this.apoio = null;
    this.gravidade = tipo === "caixa" || tipo === "jogador";
    this.segurado = false;
  }
  get min() { return this.pos.clone().sub(this.meia); }
  get max() { return this.pos.clone().add(this.meia); }
  sobrepoe(o, folga = 0) {
    return Math.abs(this.pos.x - o.pos.x) < this.meia.x + o.meia.x - folga
      && Math.abs(this.pos.y - o.pos.y) < this.meia.y + o.meia.y - folga
      && Math.abs(this.pos.z - o.pos.z) < this.meia.z + o.meia.z - folga;
  }
}

const EIXOS = ["x", "y", "z"];
const MAPAS = ["map", "normalMap", "specularMap", "emissiveMap", "roughnessMap", "metalnessMap", "alphaMap", "bumpMap", "aoMap"];

/** Tira de um array, sem trocar o array, os itens que não passam no teste. */
function filtrar(lista, manter) {
  let j = 0;
  for (let i = 0; i < lista.length; i++) if (manter(lista[i])) lista[j++] = lista[i];
  lista.length = j;
}

export function criarMundo(cena, { renderer = null, qualidade = { sombras: false, mapa: 0, meia: 0 } } = {}) {
  const corpos = [];
  const coletaveis = [];
  const malhasMira = []; // o que o clique pode acertar
  const sombras = [];    // sombras redondas (seguem um corpo)
  const portas = [];
  const halos = new Set(); // ligados ou desligados pelo nível de qualidade

  // Materiais, do mais barato ao mais caro por pixel:
  //  fosco    Lambert: concreto, teto, madeira (cobrem quase toda a tela)
  //  polido   Phong com "cube map" (reflexo do ambiente numa leitura de
  //           textura): piso, aço, tabuleiro e peças, como nos jogos de PS3
  //  pbr      MeshStandard com o ambiente filtrado: só em coisas pequenas
  //           (engrenagem de ouro, âncora de metal) e no mascote
  // Os materiais "comuns" valem para todas as salas e nunca são descartados;
  // o que uma fase cria por conta própria some junto com a sala dela.
  let cubo = null;
  const comum = (m) => {
    for (const x of [].concat(m)) {
      x.userData.compartilhado = true;
      for (const k of MAPAS) if (x[k]) x[k].userData.compartilhado = true;
    }
    return m;
  };
  const pbr = (opcoes) => new THREE.MeshStandardMaterial({ metalness: 0, ...opcoes });
  const fosco = (opcoes) => new THREE.MeshLambertMaterial(opcoes);
  const polido = ({ reflexo = 0.25, ...opcoes }) => {
    const m = new THREE.MeshPhongMaterial({ combine: THREE.AddOperation, ...opcoes });
    m.userData.reflexo = reflexo; // a qualidade liga ou desliga o reflexo conforme o nível
    return m;
  };
  /** Material que brilha sozinho (faixas de luz, frisos): cor acima de 1 = mais forte que o branco. */
  const brilho = (cor, forca, opcoes = {}) => {
    const m = new THREE.MeshBasicMaterial({ ...opcoes });
    m.color.set(cor).multiplyScalar(forca);
    return m;
  };
  /** Halo somado por cima das luzes (brilho difuso em volta, sem pós-processamento). */
  const halo = (cor, forca, map) => brilho(cor, forca, {
    map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });

  // ---------- luz e clima (valem para todas as salas) ----------
  // Laboratório: luz fria de ambiente (reflexo do ambiente + hemisfério),
  // uma chave quente vinda do alto que projeta sombra e uma luz de recorte
  // fria do lado oposto, que desenha o contorno dos objetos.
  cena.background = new THREE.Color(0x15191d);
  cena.fog = new THREE.Fog(0x4b5259, 9, 42); // uma névoa leve dá profundidade à sala
  if (renderer) {
    const amb = criarAmbiente(renderer, { larg: 16, prof: 16, alt: ALT, tamanho: 64 });
    cena.environment = amb.pmrem;
    cena.environmentIntensity = 0.7;
    cubo = amb.cubo;
  }
  cena.add(new THREE.HemisphereLight(0xc6ccd2, 0x3d3832, 1.2));
  const sol = new THREE.DirectionalLight(0xffe2c0, 2.6);
  const DIR_SOL = new THREE.Vector3(1.2, 10, 4.5).normalize();
  sol.position.copy(DIR_SOL).multiplyScalar(20);
  cena.add(sol, sol.target);
  const recorte = new THREE.DirectionalLight(0xbfe6ff, 0.25);
  recorte.position.set(-6, 4, -8);
  cena.add(recorte);
  // piso escuro em volta de tudo, para a câmera fora das salas não ver o vazio
  const fora = new THREE.Mesh(new THREE.PlaneGeometry(200, 400), new THREE.MeshLambertMaterial({ color: 0x1b1f23 }));
  fora.rotation.x = -Math.PI / 2;
  fora.position.set(0, -12.5, -150); // abaixo do fundo dos fossos
  fora.userData.semSombra = true;
  cena.add(fora);

  // ---------- materiais comuns ----------
  // As texturas repetem a cada 4 m (2,5 m na altura das paredes): as
  // geometrias recebem UVs em metros, e uma mesma textura serve para salas
  // de qualquer tamanho.
  const matPiso = comum(comFresnel(polido({
    ...tex.texturaPiso(), vertexColors: true,
    reflexo: 0.6, specular: 0x3a4148, shininess: 60,
  }), 0.1, 3));
  const matParede = comum(fosco({ ...tex.texturaConcreto(), vertexColors: true }));
  const matTeto = comum(fosco({ ...tex.texturaTeto(), emissive: 0x262b31 })); // virado para baixo, quase não pega luz
  const aco = comum(polido({ color: 0x24282d, specular: 0x666a70, shininess: 40, reflexo: 0.4 }));
  const acoClaro = comum(polido({ color: 0x4a5058, specular: 0x8a9098, shininess: 50, reflexo: 0.3 }));
  const matFriso = comum(brilho(0xffffff, 2.2, { map: tex.texturaFriso(), fog: false }));
  const matHaloFriso = comum(halo(0x3fe3ff, 0.35, tex.texturaHalo(false)));
  const matFaixa = comum(brilho(0xeef6ff, 3, { fog: false }));
  const matHaloTeto = comum(halo(0xdcecff, 0.3, tex.texturaHalo(true)));
  const matJanela = comum(brilho(0xffffff, 1.35, { map: tex.texturaJanela(), fog: false }));
  const porta = tex.texturaPorta();
  const matPorta = comum(polido({ map: porta.map, emissiveMap: porta.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.4, specular: 0x333333, shininess: 30, reflexo: 0.1 }));
  const matBloco = comum(fosco({ ...tex.texturaBloco(), normalScale: new THREE.Vector2(0.8, 0.8) }));
  const matCianoBloco = comum(brilho(0x3fe3ff, 1.8));
  const matCaixa = comum(fosco(tex.texturaCaixa()));
  const metalTex = tex.texturaMetal();
  const matAncora = comum(pbr({
    map: metalTex.map, roughnessMap: metalTex.rm, metalnessMap: metalTex.rm, normalMap: metalTex.normalMap,
    emissiveMap: metalTex.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 1, metalness: 1,
  }));
  const ouro = comum(pbr({ color: 0xe0ad45, metalness: 1, roughness: 0.28, emissive: 0x3a2600, envMapIntensity: 1.6 }));
  const sombraMat = comum(new THREE.MeshBasicMaterial({ map: tex.texturaSombra(), transparent: true, depthWrite: false }));
  const sombraGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  sombraGeo.userData.compartilhado = true;
  // com sombras de verdade, a redonda fica fraquinha: vira só o escurecido de contato
  let forcaSombra = 1;

  // ---------- quem criou o quê (para descarregar) ----------
  function rastreador() {
    const r = { objetos: [], corpos: [] };
    r.add = (...os) => { for (const o of os) { cena.add(o); r.objetos.push(o); } return os[0]; };
    r.corpo = (c) => { corpos.push(c); r.corpos.push(c); return c; };
    /** Tira tudo da cena e libera da placa de vídeo o que não é comum. */
    r.descarregar = () => {
      const meus = new Set(r.corpos);
      filtrar(corpos, (c) => !meus.has(c));
      filtrar(sombras, (s) => !meus.has(s.corpo));
      filtrar(coletaveis, (c) => c.dono !== r);
      const malhas = new Set();
      for (const o of r.objetos) o.traverse((m) => malhas.add(m));
      filtrar(malhasMira, (m) => !malhas.has(m));
      for (const h of [...halos]) if (malhas.has(h)) halos.delete(h);
      const geos = new Set(), mats = new Set(), texs = new Set();
      for (const m of malhas) {
        if (m.geometry && !m.geometry.userData.compartilhado) geos.add(m.geometry);
        for (const mat of [].concat(m.material ?? [])) {
          if (mat.userData.compartilhado) continue;
          mats.add(mat);
          for (const k of MAPAS) if (mat[k] && !mat[k].userData.compartilhado) texs.add(mat[k]);
        }
      }
      for (const o of r.objetos) cena.remove(o);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      r.objetos.length = r.corpos.length = 0;
      assinaturaSombra = NaN;
    };
    return r;
  }

  function sombraPara(corpo, raio, r = null) {
    const s = new THREE.Mesh(sombraGeo, sombraMat);
    s.renderOrder = 1;
    s.userData.semSombra = true;
    if (r) r.add(s); else cena.add(s);
    sombras.push({ s, corpo, raio });
  }

  // ---------- paredes ----------
  /**
   * Parede de uma sala: centro da face, giro (a face olha para dentro da
   * sala), comprimento e, se tiver, a posição da porta ao longo dela.
   * "u" corre ao longo da parede (para a direita de quem olha para ela) e
   * "v" é a altura a partir do chão.
   */
  function geometriaParede(p) {
    const normal = new THREE.Vector3(Math.sin(p.rot), 0, Math.cos(p.rot)); // para dentro da sala
    const ao = new THREE.Vector3(Math.cos(p.rot), 0, -Math.sin(p.rot));     // ao longo da parede
    return {
      ...p, normal, ao,
      /** Ponto no mundo: u ao longo, v de altura, "fora" metros à frente da face. */
      ponto(u, v, afastado = 0, alvo = new THREE.Vector3()) {
        return alvo.set(p.x + ao.x * u + normal.x * afastado, v, p.z + ao.z * u + normal.z * afastado);
      },
      /** Retângulo colado na parede (geometria já no lugar). */
      retangulo(u, v, w, h, afastado, segV = 1) {
        const g = new THREE.PlaneGeometry(w, h, 1, segV);
        g.rotateY(p.rot);
        const c = this.ponto(u, v, afastado);
        return g.translate(c.x, c.y, c.z);
      },
    };
  }

  /** Pedaço de parede de concreto entre u0..u1 e v0..v1, com UVs em metros e sujeira embaixo. */
  function pedacoParede(p, u0, u1, v0, v1) {
    const w = u1 - u0, h = v1 - v0, segV = Math.max(1, Math.round(h / 0.5));
    const g = new THREE.PlaneGeometry(w, h, 1, segV);
    const pos = g.attributes.position, uv = g.attributes.uv, cores = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const u = u0 + w / 2 + pos.getX(i), v = v0 + h / 2 + pos.getY(i);
      uv.setXY(i, (u + p.larg / 2) / 4, v / 2.5);
      // mais escura embaixo (sujeira, canto com o chão; abaixo do piso, no fosso, vai escurecendo) e no alto
      const alto = (p.alt ?? ALT) - 1.4;
      cores.fill(Math.max(0.06, Math.min(0.55 + 0.45 * Math.min(1, v / 1.4), 1 - 0.3 * Math.max(0, (v - alto) / 1.4))), i * 3, i * 3 + 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cores, 3));
    g.rotateY(p.rot);
    const c = p.ponto(u0 + w / 2, v0 + h / 2, 0);
    return g.translate(c.x, c.y, c.z);
  }

  /** Trechos de u da parede sem a porta nem o fosso (rodapé e frisos param ali). */
  function trechos(p, folga = 0.2) {
    const vaos = [...(p.vaos ?? [])];
    if (p.porta !== undefined) vaos.push([p.porta - PORTA.larg / 2 - folga, p.porta + PORTA.larg / 2 + folga]);
    vaos.sort((a, b) => a[0] - b[0]);
    const lista = [];
    let ini = -p.larg / 2;
    for (const [a, b] of vaos) { lista.push([ini, a]); ini = Math.max(ini, b); }
    lista.push([ini, p.larg / 2]);
    return lista.filter(([x, y]) => y - x > 0.05);
  }

  // ---------- salas ----------
  /**
   * Monta uma sala vazia (piso, paredes, teto, luzes, frisos) centrada em
   * (0, 0, z0), com os vãos das portas nas paredes do fundo (+Z, a entrada) e
   * da frente (-Z, a saída). Devolve o que as fases usam para montar o resto,
   * com posições locais (relativas ao centro da sala). "alt" é o pé-direito;
   * "fosso" ([zMin, zMax], local) abre um buraco fundo no piso, de parede a
   * parede: cair nele é voltar ao começo da sala.
   */
  function criarSala({ z0 = 0, larg = 16, prof = 16, alt = ALT, portaTras = 0, portaFrente = 0, janela = true, fosso = null }) {
    const r = rastreador();
    const L = (p) => [p[0], p[1], p[2] + z0]; // local → mundo
    const FUNDO = -12; // fundo do fosso (só escuridão: cair abaixo de -8 já é voltar)

    // piso semibrilhante, mais escuro junto às paredes e à beira do fosso (oclusão "pintada" nos vértices)
    const pisos = fosso ? [[-prof / 2, fosso[0]], [fosso[1], prof / 2]] : [[-prof / 2, prof / 2]];
    for (const [za, zb] of pisos) {
      const comp = zb - za, zc = (za + zb) / 2;
      const chaoGeo = new THREE.PlaneGeometry(larg, comp, 16, Math.max(2, Math.round(comp)));
      const pc = chaoGeo.attributes.position, uvc = chaoGeo.attributes.uv, cc = new Float32Array(pc.count * 3);
      for (let i = 0; i < pc.count; i++) {
        const z = zc - pc.getY(i); // o plano é deitado com -π/2: y do plano = -z
        let d = Math.min(larg / 2 - Math.abs(pc.getX(i)), prof / 2 - Math.abs(z));
        if (fosso) d = Math.min(d, Math.abs(z - fosso[0]) * 3, Math.abs(z - fosso[1]) * 3);
        cc.fill(0.62 + 0.38 * Math.min(1, d / 1.5), i * 3, i * 3 + 3);
        uvc.setXY(i, (pc.getX(i) + larg / 2) / 4, -z / 4);
      }
      chaoGeo.setAttribute("color", new THREE.BufferAttribute(cc, 3));
      const chao = new THREE.Mesh(chaoGeo, matPiso);
      chao.rotation.x = -Math.PI / 2;
      chao.position.z = z0 + zc;
      chao.userData.soRecebe = true;
      r.add(chao);
      malhasMira.push(chao);
      // o corpo do piso passa 1 m por baixo das paredes (menos na beira do fosso)
      const a = za === -prof / 2 ? za - 1 : za, b = zb === prof / 2 ? zb + 1 : zb;
      r.corpo(new Corpo({ pos: [0, -0.5, z0 + (a + b) / 2], tam: [larg + 2, 1, b - a], tipo: "fixo", malha: chao }));
    }

    // Paredes com a face para dentro: vistas de fora, somem (a câmera nunca é
    // tapada por uma parede, como nos jogos de PS2). Na parede do fundo a
    // direção "u" é -X, por isso a porta de trás entra com o sinal trocado.
    const paredes = {
      frente: geometriaParede({ x: 0, z: z0 - prof / 2, rot: 0, larg, alt, porta: portaFrente }),
      tras: geometriaParede({ x: 0, z: z0 + prof / 2, rot: Math.PI, larg, alt, porta: portaTras === null ? undefined : -portaTras }),
      // nas laterais, "u" corre para -Z (esquerda) e +Z (direita): o fosso vira um vão no rodapé
      esquerda: geometriaParede({ x: -larg / 2, z: z0, rot: Math.PI / 2, larg: prof, alt, vaos: fosso ? [[-fosso[1], -fosso[0]]] : [] }),
      direita: geometriaParede({ x: larg / 2, z: z0, rot: -Math.PI / 2, larg: prof, alt, vaos: fosso ? [[fosso[0], fosso[1]]] : [] }),
    };
    if (portaFrente === null) paredes.frente.porta = undefined;
    const pedacos = [];
    for (const p of Object.values(paredes)) {
      const corpoParede = (u0, u1, v0, v1) => {
        const c = p.ponto((u0 + u1) / 2, (v0 + v1) / 2, -0.5);
        const w = u1 - u0, h = v1 - v0;
        const tam = Math.abs(p.ao.x) > 0.5 ? [w, h, 1] : [1, h, w];
        r.corpo(new Corpo({ pos: c.toArray(), tam, tipo: "fixo" }));
      };
      // (os corpos das paredes descem até o fundo do fosso: ninguém escapa por baixo)
      if (p.porta === undefined) {
        pedacos.push(pedacoParede(p, -p.larg / 2, p.larg / 2, 0, alt));
        corpoParede(-p.larg / 2, p.larg / 2, FUNDO, alt * 3);
      } else {
        const a = p.porta - PORTA.larg / 2, b = p.porta + PORTA.larg / 2;
        pedacos.push(pedacoParede(p, -p.larg / 2, a, 0, alt), pedacoParede(p, b, p.larg / 2, 0, alt), pedacoParede(p, a, b, PORTA.alt, alt));
        corpoParede(-p.larg / 2 - 1, a, FUNDO, alt * 3);
        corpoParede(b, p.larg / 2 + 1, FUNDO, alt * 3);
        corpoParede(a, b, PORTA.alt, alt * 3);
      }
      for (const [u0, u1] of p.vaos ?? []) pedacos.push(pedacoParede(p, u0, u1, FUNDO, 0)); // paredes do fosso
    }
    const beiras = [];
    if (fosso) {
      // as duas beiras do fosso, de concreto até o fundo, com um friso ciano logo abaixo da borda
      for (const [z, rot] of [[fosso[1], Math.PI], [fosso[0], 0]]) {
        const b = geometriaParede({ x: 0, z: z0 + z, rot, larg, alt });
        pedacos.push(pedacoParede(b, -larg / 2, larg / 2, FUNDO, 0));
        beiras.push(b.retangulo(0, -0.12, larg, 0.04, 0.01));
      }
    }
    const paredeM = new THREE.Mesh(mergeGeometries(pedacos), matParede);
    paredeM.userData.semSombra = true;
    r.add(paredeM);
    malhasMira.push(paredeM);

    // Detalhes das paredes, todos a 1–3 cm da face (só visuais): rodapé de
    // aço, friso de luz ciano tracejado, faixa escura no alto, colunas de aço.
    const detAco = [], detClaro = [], frisos = [], halosFriso = [];
    for (const p of Object.values(paredes)) {
      for (const [u0, u1] of trechos(p, 0.18)) {
        const w = u1 - u0, u = (u0 + u1) / 2;
        detAco.push(p.retangulo(u, 0.16, w, 0.32, 0.02)); // rodapé
        const f = p.retangulo(u, 0.36, w, 0.05, 0.03);
        const uv = f.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (u0 + uv.getX(i) * w + p.larg / 2) / 4); // tracejado em metros
        frisos.push(f);
        halosFriso.push(p.retangulo(u, 0.36, w, 0.34, 0.035));
      }
      detAco.push(p.retangulo(0, alt - 0.22, p.larg, 0.44, 0.02)); // faixa no alto
      const colunas = [-p.larg / 2 + 0.1, p.larg / 2 - 0.1];
      for (let x = 4; x < p.larg / 2 - 0.6; x += 4) colunas.push(-x, x);
      for (const x of colunas) {
        if (p.porta !== undefined && Math.abs(x - p.porta) < PORTA.larg / 2 + 0.45) continue;
        detClaro.push(p.retangulo(x, alt / 2, 0.2, alt, 0.025));
      }
    }
    if (beiras.length) r.add(new THREE.Mesh(mergeGeometries(beiras), matCianoBloco));
    const haloFriso = new THREE.Mesh(mergeGeometries(halosFriso), matHaloFriso);
    r.add(new THREE.Mesh(mergeGeometries(frisos), matFriso), haloFriso,
      new THREE.Mesh(mergeGeometries(detAco), aco), new THREE.Mesh(mergeGeometries(detClaro), acoClaro));
    halos.add(haloFriso);

    // janela de observação (luz fria por trás) na parede da frente
    const fr = paredes.frente, uJanela = -larg / 2 + 3.5;
    if (janela && (fr.porta === undefined || Math.abs(uJanela - fr.porta) > PORTA.larg / 2 + 2.6)) {
      const j = new THREE.Mesh(fr.retangulo(uJanela, 3.65, 4.4, 1.25, 0.02), matJanela);
      j.userData.semSombra = true;
      r.add(j);
    }

    // teto: placas escuras e faixas de luz (planos virados para baixo: vistos
    // de cima, somem, como as paredes)
    const tetoGeo = new THREE.PlaneGeometry(larg, prof);
    const uvt = tetoGeo.attributes.uv;
    for (let i = 0; i < uvt.count; i++) uvt.setXY(i, uvt.getX(i) * larg / 4, uvt.getY(i) * prof / 4);
    const tetoM = new THREE.Mesh(tetoGeo, matTeto);
    tetoM.rotation.x = Math.PI / 2;
    tetoM.position.set(0, alt, z0);
    tetoM.userData.semSombra = true;
    r.add(tetoM);
    const calhas = [], faixas = [], halosTeto = [];
    const n = Math.max(1, Math.round((prof - 4) / 4));
    for (let i = 0; i < n; i++) {
      const z = z0 + i * 4 - (n - 1) * 2;
      calhas.push(new THREE.PlaneGeometry(larg * 0.72 + 0.3, 0.7).rotateX(Math.PI / 2).translate(0, alt - 0.01, z));
      faixas.push(new THREE.PlaneGeometry(larg * 0.72, 0.36).rotateX(Math.PI / 2).translate(0, alt - 0.02, z));
      halosTeto.push(new THREE.PlaneGeometry(larg * 0.72 + 1.4, 1.5).rotateX(Math.PI / 2).translate(0, alt - 0.03, z));
    }
    const calhaM = new THREE.Mesh(mergeGeometries(calhas), aco);
    const faixaM = new THREE.Mesh(mergeGeometries(faixas), matFaixa);
    const haloM = new THREE.Mesh(mergeGeometries(halosTeto), matHaloTeto);
    calhaM.userData.semSombra = faixaM.userData.semSombra = true;
    r.add(calhaM, faixaM, haloM);
    halos.add(haloM);
    haloM.visible = haloFriso.visible = qualidade.halos !== false;

    // ---------- o que as fases põem na sala ----------
    // Concreto mais escuro que as paredes, com cantoneiras de aço no alto e um
    // friso ciano logo abaixo delas (marca as beiradas em que dá para subir).
    function bloco(posLocal, tam) {
      const pos = L(posLocal);
      const g = new THREE.BoxGeometry(...tam);
      uvsDeMundo(g, pos, 4, 2.5); // a textura na mesma escala das paredes, sem esticar
      const m = new THREE.Mesh(g, matBloco);
      m.position.set(...pos);
      r.add(m);
      malhasMira.push(m);
      r.corpo(new Corpo({ pos, tam, tipo: "fixo", malha: m }));
      // cantoneiras e friso (filhos da malha, fora da mira)
      const [x, y, z] = tam.map((v) => v / 2);
      const e = 0.05, cant = [], friso = [];
      for (const s of [-1, 1]) {
        cant.push(new THREE.BoxGeometry(tam[0] + 0.03, e, e).translate(0, y - e / 2 + 0.005, s * (z - e / 2 + 0.015)));
        cant.push(new THREE.BoxGeometry(e, e, tam[2] + 0.03).translate(s * (x - e / 2 + 0.015), y - e / 2 + 0.005, 0));
        friso.push(new THREE.BoxGeometry(tam[0] - 0.2, 0.025, 0.012).translate(0, y - 0.1, s * (z + 0.004)));
        friso.push(new THREE.BoxGeometry(0.012, 0.025, tam[2] - 0.2).translate(s * (x + 0.004), y - 0.1, 0));
      }
      m.add(new THREE.Mesh(mergeGeometries(cant), acoClaro), new THREE.Mesh(mergeGeometries(friso), matCianoBloco));
      return m;
    }

    /** Caixa de madeira (puxável) ou bloco de metal (âncora do gancho). */
    function caixa(posLocal, lado, tipo = "caixa") {
      const m = new THREE.Mesh(new THREE.BoxGeometry(lado, lado, lado), tipo === "ancora" ? matAncora : matCaixa);
      r.add(m);
      malhasMira.push(m);
      const corpo = new Corpo({ pos: L([posLocal[0], posLocal[1] ?? lado / 2, posLocal[2]]), tam: [lado, lado, lado], tipo, malha: m });
      m.position.copy(corpo.pos);
      m.userData.corpo = corpo;
      r.corpo(corpo);
      if (tipo === "caixa") sombraPara(corpo, lado * 0.8, r);
      return corpo;
    }

    /**
     * Objeto qualquer com corpo de caixa: "malha" pode ser um grupo com a origem
     * no centro do corpo. As malhas dentro dele passam a ser miráveis.
     */
    function objeto(malha, posLocal, tam, tipo) {
      const pos = L(posLocal);
      r.add(malha);
      malha.position.set(...pos);
      const corpo = new Corpo({ pos, tam, tipo, malha });
      malha.traverse((o) => { if (o.isMesh) { o.userData.corpo = corpo; malhasMira.push(o); } });
      r.corpo(corpo);
      if (tipo === "caixa") sombraPara(corpo, Math.max(tam[0], tam[2]) * 0.75, r);
      return corpo;
    }

    /** Engrenagem dourada: pegá-la abre a porta da sala. Gira e flutua. */
    function engrenagem(posLocal) {
      const pos = L(posLocal);
      const partes = [new THREE.TorusGeometry(0.28, 0.1, 8, 16)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        partes.push(new THREE.BoxGeometry(0.12, 0.14, 0.18).rotateZ(a).translate(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0));
      }
      const eng = new THREE.Mesh(mergeGeometries(partes.map((g) => g.toNonIndexed())), ouro);
      eng.position.set(...pos);
      eng.userData.semSombra = true; // gira o tempo todo: obrigaria a redesenhar o mapa de sombras a cada quadro
      r.add(eng);
      prepararMateriais([eng]);
      const c = { malha: eng, raio: 0.8, pego: false, nome: "engrenagem", baseY: pos[1], dono: r };
      coletaveis.push(c);
      return c;
    }

    return {
      z0, larg, prof, alt, paredes,
      add: r.add,
      /** Corpo físico que some com a sala. */
      corpo: r.corpo,
      /** Malha que a mira (e a garra) acertam. */
      miravel: (m) => malhasMira.push(m),
      bloco, caixa, objeto, engrenagem,
      sombraPara: (corpo, raio) => sombraPara(corpo, raio, r),
      polido, brilho, materiais: { aco, acoClaro },
      /** Do mundo para a sala (só o z muda). */
      localZ: (z) => z - z0,
      /** Da sala para o mundo. */
      mundoZ: (z) => z + z0,
      /** Todos os corpos do mundo (o jogador, as caixas de qualquer sala) e o movimento com colisão. */
      corposDoMundo: corpos,
      mover,
      descarregar: r.descarregar,
      objetos: r.objetos,
    };
  }

  // ---------- portas ----------
  /**
   * Porta de correr no vão entre duas salas, em (x, z): batentes, soleira,
   * moldura dos dois lados, duas folhas que somem dentro da parede e uma luz
   * em cima (âmbar trancada, verde aberta). Ela não é de nenhuma das duas
   * salas: é a saída de uma e a entrada da outra.
   */
  function criarPorta(x, z) {
    const r = rastreador();
    const PW = PORTA.larg, PH = PORTA.alt;
    const moldura = [
      new THREE.PlaneGeometry(VAO, PH).rotateY(Math.PI / 2).translate(x - PW / 2, PH / 2, z),  // batente esquerdo
      new THREE.PlaneGeometry(VAO, PH).rotateY(-Math.PI / 2).translate(x + PW / 2, PH / 2, z), // batente direito
      new THREE.PlaneGeometry(PW, VAO).rotateX(Math.PI / 2).translate(x, PH, z),               // verga
      new THREE.PlaneGeometry(PW, VAO).rotateX(-Math.PI / 2).translate(x, 0.004, z),           // soleira
    ];
    const acabamento = [], luzes = [];
    for (const lado of [1, -1]) {
      const face = z + lado * VAO / 2, giro = lado > 0 ? 0 : Math.PI;
      const ret = (u, v, w, h, af) => new THREE.PlaneGeometry(w, h).rotateY(giro).translate(x + u * lado, v, face + lado * af);
      acabamento.push(ret(-PW / 2 - 0.09, PH / 2 + 0.09, 0.18, PH + 0.18, 0.025), ret(PW / 2 + 0.09, PH / 2 + 0.09, 0.18, PH + 0.18, 0.025),
        ret(0, PH + 0.09, PW, 0.18, 0.025));
      luzes.push(ret(0, PH + 0.38, PW * 0.8, 0.09, 0.03));
    }
    const matLuz = brilho(0xff9a2e, 2.2, { fog: false });
    const molduraM = new THREE.Mesh(mergeGeometries([...moldura, ...acabamento]), acoClaro);
    const luzM = new THREE.Mesh(mergeGeometries(luzes), matLuz);
    luzM.userData.semSombra = true;
    r.add(molduraM, luzM);
    const folhas = [-1, 1].map((s) => {
      const g = new THREE.BoxGeometry(PW / 2, PH, 0.12);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (s > 0 ? 0.5 : 0)); // cada folha com sua metade da textura
      const m = new THREE.Mesh(g, matPorta);
      const corpo = r.corpo(new Corpo({ pos: [x + s * PW / 4, PH / 2, z], tam: [PW / 2, PH, 0.6], tipo: "fixo", malha: m }));
      m.position.copy(corpo.pos);
      r.add(m);
      malhasMira.push(m);
      return { m, corpo, s };
    });
    prepararMateriais(r.objetos);

    let aberta = 0, alvo = 0;
    const p = {
      x, z,
      get aberta() { return aberta; },
      get fechada() { return aberta === 0 && alvo === 0; },
      get abrindo() { return alvo === 1; },
      abrir() { if (alvo !== 1) { alvo = 1; sons.porta?.(); } },
      fechar() { if (alvo !== 0) { alvo = 0; sons.porta?.(); } },
      atualizar(dt) {
        if (aberta === alvo) return;
        aberta = alvo > aberta ? Math.min(1, aberta + dt / 1.1) : Math.max(0, aberta - dt / 1.1);
        const e = aberta * aberta * (3 - 2 * aberta);
        for (const f of folhas) {
          f.corpo.pos.x = x + f.s * (PW / 4 + e * (PW / 2 + 0.04)); // aberta: some inteira dentro da parede
          f.m.position.copy(f.corpo.pos);
        }
        matLuz.color.set(alvo === 1 ? 0x4dff88 : 0xff9a2e).multiplyScalar(2.2);
        if (aberta === 0) sons.encaixe(); // fechou: trava
      },
      descarregar() { r.descarregar(); filtrar(portas, (o) => o !== p); },
      objetos: r.objetos,
    };
    portas.push(p);
    return p;
  }

  // ---------- qualidade ----------
  /** Reflexo do ambiente (cube map) e filtragem das texturas nos materiais destes objetos. */
  function prepararMateriais(raizes, q = qualidade) {
    const vistas = new Set();
    for (const raiz of raizes) raiz.traverse((o) => {
      for (const m of [].concat(o.material ?? [])) {
        if (m.userData.reflexo !== undefined) {
          if (m.specularMap) m.userData.manchas = m.specularMap;
          m.specularMap = q.manchas ? m.userData.manchas ?? null : null;
          // sem o mapa de brilho (que fica em ~60% na média), o reflexo cai na mesma proporção
          const media = m.userData.manchas && !m.specularMap ? 0.6 : 1;
          m.envMap = q.reflexos && cubo ? cubo : null;
          m.reflectivity = m.envMap ? m.userData.reflexo * media * (q.forcaReflexo ?? 1) : 0;
          m.needsUpdate = true;
        }
        for (const k of MAPAS) {
          const t = m[k];
          if (!t?.userData.lab || vistas.has(t) || t.anisotropy === q.aniso) continue;
          vistas.add(t);
          t.anisotropy = q.aniso;
          t.needsUpdate = true;
        }
      }
    });
  }

  // ---------- sombras de verdade ----------
  // Uma só luz projeta sombra (a chave quente). A área com sombra é uma caixa
  // ortográfica que acompanha o jogador, presa ao grid dos texels do mapa
  // para a borda das sombras não "tremer" quando ele anda. O mapa só é
  // redesenhado quando algo se mexe.
  const _centro = new THREE.Vector3();
  let assinaturaSombra = NaN;
  let salaAtual = { z0: 0, larg: 16, prof: 16 };
  function aplicarQualidade(q) {
    qualidade = q;
    prepararMateriais([cena], q);
    // reflexo do ambiente nos materiais PBR (mascote, braço, âncora) e halos das luzes
    if (cena.environment) cena.environmentIntensity = 0.7 * Math.max(0.15, q.forcaReflexo ?? 1);
    for (const h of halos) h.visible = q.halos !== false;
    sol.castShadow = q.sombras;
    forcaSombra = q.sombras ? 0.45 : 1;
    if (q.sombras) {
      if (sol.shadow.map && sol.shadow.mapSize.x !== q.mapa) { sol.shadow.map.dispose(); sol.shadow.map = null; }
      sol.shadow.mapSize.set(q.mapa, q.mapa);
      const c = sol.shadow.camera;
      c.left = c.bottom = -q.meia;
      c.right = c.top = q.meia;
      c.near = 1; c.far = 45;
      c.updateProjectionMatrix();
      sol.shadow.bias = -0.0005;
      sol.shadow.normalBias = q.mapa >= 1024 ? 0.02 : 0.035;
    }
    if (renderer) renderer.shadowMap.autoUpdate = false;
    assinaturaSombra = NaN;
    // os materiais precisam recompilar quando as sombras ligam/desligam
    cena.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  }
  let qualidadeAplicada = false; // aplicada no primeiro quadro, quando a fase já montou tudo

  let tempoMarcar = 0;
  function atualizarSombras(dt) {
    if (!qualidadeAplicada) { qualidadeAplicada = true; aplicarQualidade(qualidade); }
    // quem projeta e quem recebe: tudo o que é sólido, menos o que brilha, o
    // que é transparente e as superfícies que só recebem (piso) ou nem isso
    let novos = false;
    if ((tempoMarcar -= dt) <= 0) {
      tempoMarcar = 0.5;
      cena.traverse((o) => {
        if (!o.isMesh || o.userData.sombraMarcada) return;
        o.userData.sombraMarcada = novos = true;
        const m = [].concat(o.material)[0];
        if (o.userData.semSombra || m.isMeshBasicMaterial || m.transparent) return;
        o.receiveShadow = true;
        o.castShadow = !o.userData.soRecebe;
      });
    }
    if (!sol.castShadow) return;
    const jog = corpos.find((c) => c.tipo === "jogador");
    const s = salaAtual;
    const fx = Math.max(0, s.larg / 2 + 1 - qualidade.meia), fz = Math.max(0, s.prof / 2 + 1 - qualidade.meia);
    _centro.set(
      THREE.MathUtils.clamp(jog ? jog.pos.x : 0, -fx, fx), 0,
      THREE.MathUtils.clamp(jog ? jog.pos.z : s.z0, s.z0 - fz, s.z0 + fz));
    const texel = (qualidade.meia * 2) / qualidade.mapa;
    _centro.x = Math.round(_centro.x / texel) * texel;
    _centro.z = Math.round(_centro.z / texel) * texel;
    sol.target.position.copy(_centro);
    sol.position.copy(_centro).addScaledVector(DIR_SOL, 20);
    sol.target.updateMatrixWorld();
    // "assinatura" do que está à vista na cena: muda se algo andou, girou,
    // apareceu ou sumiu (caixas, peças, mascote, garra)
    let a = _centro.x * 0.37 + _centro.z * 0.91;
    const filhos = cena.children;
    for (let i = 0; i < filhos.length; i++) {
      const o = filhos[i];
      if (!o.visible || o.userData.semSombra) continue;
      a += (i + 1) * (o.position.x * 1.3 + o.position.y * 2.1 + o.position.z * 3.7 + o.rotation.y);
    }
    if (novos || a !== assinaturaSombra) {
      assinaturaSombra = a;
      if (renderer) renderer.shadowMap.needsUpdate = true;
    }
  }

  // ---------- física ----------
  function solidosPara(corpo) {
    return corpos.filter((o) => o !== corpo && !o.segurado && o !== corpo.ignorar && o.ignorar !== corpo);
  }

  /** Move o corpo eixo por eixo, empurrando-o para fora do que colidir. */
  function mover(corpo, delta, solidos = solidosPara(corpo)) {
    corpo.noChaoAntes = corpo.noChao;
    corpo.noChao = false;
    for (const e of EIXOS) {
      const d = delta[e];
      if (d === 0) continue;
      corpo.pos[e] += d;
      for (const o of solidos) {
        if (!corpo.sobrepoe(o)) continue;
        // degrau: o jogador sobe sozinho em bordas baixas ao andar
        if (e !== "y" && corpo.tipo === "jogador" && corpo.noChaoAntes) {
          const subir = o.pos.y + o.meia.y - (corpo.pos.y - corpo.meia.y);
          if (subir > 0 && subir <= 0.32) {
            corpo.pos.y += subir + 0.001;
            if (!solidos.some((x) => corpo.sobrepoe(x))) continue;
            corpo.pos.y -= subir + 0.001;
          }
        }
        if (d > 0) corpo.pos[e] = o.pos[e] - o.meia[e] - corpo.meia[e] - 1e-4;
        else corpo.pos[e] = o.pos[e] + o.meia[e] + corpo.meia[e] + 1e-4;
        corpo.vel[e] = 0;
        if (e === "y" && d < 0) { corpo.noChao = true; corpo.apoio = o; }
      }
    }
  }

  const _d = new THREE.Vector3();
  function passo(dt) {
    for (const p of portas) p.atualizar(dt);
    for (const c of corpos) {
      if (c.tipo !== "caixa" || c.segurado || c.puxada) continue;
      c.vel.y -= GRAVIDADE * dt;
      c.vel.x *= Math.pow(0.02, dt);
      c.vel.z *= Math.pow(0.02, dt);
      c.aoSoltar?.(c, dt); // ex.: peça de xadrez escorregando para o centro da casa
      mover(c, _d.copy(c.vel).multiplyScalar(dt));
    }
    for (const c of corpos) if (c.malha && c.tipo !== "fixo") c.malha.position.copy(c.pos);
    // sombras: projetadas no que estiver logo abaixo
    for (const { s, corpo, raio } of sombras) {
      const y = alturaDoChao(corpo);
      const h = corpo.pos.y - corpo.meia.y - y;
      s.position.set(corpo.pos.x, y + 0.012, corpo.pos.z);
      const k = Math.max(0.3, 1 - h * 0.35);
      s.scale.set(raio * 2 * k, 1, raio * 2 * k);
      s.material.opacity = k * forcaSombra;
    }
    atualizarSombras(dt);
    for (const c of coletaveis) {
      if (c.pego) continue;
      c.malha.rotation.y += dt * 1.8;
      c.malha.position.y = c.baseY + Math.sin(performance.now() / 400) * 0.1;
    }
  }

  /** Topo da superfície mais alta logo abaixo do corpo (para a sombra). */
  function alturaDoChao(corpo) {
    let melhor = 0;
    const base = corpo.pos.y - corpo.meia.y + 0.01;
    for (const o of corpos) {
      if (o === corpo || o.segurado || o.tipo === "jogador") continue;
      const topo = o.pos.y + o.meia.y;
      if (topo > base || topo < melhor) continue;
      if (Math.abs(corpo.pos.x - o.pos.x) < o.meia.x && Math.abs(corpo.pos.z - o.pos.z) < o.meia.z) melhor = topo;
    }
    return melhor;
  }

  return {
    cena, corpos, coletaveis, malhasMira, portas, mover, passo, alturaDoChao,
    sombraPara: (corpo, raio) => sombraPara(corpo, raio),
    criarSala, criarPorta, aplicarQualidade, prepararMateriais,
    /** A sala em que o jogador está (a área das sombras de verdade fica nela). */
    definirSalaAtual(s) { salaAtual = s; assinaturaSombra = NaN; },
  };
}

/** UVs de caixa pela posição no mundo (em metros / escala), para a textura não esticar. */
function uvsDeMundo(geo, centro, escalaU, escalaV) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + centro[0], y = p.getY(i) + centro[1], z = p.getZ(i) + centro[2];
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, x / escalaU, z / escalaU);
    else if (ax > 0.5) uv.setXY(i, z / escalaU, y / escalaV);
    else uv.setXY(i, x / escalaU, y / escalaV);
  }
  uv.needsUpdate = true;
}
