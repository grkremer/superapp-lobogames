// Texturas desenhadas em canvas, no espírito do fim do PS2 / começo do PS3:
// pequenas (128–512 px), com ruído, desgaste e sujeira. Nada para baixar,
// pouca memória, geradas uma vez na carga.
import * as THREE from "../vendor/three.module.min.js";

// gerador aleatório com semente: a mesma textura toda vez
function aleatorio(semente) {
  let s = semente >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(tam, desenhar, repetir = false) {
  const c = document.createElement("canvas");
  c.width = c.height = tam;
  desenhar(c.getContext("2d"), tam);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Ruído fino (grão) por cima de tudo. */
function grao(g, n, forca, semente = 7) {
  const r = aleatorio(semente);
  const img = g.getImageData(0, 0, n, n);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() - 0.5) * forca;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  g.putImageData(img, 0, 0);
}

/** Manchas escuras suaves (sujeira, umidade). */
function manchas(g, n, qtd, cor, semente = 3) {
  const r = aleatorio(semente);
  for (let i = 0; i < qtd; i++) {
    const x = r() * n, y = r() * n, raio = 8 + r() * n * 0.25;
    const grad = g.createRadialGradient(x, y, 0, x, y, raio);
    grad.addColorStop(0, cor);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }
}

// ---------------------------------------------------------------------------
// Texturas do laboratório (até 512 px). Cada superfície vem em conjunto:
// cor, rugosidade (o quanto reflete: escuro = liso e brilhante) e um mapa de
// normais tirado de um desenho de alturas (juntas fundas, frisos em relevo).

function novoCanvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return { c, g: c.getContext("2d", { willReadFrequently: true }), w, h };
}

function paraTextura({ c }, { cor = true, repetir = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; // o mundo ajusta conforme o nível de qualidade (texturas marcadas com "lab")
  t.userData.lab = true;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * Ruído suave que repete sem emenda (value noise em oitavas), de 0 a 1.
 * cx, cy: quantas células na primeira oitava (mais em y = manchas alongadas em x).
 */
function ruido(w, h, cx, cy, oitavas, semente) {
  const r = aleatorio(semente);
  const saida = new Float32Array(w * h);
  let amp = 1, soma = 0;
  for (let o = 0; o < oitavas; o++) {
    const nx = cx << o, ny = cy << o;
    const grade = new Float32Array(nx * ny).map(() => r());
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * ny, y0 = Math.floor(fy), ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const l0 = (y0 % ny) * nx, l1 = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * nx, x0 = Math.floor(fx), tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = x0 % nx, b = (x0 + 1) % nx;
        const cima = grade[l0 + a] + (grade[l0 + b] - grade[l0 + a]) * sx;
        const baixo = grade[l1 + a] + (grade[l1 + b] - grade[l1 + a]) * sx;
        saida[y * w + x] += (cima + (baixo - cima) * sy) * amp;
      }
    }
    soma += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < saida.length; i++) saida[i] /= soma;
  return saida;
}

/** Passa por cada pixel: f(rgba, i, x, y) altera o array [r, g, b] no lugar. */
function porPixel({ g, w, h }, f) {
  const img = g.getImageData(0, 0, w, h), d = img.data, px = [0, 0, 0];
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    px[0] = d[p]; px[1] = d[p + 1]; px[2] = d[p + 2];
    f(px, i, i % w, (i / w) | 0);
    d[p] = px[0]; d[p + 1] = px[1]; d[p + 2] = px[2];
  }
  g.putImageData(img, 0, 0);
}

/** Mapa de normais (espaço tangente) a partir das alturas (canal vermelho), com emenda. */
function normaisDe({ g, w, h }, forca) {
  const a = g.getImageData(0, 0, w, h).data;
  const alt = (x, y) => a[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  const saida = novoCanvas(w, h);
  const img = saida.g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (alt(x + 1, y) - alt(x - 1, y)) * forca;
      const dy = (alt(x, y + 1) - alt(x, y - 1)) * forca;
      const k = 1 / Math.hypot(dx, dy, 1), p = (y * w + x) * 4;
      d[p] = (-dx * k * 0.5 + 0.5) * 255;
      d[p + 1] = (dy * k * 0.5 + 0.5) * 255; // canvas cresce para baixo, a textura para cima
      d[p + 2] = (k * 0.5 + 0.5) * 255;
      d[p + 3] = 255;
    }
  }
  saida.g.putImageData(img, 0, 0);
  return saida;
}

