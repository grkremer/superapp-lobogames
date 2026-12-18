// Peças que várias salas usam: botão de parede (a garra aperta ao acertar),
// placa de pressão (afunda com peso: caixa ou mascote), grade que guarda a
// engrenagem (afunda no chão quando abre), plataforma que anda sozinha
// (leva junto o que estiver em cima), trilhas de luz no chão e lâmpadas de
// parede. Nada de texto: tudo se explica pela luz que acende ou apaga.
import * as THREE from "../vendor/three.module.min.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { Corpo } from "./mundo.js";
import { sons } from "./sons.js";

export const CIANO_APAGADO = new THREE.Color(0x1d2a31);
export const CIANO_ACESO = new THREE.Color(0x3fe3ff).multiplyScalar(1.6);

/** Geometria usada por várias salas: não é descartada quando uma sala sai. */
function comum(g) { g.userData.compartilhado = true; return g; }

// ---------------------------------------------------------------------------
let geoBase = null, geoTampa = null;
/**
 * Botão de parede: chapa de aço e uma tampa que brilha. Corpo do tipo
 * "botao": a garra, ao acertar, chama acionar(), que afunda a tampa e chama
 * aoAcionar. A cor da tampa fica em corpo.tampa (um material só dele).
 */
export function botaoParede(sala, parede, u, v, { cor = 0x8a1f14, aoAcionar = null } = {}) {
  geoBase ??= comum(new THREE.BoxGeometry(0.46, 0.46, 0.06));
  geoTampa ??= comum(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 20).rotateX(Math.PI / 2));
  const mat = new THREE.MeshBasicMaterial({ color: cor });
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
  corpo.tampa = mat;
  corpo.acionar = () => { afundado = 1; aoAcionar?.(corpo); };
  corpo.animar = (dt) => {
    if (afundado <= 0) return;
    afundado = Math.max(0, afundado - dt * 5);
    tampa.position.z = -0.03 - 0.06 * Math.sin(afundado * Math.PI);
  };
  return corpo;
}

/** Lâmpada redonda de parede (disco que brilha num aro de aço); devolve o material do disco. */
export function lampadaParede(sala, parede, u, v, r, cor) {
  const mat = new THREE.MeshBasicMaterial({ color: cor, fog: false });
  const disco = new THREE.CircleGeometry(r, 24).rotateY(parede.rot);
  const p = parede.ponto(u, v, 0.062);
  const aro = new THREE.RingGeometry(r, r * 1.22, 24).rotateY(parede.rot);
  const p2 = parede.ponto(u, v, 0.056);
  sala.add(new THREE.Mesh(disco.translate(p.x, p.y, p.z), mat), new THREE.Mesh(aro.translate(p2.x, p2.y, p2.z), sala.materiais.acoClaro));
  return mat;
}

/** Chapa escura na parede (fundo de painel), em u, v com largura w e altura h. */
export function chapaParede(sala, parede, u, v, w, h) {
  const m = new THREE.Mesh(parede.retangulo(u, v, w, h, 0.04), new THREE.MeshLambertMaterial({ color: 0x1a2127 }));
  const borda = new THREE.Mesh(parede.retangulo(u, v, w + 0.12, h + 0.12, 0.035), sala.materiais.aco);
  m.userData.semSombra = borda.userData.semSombra = true;
  sala.add(borda, m);
}

/**
 * Trilha de luz no chão: polilinha [[x, z], ...] em coordenadas locais.
 * Devolve o material (para acender: material.color.copy(CIANO_ACESO)).
 */
export function trilha(sala, pontos, largura = 0.09) {
  const partes = [];
  for (let i = 0; i < pontos.length - 1; i++) {
    const [x0, z0] = pontos[i], [x1, z1] = pontos[i + 1];
    const w = Math.abs(x1 - x0) + largura, d = Math.abs(z1 - z0) + largura;
    partes.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.012, sala.mundoZ((z0 + z1) / 2)));
  }
  const mat = new THREE.MeshBasicMaterial({ color: CIANO_APAGADO, fog: false });
  const m = new THREE.Mesh(mergeGeometries(partes), mat);
  m.userData.semSombra = true;
  sala.add(m);
  return mat;
}

// ---------------------------------------------------------------------------
/**
 * Placa de pressão no chão, em (x, z) locais: afunda e acende com o peso de
 * uma caixa (ou do mascote) em cima. Caixa segurada pela garra não conta.
 */
