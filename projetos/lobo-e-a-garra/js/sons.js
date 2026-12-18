// Efeitos sonoros sintetizados na hora com WebAudio (nada para baixar).
// O áudio só liga depois do primeiro gesto do jogador (exigência dos
// navegadores) e a tecla M liga/desliga o som. Volume baixo de propósito.

const VOLUME = 0.22;

let ctx = null;      // AudioContext, criado no primeiro gesto
let saida = null;    // ganho geral (mudo = 0)
let ruido = null;    // 1 s de ruído branco, reaproveitado por todos os efeitos
let mudo = false;
let servo = null;    // zumbido do motor enquanto a garra puxa

function ligar() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  saida = ctx.createGain();
  saida.gain.value = mudo ? 0 : VOLUME;
  // compressor leve: vários sons juntos não estouram
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  saida.connect(comp).connect(ctx.destination);
  ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
for (const ev of ["pointerdown", "keydown", "touchstart"]) addEventListener(ev, ligar, { capture: true, passive: true });
addEventListener("keydown", (e) => {
  if (e.code !== "KeyM" || e.repeat) return;
  mudo = !mudo;
  if (saida) saida.gain.setTargetAtTime(mudo ? 0 : VOLUME, ctx.currentTime, 0.02);
  if (mudo) pararServo();
});

const pronto = () => ctx && ctx.state === "running" && !mudo;