/** Desenha nas duas pontas quando a forma passa da borda (para a textura repetir sem emenda). */
function comEmenda(w, h, x, y, desenhar) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) desenhar(x + ox, y + oy);
}

/** Cor, e se houver, rugosidade e normais (sem desenho de alturas = sem mapa de normais). */
function conjunto(cor, rug, alt, forca, opcoes) {
  const t = { map: paraTextura(cor, opcoes) };
  if (alt) t.normalMap = paraTextura(normaisDe(alt, forca), { ...opcoes, cor: false });
  if (rug) t.roughnessMap = paraTextura(rug, { ...opcoes, cor: false });
  return t;
}

/**
 * Painéis de concreto (paredes, blocos) ou de placas escuras (teto).
 * A textura cobre nx × ny painéis. Juntas fundas, furos de amarração da
 * fôrma, manchas, escorridos de umidade e um grão fino.
 */
function paineis({ w, h, nx, ny, tom, variacao, furos, escorridos, semente, tinta = [1, 1, 1], relevo = false }) {
  const r = aleatorio(semente);
  const cor = novoCanvas(w, h), alt = relevo ? novoCanvas(w, h) : null;
  const pw = w / nx, ph = h / ny;
  if (alt) { alt.g.fillStyle = "#fff"; alt.g.fillRect(0, 0, w, h); }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const t = tom + (r() - 0.5) * variacao;
      cor.g.fillStyle = `rgb(${t * tinta[0] | 0}, ${t * tinta[1] | 0}, ${t * tinta[2] | 0})`;
      cor.g.fillRect(i * pw, j * ph, pw, ph);
      // escorridos: riscos verticais que descem do alto do painel
      for (let k = 0; k < escorridos; k++) {
        const x = i * pw + 6 + r() * (pw - 12), comp = ph * (0.2 + r() * 0.75), larg = 1 + r() * 3;
        const grad = cor.g.createLinearGradient(0, j * ph, 0, j * ph + comp);
        grad.addColorStop(0, `rgba(30, 32, 30, ${0.1 + r() * 0.18})`);
        grad.addColorStop(1, "rgba(30, 32, 30, 0)");
        cor.g.fillStyle = grad;
        cor.g.fillRect(x, j * ph, larg, comp);
      }
      // furos de amarração da fôrma, quatro por painel
      if (furos) {
        for (const [fx, fy] of [[0.18, 0.22], [0.82, 0.22], [0.18, 0.78], [0.82, 0.78]]) {
          const x = i * pw + fx * pw, y = j * ph + fy * ph;
          cor.g.fillStyle = "rgba(255, 255, 255, .12)";
          cor.g.beginPath(); cor.g.arc(x, y, 5.5, 0, 7); cor.g.fill();
          cor.g.fillStyle = "rgba(20, 22, 24, .75)";
          cor.g.beginPath(); cor.g.arc(x, y, 3.2, 0, 7); cor.g.fill();
          if (alt) { alt.g.fillStyle = "#555"; alt.g.beginPath(); alt.g.arc(x, y, 3.2, 0, 7); alt.g.fill(); }
        }
      }
    }
  }
  // juntas entre os painéis (nas bordas da textura ficam meio a meio, para emendar)
  const junta = (g, estilo, larg) => {
    g.fillStyle = estilo;
    for (let i = 0; i <= nx; i++) g.fillRect(i * pw - larg / 2, 0, larg, h);
    for (let j = 0; j <= ny; j++) g.fillRect(0, j * ph - larg / 2, w, larg);
  };
  junta(cor.g, "rgba(255, 255, 255, .10)", 7);
  junta(cor.g, "rgba(14, 15, 17, .85)", 3);
  if (alt) { junta(alt.g, "#999", 7); junta(alt.g, "#000", 3); }
  // manchas grandes, nuvens finas e grão
  const n1 = ruido(w, h, 4, 3, 4, semente + 1), n2 = ruido(w, h, 16, 12, 2, semente + 2), g = aleatorio(semente + 3);
  porPixel(cor, (px, i) => {
    const k = 0.72 + n1[i] * 0.5 + (n2[i] - 0.5) * 0.12 + (g() - 0.5) * 0.06;
    px[0] *= k; px[1] *= k; px[2] *= k;
  });
  if (alt) porPixel(alt, (px, i) => { const v = px[0] - (1 - n2[i]) * 20 - g() * 6; px[0] = px[1] = px[2] = v; });
  return { cor, alt };
}