export function placaDePressao(sala, x, z, lado = 1.5) {
  const Z = sala.mundoZ(z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(lado + 0.26, 0.03, lado + 0.26), sala.materiais.aco);
  base.position.set(x, 0.015, Z);
  const topo = new THREE.Mesh(new THREE.BoxGeometry(lado, 0.08, lado), sala.materiais.acoClaro);
  const matLuz = new THREE.MeshBasicMaterial({ color: CIANO_APAGADO });
  const e = 0.07, h = lado / 2 - e / 2 - 0.06, partes = [];
  for (const s of [-1, 1]) {
    partes.push(new THREE.BoxGeometry(lado - 0.12, 0.01, e).translate(0, 0.045, s * h));
    partes.push(new THREE.BoxGeometry(e, 0.01, lado - 0.12).translate(s * h, 0.045, 0));
  }
  partes.push(new THREE.BoxGeometry(lado * 0.3, 0.01, lado * 0.3).translate(0, 0.045, 0));
  topo.add(new THREE.Mesh(mergeGeometries(partes), matLuz));
  sala.add(base, topo);
  sala.miravel(topo);
  const corpo = sala.corpo(new Corpo({ pos: [x, 0.04, Z], tam: [lado, 0.08, lado], tipo: "fixo", malha: topo }));
  topo.position.copy(corpo.pos);
  let apertada = false, desce = 0;
  return {
    x, z,
    get apertada() { return apertada; },
    luz: matLuz,
    atualizar(dt) {
      const topoY = corpo.pos.y + corpo.meia.y;
      let peso = false;
      for (const c of sala.corposDoMundo) {
        if ((c.tipo !== "caixa" && c.tipo !== "jogador") || c.segurado || c.puxada) continue;
        const pe = c.pos.y - c.meia.y;
        if (pe < topoY - 0.1 || pe > topoY + 0.12) continue;
        if (Math.abs(c.pos.x - x) < lado / 2 && Math.abs(c.pos.z - Z) < lado / 2) { peso = true; break; }
      }
      if (peso !== apertada) {
        apertada = peso;
        sons.placa(peso);
        matLuz.color.copy(peso ? CIANO_ACESO : CIANO_APAGADO);
      }
      desce += ((apertada ? 1 : 0) - desce) * Math.min(1, dt * 12);
      topo.position.y = corpo.pos.y - desce * 0.035;
    },
  };
}

// ---------------------------------------------------------------------------
/**
 * Grade de barras em volta de (x, z) locais: sólida enquanto fechada; ao
 * abrir, as barras afundam no chão. Grande o bastante para a engrenagem lá
 * dentro ficar fora do alcance de quem está do lado de fora.
 */
export function grade(sala, x, z, { lado = 2.2, alt = 2.6 } = {}) {
  const Z = sala.mundoZ(z);
  const barras = [], molduras = [], h = lado / 2;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = -h + (i / (n - 1)) * lado;
    for (const [bx, bz] of [[t, -h], [t, h], [-h, t], [h, t]]) {
      if (i === n - 1 && (bz === h || bx === h)) continue; // cantos sem barra dupla
      barras.push(new THREE.CylinderGeometry(0.035, 0.035, alt, 6).translate(bx, alt / 2, bz));
    }
  }
  for (const y of [0.05, alt - 0.06]) {
    for (const s of [-1, 1]) {
      molduras.push(new THREE.BoxGeometry(lado + 0.1, 0.1, 0.1).translate(0, y, s * h));
      molduras.push(new THREE.BoxGeometry(0.1, 0.1, lado + 0.1).translate(s * h, y, 0));
    }
  }
  const tampa = new THREE.BoxGeometry(lado + 0.1, 0.04, lado + 0.1).translate(0, alt, 0);
  const grupo = new THREE.Group();
  grupo.add(
    new THREE.Mesh(mergeGeometries(barras), sala.materiais.acoClaro),
    new THREE.Mesh(mergeGeometries([...molduras, tampa]), sala.materiais.aco),
    new THREE.Mesh(new THREE.BoxGeometry(lado + 0.12, 0.03, 0.03).translate(0, alt - 0.06, h + 0.05), sala.brilho(0x3fe3ff, 1.6)),
  );
  grupo.position.set(x, 0, Z);
  sala.add(grupo);
  const corpo = sala.corpo(new Corpo({ pos: [x, alt / 2, Z], tam: [lado, alt, lado], tipo: "fixo" }));
  for (const m of grupo.children) { m.userData.corpo = corpo; sala.miravel(m); }
  let aberta = 0, alvo = 0;
  return {
    get aberta() { return aberta; },
    abrir() { if (alvo !== 1) { alvo = 1; sons.porta(); } },
    fechar() {
      if (alvo === 0) return;
      // não fecha em cima de ninguém (mascote ou caixa no meio da grade)
      corpo.pos.y = alt / 2;
      const ocupada = sala.corposDoMundo.some((c) => (c.tipo === "jogador" || c.tipo === "caixa") && c.sobrepoe(corpo));
      if (aberta > 0.85) corpo.pos.y = -50;
      if (ocupada) return;
      alvo = 0;
      sons.porta();
    },
    atualizar(dt) {
      if (aberta === alvo) return;
      aberta = alvo > aberta ? Math.min(1, aberta + dt / 0.8) : Math.max(0, aberta - dt / 0.8);
      const e = aberta * aberta * (3 - 2 * aberta);
      grupo.position.y = -e * (alt + 0.05);
      // aberta (quase toda afundada): o corpo sai do caminho
      corpo.pos.y = aberta > 0.85 ? -50 : alt / 2;
    },
  };
}

