// Laço do jogo. Câmera em terceira pessoa, por cima do ombro do mascote,
// controlada pelo mouse. A garra vai para onde a mira (centro da tela)
// aponta, e o que ela segura flutua na frente da mira.
//
// As salas vêm uma depois da outra: pegar a engrenagem abre a porta e só
// então a próxima sala é montada; quando o jogador entra nela, a porta fecha
// atrás dele e a sala anterior é descarregada (sai da memória).
import * as THREE from "../vendor/three.module.min.js";
import { criarMundo, Corpo, GRAVIDADE, VAO } from "./mundo.js";
import { criarMascote } from "./mascote.js";
import { criarGarra } from "./garra.js";
import { criarControles } from "./controles.js";
import { FASES } from "./fases.js";
import { sons } from "./sons.js";
import { escolherQualidade, configurarRenderer } from "./graficos.js";
import { criarMenuGraficos } from "./menu-graficos.js";

const VEL_ANDAR = 5;
const VEL_PULO = 7.8;          // sobe ~1,15 m: a plataforma de 1,7 m pede uma caixa ou a garra
const COYOTE = 0.1;            // segundos para ainda pular depois de sair da beira
const BUFFER_PULO = 0.12;      // segundos que um pulo apertado antes de tocar o chão vale
const ALTURA_OLHOS = 0.55;     // acima do centro do corpo (olhos a ~1,27 m do chão)
const parametros = new URLSearchParams(location.search);
const NUM_FASE = THREE.MathUtils.clamp(parseInt(parametros.get("fase"), 10) || 1, 1, FASES.length);

// ---------- renderização ----------
const tela = document.getElementById("tela");
const toque = matchMedia("(pointer: coarse)").matches;
// nível de qualidade: baixa com resolução nativa, ou o que foi escolhido no menu de gráficos
const qualidade = escolherQualidade();
const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: qualidade.antialias, powerPreference: "default" });
configurarRenderer(renderer, qualidade); // tone mapping, sombras, resolução
renderer.autoClear = false;
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
camera.rotation.order = "YXZ";
cena.add(camera);
function redimensionar() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 85 : 70;
  camera.updateProjectionMatrix();
}
addEventListener("resize", redimensionar);
redimensionar();

// ---------- mundo, salas e mascote ----------
const mundo = criarMundo(cena, { renderer, qualidade });

/** Monta a sala da fase i centrada em z0; "entrada" é a porta de trás (a saída da sala anterior). */
function carregarFase(i, z0, entrada) {
  const def = FASES[i];
  const sala = mundo.criarSala({ z0, larg: def.larg, prof: def.prof, alt: def.alt, fosso: def.fosso, portaTras: entrada.x, portaFrente: def.saida, janela: def.janela !== false });
  const fase = def.montar(sala);
  fase.titulo = `Sala ${i + 1}`;
  const saida = mundo.criarPorta(def.saida, z0 - def.prof / 2 - VAO / 2);
  mundo.prepararMateriais(sala.objetos); // reflexos e filtragem conforme a qualidade
  return { i, def, sala, fase, entrada, saida, z0 };
}
let atual = carregarFase(NUM_FASE - 1, 0, mundo.criarPorta(0, FASES[NUM_FASE - 1].prof / 2 + VAO / 2));
let proxima = null; // montada quando a porta abre
mundo.definirSalaAtual(atual.sala);
const inicio = () => [atual.fase.inicio[0], 0, atual.fase.inicio[1] + atual.z0];
function mostrarFase() {
  document.querySelector(".fase").textContent = atual.fase.titulo; // sem objetivo nem dicas: descobrir faz parte
}
mostrarFase();
const mascote = await criarMascote(); // carrega modelos/lobo.glb
cena.add(mascote.raiz);

const jogador = {
  corpo: new Corpo({ pos: [inicio()[0], 0.72, inicio()[2]], tam: [0.62, 1.44, 0.62], tipo: "jogador" }),
  angulo: atual.fase.angulo,  // para onde olha (horizontal); π = fundo da sala
  inclinacao: -0.12,    // olhar para cima/baixo
  gancho: null,         // velocidade imposta pela garra presa numa âncora
  corda: null,          // {ponto, comp}: pendurado numa âncora de balanço
  voo: false,           // largou a corda e ainda não pousou: conserva o embalo
};
mundo.corpos.push(jogador.corpo);
mundo.sombraPara(jogador.corpo, 0.42);