// Concreto e teto são foscos (material Lambert, sem reflexo). Paredes e teto
// cobrem quase toda a tela: ficam só com a cor (as juntas já vêm pintadas com
// sombra e luz); os blocos, menores, ganham relevo de verdade (normais).

/** Concreto claro das paredes: 2 × 2 painéis de 2 m × 1,25 m (a textura cobre 4 m × 2,5 m). */
export function texturaConcreto() {
  const { cor, alt } = paineis({ w: 512, h: 320, nx: 2, ny: 2, tom: 182, variacao: 22, furos: true, escorridos: 7, semente: 101, tinta: [0.99, 1, 1.02] });
  return conjunto(cor, null, null);
}

/** Concreto dos blocos e plataformas: mais escuro e sem escorridos. Mesma escala das paredes. */
export function texturaBloco() {
  const { cor, alt } = paineis({ w: 512, h: 320, nx: 2, ny: 2, tom: 128, variacao: 16, furos: false, escorridos: 2, semente: 131, tinta: [1, 1, 1.02], relevo: true });
  return conjunto(cor, null, alt, 2);
}

/** Teto: placas escuras de 1 m (a textura cobre 4 m × 4 m). */
export function texturaTeto() {
  const { cor, alt } = paineis({ w: 256, h: 256, nx: 4, ny: 4, tom: 58, variacao: 10, furos: false, escorridos: 0, semente: 151, tinta: [0.95, 1, 1.06] });
  return conjunto(cor, null, null);
}

/**
 * Piso escuro de placas de 2 m (a textura cobre 4 m × 4 m), semibrilhante:
 * manchas mais lisas (reflexo forte) e riscos de uso foscos. Desenhado como
 * rugosidade e entregue invertido, como mapa de brilho (specularMap).
 */
export function texturaPiso() {
  const n = 512, lado = n / 2, r = aleatorio(11);
  const cor = novoCanvas(n), rug = novoCanvas(n);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const t = 36 + r() * 10;
      cor.g.fillStyle = `rgb(${t | 0}, ${t + 3 | 0}, ${t + 6 | 0})`;
      cor.g.fillRect(i * lado, j * lado, lado, lado);
      const rb = 85 + r() * 30;
      rug.g.fillStyle = `rgb(${rb | 0}, ${rb | 0}, ${rb | 0})`;
      rug.g.fillRect(i * lado, j * lado, lado, lado);
    }
  }
  // riscos e marcas de arrasto (foscos e um pouco mais claros)
  for (let k = 0; k < 70; k++) {
    const x = r() * n, y = r() * n, a = r() * Math.PI, comp = 10 + r() * 60;
    const dx = Math.cos(a) * comp, dy = Math.sin(a) * comp * 0.3;
    comEmenda(n, n, x, y, (px, py) => {
      cor.g.strokeStyle = `rgba(190, 200, 210, ${0.03 + r() * 0.07})`;
      cor.g.lineWidth = 0.5 + r() * 1.5;
      cor.g.beginPath(); cor.g.moveTo(px, py); cor.g.lineTo(px + dx, py + dy); cor.g.stroke();
      rug.g.strokeStyle = "rgba(255, 255, 255, .25)";
      rug.g.lineWidth = 2;
      rug.g.beginPath(); rug.g.moveTo(px, py); rug.g.lineTo(px + dx, py + dy); rug.g.stroke();
    });
  }
  // juntas: canaleta escura com borda chanfrada
  const junta = (g, estilo, larg) => {
    g.fillStyle = estilo;
    for (const p of [0, lado, n]) { g.fillRect(p - larg / 2, 0, larg, n); g.fillRect(0, p - larg / 2, n, larg); }
  };
  junta(cor.g, "rgba(150, 160, 170, .06)", 9);
  junta(cor.g, "rgba(8, 9, 10, .8)", 3);
  junta(rug.g, "#c8c8c8", 8);
  const n1 = ruido(n, n, 3, 3, 4, 12), n2 = ruido(n, n, 12, 12, 3, 13), g = aleatorio(14);
  porPixel(cor, (px, i) => {
    const k = 0.78 + n1[i] * 0.45 + (n2[i] - 0.5) * 0.18 + (g() - 0.5) * 0.08;
    px[0] *= k; px[1] *= k; px[2] *= k;
  });
  // manchas lisas (reflexo mais nítido) e outras foscas
  porPixel(rug, (px, i) => {
    const v = px[0] + (n1[i] - 0.5) * 120 + (n2[i] - 0.5) * 30 + (g() - 0.5) * 16;
    px[0] = px[1] = px[2] = Math.max(28, v);
  });
  // o piso usa Phong: em vez de rugosidade, um mapa de "brilho" (o inverso)
  porPixel(rug, (px) => { px[0] = px[1] = px[2] = 255 - px[0]; });
  const t = conjunto(cor, null, null);
  t.specularMap = paraTextura(rug, { cor: false });
  return t;
}