// ---------------------------------------------------------------------------
/**
 * Plataforma que vai e volta entre "de" e "ate" (posições locais do centro)
 * enquanto estiver ligada, parando um pouco em cada ponta. O que estiver em
 * cima dela (mascote, caixas) vai junto.
 */
export function plataformaMovel(sala, { tam, de, ate, vel = 2, pausa = 1 }) {
  const A = new THREE.Vector3(de[0], de[1], sala.mundoZ(de[2])), B = new THREE.Vector3(ate[0], ate[1], sala.mundoZ(ate[2]));
  const comprimento = A.distanceTo(B);
  const malha = new THREE.Mesh(new THREE.BoxGeometry(...tam), [
    sala.materiais.aco, sala.materiais.aco, sala.materiais.acoClaro, sala.materiais.aco, sala.materiais.aco, sala.materiais.aco,
  ]);
  // faixas de luz nas bordas de cima
  const [x, y, z] = tam.map((v) => v / 2), faixas = [];
  for (const s of [-1, 1]) {
    faixas.push(new THREE.BoxGeometry(tam[0], 0.03, 0.06).translate(0, y - 0.03, s * (z + 0.005)));
    faixas.push(new THREE.BoxGeometry(0.06, 0.03, tam[2]).translate(s * (x + 0.005), y - 0.03, 0));
  }
  const matFaixa = new THREE.MeshBasicMaterial({ color: CIANO_APAGADO });
  malha.add(new THREE.Mesh(mergeGeometries(faixas), matFaixa));
  sala.add(malha);
  sala.miravel(malha);
  const corpo = sala.corpo(new Corpo({ pos: A.toArray(), tam, tipo: "fixo", malha }));
  malha.position.copy(corpo.pos);
  let t = 0, sentido = 1, espera = 0, ligada = false;
  const novo = new THREE.Vector3(), delta = new THREE.Vector3();
  return {
    corpo,
    get ligada() { return ligada; },
    set ligada(v) { ligada = v; matFaixa.color.copy(v ? CIANO_ACESO : CIANO_APAGADO); },
    atualizar(dt) {
      if (!ligada) return;
      if (espera > 0) { espera -= dt; return; }
      t += sentido * vel * dt / comprimento;
      if (t >= 1 || t <= 0) { t = THREE.MathUtils.clamp(t, 0, 1); sentido = -sentido; espera = pausa; }
      novo.lerpVectors(A, B, t);
      delta.subVectors(novo, corpo.pos);
      // quem está apoiado nela anda junto (sem perder o "no chão" do pulo)
      for (const c of sala.corposDoMundo) {
        if (c === corpo || c.segurado || !c.noChao || c.apoio !== corpo) continue;
        const noChao = c.noChao, apoio = c.apoio;
        sala.mover(c, delta.clone());
        c.noChao = noChao; c.apoio = apoio;
        if (c.malha && c.tipo !== "jogador") c.malha.position.copy(c.pos);
      }
      corpo.pos.copy(novo);
      malha.position.copy(novo);
    },
  };
}
