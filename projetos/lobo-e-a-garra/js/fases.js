// As fases. Cada uma é uma sala: tamanho, onde fica a porta de saída (x na
// parede da frente) e uma função que recebe a sala vazia e monta o que tem
// dentro (posições locais, relativas ao centro da sala), devolvendo título,
// ponto de partida e, se precisar, uma função chamada a cada quadro.
// Pegar a engrenagem de uma sala abre a porta para a próxima. Nada de
// objetivos escritos nem dicas: o jogador descobre cada sala testando.
//
//   1. A sala das caixas: empurrar uma caixa até a plataforma e subir nela.
//   2. O fosso: uma âncora no teto e um buraco largo demais para pular; a
//      garra vira corda e o mascote atravessa balançando.
//   3. O tabuleiro: o rei e a dama brancos estão trocados; só eles se movem.
//   4. Os circuitos: acender a saída de um circuito lógico (js/circuitos.js).
import * as THREE from "../vendor/three.module.min.js";
import { mergeGeometries, mergeVertices } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { texturaTabuleiro } from "./texturas.js";
import { salaDosCircuitos } from "./circuitos.js";

export const FASES = [
  { montar: salaDasCaixas, larg: 16, prof: 16, saida: 0 },
  { montar: salaDoFosso, larg: 14, prof: 20, alt: 8, fosso: [-3.5, 3.5], saida: 0 },
  { montar: tabuleiro, larg: 20, prof: 20, saida: 0 },
  { montar: salaDosCircuitos, larg: 16, prof: 16, saida: 5, janela: false },
];

// ---------------------------------------------------------------------------
function salaDasCaixas(sala) {
  // plataforma alta no fundo: 1,7 m, mais alto que o pulo (~1,15 m)
  sala.bloco([4.5, 0.85, -5.5], [5, 1.7, 3], 0x9a9488);
  // degrau baixo, com uma caixa pequena em cima
  sala.bloco([-4.5, 0.3, -4], [2, 0.6, 2], 0x9a9488);
  sala.caixa([-2, undefined, 1], 0.7);
  sala.caixa([-3, undefined, 2.5], 0.7);
  sala.caixa([2.5, undefined, 2], 1.0);  // as caixas de 1 m são as que servem de degrau
  sala.caixa([-1, undefined, -2.5], 1.0);
  sala.caixa([-5.5, 0.6 + 0.35, -4], 0.7);
  sala.engrenagem([5.5, 2.4, -6]);
  return {
    titulo: "Sala 1",
    inicio: [0, 4],
    angulo: Math.PI,
  };
}

// ---------------------------------------------------------------------------
function salaDoFosso(sala) {
  // a âncora pendurada no teto, bem em cima do meio do fosso de 7 m
  const ancora = sala.caixa([0, 6.9, 0], 0.8, "ancora");
  ancora.balanco = true;
  const haste = new THREE.Mesh(new THREE.BoxGeometry(0.12, sala.alt - 7.3, 0.12), sala.materiais.acoClaro);
  haste.position.set(0, (sala.alt + 7.3) / 2, sala.z0);
  const suporte = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), sala.materiais.aco);
  suporte.position.set(0, sala.alt - 0.04, sala.z0);
  sala.add(haste, suporte);
  // plataforma de 1 m na beira de cá: saltando dela, o balanço chega do outro lado acima do piso
  sala.bloco([0, 0.5, 4.5], [6, 1, 2]);
  sala.engrenagem([0, 1.2, -6.5]);
  return {
    titulo: "Sala 2",
    inicio: [0, 8.5],
    angulo: Math.PI,
  };
}

// ---------------------------------------------------------------------------
const CASA = 1.4;          // lado de uma casa, em metros
const ALTURA_TAB = 0.15;   // o tabuleiro é uma laje baixa (o mascote sobe sozinho)

/** Centro da casa (coluna 0..7 = a..h, linha 1..8). As brancas ficam em +Z. */
function centro(coluna, linha) {
  return [-3.5 * CASA + coluna * CASA, 3.5 * CASA - (linha - 1) * CASA];
}