const olhos = new THREE.Vector3();
const dirOlhar = new THREE.Vector3();
function atualizarOlhar() {
  const c = Math.cos(jogador.inclinacao);
  dirOlhar.set(Math.sin(jogador.angulo) * c, Math.sin(jogador.inclinacao), Math.cos(jogador.angulo) * c);
  olhos.copy(jogador.corpo.pos).y += ALTURA_OLHOS;
}
jogador.origemGarra = (v) => mascote.ombro(v);
jogador.pontoSegurar = (alvo, v) => v.copy(olhos).addScaledVector(dirOlhar, 1.1 + alvo.meia.x * 1.6);
jogador.garraAtiva = (ativa) => mascote.bracoEsticado(ativa);

const garra = criarGarra(cena, mundo, jogador);
const controles = criarControles(tela, {
  joystick: document.getElementById("joystick"),
  pino: document.getElementById("pino"),
  botaoPulo: document.getElementById("btn-pulo"),
  botaoGarra: document.getElementById("btn-garra"),
  aviso: document.getElementById("aviso"),
});


// ---------- câmera ----------
let camDist = 3.4;
const raycaster = new THREE.Raycaster();
const tmp = new THREE.Vector3();
const lado = new THREE.Vector3();

function posicionarCamera(dt) {
  atualizarOlhar();
  {
    // por cima do ombro direito, recuando se algo ficar no caminho
    lado.set(-Math.cos(jogador.angulo), 0, Math.sin(jogador.angulo));
    const base = tmp.copy(olhos).addScaledVector(lado, 0.5);
    base.y += 0.2;
    const atras = dirOlhar.clone().negate();
    raycaster.set(base, atras);
    raycaster.far = camDist;
    const bloqueio = raycaster.intersectObjects(mundo.malhasMira, false)[0];
    let dist = bloqueio ? Math.max(0.3, bloqueio.distance - 0.25) : camDist;
    // olhando para cima a câmera desceria abaixo do chão: aproxima ao longo da
    // própria linha (em vez de empurrar para cima, o que desalinhava a visão)
    const piso = jogador.corpo.pos.y - jogador.corpo.meia.y + 0.2;
    if (atras.y < -0.01) dist = Math.min(dist, Math.max(0.3, (base.y - piso) / -atras.y));
    camera.position.copy(base).addScaledVector(atras, dist);
    // perto demais: o mascote some, para a câmera não ficar dentro da cabeça
    mascote.raiz.visible = dist > 0.9;
  }
  camera.rotation.set(jogador.inclinacao, jogador.angulo + Math.PI, 0);
  camera.updateMatrixWorld();
}

// ---------- mira (centro da tela) ----------
const mira = document.getElementById("mira");
const centro = new THREE.Vector2(0, 0);
const origem = new THREE.Vector3();
let alvoMira = null; // {ponto, corpo}

function lerMira() {
  raycaster.setFromCamera(centro, camera);
  raycaster.far = 40;
  const perto = camera.position.distanceTo(olhos);
  alvoMira = null;
  for (const a of raycaster.intersectObjects(mundo.malhasMira, false)) {
    if (a.distance < perto) continue; // atrás do mascote
    alvoMira = { ponto: a.point, corpo: a.object.userData.corpo ?? null };
    break;
  }
  jogador.origemGarra(origem);
  const alcancavel = alvoMira?.corpo && ["caixa", "ancora", "botao"].includes(alvoMira.corpo.tipo)
    && alvoMira.ponto.distanceTo(origem) <= garra.alcance;
  mira.classList.toggle("alvo", !!alcancavel && garra.estado === "parada");
}

function dispararGarra() {
  jogador.origemGarra(origem);
  const destino = alvoMira ? alvoMira.ponto.clone() : camera.position.clone().addScaledVector(raycaster.ray.direction, 30);
  garra.disparar(destino.clone().sub(origem), alvoMira ? destino : null);
}

// ---------- interface ----------
const mensagem = document.getElementById("mensagem");
let tempoMensagem = 0;
function avisar(texto, segundos = 4) {
  mensagem.textContent = texto;
  mensagem.classList.add("visivel");
  tempoMensagem = segundos;
}
const fps = document.getElementById("fps"); // aparece com ?fps ou pelo menu de gráficos