/** Caixote de madeira: moldura, tábua na diagonal, pregos, desgaste nas quinas. */
export function texturaCaixa() {
  const n = 512, r = aleatorio(31);
  const cor = novoCanvas(n), alt = novoCanvas(n);
  const veio = ruido(n, n, 2, 40, 3, 32), nuvem = ruido(n, n, 4, 4, 3, 33);
  // tábuas horizontais
  const tabua = n / 6;
  for (let i = 0; i < 6; i++) {
    const t = 140 + r() * 26;
    cor.g.fillStyle = `rgb(${t | 0}, ${t * 0.68 | 0}, ${t * 0.42 | 0})`;
    cor.g.fillRect(0, i * tabua, n, tabua);
  }
  alt.g.fillStyle = "#909090"; alt.g.fillRect(0, 0, n, n);
  // veios (o ruído alongado em x) sobre as tábuas
  porPixel(cor, (px, i) => {
    const k = 0.78 + veio[i] * 0.4 + (nuvem[i] - 0.5) * 0.2;
    px[0] *= k; px[1] *= k; px[2] *= k;
  });
  for (let i = 0; i <= 6; i++) {
    cor.g.fillStyle = "rgba(25, 12, 4, .8)"; cor.g.fillRect(0, i * tabua - 2, n, 4);
    alt.g.fillStyle = "#000"; alt.g.fillRect(0, i * tabua - 3, n, 6);
  }
  // moldura e travessa diagonal (em relevo, um pouco mais escuras)
  const b = 60;
  const ripa = (desenhar) => {
    cor.g.save(); desenhar(cor.g, "rgba(84, 52, 26, .82)"); cor.g.restore();
    alt.g.save(); desenhar(alt.g, "#fff"); alt.g.restore();
  };
  ripa((g, estilo) => {
    g.fillStyle = estilo;
    g.translate(n / 2, n / 2); g.rotate(-Math.PI / 4);
    g.fillRect(-n * 0.7, -b / 2 + 4, n * 1.4, b - 8);
  });
  ripa((g, estilo) => {
    g.fillStyle = estilo;
    g.fillRect(0, 0, n, b); g.fillRect(0, n - b, n, b); g.fillRect(0, 0, b, n); g.fillRect(n - b, 0, b, n);
  });
  // veio nas ripas da moldura e contorno escuro
  for (let k = 0; k < 90; k++) {
    const v = r() < 0.5, p = r() * b, lado = r() < 0.5 ? 0 : n - b;
    cor.g.strokeStyle = `rgba(40, 20, 6, ${0.08 + r() * 0.15})`;
    cor.g.lineWidth = 0.7 + r();
    cor.g.beginPath();
    if (v) { cor.g.moveTo(lado + p, 0); cor.g.lineTo(lado + p + (r() - 0.5) * 6, n); } else { cor.g.moveTo(0, lado + p); cor.g.lineTo(n, lado + p + (r() - 0.5) * 6); }
    cor.g.stroke();
  }
  for (const g of [cor.g, alt.g]) {
    g.strokeStyle = g === cor.g ? "rgba(18, 8, 2, .75)" : "#202020";
    g.lineWidth = 4;
    g.strokeRect(b, b, n - 2 * b, n - 2 * b);
    g.strokeRect(2, 2, n - 4, n - 4);
  }
  // desgaste claro nas quinas e sujeira no meio
  const quina = cor.g.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n * 0.75);
  quina.addColorStop(0, "rgba(0,0,0,0)"); quina.addColorStop(1, "rgba(255, 225, 180, .16)");
  cor.g.fillStyle = quina; cor.g.fillRect(0, 0, n, n);
  manchas(cor.g, n, 7, "rgba(30, 15, 5, .25)", 34);
  // pregos
  for (const [x, y] of [[22, 22], [n - 22, 22], [22, n - 22], [n - 22, n - 22], [n / 2, 22], [n / 2, n - 22], [22, n / 2], [n - 22, n / 2]]) {
    cor.g.fillStyle = "#2c2a28"; cor.g.beginPath(); cor.g.arc(x, y, 6, 0, 7); cor.g.fill();
    cor.g.fillStyle = "rgba(210, 205, 195, .55)"; cor.g.beginPath(); cor.g.arc(x - 1.5, y - 1.5, 2.5, 0, 7); cor.g.fill();
    alt.g.fillStyle = "#fff"; alt.g.beginPath(); alt.g.arc(x, y, 6, 0, 7); alt.g.fill();
  }
  grao(cor.g, n, 16, 35);
  return conjunto(cor, null, alt, 2.5, { repetir: false });
}