// perfis das peças torneadas: [raio, altura] em metros
const PERFIS = {
  peao: [[0, 0], [0.34, 0], [0.34, 0.06], [0.28, 0.1], [0.3, 0.14], [0.17, 0.24], [0.11, 0.42], [0.19, 0.46], [0.1, 0.5], [0, 0.5]],
  torre: [[0, 0], [0.4, 0], [0.4, 0.07], [0.33, 0.11], [0.35, 0.15], [0.25, 0.25], [0.21, 0.66], [0.31, 0.7], [0.31, 0.9], [0.24, 0.9], [0.24, 0.82], [0, 0.82]],
  cavalo: [[0, 0], [0.38, 0], [0.38, 0.07], [0.31, 0.11], [0.33, 0.15], [0.25, 0.24], [0, 0.24]],
  bispo: [[0, 0], [0.38, 0], [0.38, 0.07], [0.31, 0.11], [0.33, 0.15], [0.19, 0.27], [0.12, 0.72], [0.23, 0.77], [0.12, 0.81], [0.17, 0.96], [0.12, 1.1], [0.03, 1.18], [0, 1.18]],
  dama: [[0, 0], [0.42, 0], [0.42, 0.08], [0.34, 0.12], [0.36, 0.17], [0.21, 0.31], [0.13, 0.96], [0.26, 1.02], [0.14, 1.07], [0.25, 1.3], [0.22, 1.35], [0, 1.35]],
  rei: [[0, 0], [0.43, 0], [0.43, 0.08], [0.35, 0.12], [0.37, 0.17], [0.22, 0.31], [0.14, 1.05], [0.27, 1.11], [0.15, 1.16], [0.23, 1.4], [0.2, 1.46], [0, 1.46]],
};
const ALTURA = { peao: 0.64, torre: 0.9, cavalo: 1.08, bispo: 1.27, dama: 1.5, rei: 1.72 };
const RAIO = { peao: 0.34, torre: 0.4, cavalo: 0.38, bispo: 0.38, dama: 0.42, rei: 0.43 };

/**
 * Monta a peça com a base em y = 0 (depois é deslocada para o centro do
 * corpo). As partes de cada tipo viram uma geometria só (guardada em
 * geos.mescladas): uma peça = uma malha = uma chamada de desenho, o que
 * importa com 32 peças e o mapa de sombras desenhando tudo de novo.
 */
function malhaDaPeca(tipo, mat, geos) {
  geos.mescladas ??= {};
  if (!geos.mescladas[tipo]) {
    const partes = [geos[tipo].clone()];
    const m4 = new THREE.Matrix4(), eu = new THREE.Euler();
    const add = (geo, pos, rot) => {
      m4.makeRotationFromEuler(eu.set(...(rot ?? [0, 0, 0]))).setPosition(...pos);
      partes.push(geo.clone().applyMatrix4(m4));
    };
    if (tipo === "peao") add(geos.bola, [0, 0.58, 0]);
    if (tipo === "torre") {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        add(geos.ameia, [Math.cos(a) * 0.24, 0.96, Math.sin(a) * 0.24], [0, -a, 0]);
      }
    }
    if (tipo === "cavalo") add(geos.cabecaCavalo, [0, 0, 0]);
    if (tipo === "bispo") add(geos.bolinha, [0, 1.22, 0]);
    if (tipo === "dama") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(geos.bolinha, [Math.cos(a) * 0.21, 1.38, Math.sin(a) * 0.21]);
      }
      add(geos.bola, [0, 1.42, 0]);
    }
    if (tipo === "rei") {
      add(geos.cruzV, [0, 1.6, 0]);
      add(geos.cruzH, [0, 1.62, 0]);
    }
    // todas indexadas (a cabeça do cavalo, extrudada, vem sem índice): menos vértices para a placa processar
    geos.mescladas[tipo] = mergeGeometries(partes.map((g) => (g.index ? g : mergeVertices(g))));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geos.mescladas[tipo], mat));
  return g;
}

