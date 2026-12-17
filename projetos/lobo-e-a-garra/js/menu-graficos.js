// Menu de gráficos (escondido: só abre pela tecla G): escolhe o nível pronto (alta, média
// ou baixa, que é o padrão) ou liga e desliga cada efeito, para ver o que cada um
// muda e quanto pesa. Tudo vale na hora, menos o antisserrilhado (que só muda
// recarregando a página). Os ajustes ficam salvos no navegador.
import { NIVEIS, PADRAO, salvarAjustes, esquecerAjustes } from "./graficos.js";

const OPCOES = [
  { chave: "sombras", tipo: "liga", rotulo: "Sombras de verdade", dica: "sem elas, só as sombras redondas embaixo das coisas" },
  { chave: "mapa", tipo: "lista", rotulo: "Qualidade da sombra", valores: [[512, "baixa (512)"], [1024, "média (1024)"], [2048, "alta (2048)"]], depende: "sombras" },
  { chave: "reflexos", tipo: "liga", rotulo: "Reflexos", dica: "piso, metal e peças de xadrez refletindo a sala" },
  { chave: "forcaReflexo", tipo: "faixa", rotulo: "Força dos reflexos", min: 0, max: 1.5, passo: 0.05 },
  { chave: "manchas", tipo: "liga", rotulo: "Brilho irregular do piso", dica: "partes mais lisas e mais foscas", depende: "reflexos" },
  { chave: "halos", tipo: "liga", rotulo: "Halos das luzes", dica: "brilho difuso em volta das faixas de luz e frisos" },
  { chave: "aniso", tipo: "liga", rotulo: "Texturas nítidas de lado", valorLigado: 4, valorDesligado: 1 },
  { chave: "pixel", tipo: "lista", rotulo: "Resolução", valores: [[0.5, "50%"], [0.75, "75%"], [1, "100%"], [2, "nativa (tela retina)"]] },
  { chave: "antialias", tipo: "liga", rotulo: "Antisserrilhado", dica: "vale depois de recarregar", recarrega: true },
];

export function criarMenuGraficos({ qualidade: q, fps, aplicar }) {
  const painel = document.createElement("div");
  painel.id = "graficos";
  painel.hidden = true;
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", "Gráficos");
  document.body.append(painel);

  const antialiasInicial = q.antialias;
  const aviso = document.getElementById("aviso");

  function linhaControle(op) {
    const id = `g-${op.chave}`;
    const desligado = op.depende && !q[op.depende];
    if (op.tipo === "liga") {
      const ligado = op.valorLigado !== undefined ? q[op.chave] === op.valorLigado || q[op.chave] > 1 : !!q[op.chave];
      return `<label class="linha${desligado ? " apagada" : ""}"><input type="checkbox" id="${id}" ${ligado ? "checked" : ""} ${desligado ? "disabled" : ""}>
        <span>${op.rotulo}${op.dica ? `<small>${op.dica}</small>` : ""}</span></label>`;
    }
    if (op.tipo === "lista") {
      const opcoes = op.valores.map(([v, r]) => `<option value="${v}" ${Number(q[op.chave]) === v ? "selected" : ""}>${r}</option>`).join("");
      return `<label class="linha${desligado ? " apagada" : ""}"><span>${op.rotulo}</span><select id="${id}" ${desligado ? "disabled" : ""}>${opcoes}</select></label>`;
    }
    const v = q[op.chave] ?? 1;
    return `<label class="linha${!q.reflexos ? " apagada" : ""}"><span>${op.rotulo} <b id="${id}-valor">${Math.round(v * 100)}%</b></span>
      <input type="range" id="${id}" min="${op.min}" max="${op.max}" step="${op.passo}" value="${v}" ${!q.reflexos ? "disabled" : ""}></label>`;
  }

  function desenhar() {
    const nivelAtual = q.personalizado ? "" : q.nome;
    const nomes = { alta: "Alta", media: "Média", baixa: "Baixa" };
    painel.innerHTML = `
      <h2>Gráficos</h2>
      <div class="niveis" role="group" aria-label="Nível">
        ${["alta", "media", "baixa"].map((n) => `<button type="button" data-nivel="${n}" aria-pressed="${n === nivelAtual}">${nomes[n]}</button>`).join("")}
      </div>
      <p class="estado">${q.personalizado ? "Ajuste personalizado" : `Nível ${nomes[q.nome].toLowerCase()}${q.nome === PADRAO ? " (padrão)" : ""}`}</p>
      ${OPCOES.map(linhaControle).join("")}
      <label class="linha"><input type="checkbox" id="g-fps" ${fps.hidden ? "" : "checked"}><span>Mostrar quadros por segundo</span></label>
      ${q.antialias !== antialiasInicial ? `<p class="recarregar">O antisserrilhado muda ao recarregar. <button type="button" id="g-recarregar">Recarregar agora</button></p>` : ""}
      <button type="button" class="fechar" id="g-fechar">Fechar (G)</button>`;
  }

  function mudou({ personalizado = true } = {}) {
    q.personalizado = personalizado;
    aplicar(q);
    salvarAjustes(q);
    desenhar();
  }

  painel.addEventListener("click", (e) => {
    const nivel = e.target.closest("[data-nivel]")?.dataset.nivel;
    if (nivel) {
      Object.assign(q, NIVEIS[nivel], { nome: nivel });
      mudou({ personalizado: false });
      if (nivel === PADRAO) esquecerAjustes(); // voltar ao padrão: nada fica salvo
      return;
    }
    if (e.target.id === "g-recarregar") location.reload();
    if (e.target.id === "g-fechar") fechar();
  });
  painel.addEventListener("input", (e) => {
    const alvo = e.target;
    if (alvo.id === "g-fps") { fps.hidden = !alvo.checked; return; }
    const op = OPCOES.find((o) => `g-${o.chave}` === alvo.id);
    if (!op) return;
    if (op.tipo === "liga") {
      q[op.chave] = op.valorLigado !== undefined ? (alvo.checked ? op.valorLigado : op.valorDesligado) : alvo.checked;
      // ligar a sombra vindo do nível baixo: usa os valores do nível alto
      if (op.chave === "sombras" && alvo.checked && !q.mapa) { q.mapa = NIVEIS.alta.mapa; q.meia = NIVEIS.alta.meia; }
    } else if (op.tipo === "lista") {
      q[op.chave] = Number(alvo.value);
    } else {
      q[op.chave] = Number(alvo.value);
      document.getElementById(`${alvo.id}-valor`).textContent = `${Math.round(q[op.chave] * 100)}%`;
      // a faixa aplica enquanto arrasta, sem redesenhar o menu (para não soltar o controle)
      q.personalizado = true; aplicar(q); salvarAjustes(q);
      return;
    }
    mudou();
  });

  function abrir() {
    desenhar();
    painel.hidden = false;
    aviso.hidden = true;
    document.exitPointerLock?.();
  }
  function fechar() {
    painel.hidden = true;
    if (!document.pointerLockElement && !document.body.classList.contains("toque")) aviso.hidden = false;
  }
  // soltar o mouse para usar o menu faz o jogo mostrar "Clique para jogar": com o menu aberto, fica escondido
  document.addEventListener("pointerlockchange", () => { if (!painel.hidden) aviso.hidden = true; });
  addEventListener("keydown", (e) => {
    if (e.code !== "KeyG" || e.repeat) return;
    painel.hidden ? abrir() : fechar();
  });
}