/**
 * Bloco de metal (âncora do gancho): chapa escovada com parafusos, faixa de
 * atenção e um anel ciano que brilha (mapa de emissão). A rugosidade fica no
 * canal verde e o "quanto é metal" no azul do mesmo mapa.
 */
export function texturaMetal() {
  const n = 512, r = aleatorio(41);
  const cor = novoCanvas(n), rm = novoCanvas(n), alt = novoCanvas(n), luz = novoCanvas(n);
  cor.g.fillStyle = "#8a9099"; cor.g.fillRect(0, 0, n, n);
  rm.g.fillStyle = "rgb(0, 95, 255)"; rm.g.fillRect(0, 0, n, n);
  alt.g.fillStyle = "#808080"; alt.g.fillRect(0, 0, n, n);
  luz.g.fillStyle = "#000"; luz.g.fillRect(0, 0, n, n);
  // escovado
  for (let y = 0; y < n; y++) {
    cor.g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"}, ${r() * 0.06})`;
    cor.g.fillRect(0, y, n, 1);
    rm.g.fillStyle = `rgba(0, ${r() > 0.5 ? 140 : 60}, 255, ${r() * 0.25})`;
    rm.g.fillRect(0, y, n, 1);
  }
  // borda chanfrada
  for (const g of [cor.g, alt.g]) {
    g.strokeStyle = g === cor.g ? "rgba(25, 28, 32, .8)" : "#000";
    g.lineWidth = 5; g.strokeRect(20, 20, n - 40, n - 40);
    g.strokeStyle = g === cor.g ? "rgba(255, 255, 255, .18)" : "#fff";
    g.lineWidth = 3; g.strokeRect(26, 26, n - 52, n - 52);
  }
  // arranhões (mais lisos e claros)
  for (let k = 0; k < 60; k++) {
    const x = r() * n, y = r() * n, dx = (r() - 0.5) * 50, dy = (r() - 0.5) * 12;
    cor.g.strokeStyle = "rgba(230, 235, 240, .22)"; cor.g.lineWidth = 1;
    cor.g.beginPath(); cor.g.moveTo(x, y); cor.g.lineTo(x + dx, y + dy); cor.g.stroke();
    rm.g.strokeStyle = "rgb(0, 50, 255)";
    rm.g.beginPath(); rm.g.moveTo(x, y); rm.g.lineTo(x + dx, y + dy); rm.g.stroke();
  }
  // anel ciano no meio: o alvo da garra
  const cx = n / 2, cy = n * 0.44;
  for (const [g, f] of [[cor.g, "#1d2228"], [alt.g, "#202020"], [rm.g, "rgb(0, 120, 255)"]]) { g.fillStyle = f; g.beginPath(); g.arc(cx, cy, 92, 0, 7); g.fill(); }
  for (const [g, s] of [[cor.g, "#7fe9ff"], [luz.g, "#46e6ff"], [rm.g, "rgb(0, 40, 0)"]]) { g.strokeStyle = s; g.lineWidth = 16; g.beginPath(); g.arc(cx, cy, 64, 0, 7); g.stroke(); }
  for (const [g, f] of [[cor.g, "#7fe9ff"], [luz.g, "#2bc4dd"]]) { g.fillStyle = f; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill(); }
  alt.g.strokeStyle = "#fff"; alt.g.lineWidth = 6; alt.g.beginPath(); alt.g.arc(cx, cy, 92, 0, 7); alt.g.stroke();
  // faixa amarela e preta (pintura: não é metal), gasta
  const h = 54, y0 = n - 30 - h;
  cor.g.fillStyle = "#c9a227"; cor.g.fillRect(30, y0, n - 60, h);
  cor.g.save(); cor.g.beginPath(); cor.g.rect(30, y0, n - 60, h); cor.g.clip();
  cor.g.fillStyle = "#1d1d1d";
  for (let x = -h; x < n; x += h) {
    cor.g.beginPath(); cor.g.moveTo(x, y0 + h); cor.g.lineTo(x + h / 2, y0); cor.g.lineTo(x + h, y0); cor.g.lineTo(x + h / 2, y0 + h); cor.g.fill();
  }
  cor.g.restore();
  rm.g.fillStyle = "rgb(0, 170, 0)"; rm.g.fillRect(30, y0, n - 60, h);
  manchas(cor.g, n, 8, "rgba(90, 55, 25, .3)", 42); // ferrugem
  // parafusos
  for (const [x, y] of [[48, 48], [n - 48, 48], [48, n - 48], [n - 48, n - 48]]) {
    cor.g.fillStyle = "#3d4249"; cor.g.beginPath(); cor.g.arc(x, y, 11, 0, 7); cor.g.fill();
    cor.g.fillStyle = "rgba(255,255,255,.4)"; cor.g.beginPath(); cor.g.arc(x - 3, y - 3, 4, 0, 7); cor.g.fill();
    alt.g.fillStyle = "#fff"; alt.g.beginPath(); alt.g.arc(x, y, 11, 0, 7); alt.g.fill();
  }
  grao(cor.g, n, 16, 43);
  return {
    map: paraTextura(cor, { repetir: false }),
    rm: paraTextura(rm, { cor: false, repetir: false }),
    normalMap: paraTextura(normaisDe(alt, 2), { cor: false, repetir: false }),
    emissiveMap: paraTextura(luz, { repetir: false }),
  };
}

