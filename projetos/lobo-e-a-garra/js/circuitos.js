// Sala 4: circuitos lógicos. Botões na parede, que a garra liga e desliga ao
// acertar (ela não os pega). Nas paredes dos lados, quatro circuitos de uma
// porta só (AND, OR, NOT e XOR), sem nenhum texto: o jogador descobre o que
// cada símbolo faz testando. Na parede da frente, o desafio: acender a
// lâmpada de um circuito que junta as quatro.
//
// Tudo é barato: cada painel é um plano com uma textura desenhada em canvas
// (os símbolos das portas); por cima, só os fios (um material por sinal:
// aceso ou apagado), as lâmpadas e os botões.
import * as THREE from "../vendor/three.module.min.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { Corpo } from "./mundo.js";
import { sons } from "./sons.js";

const PORTA_W = 1.4, PORTA_H = 0.8; // tamanho de uma porta lógica desenhada no painel (m)
const FIO = 0.06;                   // largura dos fios (m)
const COR_APAGADO = new THREE.Color(0x26343d);
const COR_ACESO = new THREE.Color(0x3fe3ff).multiplyScalar(1.5);

const LOGICA = {
  AND: (a, b) => a && b,
  OR: (a, b) => a || b,
  XOR: (a, b) => a !== b,
  NOT: (a) => !a,
};

// ---------------------------------------------------------------------------
// Desenho no canvas. As medidas são em metros de parede; "M" converte.

/** Símbolo de porta lógica (padrão ANSI) com os terminais até as bordas. */
function desenharPorta(g, M, tipo, u, v) {
  const [cx, cy] = M.px(u, v), w = PORTA_W * M.ppm, h = PORTA_H * M.ppm;
  const x0 = cx - w * 0.28, x1 = cx + w * 0.28, cima = cy - h * 0.42, baixo = cy + h * 0.42;
  const fundoOU = (x) => x + w * 0.07; // onde a curva de trás do OR encosta nos terminais
  g.lineWidth = Math.max(2, M.ppm * 0.035);
  g.strokeStyle = "#d3dde3";
  g.fillStyle = "#28333b";
  g.lineJoin = "round";
  // terminais
  g.beginPath();
  const entradas = tipo === "NOT" ? [cy] : [cy - h * 0.25, cy + h * 0.25];
  const recuo = tipo === "OR" ? fundoOU(x0) : tipo === "XOR" ? fundoOU(x0 + w * 0.06) : x0;
  for (const y of entradas) { g.moveTo(cx - w / 2, y); g.lineTo(recuo, y); }
  g.moveTo(x1, cy); g.lineTo(cx + w / 2, cy);
  g.stroke();
  // corpo
  g.beginPath();
  if (tipo === "AND") {
    const r = (baixo - cima) / 2, meio = x1 - r;
    g.moveTo(x0, cima); g.lineTo(meio, cima); g.arc(meio, cy, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, baixo); g.closePath();
  } else if (tipo === "OR" || tipo === "XOR") {
    const a = tipo === "XOR" ? x0 + w * 0.06 : x0, c = a + (x1 - a) * 0.55;
    g.moveTo(a, cima); g.quadraticCurveTo(c, cima, x1, cy); g.quadraticCurveTo(c, baixo, a, baixo);
    g.quadraticCurveTo(a + w * 0.14, cy, a, cima); g.closePath();
  } else {
    const bola = h * 0.09;
    g.moveTo(x0, cima); g.lineTo(x1 - bola * 2, cy); g.lineTo(x0, baixo); g.closePath();
    g.fill(); g.stroke();
    g.beginPath(); g.arc(x1 - bola, cy, bola, 0, Math.PI * 2);
  }
  g.fill(); g.stroke();
  if (tipo === "XOR") { g.beginPath(); g.moveTo(x0 - w * 0.01, cima); g.quadraticCurveTo(x0 + w * 0.13, cy, x0 - w * 0.01, baixo); g.stroke(); }
}

