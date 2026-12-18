// A sala da memória. Num painel da parede da frente, quatro lâmpadas
// coloridas piscam uma sequência, de novo e de novo. Espalhados pelas paredes
// dos lados, quatro botões das mesmas cores: acertá-los com a garra na mesma
// ordem acende, uma a uma, as luzinhas de baixo do painel. Errou, um zumbido
// e as luzinhas apagam. Completou: a engrenagem aparece.
import * as THREE from "../vendor/three.module.min.js";
import { botaoParede, lampadaParede, chapaParede } from "./mecanismos.js";
import { sons } from "./sons.js";

const CORES = [0xff4034, 0x2fd67a, 0x3b7cff, 0xffc928]; // vermelho, verde, azul, amarelo
const SEQUENCIA = [2, 0, 3, 1, 2];
const LIGADA = 0.55, INTERVALO = 0.25, PAUSA = 1.8, ESPERA = 6;

export function salaDaMemoria(sala) {
  const { frente, esquerda, direita } = sala.paredes;
  const APAGADAS = CORES.map((c) => new THREE.Color(c).multiplyScalar(0.07));
  const ACESAS = CORES.map((c) => new THREE.Color(c).multiplyScalar(1.35));
  const apagada = (i) => APAGADAS[i], acesa = (i) => ACESAS[i];

  // o painel (a porta de saída fica à direita, em x = 5)
  chapaParede(sala, frente, -2, 3.0, 8.2, 2.6);
  const lampadas = [-5, -3, -1, 1].map((u, i) => lampadaParede(sala, frente, u, 3.45, 0.42, apagada(i)));
  const PIP_APAGADO = new THREE.Color(0x1d262c), PIP_ACESO = new THREE.Color(0xeaf6ff).multiplyScalar(1.8), PIP_ERRO = new THREE.Color(0xff3020).multiplyScalar(1.6);
  const pips = SEQUENCIA.map((_, k) => lampadaParede(sala, frente, -2 + (k - (SEQUENCIA.length - 1) / 2) * 0.62, 2.2, 0.13, PIP_APAGADO));

  // os botões, dois em cada parede do lado, em alturas diferentes
  // (nas laterais, u = -z na parede da esquerda e u = +z na da direita)
  const lugares = [[esquerda, -2.5, 1.6], [esquerda, 2.5, 2.7], [direita, -2.5, 1.6], [direita, 2.5, 2.7]];
  const brilhoBotao = [0, 0, 0, 0], brilhoLampada = [0, 0, 0, 0];
  const botoes = lugares.map(([parede, u, v], i) => botaoParede(sala, parede, u, v, {
    cor: apagada(i).clone().multiplyScalar(4),
    aoAcionar: () => apertar(i),
  }));

  let progresso = 0, resolvido = false;
  let parado = 0;          // segundos desde o último botão (o painel só repete a sequência depois de um tempo quieto)
  let relogio = 0;         // tempo dentro da exibição da sequência
  let erro = 0;            // luzinhas vermelhas depois de um erro

  function apertar(i) {
    if (resolvido) return;
    sons.nota(i);
    brilhoBotao[i] = brilhoLampada[i] = 0.4;
    parado = 0;
    if (i === SEQUENCIA[progresso]) {
      progresso++;
      if (progresso === SEQUENCIA.length) {
        resolvido = true;
        setTimeout(() => sons.acerto(), 350);
        sala.engrenagem([-2, 1.3, -5.2]);
      }
    } else {
      progresso = 0;
      erro = 0.8;
      sons.erro();
    }
  }

  const PASSO = LIGADA + INTERVALO, CICLO = SEQUENCIA.length * PASSO + PAUSA;
  return {
    inicio: [0, 5],
    angulo: Math.PI,
    atualizar(dt) {
      for (const b of botoes) b.animar(dt);
      parado += dt;
      erro = Math.max(0, erro - dt);
      if (!resolvido && parado > ESPERA && progresso > 0) progresso = 0; // largou no meio: recomeça
      // o painel repete a sequência enquanto ninguém mexe nos botões
      let mostrando = -1;
      if (!resolvido && (parado > 2.5 || progresso === 0) && erro === 0 && parado > 1) {
        relogio += dt;
        const t = relogio % CICLO, k = Math.floor(t / PASSO);
        if (k < SEQUENCIA.length && t - k * PASSO < LIGADA) mostrando = SEQUENCIA[k];
      } else relogio = 0;
      for (let i = 0; i < 4; i++) {
        brilhoBotao[i] = Math.max(0, brilhoBotao[i] - dt);
        brilhoLampada[i] = Math.max(0, brilhoLampada[i] - dt);
        const festa = resolvido && Math.floor(parado * 4 + i) % 2 === 0;
        lampadas[i].color.copy(mostrando === i || brilhoLampada[i] > 0 || festa ? acesa(i) : apagada(i));
        botoes[i].tampa.color.copy(brilhoBotao[i] > 0 ? acesa(i) : apagada(i)).multiplyScalar(brilhoBotao[i] > 0 ? 1 : 4);
      }
      for (let k = 0; k < pips.length; k++) {
        pips[k].color.copy(erro > 0 ? PIP_ERRO : k < progresso || resolvido ? PIP_ACESO : PIP_APAGADO);
      }
    },
    // para os testes
    memoria: { SEQUENCIA, botoes, get progresso() { return progresso; } },
  };
}