// Engrenagem pega: a próxima sala é montada e a porta abre. Na última sala,
// a tela de fim (por enquanto).
const telaFim = document.getElementById("fim");
function abrirCaminho() {
  if (atual.i + 1 >= FASES.length) {
    telaFim.querySelector("h2").textContent = "Você passou por todas as salas!";
    telaFim.querySelector("p").textContent = "Por enquanto, é isso. Logo tem mais!";
    const botao = telaFim.querySelector("button");
    botao.textContent = "Jogar desde o começo";
    botao.onclick = () => { parametros.set("fase", 1); location.search = parametros.toString(); };
    telaFim.hidden = false;
    document.exitPointerLock?.();
    return;
  }
  const def = FASES[atual.i + 1];
  proxima = carregarFase(atual.i + 1, atual.z0 - atual.def.prof / 2 - VAO - def.prof / 2, atual.saida);
  atual.saida.abrir();
}

/** Chamado a cada quadro: fecha a porta quando o jogador entra na sala nova e descarrega a anterior. */
function atravessar() {
  if (!proxima) return;
  const porta = proxima.entrada;
  const dentro = jogador.corpo.pos.z < proxima.z0 + proxima.def.prof / 2 - 1.2;
  if (!dentro) { if (!porta.abrindo) porta.abrir(); return; } // voltou: a porta espera
  if (porta.abrindo) { porta.fechar(); return; }
  if (!porta.fechada) return;
  if (garra.emUso) garra.soltar();
  atual.sala.descarregar();
  atual.entrada.descarregar();
  atual = proxima;
  proxima = null;
  mundo.definirSalaAtual(atual.sala);
  mostrarFase();
}
fps.hidden = !parametros.has("fps");

// menu de gráficos (só pela tecla G): muda a qualidade ao vivo
criarMenuGraficos({
  qualidade, fps,
  aplicar(q) { configurarRenderer(renderer, q); mundo.aplicarQualidade(q); redimensionar(); },
});

// ---------- laço ----------
let noAr = 0, bufferPulo = 0;
const vel = new THREE.Vector3();
const dirAndar = new THREE.Vector3();
let anterior = performance.now(), quadros = 0, inicioFps = performance.now();