/** Painel: plano na parede com a textura desenhada por "desenhar(g, M)". */
function painel(sala, parede, { u, v, w, h, ppm = 110 }, desenhar) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * ppm); c.height = Math.round(h * ppm);
  const g = c.getContext("2d");
  const M = { ppm, px: (pu, pv) => [(pu - (u - w / 2)) * ppm, ((v + h / 2) - pv) * ppm] };
  g.fillStyle = "#182026"; g.fillRect(0, 0, c.width, c.height);
  // grade fina, como placa de circuito
  g.strokeStyle = "rgba(63, 227, 255, .05)"; g.lineWidth = 1;
  for (let x = 0; x < c.width; x += ppm * 0.2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
  for (let y = 0; y < c.height; y += ppm * 0.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
  g.strokeStyle = "#4a5863"; g.lineWidth = ppm * 0.06; g.strokeRect(ppm * 0.03, ppm * 0.03, c.width - ppm * 0.06, c.height - ppm * 0.06);
  desenhar(g, M);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(parede.retangulo(u, v, w, h, 0.04), new THREE.MeshBasicMaterial({ map: t, color: 0xd0d0d0 }));
  m.userData.semSombra = true;
  sala.add(m);
}

// ---------------------------------------------------------------------------
// Peças 3D: botões, fios e lâmpadas.

/** Uma rede de sinais: botões (entradas) e portas (calculadas), na ordem em que dependem. */
function criarCircuito() {
  const nos = [];
  return {
    nos,
    no(calcular = null, valor = false) {
      const n = { valor, calcular, materiais: [], aoMudar: null };
      nos.push(n);
      return n;
    },
    /** Recalcula tudo; atualiza a cor dos fios e lâmpadas do que mudou. */
    atualizar() {
      for (const n of nos) {
        const novo = n.calcular ? n.calcular() : n.valor;
        n.valor = novo;
        if (novo === n.mostrado) continue;
        n.mostrado = novo;
        for (const [mat, apagado, aceso] of n.materiais) mat.color.copy(novo ? aceso : apagado);
        n.aoMudar?.(novo);
      }
    },
  };
}

/** Fio: polilinha [[u, v], ...] colada na parede, acesa quando o sinal "no" é 1. */
function fio(partes, parede, pontos, juncoes = []) {
  for (let i = 0; i < pontos.length - 1; i++) {
    const [u0, v0] = pontos[i], [u1, v1] = pontos[i + 1];
    const horizontal = Math.abs(v1 - v0) < 1e-6;
    const w = horizontal ? Math.abs(u1 - u0) + FIO : FIO, h = horizontal ? FIO : Math.abs(v1 - v0) + FIO;
    partes.push(parede.retangulo((u0 + u1) / 2, (v0 + v1) / 2, w, h, 0.05));
  }
  for (const [u, v] of juncoes) {
    const g = new THREE.CircleGeometry(FIO * 1.3, 12);
    g.rotateY(parede.rot);
    const p = parede.ponto(u, v, 0.052);
    partes.push(g.translate(p.x, p.y, p.z));
  }
}

function montarFios(sala, no, partes) {
  if (!partes.length) return;
  const mat = new THREE.MeshBasicMaterial({ color: COR_APAGADO, fog: false });
  no.materiais.push([mat, COR_APAGADO, COR_ACESO]);
  const m = new THREE.Mesh(mergeGeometries(partes), mat);
  m.userData.semSombra = true;
  sala.add(m);
}

const LAMPADA_APAGADA = new THREE.Color(0x3a2c14), LAMPADA_ACESA = new THREE.Color(0xffc24a).multiplyScalar(2.6);
function lampada(sala, no, parede, u, v, r) {
  const mat = new THREE.MeshBasicMaterial({ color: LAMPADA_APAGADA, fog: false });
  no.materiais.push([mat, LAMPADA_APAGADA, LAMPADA_ACESA]);
  const disco = new THREE.CircleGeometry(r, 24).rotateY(parede.rot);
  const p = parede.ponto(u, v, 0.062);
  const aro = new THREE.RingGeometry(r, r * 1.25, 24).rotateY(parede.rot);
  const p2 = parede.ponto(u, v, 0.056);
  sala.add(new THREE.Mesh(disco.translate(p.x, p.y, p.z), mat), new THREE.Mesh(aro.translate(p2.x, p2.y, p2.z), sala.materiais.acoClaro));
}

const TAMPA_DESLIGADA = new THREE.Color(0x8a1f14), TAMPA_LIGADA = new THREE.Color(0x3dff7a).multiplyScalar(1.6);
let geoBase = null, geoTampa = null;
/**
 * Botão de parede: chapa de aço e uma tampa que brilha (vermelha desligado,
 * verde ligado). Corpo do tipo "botao": a garra, ao acertar, chama acionar().
 */
function botao(sala, no, parede, u, v) {
  geoBase ??= new THREE.BoxGeometry(0.46, 0.46, 0.06);
  geoTampa ??= new THREE.CylinderGeometry(0.15, 0.17, 0.12, 20).rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: TAMPA_DESLIGADA });
  no.materiais.push([mat, TAMPA_DESLIGADA, TAMPA_LIGADA]);
  const grupo = new THREE.Group();
  const base = new THREE.Mesh(geoBase, sala.materiais.acoClaro);
  const tampa = new THREE.Mesh(geoTampa, mat);
  base.position.z = -0.12;
  tampa.position.z = -0.03;
  grupo.add(base, tampa);
  grupo.rotation.y = parede.rot;
  const pos = parede.ponto(u, v, 0.15);
  grupo.position.copy(pos);
  sala.add(grupo);
  const tam = Math.abs(parede.ao.x) > 0.5 ? [0.46, 0.46, 0.3] : [0.3, 0.46, 0.46];
  const corpo = sala.corpo(new Corpo({ pos: pos.toArray(), tam, tipo: "botao", malha: grupo }));
  for (const m of [base, tampa]) { m.userData.corpo = corpo; sala.miravel(m); }
  let afundado = 0;
  corpo.acionar = () => {
    no.valor = !no.valor;
    afundado = 1;
    sons.botao(no.valor);
  };
  corpo.animar = (dt) => {
    if (afundado <= 0) return;
    afundado = Math.max(0, afundado - dt * 5);
    tampa.position.z = -0.03 - 0.06 * Math.sin(afundado * Math.PI);
  };
  return corpo;
}

