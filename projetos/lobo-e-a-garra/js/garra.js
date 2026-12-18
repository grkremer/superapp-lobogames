// A garra do braço robótico. Estados:
//   parada → indo (estica) → puxando (caixa vem até o mascote) → segurando
//                          → agarrada (âncora de metal: o mascote é puxado e fica pendurado)
//                          → voltando (errou, bateu em parede ou o botão foi solto)
// Enquanto o botão fica apertado, a garra segura; ao soltar, larga o que tiver.
// O jogador diz de onde a garra sai (jogador.origemGarra) e onde a caixa
// segurada fica (jogador.pontoSegurar: na frente da mira, como no Portal).
//
// Visual: um braço telescópico em 6 tubos que deslizam um de dentro do outro
// (os da ponta saem primeiro), ondulando enquanto voa e esticado quando puxa,
// com uma cabeça de 3 dedos articulados (abrem ao disparar, fecham num estalo
// ao acertar), faíscas no impacto e pulsos de luz ciano correndo pelos anéis.
// Poucas chamadas de desenho (os tubos são InstancedMesh), para o celular.
import * as THREE from "../vendor/three.module.min.js";
import { sons } from "./sons.js";

const ALCANCE = 8;
const VEL_IDA = 26;
const VEL_VOLTA = 32;
const VEL_PUXA = 8;
const VEL_GANCHO = 14;

// mola do objeto segurado (atraso e leve balanço em vez de grudar na mira)
const MOLA_K = 140;           // rigidez (1/s²)
const MOLA_AMORT = 13;        // amortecimento (1/s): um pouco abaixo do crítico, balança de leve