function quadro(agora) {
  const dt = Math.min((agora - anterior) / 1000, 1 / 30); // passo do jogo (limitado)
  anterior = agora;
  if (!fps.hidden) { // quadros por segundo de verdade (com o tempo real, não o passo limitado)
    quadros++;
    if (agora - inicioFps >= 500) { fps.textContent = `${Math.round(quadros * 1000 / (agora - inicioFps))} fps`; quadros = 0; inicioFps = agora; }
  }
  const e = controles.ler();
  const corpo = jogador.corpo;

  // olhar
  jogador.angulo += e.olharX;
  const [baixo, cima] = [-1.1, 0.9];
  jogador.inclinacao = THREE.MathUtils.clamp(jogador.inclinacao + e.olharY, baixo, cima);
  e.olharX = e.olharY = 0;
  if (e.zoom) { camDist = THREE.MathUtils.clamp(camDist + e.zoom * 0.5, 2, 7); e.zoom = 0; }

  // andar relativo ao olhar
  const fx = Math.sin(jogador.angulo), fz = Math.cos(jogador.angulo);
  dirAndar.set(fx * e.mover.y - fz * e.mover.x, 0, fz * e.mover.y + fx * e.mover.x);
  if (dirAndar.lengthSq() > 1) dirAndar.normalize();

  if (e.pulo) { bufferPulo = BUFFER_PULO; e.pulo = false; }
  bufferPulo = Math.max(0, bufferPulo - dt);
  noAr = corpo.noChao ? 0 : noAr + dt;

  const corda = jogador.corda;
  if (corda && !(corpo.noChao && corpo.pos.distanceTo(corda.ponto) < corda.comp - 0.05)) {
    // pendurado na corda: a gravidade balança, andar dá impulso, pular solta
    // (com um empurrão para cima) e largar o clique solta com o embalo
    corpo.vel.y -= GRAVIDADE * dt;
    corpo.vel.addScaledVector(dirAndar, 7 * dt);
    corpo.vel.multiplyScalar(Math.exp(-0.15 * dt));
    // corda esticada: a tensão anula o que puxaria para fora (a gravidade só faz girar)
    tmp.subVectors(corpo.pos, corda.ponto);
    if (tmp.length() >= corda.comp - 0.02) {
      tmp.normalize();
      const radial = corpo.vel.dot(tmp);
      if (radial > 0) corpo.vel.addScaledVector(tmp, -radial);
    }
    if (bufferPulo > 0) {
      garra.soltar();
      corpo.vel.y = Math.max(corpo.vel.y, 0) + 4.5;
      bufferPulo = 0;
    }
  } else if (jogador.gancho) {
    // preso numa âncora: a garra comanda; pular solta
    corpo.vel.copy(jogador.gancho);
    if (bufferPulo > 0) {
      garra.soltar();
      corpo.vel.set(dirAndar.x * VEL_ANDAR, VEL_PULO, dirAndar.z * VEL_ANDAR);
      bufferPulo = 0;
    }
  } else if (jogador.voo && !corpo.noChao) {
    // voando depois de largar a corda: só um pouco de controle no ar
    corpo.vel.addScaledVector(dirAndar, 4 * dt);
    corpo.vel.y -= GRAVIDADE * dt;
  } else {
    jogador.voo = false;
    const k = 1 - Math.exp(-(corpo.noChao ? 16 : 5) * dt);
    corpo.vel.x += (dirAndar.x * VEL_ANDAR - corpo.vel.x) * k;
    corpo.vel.z += (dirAndar.z * VEL_ANDAR - corpo.vel.z) * k;
    corpo.vel.y -= GRAVIDADE * dt;
    if (bufferPulo > 0 && noAr < COYOTE) {
      corpo.vel.y = VEL_PULO;
      bufferPulo = 0;
      noAr = COYOTE;
    }
  }
  mundo.mover(corpo, vel.copy(corpo.vel).multiplyScalar(dt));
  if (jogador.corda) {
    // a corda não deixa passar do comprimento (o de quando a garra prendeu)
    const c = jogador.corda;
    tmp.subVectors(corpo.pos, c.ponto);
    const d = tmp.length();
    if (d > c.comp) {
      tmp.divideScalar(d); // direção da corda, da âncora para o mascote
      const noChao = corpo.noChao;
      mundo.mover(corpo, vel.copy(tmp).multiplyScalar(c.comp - d));
      corpo.noChao ||= noChao;
      // o passo saiu em linha reta e a corda o trouxe de volta ao arco: a
      // velocidade gira junto, para a tangente, sem perder rapidez
      const rapidez = corpo.vel.length();
      tmp.subVectors(corpo.pos, c.ponto).normalize();
      corpo.vel.addScaledVector(tmp, -corpo.vel.dot(tmp));
      const tangente = corpo.vel.length();
      if (tangente > 1e-3) corpo.vel.multiplyScalar(rapidez / tangente);
    }
  }
  if (corpo.pos.y < -8) { garra.soltar(); const [x, , z] = inicio(); corpo.pos.set(x, 2, z); corpo.vel.set(0, 0, 0); } // caiu no fosso: volta ao começo da sala

  // mascote (visível em terceira pessoa)
  mascote.raiz.position.set(corpo.pos.x, corpo.pos.y - corpo.meia.y, corpo.pos.z);
  mascote.raiz.rotation.y = jogador.angulo;
  mascote.animar(dt, {
    velocidade: Math.hypot(corpo.vel.x, corpo.vel.z),
    noChao: corpo.noChao || !!jogador.gancho || !!jogador.corda,
    vy: corpo.vel.y,
    mirando: garra.emUso,
    garra: garra.estado,
    pontaGarra: garra.ponta,
    mira: alvoMira?.ponto,
    pendurado: !!jogador.gancho || !!jogador.corda,
  });

  // câmera, mira e garra
  if (!window.jogo?.cameraLivre) posicionarCamera(dt); // cameraLivre: para depurar e tirar fotos
  lerMira();
  if (e.disparo) { if (garra.estado === "parada") dispararGarra(); e.disparo = false; }
  garra.atualizar(dt, e.garra);
  mundo.passo(dt);
  atual.fase.atualizar?.(dt, { avisar });
  atravessar();

  // coletáveis
  for (const c of mundo.coletaveis) {
    if (c.pego || c.malha.position.distanceTo(corpo.pos) > c.raio + 0.4) continue;
    c.pego = true;
    c.malha.visible = false;
    sons.acerto();
    setTimeout(abrirCaminho, 700);
  }

  if (tempoMensagem > 0 && (tempoMensagem -= dt) <= 0) mensagem.classList.remove("visivel");

  renderer.clear();
  renderer.render(cena, camera);
  requestAnimationFrame(quadro);
}
requestAnimationFrame((t) => { anterior = t; quadro(t); });
avisar(toque
  ? "Joystick anda · arraste à direita para olhar · segure ✊ para a garra (arrastando, mira)"
  : "Mouse olha · WASD anda · Espaço pula · Clique estica a garra (segure)", 7);

// para os testes automáticos e para depurar no console
window.jogo = { jogador, garra, mundo, controles, camera, get fase() { return atual.fase; }, get atual() { return atual; }, get proxima() { return proxima; } };