/** Envelope: sobe rápido até "pico" e cai exponencialmente em "dur" segundos. */
function envelope(g, t, pico, dur, ataque = 0.004) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(pico, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

/** Tom simples com varredura de frequência. */
function tom({ tipo = "sine", f0, f1 = f0, dur, vol, atraso = 0 }) {
  const t = ctx.currentTime + atraso;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  envelope(g, t, vol, dur);
  o.connect(g).connect(saida);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Rajada de ruído filtrado (passa-banda com varredura). */
function chiado({ f0, f1 = f0, q = 1.5, dur, vol, atraso = 0, filtro = "bandpass" }) {
  const t = ctx.currentTime + atraso;
  const s = ctx.createBufferSource();
  s.buffer = ruido;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = filtro;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  envelope(g, t, vol, dur, 0.003);
  s.connect(f).connect(g).connect(saida);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

function pararServo() {
  if (!servo) return;
  const t = ctx.currentTime;
  servo.g.gain.setTargetAtTime(0.0001, t, 0.04);
  servo.o.stop(t + 0.2);
  servo = null;
}

export const sons = {
  /** A garra sai: estalo do mecanismo + "fuup" subindo. */
  disparo() {
    if (!pronto()) return;
    chiado({ f0: 3500, dur: 0.03, vol: 0.5, q: 0.8, filtro: "highpass" });
    chiado({ f0: 700, f1: 3200, dur: 0.16, vol: 0.35, q: 2 });
    tom({ tipo: "square", f0: 180, f1: 520, dur: 0.12, vol: 0.06 });
  },
  /** A garra bate em algo: "metal" (âncora), "madeira" (caixa/peça) ou "parede". */
  impacto(tipo = "madeira") {
    if (!pronto()) return;
    if (tipo === "metal") {
      // parciais inarmônicos: soa como uma chapa de metal
      for (const [f, v, d] of [[523, 0.16, 0.45], [1307, 0.1, 0.32], [2150, 0.07, 0.22], [3420, 0.05, 0.14]]) tom({ f0: f * (0.98 + Math.random() * 0.04), dur: d, vol: v });
      chiado({ f0: 4000, dur: 0.04, vol: 0.4, q: 0.7, filtro: "highpass" });
    } else if (tipo === "parede") {
      chiado({ f0: 1800, f1: 600, dur: 0.09, vol: 0.35, q: 1 });
      tom({ tipo: "triangle", f0: 220, f1: 120, dur: 0.08, vol: 0.12 });
    } else {
      tom({ f0: 160, f1: 70, dur: 0.14, vol: 0.32 });
      chiado({ f0: 900, f1: 300, dur: 0.1, vol: 0.4, q: 1.2, filtro: "lowpass" });
      tom({ f0: 900, dur: 0.06, vol: 0.05 });
    }
  },
  /** Os dedos fecham: dois cliques secos. */
  agarrar() {
    if (!pronto()) return;
    chiado({ f0: 2600, dur: 0.025, vol: 0.4, q: 3 });
    chiado({ f0: 3300, dur: 0.025, vol: 0.3, q: 3, atraso: 0.045 });
  },
  /** A garra recolhe: "zuum" descendo. */
  retorno() {
    if (!pronto()) return;
    chiado({ f0: 2600, f1: 500, dur: 0.24, vol: 0.22, q: 1.6 });
    tom({ tipo: "sawtooth", f0: 420, f1: 140, dur: 0.22, vol: 0.035 });
  },
  /** A cabeça da garra encaixa de volta no braço. */
  encaixe() {
    if (!pronto()) return;
    chiado({ f0: 1500, dur: 0.05, vol: 0.4, q: 2.5 });
    tom({ tipo: "triangle", f0: 330, f1: 220, dur: 0.07, vol: 0.12 });
  },
  /** Zumbido do motor enquanto a garra puxa algo (ou o mascote). */
  servo(ligado) {
    if (!ligado) { if (ctx) pararServo(); return; }
    if (!pronto() || servo) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(90, t);
    o.frequency.linearRampToValueAtTime(130, t + 0.4);
    f.type = "lowpass";
    f.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.06);
    o.connect(f).connect(g).connect(saida);
    o.start(t);
    servo = { o, g };
  },
  /** Porta de correr: motor grave subindo e o ar escapando pelas folhas. */
  porta() {
    if (!pronto()) return;
    tom({ tipo: "sawtooth", f0: 55, f1: 95, dur: 1.0, vol: 0.05 });
    chiado({ f0: 400, f1: 1400, dur: 0.9, vol: 0.12, q: 0.9, filtro: "lowpass" });
    chiado({ f0: 2500, dur: 0.05, vol: 0.25, q: 2 });
  },
  /** Botão de parede: clique e um bipe (agudo ligando, grave desligando). */
  botao(ligado) {
    if (!pronto()) return;
    chiado({ f0: 3000, dur: 0.02, vol: 0.35, q: 3 });
    tom({ tipo: "square", f0: ligado ? 880 : 440, dur: 0.09, vol: 0.05, atraso: 0.03 });
  },
  /** O circuito acendeu a saída: arpejo curto. */
  acerto() {
    if (!pronto()) return;
    [523, 659, 784, 1047].forEach((f, i) => tom({ tipo: "triangle", f0: f, dur: 0.18, vol: 0.09, atraso: i * 0.09 }));
  },
  /** Nota de uma das cores da sala da memória (0..3). */
  nota(i) {
    if (!pronto()) return;
    tom({ tipo: "triangle", f0: [392, 523, 659, 784][i] ?? 440, dur: 0.32, vol: 0.1 });
  },
  /** Errou: zumbido grave descendo. */
  erro() {
    if (!pronto()) return;
    tom({ tipo: "sawtooth", f0: 160, f1: 90, dur: 0.35, vol: 0.06 });
    chiado({ f0: 300, dur: 0.2, vol: 0.12, q: 1, filtro: "lowpass" });
  },
  /** Placa de pressão afundando (ou subindo). */
  placa(apertou) {
    if (!pronto()) return;
    tom({ f0: apertou ? 140 : 110, f1: apertou ? 90 : 160, dur: 0.12, vol: 0.12 });
    chiado({ f0: 1200, dur: 0.04, vol: 0.18, q: 2 });
  },
  /** Pulo: "bop" curto e baixinho. */
  pulo() {
    if (!pronto()) return;
    tom({ f0: 210, f1: 430, dur: 0.11, vol: 0.09 });
  },
  /** Aterrissagem: baque abafado (mais forte quanto maior a queda, 0..1). */
  aterrissar(forca = 0.5) {
    if (!pronto()) return;
    chiado({ f0: 500, f1: 150, dur: 0.1, vol: 0.12 + forca * 0.25, q: 0.8, filtro: "lowpass" });
  },
  get mudo() { return mudo; },
};
