// O mascote do LoBoGames: modelo low-poly feito no Blender (tools/modelo_lobo.py
// gera modelos/lobo.glb), no estilo dos jogos de fim de PS2.
//
// O .glb traz uma malha só presa a um esqueleto, a oclusão/sujeira assada nas
// cores dos vértices e as animações feitas no Blender. Aqui:
//   * os materiais são trocados pelos do jogo (MeshStandardMaterial facetado,
//     com as texturas geradas em canvas e as cores dos vértices por cima);
//   * um AnimationMixer toca as animações em duas camadas (pernas e tronco),
//     com uma máquina de estados e transições suaves (crossfade);
//   * camadas procedurais por cima: o corpo vira para onde anda, inclina nas
//     acelerações e curvas, a cabeça olha para a mira, o braço robótico aponta
//     para a garra e a cauda, a ponta da cartola e as orelhas balançam em molas.
// Ele olha para +Z e os pés ficam em y = 0. O braço direito é o robótico.
//
// ---------------------------------------------------------------------------
// API
//   const mascote = await criarMascote();
//   mascote.raiz               THREE.Group: posicione e gire (rotation.y) como antes
//   mascote.ombro(v)           ponto do mundo de onde a garra sai (o "bocal", na
//                              ponta do antebraço robótico); devolve v
//   mascote.bracoEsticado(b)   true: esconde o punho (a garra é ele, esticado)
//   mascote.animar(dt, params) uma vez por quadro, depois de posicionar a raiz
//
// params (os quatro primeiros são os de sempre; os outros são opcionais e, se
// não vierem, o mascote se vira só com os antigos):
//   velocidade  número   velocidade horizontal (m/s)
//   noChao      bool     pisando em algo (main.js passa true também pendurado)
//   vy          número   velocidade vertical (m/s)
//   mirando     bool     garra em uso (garra.emUso); só usado se `garra` não vier
//   garra       string   estado da garra: "parada" | "indo" | "puxando" |
//                        "segurando" | "agarrada" | "voltando"  (garra.estado)
//   pontaGarra  Vector3  onde está a ponta da garra (garra.ponta): o braço
//                        robótico aponta para ela
//   mira        Vector3  ponto do mundo para onde o jogador mira: a cabeça olha
//                        para ele (e o braço, se pontaGarra não vier)
//   pendurado   bool     preso numa âncora; se não vier, vale garra === "agarrada"
//
// Em main.js, por exemplo:
//   mascote.animar(dt, {
//     velocidade: Math.hypot(corpo.vel.x, corpo.vel.z),
//     noChao: corpo.noChao || !!jogador.gancho,
//     vy: corpo.vel.y,
//     mirando: garra.emUso,
//     garra: garra.estado,
//     pontaGarra: garra.ponta,
//     mira: alvoMira?.ponto,   // pode faltar: aí ele não vira a cabeça
//     pendurado: !!jogador.gancho,
//   });
// ---------------------------------------------------------------------------
import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js";
import { texturaPelo, texturaTecido, texturaBranco, texturaPlacas } from "./texturas.js";

const VEL_CORRIDA = 3.4;    // velocidade em que a animação "correr" toca em 1×
const LIMITE_PARADO = 0.35; // abaixo disso (m/s) ele está parado
const CORRENDO_RAPIDO = 2.5; // aterrissando acima disso, não para: só achata

// Ossos de cada camada: as pernas (com o quadril e a cauda) tocam a locomoção;
// do tronco para cima toca a garra quando ela está em uso.
const OSSOS_TRONCO = new Set(["tronco", "cabeca", "orelha_L", "orelha_R", "chapeu", "copa_ponta",
  "ombro_L", "cotovelo_L", "mao_L", "ombro_R", "cotovelo_R", "punho_R", "bocal"]);
const UMA_VEZ = new Set(["pular", "aterrissar", "garra_esticar"]);
const ANIMACOES = ["parado", "correr", "pular", "caindo", "aterrissar", "garra_esticar", "garra_segurar", "garra_puxar", "pendurado"];

