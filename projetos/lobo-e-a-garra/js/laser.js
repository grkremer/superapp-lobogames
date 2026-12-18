// A sala do laser. Um emissor na parede da esquerda solta um feixe vermelho
// rente ao chão; o receptor fica na parede da direita, mais para o fundo,
// fora da linha do feixe. Duas caixas de espelho (um espelho na diagonal
// dentro de uma armação de aço) desviam o feixe em 90°: a garra as puxa e
// carrega como qualquer caixa. Tudo o que é sólido corta o feixe, inclusive
// uma caixa de madeira posta bem na frente do emissor e o próprio mascote.
// Feixe no receptor: a engrenagem aparece.
//
// O feixe anda só nos eixos X e Z. Ao entrar numa caixa de espelho, ele
// dobra no centro dela: quem vinha em +X sai em -Z e quem vinha em -Z sai em
// +X (e o contrário), como um espelho de 45°.
import * as THREE from "../vendor/three.module.min.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { Corpo } from "./mundo.js";
import { sons } from "./sons.js";

const ALTURA_FEIXE = 0.5;
const MAX_TRECHOS = 7;

/** Distância até a entrada do raio na caixa (método das placas), ou null. */
function raioCaixa(origem, dir, max, c) {
  let t0 = 0, t1 = max;
  for (const e of ["x", "y", "z"]) {
    const min = c.pos[e] - c.meia[e], maxE = c.pos[e] + c.meia[e];
    if (Math.abs(dir[e]) < 1e-8) {
      if (origem[e] <= min || origem[e] >= maxE) return null;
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

/** Caixa de espelho: armação de aço de 1 m e um espelho na diagonal (normal para -X -Z e +X +Z). */
function caixaDeEspelho(sala, pos) {
  const L = 1, h = L / 2, e = 0.07, arestas = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      arestas.push(new THREE.BoxGeometry(L, e, e).translate(0, a * (h - e / 2), b * (h - e / 2)));
      arestas.push(new THREE.BoxGeometry(e, L, e).translate(a * (h - e / 2), 0, b * (h - e / 2)));
      arestas.push(new THREE.BoxGeometry(e, e, L).translate(a * (h - e / 2), b * (h - e / 2), 0));
    }
  }
  const grupo = new THREE.Group();
  grupo.add(new THREE.Mesh(mergeGeometries(arestas), sala.materiais.acoClaro));
  // base e espelho: o espelho vai de (-x, +z) a (+x, -z), em pé
  grupo.add(new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, 0.05, L - 0.04).translate(0, -h + 0.04, 0), sala.materiais.aco));
  const espelho = new THREE.Mesh(
    new THREE.PlaneGeometry(L * Math.SQRT2 - 0.1, L - 0.14).rotateY(-Math.PI * 3 / 4),
    sala.polido({ color: 0x9fb4c4, specular: 0xffffff, shininess: 120, reflexo: 0.9, side: THREE.DoubleSide, emissive: 0x18242c }),
  );
  grupo.add(espelho);
  const corpo = sala.objeto(grupo, pos, [L, L, L], "caixa");
  corpo.espelho = true;
  return corpo;
}