/** Friso de luz ciano tracejado (vai junto ao chão, em volta da sala). Cobre 4 m. */
export function texturaFriso() {
  const c = novoCanvas(256, 8);
  c.g.fillStyle = "#06090b"; c.g.fillRect(0, 0, 256, 8);
  for (let x = 0; x < 256; x += 32) { c.g.fillStyle = "#3fe3ff"; c.g.fillRect(x + 4, 2, 22, 4); }
  return paraTextura(c);
}

/** Janela de observação: vidro iluminado por trás, com caixilhos e vultos de equipamentos. */
export function texturaJanela() {
  const c = novoCanvas(512, 128), g = c.g;
  const fundo = g.createLinearGradient(0, 0, 0, 128);
  fundo.addColorStop(0, "#bcd6e6"); fundo.addColorStop(0.6, "#7fa4bb"); fundo.addColorStop(1, "#4d6b7e");
  g.fillStyle = fundo; g.fillRect(0, 0, 512, 128);
  // equipamentos e um console lá dentro (vultos escuros)
  g.fillStyle = "rgba(20, 30, 40, .55)";
  for (const [x, w, h] of [[30, 60, 50], [130, 30, 70], [300, 90, 40], [420, 40, 60]]) g.fillRect(x, 128 - h, w, h);
  g.fillStyle = "rgba(255, 255, 255, .5)";
  for (let k = 0; k < 6; k++) g.fillRect(40 + k * 80, 18, 46, 4); // luzes do teto da sala de controle
  // reflexo diagonal no vidro
  g.fillStyle = "rgba(255, 255, 255, .10)";
  g.beginPath(); g.moveTo(60, 0); g.lineTo(140, 0); g.lineTo(60, 128); g.lineTo(-20, 128); g.fill();
  // caixilhos
  g.fillStyle = "#15191d";
  g.fillRect(0, 0, 512, 8); g.fillRect(0, 120, 512, 8);
  for (let x = 0; x <= 512; x += 128) g.fillRect(x - 5, 0, 10, 128);
  return paraTextura(c, { repetir: false });
}

/** Porta de serviço lacrada: chapa escura com faixa de atenção e moldura de luz âmbar. */
export function texturaPorta() {
  const w = 256, h = 320, c = novoCanvas(w, h), g = c.g, r = aleatorio(81);
  g.fillStyle = "#2a2e33"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(0, y, w, 1); }
  // folhas da porta
  g.fillStyle = "#353a40"; g.fillRect(24, 24, w / 2 - 26, h - 24); g.fillRect(w / 2 + 2, 24, w / 2 - 26, h - 24);
  g.fillStyle = "#0c0e10"; g.fillRect(w / 2 - 2, 24, 4, h - 24);
  // faixa de atenção na altura do meio
  g.save(); g.beginPath(); g.rect(24, h * 0.55, w - 48, 26); g.clip();
  g.fillStyle = "#b8901f"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#151515";
  for (let x = -26; x < w; x += 26) { g.beginPath(); g.moveTo(x, h * 0.55 + 26); g.lineTo(x + 13, h * 0.55); g.lineTo(x + 26, h * 0.55); g.lineTo(x + 13, h * 0.55 + 26); g.fill(); }
  g.restore();
  manchas(g, w, 6, "rgba(10, 10, 10, .25)", 82);
  // moldura de luz âmbar (também no mapa de emissão, para brilhar)
  const luz = novoCanvas(w, h);
  luz.g.fillStyle = "#000"; luz.g.fillRect(0, 0, w, h);
  for (const q of [g, luz.g]) {
    q.fillStyle = "#ff9a2e";
    q.fillRect(6, 6, w - 12, 10); q.fillRect(6, 6, 10, h); q.fillRect(w - 16, 6, 10, h);
  }
  return { map: paraTextura(c, { repetir: false }), emissiveMap: paraTextura(luz, { repetir: false }) };
}