// ---------- texturas novas (só do mascote) ----------
function canvasTextura(tam, desenhar) {
  const c = document.createElement("canvas");
  c.width = c.height = tam;
  desenhar(c.getContext("2d"), tam);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function semente(s) {
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Feltro roxo da cartola: fibras e manchas. */
function texturaFeltro() {
  return canvasTextura(128, (g, n) => {
    const r = semente(81);
    g.fillStyle = "#6a2a86";
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 1400; k++) {
      const x = r() * n, y = r() * n, a = r() * Math.PI;
      g.strokeStyle = r() > 0.5 ? `rgba(170, 120, 200, ${0.06 + r() * 0.1})` : `rgba(20, 0, 30, ${0.08 + r() * 0.14})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); g.stroke();
    }
    for (let k = 0; k < 7; k++) {
      const x = r() * n, y = r() * n, raio = 10 + r() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, raio);
      gr.addColorStop(0, "rgba(25, 10, 30, .22)");
      gr.addColorStop(1, "rgba(0, 0, 0, 0)");
      g.fillStyle = gr;
      g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
    }
  });
}

/** Metal do braço: chapa escovada com riscos, emendas e parafusos. */
function texturaMetalBraco() {
  return canvasTextura(128, (g, n) => {
    const r = semente(91);
    g.fillStyle = "#b4bcc6";
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y++) { // escovado
      g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "40,46,54"}, ${r() * 0.07})`;
      g.fillRect(0, y, n, 1);
    }
    g.strokeStyle = "rgba(40, 46, 54, .35)";
    for (let k = 0; k < 26; k++) { // riscos
      const x = r() * n, y = r() * n, a = (r() - 0.5) * 0.8, c = 4 + r() * 16;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * c, y + Math.sin(a) * c); g.stroke();
    }
    g.fillStyle = "rgba(30, 34, 40, .55)"; // emendas
    g.fillRect(0, 62, n, 2);
    g.fillRect(62, 0, 2, n);
    for (const [x, y] of [[8, 8], [120, 8], [8, 120], [120, 120], [56, 56], [72, 72]]) { // parafusos
      g.fillStyle = "rgba(25, 28, 34, .7)";
      g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255, 255, 255, .35)";
      g.fillRect(x - 1.5, y - 1.5, 1.5, 1.5);
    }
  });
}

function materiais() {
  const rep = (f) => { const t = f(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const base = { flatShading: true, vertexColors: true };
  const pano = (o) => new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...base, ...o });
  const metal = (o) => new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.7, ...base, ...o });
  // decalques (olho, boca...) ficam colados na cabeça: empurrados para a frente na profundidade
  const decalque = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const metalBraco = rep(texturaMetalBraco);
  return {
    pelo: pano({ map: rep(texturaPelo), roughness: 0.88 }),
    branco: pano({ map: rep(texturaBranco) }),
    macacao: pano({ map: rep(texturaTecido) }),
    cartola: pano({ map: texturaFeltro(), roughness: 0.9 }),
    faixa: pano({ color: 0x18151c, roughness: 0.7 }),
    sola: pano({ color: 0x1c1b1f, roughness: 0.75 }),
    boca: pano({ color: 0x4a1220, roughness: 0.6, ...decalque }),
    lingua: pano({ color: 0xd8607c, roughness: 0.5, ...decalque }),
    pupila: pano({ color: 0x0b0a0e, roughness: 0.25, ...decalque }),
    brilho: new THREE.MeshBasicMaterial({ color: 0xffffff, ...decalque }),
    placas: metal({ map: rep(texturaPlacas), metalness: 0.55, roughness: 0.42 }),
    metal: metal({ map: metalBraco }),
    metalEscuro: metal({ color: 0x6a7380, map: metalBraco, roughness: 0.45 }),
    verde: metal({ color: 0x2f9a44, metalness: 0.2, roughness: 0.3 }),
    ciano: new THREE.MeshStandardMaterial({ color: 0x47e8ff, emissive: 0x2bd4f0, emissiveIntensity: 1.6,
      roughness: 0.3, metalness: 0, flatShading: true }),
  };
}