export function salaDoLaser(sala) {
  const { esquerda, direita } = sala.paredes;
  const Z_EMISSOR = 3, Z_RECEPTOR = -4.5;

  // emissor: caixa de aço na parede com uma lente vermelha
  const emissor = new THREE.Group();
  emissor.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.8), sala.materiais.aco));
  const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 16).rotateZ(Math.PI / 2).translate(0.26, 0, 0),
    sala.brilho(0xff3b2e, 2.4));
  emissor.add(lente);
  const pEmissor = esquerda.ponto(-Z_EMISSOR, ALTURA_FEIXE, 0.25);
  const corpoEmissor = sala.objeto(emissor, [pEmissor.x, ALTURA_FEIXE, Z_EMISSOR], [0.5, 0.7, 0.8], "fixo");

  // receptor: chapa na parede da direita com um olho escuro que acende
  const receptor = new THREE.Group();
  receptor.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 1.3), sala.materiais.aco));
  const matOlho = new THREE.MeshBasicMaterial({ color: 0x2a0d0a });
  const olho = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).rotateY(-Math.PI / 2).translate(-0.16, 0, 0), matOlho);
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 24).rotateY(-Math.PI / 2).translate(-0.158, 0, 0), sala.materiais.acoClaro);
  receptor.add(olho, aro);
  const pReceptor = direita.ponto(Z_RECEPTOR, ALTURA_FEIXE, 0.15);
  const corpoReceptor = sala.objeto(receptor, [pReceptor.x, ALTURA_FEIXE, Z_RECEPTOR], [0.3, 0.9, 1.3], "fixo");

  // um muro baixo no meio: o caminho do feixe tem que dar a volta nele
  sala.bloco([0, 0.6, -0.5], [5, 1.2, 1]);
  // as peças: uma caixa de madeira na frente do emissor, um espelho no chão e outro numa plataforma
  sala.caixa([-5.2, undefined, Z_EMISSOR], 1.0);
  caixaDeEspelho(sala, [-2.5, 0.5, 5.5]);
  sala.bloco([5.5, 0.9, 5.5], [3, 1.8, 3]);
  caixaDeEspelho(sala, [4.55, 1.8 + 0.5, 5.5]); // na beirada, de frente para a sala

  // o feixe: até MAX_TRECHOS caixas finas (o núcleo) e, em volta, um brilho somado
  const matNucleo = sala.brilho(0xff4a3a, 3, { fog: false });
  const matHalo = sala.brilho(0xff2a1a, 0.5, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const geoTrecho = new THREE.BoxGeometry(1, 1, 1);
  const trechos = [];
  for (let i = 0; i < MAX_TRECHOS; i++) {
    const n = new THREE.Mesh(geoTrecho, matNucleo), h = new THREE.Mesh(geoTrecho, matHalo);
    n.userData.semSombra = h.userData.semSombra = true;
    n.visible = h.visible = false;
    sala.add(n, h);
    trechos.push([n, h]);
  }
  const brilhoPonta = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), matNucleo);
  brilhoPonta.userData.semSombra = true;
  sala.add(brilhoPonta);

  const origem = new THREE.Vector3(), dir = new THREE.Vector3(), fim = new THREE.Vector3();
  function tracar() {
    origem.set(corpoEmissor.pos.x + 0.26, ALTURA_FEIXE, corpoEmissor.pos.z);
    dir.set(1, 0, 0);
    let ignorar = corpoEmissor, acertou = null, i = 0;
    for (; i < MAX_TRECHOS; i++) {
      let melhor = null, tMelhor = 40;
      for (const c of sala.corposDoMundo) {
        if (c === ignorar) continue;
        const t = raioCaixa(origem, dir, tMelhor, c);
        if (t !== null && t < tMelhor) { tMelhor = t; melhor = c; }
      }
      fim.copy(origem).addScaledVector(dir, tMelhor);
      // um espelho dobra o feixe no centro dele
      if (melhor?.espelho) fim.copy(origem).addScaledVector(dir, dir.x ? (melhor.pos.x - origem.x) * dir.x : (melhor.pos.z - origem.z) * dir.z);
      const [n, h] = trechos[i];
      const comp = Math.max(0.01, origem.distanceTo(fim));
      n.position.copy(origem).add(fim).multiplyScalar(0.5);
      h.position.copy(n.position);
      n.scale.set(dir.x ? comp : 0.045, 0.045, dir.z ? comp : 0.045);
      h.scale.set(dir.x ? comp : 0.16, 0.16, dir.z ? comp : 0.16);
      n.visible = h.visible = true;
      if (!melhor?.espelho) { acertou = melhor; break; }
      origem.copy(fim);
      dir.set(-dir.z, 0, -dir.x); // +X → -Z, -Z → +X, -X → +Z, +Z → -X
      ignorar = melhor;
    }
    for (let k = i + 1; k < MAX_TRECHOS; k++) trechos[k][0].visible = trechos[k][1].visible = false;
    brilhoPonta.position.copy(fim);
    return acertou;
  }

  let resolvido = false, aceso = false;
  return {
    inicio: [0, 6.5],
    angulo: Math.PI,
    atualizar() {
      const chegou = tracar() === corpoReceptor;
      if (chegou !== aceso) {
        aceso = chegou;
        matOlho.color.set(chegou ? 0xff6a4a : 0x2a0d0a).multiplyScalar(chegou ? 2.5 : 1);
      }
      if (chegou && !resolvido) {
        resolvido = true;
        sons.acerto();
        sala.engrenagem([5.8, 1.3, Z_RECEPTOR]);
      }
    },
  };
}