// ---------------------------------------------------------------------------
// Texturas do mascote.

/** Pelagem: preto com fios levemente mais claros. */
export function texturaPelo() {
  return canvas(128, (g, n) => {
    const r = aleatorio(51);
    g.fillStyle = "#1c1a20";
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 900; k++) {
      const x = r() * n, y = r() * n;
      g.strokeStyle = `rgba(${r() > 0.5 ? "120,115,135" : "0,0,0"}, ${0.1 + r() * 0.2})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + 2 + r() * 4); g.stroke();
    }
  }, true);
}

/** Tecido grosso do macacão: trama e costuras. */
export function texturaTecido() {
  return canvas(128, (g, n) => {
    g.fillStyle = "#c8640f";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 2) {
      g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(i, 0, 1, n);
      g.fillStyle = "rgba(255,240,200,.06)"; g.fillRect(0, i, n, 1);
    }
    g.strokeStyle = "rgba(255, 220, 160, .45)";
    g.setLineDash([3, 3]);
    g.lineWidth = 1;
    g.strokeRect(6, 6, n - 12, n - 12);
    grao(g, n, 18, 52);
  }, true);
}

// Sombra redonda e suave: o jeito barato (e bem PS2) de assentar as coisas no chão.
export function texturaSombra() {
  return canvas(64, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, "rgba(0,0,0,.6)");
    r.addColorStop(0.55, "rgba(0,0,0,.3)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, n, n);
  });
}

/** Pelo branco, um pouco encardido (rosto, luvas, sapatos, ponta da cauda). */
export function texturaBranco() {
  return canvas(128, (g, n) => {
    const r = aleatorio(61);
    g.fillStyle = "#e4dfd6";
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 500; k++) {
      const x = r() * n, y = r() * n;
      g.strokeStyle = `rgba(${r() > 0.5 ? "255,255,255" : "120,110,100"}, ${0.08 + r() * 0.14})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + 2 + r() * 3); g.stroke();
    }
    manchas(g, n, 6, "rgba(90, 80, 70, .12)", 62);
    grao(g, n, 14, 63);
  }, true);
}

/** Placas de metal da metade robótica: painéis, rachaduras e trilhas ciano. */
export function texturaPlacas() {
  return canvas(128, (g, n) => {
    const r = aleatorio(71);
    g.fillStyle = "#8e98a4";
    g.fillRect(0, 0, n, n);
    // painéis irregulares
    g.strokeStyle = "rgba(30, 34, 40, .8)";
    g.lineWidth = 2;
    for (const [x1, y1, x2, y2] of [[0, 40, n, 52], [0, 92, n, 84], [44, 0, 52, 52], [80, 52, 72, 88], [30, 88, 38, n]]) {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // trilhas ciano
    g.strokeStyle = "#47e8ff";
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(0, 66); g.lineTo(58, 66); g.lineTo(70, 54); g.lineTo(n, 54); g.stroke();
    g.beginPath(); g.moveTo(96, 0); g.lineTo(96, 30); g.lineTo(110, 44); g.stroke();
    // rachaduras finas e desgaste
    g.strokeStyle = "rgba(40, 44, 50, .55)";
    g.lineWidth = 1;
    for (let k = 0; k < 8; k++) {
      let x = r() * n, y = r() * n;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 16; y += (r() - 0.5) * 16; g.lineTo(x, y); }
      g.stroke();
    }
    manchas(g, n, 6, "rgba(40, 45, 55, .2)", 72);
    grao(g, n, 16, 73);
  }, true);
}

