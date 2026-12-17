// Controles no estilo de jogo de tiro em primeira pessoa (como Portal):
//   Mouse: olhar e mirar (o cursor fica travado na tela; Esc solta)
//   WASD ou setas: andar · Espaço: pular
//   Clique: estica a garra (segure para segurar) · roda do mouse: distância da câmera
// No celular: joystick à esquerda, arrastar à direita para olhar, botões de
// garra e pulo. Arrastar o dedo a partir do botão da garra também
// gira a visão (como o botão de tiro dos jogos de celular): um polegar
// segura a garra e mira, o outro anda.

const SENSIBILIDADE = 0.0022;   // radianos por pixel do mouse
const SALTO_MAXIMO = 120;       // px por evento: acima disso é leitura falsa do navegador
const SENSIBILIDADE_TOQUE = 0.006;

export function criarControles(tela, elementos) {
  const teclas = new Set();
  const estado = {
    mover: { x: 0, y: 0 },  // -1..1, y para frente
    olharX: 0,              // giro horizontal pedido desde o último quadro (rad)
    olharY: 0,              // giro vertical (rad, positivo = olhar para cima)
    pulo: false,
    garra: false,
    disparo: false,         // pedido de esticar a garra (consumido pelo jogo)
    zoom: 0,
    travado: false,         // mouse travado na tela
    toque: matchMedia("(pointer: coarse)").matches,
  };

  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    teclas.add(e.code);
    if (e.code === "Space") { estado.pulo = true; e.preventDefault(); }
  });
  addEventListener("keyup", (e) => teclas.delete(e.code));
  addEventListener("blur", () => { teclas.clear(); estado.garra = false; });

  // ---------- mouse com o cursor travado ----------
  const { aviso } = elementos;
  tela.addEventListener("contextmenu", (e) => e.preventDefault());
  // Movimento "cru" (sem a aceleração do sistema): evita os saltos de visão que
  // o Chrome/Edge no Windows às vezes manda com o cursor travado.
  function travar() {
    try {
      const p = tela.requestPointerLock?.({ unadjustedMovement: true });
      p?.catch?.(() => tela.requestPointerLock?.());
    } catch { tela.requestPointerLock?.(); }
  }
  tela.addEventListener("mousedown", (e) => {
    if (estado.toque) return;
    if (!estado.travado) { travar(); return; }
    if (e.button === 0) { estado.garra = true; estado.disparo = true; }
  });
  addEventListener("mouseup", (e) => { if (e.button === 0) estado.garra = false; });
  let ignorarProximo = false;
  addEventListener("mousemove", (e) => {
    if (!estado.travado) return;
    if (ignorarProximo) { ignorarProximo = false; return; } // o primeiro evento depois de travar vem errado
    const limitar = (v) => Math.max(-SALTO_MAXIMO, Math.min(SALTO_MAXIMO, v));
    estado.olharX -= limitar(e.movementX) * SENSIBILIDADE;
    estado.olharY -= limitar(e.movementY) * SENSIBILIDADE;
  });
  document.addEventListener("pointerlockchange", () => {
    estado.travado = document.pointerLockElement === tela;
    ignorarProximo = true;
    if (!estado.travado) estado.garra = false;
    aviso.hidden = estado.travado || estado.toque;
  });
  tela.addEventListener("wheel", (e) => { estado.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  aviso.addEventListener("click", travar);

  // ---------- toque ----------
  const { joystick, pino, botaoPulo, botaoGarra } = elementos;
  let dedoJoy = null, centro = null, dedoOlhar = null, ultimo = null;
  const RAIO = 50;
  tela.addEventListener("touchstart", (e) => {
    for (const t of e.changedTouches) {
      if (dedoJoy === null && t.clientX < innerWidth * 0.42) {
        dedoJoy = t.identifier;
        centro = { x: t.clientX, y: t.clientY };
        joystick.style.left = `${t.clientX - 60}px`;
        joystick.style.top = `${t.clientY - 60}px`;
        joystick.classList.add("ativo");
      } else if (dedoOlhar === null) {
        dedoOlhar = t.identifier;
        ultimo = { x: t.clientX, y: t.clientY };
      }
    }
    e.preventDefault();
  }, { passive: false });
  tela.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === dedoJoy) {
        let dx = t.clientX - centro.x, dy = t.clientY - centro.y;
        const d = Math.hypot(dx, dy);
        if (d > RAIO) { dx *= RAIO / d; dy *= RAIO / d; }
        pino.style.transform = `translate(${dx}px, ${dy}px)`;
        estado.mover.x = dx / RAIO;
        estado.mover.y = -dy / RAIO;
      } else if (t.identifier === dedoOlhar) {
        estado.olharX -= (t.clientX - ultimo.x) * SENSIBILIDADE_TOQUE;
        estado.olharY -= (t.clientY - ultimo.y) * SENSIBILIDADE_TOQUE;
        ultimo = { x: t.clientX, y: t.clientY };
      }
    }
    e.preventDefault();
  }, { passive: false });
  const fimToque = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === dedoJoy) {
        dedoJoy = null;
        estado.mover.x = estado.mover.y = 0;
        pino.style.transform = "";
        joystick.classList.remove("ativo");
      } else if (t.identifier === dedoOlhar) dedoOlhar = null;
    }
  };
  tela.addEventListener("touchend", fimToque);
  tela.addEventListener("touchcancel", fimToque);

  const segurar = (botao, ao, fim = () => {}, mirar = false) => {
    let antes = null;
    botao.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      botao.setPointerCapture(e.pointerId);
      antes = { x: e.clientX, y: e.clientY };
      ao();
    });
    if (mirar) botao.addEventListener("pointermove", (e) => {
      if (!antes) return;
      estado.olharX -= (e.clientX - antes.x) * SENSIBILIDADE_TOQUE;
      estado.olharY -= (e.clientY - antes.y) * SENSIBILIDADE_TOQUE;
      antes = { x: e.clientX, y: e.clientY };
    });
    const soltar = () => { antes = null; fim(); };
    botao.addEventListener("pointerup", soltar);
    botao.addEventListener("pointercancel", soltar);
    botao.addEventListener("contextmenu", (e) => e.preventDefault());
  };
  segurar(botaoPulo, () => { estado.pulo = true; });
  segurar(botaoGarra, () => { estado.garra = true; estado.disparo = true; }, () => { estado.garra = false; }, true);

  const ativarToque = () => {
    estado.toque = true;
    document.body.classList.add("toque");
    aviso.hidden = true;
  };
  if (estado.toque) ativarToque();
  addEventListener("touchstart", () => { if (!estado.toque) ativarToque(); }, { once: true });

  return {
    estado,
    /** Lê o teclado e junta com o joystick. Chamado a cada quadro. */
    ler() {
      if (dedoJoy === null) {
        estado.mover.x = (teclas.has("KeyD") || teclas.has("ArrowRight") ? 1 : 0) - (teclas.has("KeyA") || teclas.has("ArrowLeft") ? 1 : 0);
        estado.mover.y = (teclas.has("KeyW") || teclas.has("ArrowUp") ? 1 : 0) - (teclas.has("KeyS") || teclas.has("ArrowDown") ? 1 : 0);
      }
      return estado;
    },
  };
}