/** Distância até a entrada do raio na caixa (método das placas), ou null. */
function raioCaixa(origem, dir, max, c) {
  let t0 = 0, t1 = max;
  for (const e of ["x", "y", "z"]) {
    const min = c.pos[e] - c.meia[e], maxE = c.pos[e] + c.meia[e];
    if (Math.abs(dir[e]) < 1e-8) {
      if (origem[e] < min || origem[e] > maxE) return null;
      continue;
    }
    let a = (min - origem[e]) / dir[e], b = (maxE - origem[e]) / dir[e];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}

/** Normal da face da caixa onde está o ponto (o eixo em que ele está mais "na borda"). */
function normalCaixa(c, p, out) {
  let melhor = "x", maior = -1;
  for (const e of ["x", "y", "z"]) {
    const r = Math.abs(p[e] - c.pos[e]) / Math.max(c.meia[e], 1e-4);
    if (r > maior) { maior = r; melhor = e; }
  }
  out.set(0, 0, 0)[melhor] = Math.sign(p[melhor] - c.pos[melhor]) || 1;
  return out;
}

// ---------- materiais ----------

let texturas = null;
/**
 * Placas de metal encardido com emendas, geradas num canvas de 128 px. Vêm em
 * par: a cor (metal riscado e sujo) e o mapa de brilho, só com as trilhas
 * ciano nas emendas, como no braço do mascote.
 */
function texturasPlacas() {
  if (texturas) return texturas;
  const N = 128;
  const novo = () => { const c = document.createElement("canvas"); c.width = c.height = N; return [c, c.getContext("2d")]; };
  const [cCor, g] = novo();
  const [cBrilho, b] = novo();
  let semente = 11;
  const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

  g.fillStyle = "#a3aab2";
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) { // granulado
    const v = (105 + rnd() * 80) | 0;
    g.fillStyle = `rgba(${v},${v + 3},${v + 8},0.35)`;
    g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  for (let i = 0; i < 16; i++) { // manchas de sujeira
    const x = rnd() * N, y = rnd() * N, r = 8 + rnd() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(58,50,42,0.26)");
    gr.addColorStop(1, "rgba(58,50,42,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineWidth = 1;
  for (let i = 0; i < 22; i++) { // riscos
    g.strokeStyle = rnd() < 0.5 ? "rgba(255,255,255,0.28)" : "rgba(30,32,40,0.3)";
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 4 + rnd() * 16;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  b.fillStyle = "#000";
  b.fillRect(0, 0, N, N);

  // emendas: duas faixas de placas grandes, cada uma com uma emenda vertical
  // (desencontradas); as trilhas ciano correm por algumas delas
  const linhas = [
    [0, 0, N, 0, false], [0, N, N, N, false], [0, 64, N, 64, true],
    [22, 0, 22, 64, true], [86, 64, 86, N, false],
    [86, 64, 100, 78, true], [100, 78, 100, N, true], // trilha que dobra, como no braço do mascote
  ];
  const faixas = [0, 64];
  const traco = (ctx, x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  for (const [x0, y0, x1, y1, brilha] of linhas) {
    g.strokeStyle = "#2a2f36"; g.lineWidth = 2.6; traco(g, x0, y0, x1, y1);
    const dx = x0 === x1 ? 2.2 : 0, dy = y0 === y1 ? 2.2 : 0;
    g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 1; traco(g, x0 + dx, y0 + dy, x1 + dx, y1 + dy); // chanfro
    if (brilha) {
      g.strokeStyle = "#2a95a8"; g.lineWidth = 1.3; traco(g, x0, y0, x1, y1);
      b.strokeStyle = "#86f6ff"; b.lineWidth = 1.7; traco(b, x0, y0, x1, y1);
    }
  }
  for (let i = 0; i < 14; i++) { // parafusos
    const x = rnd() * N, y = faixas[(rnd() * 2) | 0] + 5 + rnd() * 3;
    g.fillStyle = "#3c424a"; g.fillRect(x - 1.5, y - 1.5, 3, 3);
    g.fillStyle = "rgba(255,255,255,0.45)"; g.fillRect(x - 1.5, y - 1.5, 1.4, 1.4);
  }
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  texturas = { cor: tex(cCor), brilho: tex(cBrilho) };
  return texturas;
}

/**
 * Materiais do braço robótico (novos a cada chamada; as texturas são
 * compartilhadas). Metal com metalness/roughness para combinar com a
 * iluminação da cena, e luzes ciano que não passam pelo tone mapping.
 */
export function materiaisGarra() {
  const { cor, brilho } = texturasPlacas();
  return {
    placas: new THREE.MeshStandardMaterial({
      color: 0xa9b0b9, map: cor, emissive: 0x46e8ff, emissiveMap: brilho, emissiveIntensity: 1,
      metalness: 0.5, roughness: 0.55, flatShading: true,
    }),
    tubo: new THREE.MeshStandardMaterial({ color: 0xaab3bd, metalness: 0.7, roughness: 0.28, flatShading: true }),
    escuro: new THREE.MeshStandardMaterial({ color: 0x434a54, metalness: 0.6, roughness: 0.5, flatShading: true }),
    luz: new THREE.MeshBasicMaterial({ color: 0x5cefff, toneMapped: false }),
  };
}

/** Bolinha macia para as faíscas (canvas de 32 px). */
function texturaFaisca() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,0.7)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** Mola amortecida guardada em v[i] (posição) e v[i+1] (velocidade), em passos curtos (estável a 30 fps). */
export function mola(v, i, alvo, w, z, dt) {
  const n = Math.ceil(dt * 120);
  const h = dt / Math.max(n, 1);
  for (let k = 0; k < n; k++) {
    v[i + 1] += (w * w * (alvo - v[i]) - 2 * z * w * v[i + 1]) * h;
    v[i] += v[i + 1] * h;
  }
}

const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function criarGarra(cena, mundo, jogador) {
  const M = materiaisGarra();
  const CIANO = new THREE.Color(0x5cefff);

  // ---------- braço telescópico: 6 tubos (InstancedMesh: 3 chamadas de desenho) ----------
  const N = 6;
  const COLAPSADO = 0.05;                   // tubo recolhido: só o anel aparece
  const MAX_TUBO = (ALCANCE + 0.6) / N;     // quanto cada tubo estica
  const raios = Array.from({ length: N }, (_, k) => THREE.MathUtils.lerp(0.05, 0.027, k / (N - 1)));
  const geoTubo = new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, 0.5, 0);
  const tubos = new THREE.InstancedMesh(geoTubo, M.tubo, N);
  const aneis = new THREE.InstancedMesh(geoTubo, M.escuro, N);
  const faixas = new THREE.InstancedMesh(geoTubo, new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  for (let k = 0; k < N; k++) faixas.setColorAt(k, CIANO);
  for (const m of [tubos, aneis, faixas]) m.frustumCulled = false;

  // ---------- cabeça: carcaça sextavada, lente ciano e 3 dedos de 2 falanges ----------
  const cabeca = new THREE.Group();
  const carcaca = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.11, 6), M.placas);
  const traseira = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.066, 0.06, 6).translate(0, -0.08, 0), M.escuro);
  const lenteMat = M.luz.clone();
  const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 6).translate(0, 0.062, 0), lenteMat);
  cabeca.add(carcaca, traseira, lente);
  const geoFalange = new THREE.BoxGeometry(0.034, 0.12, 0.042).translate(0, 0.06, 0);
  const geoUnha = new THREE.CylinderGeometry(0.004, 0.019, 0.09, 4).rotateY(Math.PI / 4).translate(0, 0.045, 0);
  const dedos = []; // {p: falange, d: unha}; rotation.z positivo fecha o dedo
  for (let i = 0; i < 3; i++) {
    const giro = new THREE.Object3D();
    giro.rotation.y = (i / 3) * Math.PI * 2;
    const p = new THREE.Mesh(geoFalange, M.placas);
    p.position.set(0.058, 0.045, 0);
    const d = new THREE.Mesh(geoUnha, M.escuro);
    d.position.y = 0.12;
    p.add(d);
    giro.add(p);
    cabeca.add(giro);
    dedos.push({ p, d });
  }
  // [pos, vel] da falange e da unha de cada dedo
  const angDedos = new Float32Array(3 * 4);

  // ---------- faíscas (partículas reaproveitadas) e onda de choque ----------
  const MAX_F = 40;
  const fPos = new Float32Array(MAX_F * 3), fCor = new Float32Array(MAX_F * 3);
  const fVel = new Float32Array(MAX_F * 3), fVida = new Float32Array(MAX_F), fVidaMax = new Float32Array(MAX_F);
  const fBase = new Float32Array(MAX_F * 3); // cor de cada faísca
  const geoF = new THREE.BufferGeometry();
  geoF.setAttribute("position", new THREE.BufferAttribute(fPos, 3).setUsage(THREE.DynamicDrawUsage));
  geoF.setAttribute("color", new THREE.BufferAttribute(fCor, 3).setUsage(THREE.DynamicDrawUsage));
  const faiscas = new THREE.Points(geoF, new THREE.PointsMaterial({
    size: 0.11, map: texturaFaisca(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  faiscas.frustumCulled = false;
  faiscas.visible = false;
  const choque = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 16), new THREE.MeshBasicMaterial({
    color: 0x7ff3ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  choque.visible = false;
  let tChoque = 1;

  cabeca.visible = tubos.visible = aneis.visible = faixas.visible = false;
  cena.add(tubos, aneis, faixas, cabeca, faiscas, choque);
  // a garra não projeta sombra: o mapa de sombras só é refeito quando algo
  // anda (mundo.js), e a garra anda o tempo todo enquanto está fora
  for (const o of [tubos, aneis, faixas, cabeca, faiscas, choque]) o.traverse((f) => { f.userData.semSombra = true; });

  const COR_FAISCA = {
    madeira: [[1, 0.75, 0.35], [1, 0.95, 0.7]],
    metal: [[0.55, 0.95, 1], [1, 1, 1]],
    parede: [[1, 0.6, 0.25], [1, 0.85, 0.5]],
  };
  function soltarFaiscas(p, normal, n, tipo) {
    const [c1, c2] = COR_FAISCA[tipo] ?? COR_FAISCA.madeira;
    for (let i = 0; i < MAX_F && n > 0; i++) {
      if (fVida[i] > 0) continue;
      n--;
      const v = 1.5 + Math.random() * 3.5;
      // em leque saindo da face, com um pouco de sobe
      fVel[i * 3] = (normal.x * 0.9 + (Math.random() * 2 - 1) * 0.8) * v;
      fVel[i * 3 + 1] = (normal.y * 0.9 + (Math.random() * 2 - 1) * 0.8 + 0.6) * v;
      fVel[i * 3 + 2] = (normal.z * 0.9 + (Math.random() * 2 - 1) * 0.8) * v;
      fPos[i * 3] = p.x; fPos[i * 3 + 1] = p.y; fPos[i * 3 + 2] = p.z;
      fVida[i] = fVidaMax[i] = 0.18 + Math.random() * 0.3;
      const c = Math.random() < 0.5 ? c1 : c2;
      fBase[i * 3] = c[0]; fBase[i * 3 + 1] = c[1]; fBase[i * 3 + 2] = c[2];
    }
    faiscas.visible = true;
  }
  function atualizarFaiscas(dt) {
    if (!faiscas.visible) return;
    let vivas = 0;
    const arrasto = Math.exp(-3 * dt);
    for (let i = 0; i < MAX_F; i++) {
      if (fVida[i] <= 0) { fCor[i * 3] = fCor[i * 3 + 1] = fCor[i * 3 + 2] = 0; continue; }
      fVida[i] -= dt;
      fVel[i * 3 + 1] -= 14 * dt;
      for (let e = 0; e < 3; e++) { fVel[i * 3 + e] *= arrasto; fPos[i * 3 + e] += fVel[i * 3 + e] * dt; }
      // esfria: do branco/amarelo ao laranja, apagando (mistura aditiva: preto some)
      const f = Math.max(0, fVida[i] / fVidaMax[i]);
      const k = f * f * 1.4;
      fCor[i * 3] = fBase[i * 3] * k; fCor[i * 3 + 1] = fBase[i * 3 + 1] * k * f; fCor[i * 3 + 2] = fBase[i * 3 + 2] * k * f;
      vivas++;
    }
    geoF.attributes.position.needsUpdate = true;
    geoF.attributes.color.needsUpdate = true;
    if (vivas === 0) faiscas.visible = false;
  }

  // ---------- estado da mecânica ----------
  let estado = "parada";
  let comp = 0;
  let alvo = null;
  let parado = 0;
  let tVolta = 0;
  const dir = new THREE.Vector3();
  const ponta = new THREE.Vector3();
  const presa = new THREE.Vector3(); // ponto de contato, relativo ao centro do alvo
  const ombro = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const puxao = new THREE.Vector3(); // velocidade do gancho (vetor só dele: tmp é reaproveitado)
  const mirado = new THREE.Vector3(NaN, 0, 0); // ponto que a mira acertou no disparo
  const velMola = new THREE.Vector3(); // velocidade do objeto segurado (mola)
  const antes = new THREE.Vector3(), p0 = new THREE.Vector3();
  const normal = new THREE.Vector3();

  // efeitos que a mecânica dispara
  let flash = 0;          // brilho do impacto (decai)
  let amp = 0;            // amplitude da ondulação do cabo (m)
  let tempo = 0, tEstado = 0, estadoVisual = "parada";
  const relaxando = [];   // objetos soltos voltando a ficar retos

  function impacto(tipo, corpo) {
    normalCaixa(corpo, ponta, normal);
    soltarFaiscas(ponta, normal, tipo === "parede" ? 12 : 22, tipo);
    choque.position.copy(ponta).addScaledVector(normal, 0.02);
    choque.lookAt(tmp.copy(choque.position).add(normal));
    tChoque = 0;
    flash = tipo === "parede" ? 0.6 : 1;
    sons.impacto(tipo);
    if (tipo !== "parede") {
      sons.agarrar();
      for (let i = 0; i < 3; i++) angDedos[i * 4 + 1] += 9; // estalo: os dedos fecham com tudo
    }
  }

  /**
   * Leva o alvo na direção de "delta" (no máximo "passo" metros). Se algo
   * bloquear o caminho na horizontal, ele sobe (até 1,6 m acima do ponto
   * desejado) para passar por cima, e depois desce. Devolve false se não andou.
   */
  function levitar(delta, passo) {
    antes.copy(alvo.pos);
    const len = delta.length();
    if (len > passo) delta.multiplyScalar(passo / len);
    const horiz = Math.hypot(delta.x, delta.z);
    mundo.mover(alvo, delta);
    const andou = Math.hypot(alvo.pos.x - antes.x, alvo.pos.z - antes.z);
    if (horiz > 0.002 && andou < horiz * 0.5) alvo.subir = Math.min(1.6, alvo.subir + passo * 1.5);
    else alvo.subir = Math.max(0, alvo.subir - passo * 0.4);
    return alvo.pos.distanceTo(antes) > passo * 0.05 || len < 0.01;
  }

  function voltar() {
    if (estado === "agarrada" && jogador.gancho) {
      // soltou pendurado perto da âncora: impulso para subir na beirada
      tmp.subVectors(ponta, jogador.corpo.pos);
      if (tmp.length() < 1.6) {
        tmp.y = 0;
        tmp.normalize();
        jogador.corpo.vel.set(tmp.x * 3.2, 8.2, tmp.z * 3.2);
      }
    }
    if (alvo && alvo.tipo === "caixa") {
      alvo.segurado = false;
      alvo.puxada = false;
      alvo.ignorar = null;
      alvo.vel.copy(jogador.corpo.vel).multiplyScalar(0.5);
      alvo.vel.y = Math.max(alvo.vel.y, 0);
      if (alvo.malha?.userData.rot0 && !relaxando.includes(alvo.malha)) relaxando.push(alvo.malha);
    }
    jogador.gancho = null;
    if (jogador.corda) { jogador.corda = null; jogador.voo = true; } // larga a corda: segue com o embalo
    alvo = null;
    tmp.subVectors(ponta, ombro);
    comp = tmp.length();
    if (comp > 1e-4) dir.copy(tmp).divideScalar(comp);
    estado = "voltando";
    tVolta = 0;
    amp = Math.min(0.24, 0.06 + comp * 0.03); // chicotada
    sons.servo(false);
    sons.retorno();
  }

  // ---------- visual: curva do cabo e matrizes ----------
  const Y = new THREE.Vector3(0, 1, 0);
  const eixo = new THREE.Vector3(), lado1 = new THREE.Vector3(), lado2 = new THREE.Vector3();
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), seg = new THREE.Vector3();
  const q = new THREE.Quaternion(), qGiro = new THREE.Quaternion();
  const mat = new THREE.Matrix4(), esc = new THREE.Vector3();
  const cor = new THREE.Color();
  const compTubos = new Float32Array(N);
  let lenCabo = 1, faseOnda = 0, tremor = 0, giro = 0, recuo = 0;

  /** Ponto do cabo a "s" metros do ombro, com a ondulação (zero nas duas pontas). */
  function pontoCabo(s, out) {
    out.copy(ombro).addScaledVector(eixo, s);
    const env = Math.sin(Math.PI * Math.min(1, s / lenCabo));
    if (amp > 1e-4) {
      out.addScaledVector(lado1, amp * env * Math.sin(2.3 * s - faseOnda));
      out.addScaledVector(lado2, amp * 0.5 * env * Math.cos(1.6 * s - faseOnda * 1.3));
    }
    if (tremor > 0) out.addScaledVector(lado1, tremor * env * Math.sin(s * 9 + tempo * 71));
    return out;
  }

  function atualizarVisual(dt) {
    const ativa = estado !== "parada";
    cabeca.visible = tubos.visible = aneis.visible = faixas.visible = ativa;
    jogador.garraAtiva?.(ativa);
    tempo += dt;
    if (estado !== estadoVisual) { estadoVisual = estado; tEstado = 0; } else tEstado += dt;
    flash = Math.max(0, flash - dt * 4);
    atualizarFaiscas(dt);
    if (tChoque < 1) {
      tChoque += dt / 0.2;
      const s = 0.06 + suave(tChoque) * 0.45;
      choque.scale.set(s, s, s);
      choque.material.opacity = Math.max(0, 1 - tChoque) * 0.9;
      choque.visible = tChoque < 1;
    }
    for (let i = relaxando.length - 1; i >= 0; i--) { // objetos soltos endireitando
      const m = relaxando[i], r0 = m.userData.rot0, k = 1 - Math.exp(-14 * dt);
      m.rotation.x += (r0.x - m.rotation.x) * k;
      m.rotation.z += (r0.z - m.rotation.z) * k;
      if (Math.abs(m.rotation.x - r0.x) + Math.abs(m.rotation.z - r0.z) < 0.002) {
        m.rotation.x = r0.x; m.rotation.z = r0.z;
        delete m.userData.rot0;
        relaxando.splice(i, 1);
      }
    }
    if (!ativa) return;

    // alvos de cada estado: ondulação, tremor, dedos (falange, unha), recuo da cabeça
    const preso = estado === "puxando" || estado === "segurando" || estado === "agarrada";
    let ampAlvo = 0, tremorAlvo = 0, aP, aD, velOnda = 18;
    if (estado === "indo") { ampAlvo = 0.07 * Math.min(1, comp / 1.5); aP = -0.85; aD = 0.15; giro += dt * 9; }
    else if (estado === "voltando") {
      velOnda = 34;
      const fecha = 1 - suave(comp / 1.2); // fecha ao chegar
      aP = THREE.MathUtils.lerp(-0.4, 0.25, fecha); aD = THREE.MathUtils.lerp(0.3, 0.7, fecha);
      giro -= dt * 6;
    } else if (estado === "segurando") { ampAlvo = 0.012; aP = 0.34; aD = 0.85; }
    else { tremorAlvo = estado === "agarrada" ? 0.004 : 0.006; aP = 0.34; aD = 0.88; }
    amp += (ampAlvo - amp) * (1 - Math.exp(-(estado === "voltando" ? 5 : 8) * dt));
    tremor += (tremorAlvo - tremor) * Math.min(1, dt * 10);
    faseOnda += dt * velOnda;
    recuo += ((preso ? 0.1 : 0) - recuo) * Math.min(1, dt * 20);
    for (let i = 0; i < 3; i++) {
      const vibra = estado === "indo" ? Math.sin(tempo * 23 + i * 2.1) * 0.06 : 0;
      mola(angDedos, i * 4, aP + vibra, 38, 0.32, dt);
      mola(angDedos, i * 4 + 2, aD, 38, 0.32, dt);
      dedos[i].p.rotation.z = angDedos[i * 4];
      dedos[i].d.rotation.z = angDedos[i * 4 + 2];
    }

    // eixo e laterais do cabo
    eixo.subVectors(ponta, ombro);
    lenCabo = Math.max(eixo.length(), 0.01);
    eixo.divideScalar(lenCabo);
    lado1.crossVectors(eixo, Y);
    if (lado1.lengthSq() < 1e-4) lado1.set(1, 0, 0);
    lado1.normalize();
    lado2.crossVectors(eixo, lado1);

    // comprimento de cada tubo: os da ponta (finos) saem primeiro
    let resto = lenCabo - N * COLAPSADO;
    if (resto < 0) compTubos.fill(lenCabo / N);
    else {
      for (let k = N - 1; k >= 0; k--) { const a = Math.min(MAX_TUBO - COLAPSADO, resto); compTubos[k] = COLAPSADO + a; resto -= a; }
      if (resto > 0) for (let k = 0; k < N; k++) compTubos[k] += resto / N;
    }

    let s = 0;
    for (let k = 0; k < N; k++) {
      const s0 = Math.max(0, s - 0.035), s1 = s + compTubos[k]; // cada tubo sai de dentro do anterior
      s = s1;
      pontoCabo(s0, pA);
      pontoCabo(s1, pB);
      seg.subVectors(pB, pA);
      const l = Math.max(seg.length(), 1e-3);
      q.setFromUnitVectors(Y, seg.divideScalar(l));
      const r = raios[k];
      mat.compose(pA, q, esc.set(r, l, r));
      tubos.setMatrixAt(k, mat);
      pA.copy(pB).addScaledVector(seg, -0.05);
      mat.compose(pA, q, esc.set(r * 1.3, 0.05, r * 1.3));
      aneis.setMatrixAt(k, mat);
      pA.addScaledVector(seg, 0.017);
      mat.compose(pA, q, esc.set(r * 1.38, 0.016, r * 1.38));
      faixas.setMatrixAt(k, mat);

      // pulsos de luz: na ida correm para a ponta; puxando, voltam da ponta para o braço
      const meio = s1 - compTubos[k] * 0.5;
      let luz = 0.5 + 0.12 * Math.sin(tempo * 3 + k);
      if (estado === "indo") luz += 1.1 * Math.exp(-((meio - tEstado * 16) ** 2) / 0.4);
      else if (estado === "puxando" || estado === "agarrada") {
        const p = lenCabo - ((tempo * 7) % (lenCabo + 1.5));
        luz += 0.9 * Math.exp(-((meio - p) ** 2) / 0.25) + 0.25;
      } else if (estado === "segurando") luz += 0.25 + 0.2 * Math.sin(tempo * 4 - k * 0.6);
      if (compTubos[k] < COLAPSADO * 2) luz *= 0.45; // anéis empilhados (recolhidos) brilham menos
      faixas.setColorAt(k, cor.copy(CIANO).multiplyScalar(luz + flash * 1.2));
    }
    tubos.instanceMatrix.needsUpdate = aneis.instanceMatrix.needsUpdate = faixas.instanceMatrix.needsUpdate = true;
    faixas.instanceColor.needsUpdate = true;

    // cabeça: na ponta, alinhada ao último tubo (chicoteia junto), girando enquanto voa
    qGiro.setFromAxisAngle(Y, giro);
    cabeca.quaternion.copy(q).multiply(qGiro);
    seg.set(0, 1, 0).applyQuaternion(q);
    cabeca.position.copy(ponta).addScaledVector(seg, -recuo);
    cabeca.scale.setScalar(0.85);
    lenteMat.color.copy(CIANO).multiplyScalar(1 + flash * 1.6 + (preso ? 0.25 + 0.2 * Math.sin(tempo * 9) : 0));
    M.placas.emissiveIntensity = 0.8 + flash * 2 + (estado === "indo" ? 0.4 : 0);
  }

  return {
    get estado() { return estado; },
    get emUso() { return estado !== "parada"; },
    get ponta() { return ponta; },
    alcance: ALCANCE,

    /**
     * Estica a garra na direção dada (vetor no mundo). Com "destino", ela
     * segue mirando nesse ponto enquanto estica: a mão do mascote sobe junto
     * com o braço, e a direção do disparo sozinha passaria por cima do alvo.
     */
    disparar(direcao, destino = null) {
      if (estado !== "parada") return false;
      dir.copy(direcao).normalize();
      if (destino) mirado.copy(destino); else mirado.set(NaN, 0, 0);
      comp = 0;
      estado = "indo";
      amp = 0;
      giro = 0;
      for (let i = 0; i < 3; i++) angDedos[i * 4 + 1] -= 6; // os dedos se abrem num tranco
      sons.disparo();
      return true;
    },

    /** Solta o que estiver segurando (ex.: ao pular pendurado). */
    soltar() { if (estado !== "parada" && estado !== "voltando") voltar(); },

    atualizar(dt, apertado) {
      jogador.origemGarra(ombro);
      const corpoJ = jogador.corpo;

      switch (estado) {
        case "indo": {
          if (!apertado) { ponta.copy(ombro).addScaledVector(dir, comp); voltar(); break; }
          if (!Number.isNaN(mirado.x)) dir.subVectors(mirado, ombro).normalize();
          comp = Math.min(ALCANCE, comp + VEL_IDA * dt);
          let melhor = null, tMelhor = Infinity;
          for (const c of mundo.corpos) {
            if (c === corpoJ) continue;
            const t = raioCaixa(ombro, dir, comp, c);
            if (t !== null && t < tMelhor) { tMelhor = t; melhor = c; }
          }
          if (melhor) {
            comp = tMelhor;
            ponta.copy(ombro).addScaledVector(dir, comp);
            if (melhor.tipo === "caixa" || melhor.tipo === "ancora") {
              alvo = melhor;
              presa.subVectors(ponta, alvo.pos);
              impacto(alvo.tipo === "ancora" ? "metal" : "madeira", alvo);
              sons.servo(true);
              if (alvo.tipo === "caixa") { alvo.puxada = true; alvo.subir = 0; parado = 0; estado = "puxando"; }
              else estado = "agarrada";
            } else if (melhor.tipo === "botao") {
              // botão de parede: a garra não pega, só aperta (liga ou desliga) e volta
              impacto("metal", melhor);
              melhor.acionar?.();
              voltar();
            } else { impacto("parede", melhor); voltar(); } // bateu em parede ou bloco fixo
          } else {
            ponta.copy(ombro).addScaledVector(dir, comp);
            if (comp >= ALCANCE) voltar();
          }
          break;
        }

        case "puxando": {
          if (!apertado) { voltar(); break; }
          // a caixa voa até o ponto na frente da mira (subindo por cima do que estiver no caminho)
          jogador.pontoSegurar(alvo, tmp);
          tmp.y += alvo.subir;
          tmp.sub(alvo.pos);
          const dist = tmp.length();
          if (dist <= 0.35 && alvo.subir < 0.05) {
            alvo.puxada = false;
            alvo.segurado = true;
            alvo.ignorar = corpoJ;
            estado = "segurando";
            // chega com metade do embalo: a mola amortece e ela balança um pouco
            velMola.copy(tmp).normalize().multiplyScalar(VEL_PUXA * 0.5);
            const m = alvo.malha;
            if (m) {
              const i = relaxando.indexOf(m);
              if (i >= 0) relaxando.splice(i, 1);
              if (!m.userData.rot0) m.userData.rot0 = { x: m.rotation.x, z: m.rotation.z };
            }
            sons.servo(false);
          } else {
            alvo.ignorar = corpoJ;
            p0.copy(alvo.pos);
            if (!levitar(tmp, VEL_PUXA * dt)) parado += dt; else parado = 0;
            // presa de verdade (nem subindo sai): desiste
            if (parado > 0.6 || p0.distanceTo(alvo.pos) > 50) { ponta.copy(alvo.pos).add(presa); voltar(); break; }
          }
          ponta.copy(alvo.pos).add(presa);
          break;
        }

        case "segurando": {
          if (!apertado) { voltar(); break; }
          // caixa flutuando na frente da mira, presa por uma mola: acompanha o
          // olhar com um pequeno atraso e balança de leve
          jogador.pontoSegurar(alvo, tmp);
          tmp.y += alvo.subir;
          tmp.sub(alvo.pos);
          velMola.addScaledVector(tmp, MOLA_K * dt).multiplyScalar(Math.exp(-MOLA_AMORT * dt));
          if (velMola.length() > 22) velMola.setLength(22);
          // assentou: para de vez (sem micro-movimentos que refariam as sombras a cada quadro)
          if (tmp.lengthSq() < 4e-6 && velMola.lengthSq() < 4e-4) velMola.set(0, 0, 0);
          tmp.copy(velMola).multiplyScalar(dt);
          p0.copy(alvo.pos);
          levitar(tmp, Math.max(tmp.length(), 12 * dt));
          // o que bateu em algo perde a velocidade naquele eixo
          if (dt > 0) velMola.subVectors(alvo.pos, p0).divideScalar(dt);
          alvo.vel.set(0, 0, 0);
          // balanço: inclina para o lado contrário ao movimento (só o visual)
          const m = alvo.malha;
          if (m?.userData.rot0) {
            const lim = 0.2, k = 1 - Math.exp(-10 * dt);
            const rx = THREE.MathUtils.clamp(velMola.z * 0.045, -lim, lim) + Math.sin(tempo * 2.3) * 0.025;
            const rz = THREE.MathUtils.clamp(-velMola.x * 0.045, -lim, lim) + Math.sin(tempo * 1.7 + 1) * 0.025;
            m.rotation.x += (m.userData.rot0.x + rx - m.rotation.x) * k;
            m.rotation.z += (m.userData.rot0.z + rz - m.rotation.z) * k;
          }
          // ficou presa longe (parede no meio): larga
          if (alvo.pos.distanceTo(corpoJ.pos) > 3.2) { voltar(); break; }
          tmp.subVectors(ombro, alvo.pos).normalize();
          ponta.copy(alvo.pos).addScaledVector(tmp, alvo.meia.x);
          break;
        }

        case "agarrada": {
          if (!apertado) { ponta.copy(alvo.pos).add(presa); voltar(); break; }
          ponta.copy(alvo.pos).add(presa);
          if (alvo.balanco) {
            // âncora de balanço (no teto): a garra vira uma corda; quem
            // balança é o main.js (gravidade, impulso e o limite da corda)
            // a corda sai do meio de baixo da âncora (o arco fica simétrico em volta dela)
            if (!jogador.corda) {
              const ponto = alvo.pos.clone();
              ponto.y -= alvo.meia.y;
              jogador.corda = { ponto, comp: ponto.distanceTo(corpoJ.pos) };
            }
            break;
          }
          // puxa para o ponto acertado, mas com os pés um pouco acima do topo
          // da âncora: o mascote passa por cima de bordas no caminho e fica
          // pendurado por cima dela (soltando, cai em cima, sem raspar na face)
          tmp.subVectors(ponta, corpoJ.pos);
          tmp.y = alvo.pos.y + alvo.meia.y + corpoJ.meia.y + 0.25 - corpoJ.pos.y;
          const dist = tmp.length();
          jogador.gancho = dist > 0.6 ? puxao.copy(tmp).multiplyScalar(VEL_GANCHO / dist) : puxao.set(0, 0, 0);
          break;
        }

        case "voltando": {
          // recolhe com aceleração: começa devagar (a chicotada) e chega num tranco
          tVolta += dt;
          const vel = VEL_VOLTA * (0.3 + 1.2 * suave(tVolta / 0.16));
          comp = Math.max(0, comp - vel * dt);
          ponta.copy(ombro).addScaledVector(dir, comp);
          if (comp <= 0.2) { estado = "parada"; sons.encaixe(); }
          break;
        }
      }

      atualizarVisual(dt);
    },
  };
}