// ---------------------------------------------------------------------------
/**
 * Tampo do tabuleiro de xadrez: casas de bordo e nogueira com o veio
 * alternando de direção, moldura escura com as coordenadas e verniz
 * (mapa de brilho alto, com leves marcas de uso).
 */
export function texturaTabuleiro() {
  const n = 512, borda = 32, casa = (n - 2 * borda) / 8;
  const cor = novoCanvas(n), rug = novoCanvas(n);
  const veioH = ruido(n, n, 2, 48, 3, 91), veioV = ruido(n, n, 48, 2, 3, 92), nuvem = ruido(n, n, 6, 6, 3, 93);
  cor.g.fillStyle = "#2e1b0f"; cor.g.fillRect(0, 0, n, n);
  const casaDe = (x, y) => {
    const i = Math.floor((x - borda) / casa), j = Math.floor((y - borda) / casa);
    return i < 0 || j < 0 || i > 7 || j > 7 ? null : [i, j];
  };
  porPixel(cor, (px, k, x, y) => {
    const c = casaDe(x, y);
    if (!c) { const f = 0.8 + veioH[k] * 0.35; px[0] = 58 * f; px[1] = 34 * f; px[2] = 18 * f; return; }
    const clara = (c[0] + c[1]) % 2 === 0;
    const v = (c[0] % 2 ? veioV : veioH)[k];
    const f = 0.82 + v * 0.3 + (nuvem[k] - 0.5) * 0.12;
    if (clara) { px[0] = 222 * f; px[1] = 196 * f; px[2] = 150 * f; } else { px[0] = 118 * f; px[1] = 70 * f; px[2] = 38 * f; }
  });
  // frestas finas entre as casas e filete claro em volta
  cor.g.strokeStyle = "rgba(20, 10, 4, .55)";
  cor.g.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    cor.g.beginPath(); cor.g.moveTo(borda + i * casa, borda); cor.g.lineTo(borda + i * casa, n - borda); cor.g.stroke();
    cor.g.beginPath(); cor.g.moveTo(borda, borda + i * casa); cor.g.lineTo(n - borda, borda + i * casa); cor.g.stroke();
  }
  cor.g.strokeStyle = "#c9a45c"; cor.g.lineWidth = 2;
  cor.g.strokeRect(borda - 4, borda - 4, n - 2 * borda + 8, n - 2 * borda + 8);
  cor.g.fillStyle = "#e3c88a";
  cor.g.font = "bold 18px serif";
  cor.g.textAlign = "center";
  cor.g.textBaseline = "middle";
  for (let i = 0; i < 8; i++) {
    const letra = "abcdefgh"[i];
    cor.g.fillText(letra, borda + (i + 0.5) * casa, n - borda / 2);
    cor.g.fillText(letra, borda + (i + 0.5) * casa, borda / 2);
    cor.g.fillText(String(8 - i), borda / 2, borda + (i + 0.5) * casa);
    cor.g.fillText(String(8 - i), n - borda / 2, borda + (i + 0.5) * casa);
  }
  grao(cor.g, n, 10, 94);
  // verniz: brilho alto, com manchas um pouco mais foscas onde se pisa (mapa de brilho do Phong)
  const g = aleatorio(95);
  rug.g.fillStyle = "#000"; rug.g.fillRect(0, 0, n, n);
  porPixel(rug, (px, k) => { const v = 200 - nuvem[k] * 70 + (g() - 0.5) * 14; px[0] = px[1] = px[2] = v; });
  return { map: paraTextura(cor, { repetir: false }), specularMap: paraTextura(rug, { cor: false, repetir: false }) };
}

/**
 * Halo de luz (um "bloom" de mentira, sem pós-processamento): degradê que
 * some nas bordas, para planos somados por cima das faixas de luz e frisos.
 * pontas = true também esmaece as extremidades (faixas do teto).
 */
export function texturaHalo(pontas) {
  const w = pontas ? 128 : 4, h = 32, c = novoCanvas(w, h);
  const img = c.g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    const v = 1 - Math.abs((y + 0.5) / h * 2 - 1);
    for (let x = 0; x < w; x++) {
      const u = pontas ? Math.min(1, Math.min(x + 0.5, w - x - 0.5) / (w * 0.06)) : 1;
      const k = Math.pow(v, 2.2) * u * u * 255, p = (y * w + x) * 4;
      d[p] = d[p + 1] = d[p + 2] = k; d[p + 3] = 255;
    }
  }
  c.g.putImageData(img, 0, 0);
  return paraTextura(c, { repetir: false });
}