// ---------------------------------------------------------------------------

/** Exemplo de uma porta lógica numa parede lateral, centrado em u. */
function exemplo(sala, circuito, botoes, parede, tipo, u) {
  const v = 2.5, umaEntrada = tipo === "NOT";
  painel(sala, parede, { u, v, w: 4.6, h: 2.0, ppm: 128 }, (g, M) => desenharPorta(g, M, tipo, u, v));
  const a = circuito.no(), b = umaEntrada ? null : circuito.no();
  const s = circuito.no(umaEntrada ? () => LOGICA.NOT(a.valor) : () => LOGICA[tipo](a.valor, b.valor));
  const fa = [], fb = [], fs = [];
  if (umaEntrada) {
    botoes.push(botao(sala, a, parede, u - 1.8, v));
    fio(fa, parede, [[u - 1.55, v], [u - PORTA_W / 2, v]]);
  } else {
    botoes.push(botao(sala, a, parede, u - 1.8, 2.9), botao(sala, b, parede, u - 1.8, 2.1));
    fio(fa, parede, [[u - 1.55, 2.9], [u - 1.1, 2.9], [u - 1.1, v + 0.2], [u - PORTA_W / 2, v + 0.2]]);
    fio(fb, parede, [[u - 1.55, 2.1], [u - 1.1, 2.1], [u - 1.1, v - 0.2], [u - PORTA_W / 2, v - 0.2]]);
  }
  fio(fs, parede, [[u + PORTA_W / 2, v], [u + 1.5, v]]);
  montarFios(sala, a, fa);
  if (b) montarFios(sala, b, fb);
  montarFios(sala, s, fs);
  lampada(sala, s, parede, u + 1.75, v, 0.2);
}