function tabuleiro(sala) {
  // laje do tabuleiro (8 casas + moldura)
  const lado = 8 * CASA + 0.9;
  // madeira envernizada (Phong com reflexo do ambiente): laterais escuras, topo com as casas
  const lateral = sala.polido({ color: 0x3a2314, specular: 0x333333, shininess: 50, reflexo: 0.3 });
  const tab = new THREE.Mesh(
    new THREE.BoxGeometry(lado, ALTURA_TAB, lado),
    [lateral, lateral, sala.polido({ ...texturaTabuleiro(), specular: 0x3a3a3a, shininess: 70, reflexo: 0.35 }),
      new THREE.MeshLambertMaterial({ color: 0x24150b }), lateral, lateral],
  );
  sala.objeto(tab, [0, ALTURA_TAB / 2, 0], [lado, ALTURA_TAB, lado], "fixo");

  const geos = Object.fromEntries(Object.entries(PERFIS).map(([k, p]) =>
    [k, new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 20)]));
  geos.bola = new THREE.SphereGeometry(0.15, 16, 12);
  geos.bolinha = new THREE.SphereGeometry(0.05, 10, 8);
  geos.ameia = new THREE.BoxGeometry(0.12, 0.13, 0.1);
  geos.cruzV = new THREE.BoxGeometry(0.07, 0.26, 0.07);
  geos.cruzH = new THREE.BoxGeometry(0.2, 0.07, 0.07);
  // cabeça do cavalo: silhueta extrudada, olhando para +Z
  const forma = new THREE.Shape();
  [[-0.17, 0.22], [0.16, 0.22], [0.15, 0.45], [0.31, 0.6], [0.33, 0.72], [0.13, 0.92], [0.07, 1.04], [-0.02, 0.95],
    [-0.17, 0.82], [-0.21, 0.5]].forEach(([x, y], i) => (i ? forma.lineTo(x, y) : forma.moveTo(x, y)));
  forma.closePath();
  geos.cabecaCavalo = new THREE.ExtrudeGeometry(forma, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geos.cabecaCavalo.translate(0, 0, -0.1);
  geos.cabecaCavalo.rotateY(-Math.PI / 2);

  // marfim e ébano polidos: brilho das luzes e reflexo do ambiente (as faixas de luz do teto)
  const mats = {
    branca: sala.polido({ color: 0xd8cbb0, specular: 0x4a4640, shininess: 60, reflexo: 0.3 }),
    preta: sala.polido({ color: 0x1a1512, specular: 0x5a5550, shininess: 80, reflexo: 0.5 }),
  };

  const fileira = ["torre", "cavalo", "bispo", "dama", "rei", "bispo", "cavalo", "torre"];
  // o mistério: rei e dama brancos trocados (a dama fica na casa da sua cor, d1)
  const brancas = [...fileira];
  [brancas[3], brancas[4]] = [brancas[4], brancas[3]];
  const casasOcupadas = new Set();
  const moveis = [];

  function colocar(tipo, cor, coluna, linha, alvo = null) {
    const [x, z] = centro(coluna, linha);
    const h = ALTURA[tipo], r = RAIO[tipo] * 0.8;
    const malha = malhaDaPeca(tipo, mats[cor], geos);
    for (const m of malha.children) m.position.y -= h / 2; // origem no centro do corpo
    malha.rotation.y = cor === "branca" ? Math.PI : 0;      // cavalos olhando para o adversário
    const pos = [x, ALTURA_TAB + h / 2, z];
    const corpo = sala.objeto(malha, pos, [r * 2, h, r * 2], alvo ? "caixa" : "fixo");
    if (alvo) {
      corpo.alvo = alvo;
      corpo.nome = tipo;
      moveis.push(corpo);
    } else casasOcupadas.add(`${coluna},${linha}`);
    if (!alvo) sala.sombraPara(corpo, RAIO[tipo] * 1.1);
    return corpo;
  }

  for (let c = 0; c < 8; c++) {
    colocar("peao", "branca", c, 2);
    colocar("peao", "preta", c, 7);
    colocar(fileira[c], "preta", c, 8);
    if (c === 3 || c === 4) continue;
    colocar(brancas[c], "branca", c, 1);
  }
  // as duas peças trocadas: só elas se movem
  colocar("rei", "branca", 3, 1, { coluna: 4, linha: 1 });   // rei em d1, devia estar em e1
  colocar("dama", "branca", 4, 1, { coluna: 3, linha: 1 });  // dama em e1, devia estar em d1

  // Ao soltar uma peça móvel sobre o tabuleiro, ela escorrega para o centro
  // da casa livre mais próxima.
  for (const p of moveis) {
    p.aoSoltar = (c) => {
      const cz = sala.localZ(c.pos.z);
      const fx = c.pos.x / CASA + 3.5, fl = -cz / CASA + 3.5;
      if (fx < -0.6 || fx > 7.6 || fl < -0.6 || fl > 7.6) return; // fora do tabuleiro
      // a casa livre mais próxima (a própria ou uma vizinha)
      let melhor = null, dMelhor = Infinity;
      for (let dc = -1; dc <= 1; dc++) {
        for (let dl = -1; dl <= 1; dl++) {
          const col = Math.round(fx) + dc, lin = Math.round(fl) + 1 + dl;
          if (col < 0 || col > 7 || lin < 1 || lin > 8 || casasOcupadas.has(`${col},${lin}`)) continue;
          const [x, z] = centro(col, lin);
          if (moveis.some((o) => o !== c && Math.abs(o.pos.x - x) < CASA * 0.5 && Math.abs(sala.localZ(o.pos.z) - z) < CASA * 0.5)) continue;
          const d = Math.hypot(x - c.pos.x, z - cz);
          if (d < dMelhor) { dMelhor = d; melhor = [x, z]; }
        }
      }
      if (!melhor) return;
      c.vel.x = (melhor[0] - c.pos.x) * 8;
      c.vel.z = (melhor[1] - cz) * 8;
    };
  }

  let resolvido = false;
  return {
    titulo: "Sala 3",
    inicio: [0, 9],
    angulo: Math.PI,
    atualizar() {
      if (resolvido) return;
      const certo = moveis.every((p) => {
        const [x, z] = centro(p.alvo.coluna, p.alvo.linha);
        return !p.segurado && !p.puxada && p.noChao && Math.hypot(p.pos.x - x, sala.localZ(p.pos.z) - z) < 0.25;
      });
      if (certo) {
        resolvido = true; // rei em e1, dama em d1: a engrenagem aparece no centro do tabuleiro
        sala.engrenagem([0, 1.3, 0]);
      }
    },
  };
}