// ---------- utilidades ----------
class Mola {
  constructor(rigidez, amortecimento) { this.k = rigidez; this.c = amortecimento; this.x = 0; this.v = 0; }
  passo(dt, forca) {
    this.v += (forca - this.k * this.x - this.c * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // para (-π, π]
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

export async function criarMascote() {
  const gltf = await new GLTFLoader().loadAsync(new URL("../modelos/lobo.glb", import.meta.url).href);
  const raiz = new THREE.Group();
  const modelo = gltf.scene; // gira dentro da raiz para o lado em que ele anda
  raiz.add(modelo);

  const M = materiais();
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    const original = o.material;
    o.material = M[original.name] ?? new THREE.MeshStandardMaterial({ color: original.color, flatShading: true });
    // o .glb vem sem normais (o sombreamento é por face); estas servem só às sombras
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.frustumCulled = false;
    o.castShadow = true;
    o.receiveShadow = true;
  });

  const no = (nome) => {
    const o = modelo.getObjectByName(nome);
    if (!o) throw new Error(`modelos/lobo.glb: falta o osso "${nome}"`);
    return o;
  };
  const ossos = {};
  for (const nome of ["raiz", "corpo", "cabeca", "ombro_R", "punho_R", "bocal",
    "cauda", "cauda_2", "copa_ponta", "orelha_L", "orelha_R"]) ossos[nome] = no(nome);
  const todosOssos = [];
  modelo.traverse((o) => { if (o.isBone) todosOssos.push({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }); });

  // referência da pose de descanso (a raiz ainda está na origem, sem giro)
  modelo.updateMatrixWorld(true);
  const qTmp = new THREE.Quaternion();
  const frenteCabeca = new THREE.Vector3(0, 0, 1).applyQuaternion(ossos.cabeca.getWorldQuaternion(qTmp).invert());

  // ---------- animações: cada clipe vira dois, um para cada camada ----------
  const mixer = new THREE.AnimationMixer(modelo);
  const nomeOsso = (trilha) => trilha.name.slice(0, trilha.name.lastIndexOf("."));
  const camadas = { pernas: { acoes: {}, nome: null, acao: null }, tronco: { acoes: {}, nome: null, acao: null } };
  const duracao = {};
  for (const clipe of gltf.animations) {
    duracao[clipe.name] = clipe.duration;
    for (const [camada, doTronco] of [["pernas", false], ["tronco", true]]) {
      const trilhas = clipe.tracks.filter((tr) => OSSOS_TRONCO.has(nomeOsso(tr)) === doTronco);
      const a = mixer.clipAction(new THREE.AnimationClip(`${clipe.name}_${camada}`, clipe.duration, trilhas));
      if (UMA_VEZ.has(clipe.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      camadas[camada].acoes[clipe.name] = a;
    }
  }
  for (const n of ANIMACOES) if (!duracao[n]) throw new Error(`modelos/lobo.glb: falta a animação "${n}"`);

  /** Troca a animação de uma camada, com crossfade; "junto" acerta o tempo com outra ação. */
  function tocar(camada, nome, fade, junto = null) {
    const c = camadas[camada];
    if (c.nome === nome) return;
    const nova = c.acoes[nome];
    nova.reset();
    nova.setEffectiveWeight(1);
    if (junto) nova.time = junto.time;
    nova.play();
    if (c.acao) nova.crossFadeFrom(c.acao, fade, false);
    c.nome = nome;
    c.acao = nova;
  }
  const terminou = (a) => a.time >= a.getClip().duration - 1e-3;
  tocar("pernas", "parado", 0);
  tocar("tronco", "parado", 0, camadas.pernas.acao);

  // ---------- estado ----------
  let t = 0, esticado = false, primeiro = true;
  let loco = "parado";            // locomoção: parado, correr, pular, caindo, aterrissar
  let tempoAr = 0, menorVy = 0, restoAterrissar = 0;
  let yawModelo = 0;              // para onde o corpo olha, no mundo
  let pesoBraco = 0, pesoCabeca = 0;
  let achatar = 0;                // achatamento procedural (aterrissagem correndo)
  let checarAmbiente = 0;
  const posAnt = new THREE.Vector3(), vel = new THREE.Vector3(), velAnt = new THREE.Vector3();
  const acel = new THREE.Vector3(); // aceleração suavizada, no referencial do corpo
  const olharSuave = new THREE.Vector3(0, 0, 1);
  const molas = {
    inclinaFrente: new Mola(90, 11), inclinaLado: new Mola(90, 11),
    caudaX: new Mola(70, 5), caudaY: new Mola(70, 5),
    chapeuX: new Mola(110, 6), chapeuZ: new Mola(110, 6),
    orelhas: new Mola(160, 9), orelhasX: new Mola(160, 9),
  };
  const ombroMundo = new THREE.Vector3();

  // vetores e quatérnios de trabalho
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  const qPai = new THREE.Quaternion(), qLocal = new THREE.Quaternion(), qGiro = new THREE.Quaternion();
  const qModelo = new THREE.Quaternion(), qId = new THREE.Quaternion();
  const EIXO_X = new THREE.Vector3(1, 0, 0), EIXO_Y = new THREE.Vector3(0, 1, 0), EIXO_Z = new THREE.Vector3(0, 0, 1);

  /** Aplica ao osso uma rotação dada no espaço do mundo (em torno da articulação dele). */
  function girarMundo(osso, q, peso = 1) {
    osso.parent.getWorldQuaternion(qPai);
    qLocal.copy(qPai).invert().multiply(q).multiply(qPai);
    if (peso < 1) qLocal.slerpQuaternions(qId, qLocal, peso);
    osso.quaternion.premultiply(qLocal);
    osso.updateMatrixWorld(true);
  }
  /** Gira o osso em torno de um eixo do referencial do corpo (x: esquerda dele, y: cima, z: frente). */
  function girarNoCorpo(osso, eixo, ang) {
    if (Math.abs(ang) < 1e-4) return;
    v4.copy(eixo).applyQuaternion(qModelo);
    girarMundo(osso, qGiro.setFromAxisAngle(v4, ang));
  }

  /** Metal sem reflexo do ambiente fica escuro demais: alivia se a cena não tiver environment. */
  function ajustarAoAmbiente() {
    let cena = raiz;
    while (cena.parent) cena = cena.parent;
    const tem = !!cena.environment;
    M.metal.metalness = M.metalEscuro.metalness = tem ? 0.7 : 0.35;
    M.placas.metalness = tem ? 0.55 : 0.3;
  }

  return {
    raiz,
    /** Ponto do mundo de onde a garra sai do braço robótico. */
    ombro(destino = ombroMundo) { return ossos.bocal.getWorldPosition(destino); },
    /** Esconde o punho enquanto a garra está esticada (a garra é ele). */
    bracoEsticado(sim) {
      esticado = !!sim;
      ossos.punho_R.scale.setScalar(esticado ? 1e-4 : 1);
    },
    animar(dt, params) {
      const { velocidade = 0, noChao = true, vy = 0, mirando = false } = params;
      const estadoGarra = params.garra ?? (mirando ? "segurando" : "parada");
      const pendurado = params.pendurado ?? estadoGarra === "agarrada";
      const garraAtiva = estadoGarra !== "parada";
      const alvoBraco = params.pontaGarra ?? params.mira ?? null;
      const alvoOlhar = params.mira ?? (garraAtiva ? params.pontaGarra : null) ?? null;
      t += dt;
      if ((checarAmbiente -= dt) <= 0) { ajustarAoAmbiente(); checarAmbiente = 1; }

      // ---------- movimento no mundo (para virar, inclinar e as molas) ----------
      raiz.updateMatrixWorld(true);
      const yawRaiz = raiz.rotation.y;
      if (primeiro) { posAnt.copy(raiz.position); yawModelo = yawRaiz; primeiro = false; }
      if (dt > 0) {
        vel.subVectors(raiz.position, posAnt).divideScalar(dt);
        if (vel.lengthSq() > 900) vel.set(0, 0, 0); // teletransporte (renascer): ignora
      }
      posAnt.copy(raiz.position);
      v1.subVectors(vel, velAnt).divideScalar(Math.max(dt, 1e-3));
      velAnt.copy(vel);
      v1.clampLength(0, 30).applyAxisAngle(EIXO_Y, -yawModelo); // para o referencial do corpo
      acel.lerp(v1, 1 - Math.exp(-dt * 14));

      // ---------- para onde o corpo olha ----------
      const andando = velocidade > 0.6 && Math.hypot(vel.x, vel.z) > 0.4;
      let alvoYaw = yawModelo, rapidez = 10;
      if (garraAtiva || pendurado) { alvoYaw = yawRaiz; rapidez = 14; }      // de frente para a mira
      else if (andando) alvoYaw = Math.atan2(vel.x, vel.z);                  // para onde anda
      // parado, o corpo fica como está: dá para girar a câmera e olhar o mascote de frente
      yawModelo += angulo(alvoYaw - yawModelo) * (1 - Math.exp(-dt * rapidez));
      modelo.rotation.y = angulo(yawModelo - yawRaiz);

      // ---------- máquina de estados da locomoção ----------
      restoAterrissar -= dt;
      if (!noChao) {
        tempoAr += dt;
        menorVy = Math.min(menorVy, vy);
        if (loco !== "pular" && loco !== "caindo") {
          if (vy > 1.5) loco = "pular";
          else if (tempoAr > 0.12) loco = "caindo"; // degrau pequeno não conta
        } else if (loco === "pular" && (vy < -0.5 || terminou(camadas.pernas.acoes.pular))) loco = "caindo";
      } else {
        if (tempoAr > 0.2 && menorVy < -3) {
          if (velocidade < CORRENDO_RAPIDO && !garraAtiva) { loco = "aterrissar"; restoAterrissar = duracao.aterrissar; }
          else achatar = Math.min(1, -menorVy / 10);
        }
        tempoAr = 0;
        menorVy = 0;
        if (loco !== "aterrissar" || restoAterrissar <= 0 || velocidade > CORRENDO_RAPIDO) {
          loco = velocidade > LIMITE_PARADO ? "correr" : "parado";
        }
      }
      const fadeLoco = { pular: 0.08, caindo: 0.3, aterrissar: 0.05, correr: 0.18, parado: 0.25 }[loco];

      // ---------- camada do tronco: garra ou locomoção ----------
      let nomeTronco = loco;
      if (pendurado) nomeTronco = "pendurado";
      else if (garraAtiva) {
        const esticando = camadas.tronco.nome === "garra_esticar" && !terminou(camadas.tronco.acao);
        if (estadoGarra === "indo" && !camadas.tronco.nome.startsWith("garra")) nomeTronco = "garra_esticar";
        else if (esticando) nomeTronco = "garra_esticar"; // deixa o disparo terminar
        else if (estadoGarra === "puxando") nomeTronco = "garra_puxar";
        else nomeTronco = "garra_segurar";
      }
      // ---------- camada das pernas: locomoção (ou a pose da garra, parado no chão) ----------
      let nomePernas = loco;
      if (pendurado) nomePernas = "pendurado";
      else if (garraAtiva && noChao && velocidade < 0.6 && nomeTronco.startsWith("garra")) nomePernas = nomeTronco;

      const fade = (nome) => (nome === "pendurado" ? 0.25 : nome.startsWith("garra") ? 0.12 : fadeLoco);
      tocar("pernas", nomePernas, fade(nomePernas));
      tocar("tronco", nomeTronco, fade(nomeTronco), camadas.pernas.nome === nomeTronco ? camadas.pernas.acao : null);
      // corrida no ritmo da velocidade (as duas camadas juntas)
      const ritmo = limitar(velocidade / VEL_CORRIDA, 0.6, 1.8);
      camadas.pernas.acoes.correr.timeScale = ritmo;
      camadas.tronco.acoes.correr.timeScale = ritmo;

      // ---------- mixer (a partir do descanso: as camadas procedurais não acumulam) ----------
      for (const b of todosOssos) { b.o.position.copy(b.p); b.o.quaternion.copy(b.q); b.o.scale.copy(b.s); }
      mixer.update(dt);
      modelo.updateMatrixWorld(true);
      modelo.getWorldQuaternion(qModelo);

      // ---------- inclinação na aceleração e nas curvas ----------
      const noAr = noChao ? 1 : 0.3;
      const fFrente = limitar(acel.z, -25, 25), fLado = limitar(acel.x, -25, 25), fCima = limitar(acel.y, -30, 30);
      const incF = molas.inclinaFrente.passo(dt, fFrente * 0.55 * noAr);
      const incL = molas.inclinaLado.passo(dt, -fLado * 0.55 * noAr);
      if (!pendurado) {
        girarNoCorpo(ossos.corpo, EIXO_X, limitar(incF / 90, -0.3, 0.3));
        girarNoCorpo(ossos.corpo, EIXO_Z, limitar(incL / 90, -0.3, 0.3));
      }

      // ---------- achatamento procedural ao aterrissar correndo ----------
      if (achatar > 0.001) {
        const s = Math.sin(achatar * Math.PI * 0.5);
        ossos.raiz.scale.multiply(v1.set(1 + 0.12 * s, 1 - 0.2 * s, 1 + 0.12 * s));
        achatar = Math.max(0, achatar - dt * 6);
      }

      // ---------- braço robótico apontando para a garra ----------
      const querBraco = (garraAtiva || pendurado) && alvoBraco;
      pesoBraco = querBraco ? Math.min(1, pesoBraco + dt * 12) : Math.max(0, pesoBraco - dt * 6);
      if (pesoBraco > 0.01 && alvoBraco) {
        ossos.ombro_R.getWorldPosition(v1);
        ossos.bocal.getWorldPosition(v2);
        const dist = v3.subVectors(alvoBraco, v1).length();
        if (dist > 0.3) {
          v2.sub(v1).normalize();
          v3.divideScalar(dist);
          girarMundo(ossos.ombro_R, qGiro.setFromUnitVectors(v2, v3), pesoBraco * limitar((dist - 0.3) / 0.3, 0, 1));
        }
      }

      // ---------- cabeça olhando para a mira ----------
      pesoCabeca += ((alvoOlhar ? 1 : 0) - pesoCabeca) * (1 - Math.exp(-dt * 6));
      if (pesoCabeca > 0.01) {
        ossos.cabeca.getWorldPosition(v1);
        if (alvoOlhar) olharSuave.lerp(v2.subVectors(alvoOlhar, v1).normalize(), 1 - Math.exp(-dt * 10)).normalize();
        ossos.cabeca.getWorldQuaternion(qTmp);
        const frente = v3.copy(frenteCabeca).applyQuaternion(qTmp);
        const ang = frente.angleTo(olharSuave);
        if (ang > 1e-3) {
          const atras = ang > 2.2 ? Math.max(0, (2.8 - ang) / 0.6) : 1; // muito para trás: desiste
          const MAX = 1.0; // gira no máximo ~57° além da animação
          qGiro.setFromUnitVectors(frente, olharSuave);
          girarMundo(ossos.cabeca, qGiro, pesoCabeca * 0.85 * atras * Math.min(1, MAX / ang));
        }
      }

      // ---------- molas: cauda, ponta da cartola e orelhas ----------
      const cX = molas.caudaX.passo(dt, -(fFrente * 0.6 + fCima * 0.5) * 2.0);
      const cY = molas.caudaY.passo(dt, fLado * 2.4);
      girarNoCorpo(ossos.cauda, EIXO_X, limitar(cX / 70, -0.6, 0.6));
      girarNoCorpo(ossos.cauda, EIXO_Y, limitar(cY / 70, -0.6, 0.6));
      girarNoCorpo(ossos.cauda_2, EIXO_Y, limitar(cY / 140, -0.4, 0.4));
      const hX = molas.chapeuX.passo(dt, -(fFrente + fCima * 0.7) * 3.0);
      const hZ = molas.chapeuZ.passo(dt, fLado * 3.0);
      girarNoCorpo(ossos.copa_ponta, EIXO_X, limitar(hX / 110, -0.5, 0.5));
      girarNoCorpo(ossos.copa_ponta, EIXO_Z, limitar(hZ / 110, -0.5, 0.5));
      const oZ = molas.orelhas.passo(dt, -fCima * 3.5);
      const oX = molas.orelhasX.passo(dt, -fFrente * 3.0);
      girarNoCorpo(ossos.orelha_L, EIXO_Z, limitar(oZ / 160, -0.5, 0.5));
      girarNoCorpo(ossos.orelha_R, EIXO_Z, limitar(-oZ / 160, -0.5, 0.5));
      girarNoCorpo(ossos.orelha_L, EIXO_X, limitar(oX / 160, -0.4, 0.4));
      girarNoCorpo(ossos.orelha_R, EIXO_X, limitar(oX / 160, -0.4, 0.4));

      // ---------- punho escondido com a garra esticada; olho pulsando de leve ----------
      if (esticado) ossos.punho_R.scale.setScalar(1e-4);
      M.ciano.emissiveIntensity = 1.5 + Math.sin(t * 4) * 0.3;
    },
  };
}