export function salaDosCircuitos(sala) {
  const { frente, esquerda, direita } = sala.paredes;
  const circuito = criarCircuito();
  const botoes = [];

  // exemplos: AND e OR à esquerda de quem entra, NOT e XOR à direita
  exemplo(sala, circuito, botoes, esquerda, "AND", -3.5);
  exemplo(sala, circuito, botoes, esquerda, "OR", 3.5);
  exemplo(sala, circuito, botoes, direita, "NOT", 3.5);
  exemplo(sala, circuito, botoes, direita, "XOR", -3.5);

  // ---------- o desafio, na parede da frente ----------
  // lâmpada = ((A OR B) AND (NOT C)) AND (B XOR D); começa com A=0, B=C=D=1
  // (a porta de saída fica à direita, em x = 5; o painel ocupa o resto)
  const P = frente;
  const portas = [
    ["OR", -4.0, 3.6], ["NOT", -4.0, 2.35], ["XOR", -4.0, 1.3], ["AND", -1.6, 3.0], ["AND", 0.6, 2.2],
  ];
  painel(sala, P, { u: -2.35, v: 2.45, w: 10.1, h: 3.5, ppm: 100 }, (g, M) => {
    for (const [tipo, u, v] of portas) desenharPorta(g, M, tipo, u, v);
  });
  const A = circuito.no(), B = circuito.no(null, true), C = circuito.no(null, true), D = circuito.no(null, true);
  const g1 = circuito.no(() => A.valor || B.valor);
  const g2 = circuito.no(() => !C.valor);
  const g4 = circuito.no(() => B.valor !== D.valor);
  const g3 = circuito.no(() => g1.valor && g2.valor);
  const saida = circuito.no(() => g3.valor && g4.valor);
  const fios = new Map([A, B, C, D, g1, g2, g3, g4, saida].map((n) => [n, []]));
  fio(fios.get(A), P, [[-6.45, 3.8], [-4.7, 3.8]]);
  fio(fios.get(B), P, [[-6.45, 3.1], [-5.5, 3.1], [-5.5, 3.4], [-4.7, 3.4]], [[-5.5, 3.1]]);
  fio(fios.get(B), P, [[-5.5, 3.1], [-5.5, 1.5], [-4.7, 1.5]]);
  fio(fios.get(C), P, [[-6.45, 2.35], [-4.7, 2.35]]);
  fio(fios.get(D), P, [[-6.45, 1.1], [-4.7, 1.1]]);
  fio(fios.get(g1), P, [[-3.3, 3.6], [-2.8, 3.6], [-2.8, 3.2], [-2.3, 3.2]]);
  fio(fios.get(g2), P, [[-3.3, 2.35], [-2.8, 2.35], [-2.8, 2.8], [-2.3, 2.8]]);
  fio(fios.get(g4), P, [[-3.3, 1.3], [-0.4, 1.3], [-0.4, 2.0], [-0.1, 2.0]]);
  fio(fios.get(g3), P, [[-0.9, 3.0], [-0.6, 3.0], [-0.6, 2.4], [-0.1, 2.4]]);
  fio(fios.get(saida), P, [[1.3, 2.2], [1.72, 2.2]]);
  for (const [n, partes] of fios) montarFios(sala, n, partes);
  lampada(sala, saida, P, 2.0, 2.2, 0.28);
  [[A, 3.8], [B, 3.1], [C, 2.35], [D, 1.1]].forEach(([n, v]) => botoes.push(botao(sala, n, P, -6.7, v)));

  let resolvido = false;
  circuito.atualizar();
  return {
    titulo: "Sala 4",
    inicio: [0, 7],
    angulo: Math.PI,
    atualizar(dt) {
      for (const b of botoes) b.animar(dt);
      circuito.atualizar();
      if (!resolvido && saida.valor) { // acendeu: a engrenagem aparece na frente do painel
        resolvido = true;
        sons.acerto();
        sala.engrenagem([0.6, 1.4, -6.4]);
      }
    },
    // para os testes
    circuito: { A, B, C, D, saida },
  };
}
