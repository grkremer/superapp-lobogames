/**
 * Interface do LoBoGames Classic: as telas do app Android (menu, escolha do
 * jogo, partida, como jogar, configurações e sobre) numa página só.
 *
 * Na partida, o jogador 1 é sempre humano. No modo "Um Jogador", o jogador 2
 * é a IA minimax, que pensa num Web Worker (js/worker.js) para não travar a página.
 */
import { EMPTY, MoveList, OUT, P1, P2, applyStep, describeMove, opponent, playerName } from "../engine/core.js";
import { isTerminal } from "../engine/game.js";
import { GAMES, gameById } from "../games/index.js";
import { drawBoard } from "./board.js";
/* ---------- cores (SettingsActivity) ---------- */
const PALETTE = [
    { name: "Verde", value: "#22c55e" },
    { name: "Vermelho", value: "#ef4444" },
    { name: "Azul", value: "#3b82f6" },
    { name: "Amarelo", value: "#facc15" },
    { name: "Magenta", value: "#d946ef" },
    { name: "Ciano", value: "#06b6d4" },
];
const COLORS_KEY = "lobogames-classic:cores";
const DEFAULT_COLORS = { p1: PALETTE[0].value, p2: PALETTE[1].value, cursor: PALETTE[2].value };
function loadColors() {
    try {
        const saved = JSON.parse(localStorage.getItem(COLORS_KEY) ?? "null");
        const valid = (c) => PALETTE.some((p) => p.value === c);
        if (saved && valid(saved.p1) && valid(saved.p2) && valid(saved.cursor) && saved.p1 !== saved.p2)
            return saved;
    }
    catch {
        /* sem armazenamento: cores padrão */
    }
    return { ...DEFAULT_COLORS };
}
let colors = loadColors();
/* ---------- utilidades de página ---------- */
const $ = (sel) => document.querySelector(sel);
const screens = ["menu", "preparar", "jogo", "como-jogar", "configuracoes", "sobre"];
function show(screen) {
    document.querySelectorAll("[data-tela]").forEach((s) => (s.hidden = s.dataset.tela !== screen));
    const section = $(`[data-tela="${screen}"]`);
    section.querySelector("h2, h1")?.setAttribute("tabindex", "-1");
    if (screen !== "menu")
        section.querySelector("h2")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}
function go(screen) {
    if (location.hash.slice(1) === screen)
        route();
    else
        location.hash = screen;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function fillGameSelect(select) {
    select.replaceChildren(...GAMES.map((g) => new Option(g.name, g.id)));
}
let match = null;
let mode = "um";
let requestId = 0;
const worker = new Worker(new URL("../worker.js", import.meta.url), { type: "module" });
const pending = new Map();
worker.onmessage = (e) => {
    const resolve = pending.get(e.data.id);
    pending.delete(e.data.id);
    resolve?.(e.data);
};
function legalMoves(game, s, player) {
    const list = new MoveList();
    game.legalMoves(s, player, list);
    return Array.from({ length: list.count }, (_, i) => list.get(i));
}
/** Casas onde a peça para durante a jogada (sem contar remoções). */
function landings(m) {
    return m.steps.filter((s) => s.from !== OUT && s.to !== OUT).map((s) => s.to);
}
function startMatch(game, vsAI, difficulty) {
    requestId++;
    const first = game.firstPlayer === "random" ? (Math.random() < 0.5 ? P1 : P2) : game.firstPlayer;
    match = { game, state: game.initialState(), turn: first, vsAI, difficulty, selected: -1, last: [], over: false, busy: false, legal: [] };
    $("#nome-jogo").textContent = game.name;
    const names = game.pieceNames;
    $("#lados-jogo").textContent = names
        ? `Jogador 1: ${names[0]} · Jogador 2: ${names[1]}${vsAI ? " (IA)" : ""}`
        : vsAI
            ? "Você é o Jogador 1; a IA é o Jogador 2"
            : "";
}
function render() {
    if (!match)
        return;
    const m = match;
    const targets = m.selected < 0 ? [] : targetsOf(m, m.selected);
    drawBoard($("#tabuleiro"), m.state, colors, { selected: m.selected, targets, last: m.last }, onCell, m.game.pieceNames);
}
function setStatus(text, player, final = false) {
    const status = $("#status");
    status.replaceChildren();
    if (player !== EMPTY) {
        const dot = document.createElement("span");
        dot.className = "ponto";
        dot.style.background = player === P1 ? colors.p1 : colors.p2;
        dot.setAttribute("aria-hidden", "true");
        status.append(dot);
    }
    status.append(text);
    status.classList.toggle("fim", final);
}
function announce(text) {
    $("#anuncio").textContent = text;
}
function isAI(m, player) {
    return m.vsAI && player === P2;
}
async function nextTurn() {
    const m = match;
    if (!m)
        return;
    m.selected = -1;
    const g = m.game;
    if (isTerminal(g, m.state))
        return finish(g.isVictory(m.state, P1) ? P1 : g.isVictory(m.state, P2) ? P2 : EMPTY);
    m.legal = legalMoves(g, m.state, m.turn);
    if (m.legal.length === 0)
        return finish(opponent(m.turn), `${playerName(m.turn)} ficou sem jogadas.`);
    const name = playerName(m.turn);
    if (!isAI(m, m.turn)) {
        setStatus(`Vez do ${name}`, m.turn);
        render();
        return;
    }
    setStatus(`Vez do ${name}: pensando…`, m.turn);
    render();
    m.busy = true;
    const id = ++requestId;
    const started = performance.now();
    const reply = await new Promise((resolve) => {
        pending.set(id, resolve);
        worker.postMessage({
            id,
            gameId: g.id,
            cells: Array.from(m.state.cells),
            placed: Array.from(m.state.placed),
            player: m.turn,
            difficulty: m.difficulty,
            timeMs: 1500,
        });
    });
    if (id !== requestId || match !== m)
        return; // partida recomeçada ou abandonada
    // qual motor respondeu e quanto explorou (para conferir no inspetor do navegador)
    $("#tabuleiro").dataset.ia = `${reply.engine} prof=${reply.depth} nos=${reply.nodes} ms=${reply.ms}`;
    // jogada rápida demais parece "instantânea": espera um pouco para dar para acompanhar
    const elapsed = performance.now() - started;
    if (elapsed < 450)
        await wait(450 - elapsed);
    if (id !== requestId || match !== m)
        return;
    m.busy = false;
    if (!reply.move)
        return finish(opponent(m.turn), `${playerName(m.turn)} ficou sem jogadas.`);
    await play(reply.move);
}
/** Aplica a jogada passo a passo (animação como no app) e passa a vez. */
async function play(move) {
    const m = match;
    if (!m)
        return;
    const id = requestId;
    m.busy = true;
    m.selected = -1;
    const first = move.steps[0];
    m.last = [];
    for (let k = 0; k < move.steps.length; k++) {
        const st = move.steps[k];
        applyStep(m.state, st.from, st.to, st.piece);
        if (st.to !== OUT)
            m.last = first.from === OUT ? [st.to] : [first.from, st.to];
        render();
        if (k < move.steps.length - 1)
            await wait(260);
        if (id !== requestId || match !== m)
            return;
    }
    announce(describeMove(move, m.game.size));
    m.busy = false;
    m.turn = opponent(m.turn);
    await nextTurn();
}
function finish(winner, reason = "") {
    const m = match;
    if (!m)
        return;
    m.over = true;
    m.busy = false;
    m.selected = -1;
    const text = winner === EMPTY ? "Empate" : `${playerName(winner)} venceu!`;
    setStatus(text, winner, true);
    announce(reason ? `${reason} ${text}` : text);
    render();
}
/** Destinos possíveis para a peça em `cell`. */
function targetsOf(m, cell) {
    const out = new Set();
    for (const mv of m.legal) {
        if (mv.steps[0].from !== cell)
            continue;
        const ls = landings(mv);
        if (m.game.partialJumps)
            ls.forEach((l) => out.add(l));
        else if (ls.length)
            out.add(ls[ls.length - 1]);
    }
    return [...out];
}
/**
 * Escolhe a jogada a partir dos toques, como os getPlayerMove do app:
 * inserção na casa tocada; ou peça selecionada + destino (final da sequência,
 * ou uma casa no meio dela; no Halma a sequência para ali).
 */
function moveFor(m, cell) {
    const place = m.legal.find((mv) => mv.steps.length === 1 && mv.steps[0].from === OUT && mv.steps[0].to === cell);
    if (place)
        return place;
    if (m.selected < 0)
        return null;
    const candidates = m.legal.filter((mv) => mv.steps[0].from === m.selected);
    const exact = candidates.find((mv) => landings(mv).at(-1) === cell);
    if (exact)
        return exact;
    for (const mv of candidates) {
        const k = landings(mv).indexOf(cell);
        if (k >= 0)
            return m.game.partialJumps ? { player: mv.player, steps: mv.steps.slice(0, k + 1) } : mv;
    }
    return null;
}
function onCell(cell) {
    const m = match;
    if (!m || m.over || m.busy || isAI(m, m.turn))
        return;
    const move = moveFor(m, cell);
    if (move) {
        void play(move);
        return;
    }
    const canMoveFrom = m.legal.some((mv) => mv.steps[0].from === cell);
    m.selected = canMoveFrom && m.selected !== cell ? cell : -1;
    render();
    if (m.selected >= 0) {
        const t = targetsOf(m, cell).length;
        announce(`Selecionada ${$(`[data-casa="${cell}"]`).getAttribute("aria-label")?.split(":")[0]}. ${t} destino${t === 1 ? "" : "s"} possíve${t === 1 ? "l" : "is"}.`);
    }
}
/* ---------- telas ---------- */
function updateSides() {
    const g = gameById(($("#escolha-jogo")).value);
    const p = $("#lados-preparar");
    p.textContent = g?.pieceNames
        ? `Jogador 1: ${g.pieceNames[0]} · Jogador 2: ${g.pieceNames[1]}${mode === "um" ? " (IA)" : ""}`
        : "";
}
function fillColorSelects() {
    const keys = [["#cor-1", "p1"], ["#cor-2", "p2"], ["#cor-cursor", "cursor"]];
    for (const [sel, key] of keys) {
        const s = $(sel);
        s.replaceChildren(...PALETTE.map((p) => new Option(p.name, p.value)));
        s.value = colors[key];
    }
    $("#aviso-cores").hidden = true;
}
function route() {
    const screen = (location.hash.slice(1) || "menu");
    if (!screens.includes(screen))
        return go("menu");
    if (screen === "jogo" && !match)
        return go("menu");
    if (screen !== "jogo")
        requestId++; // sair da partida cancela a IA
    if (screen === "preparar") {
        $("#titulo-preparar").textContent = mode === "um" ? "Um Jogador" : "Multijogador";
        $("#dificuldade").hidden = mode !== "um";
        updateSides();
    }
    if (screen === "configuracoes")
        fillColorSelects();
    if (screen === "como-jogar")
        showRules();
    if (screen === "jogo" && match && !match.over) {
        // ao voltar para a partida (botão Voltar do navegador), retoma a vez,
        // inclusive a da IA, que foi cancelada ao sair
        match.busy = false;
        void nextTurn();
    }
    show(screen);
}
function showRules() {
    const g = gameById($("#escolha-regras").value) ?? GAMES[0];
    $("#regras").textContent = g.rules;
}
function init() {
    fillGameSelect($("#escolha-jogo"));
    fillGameSelect($("#escolha-regras"));
    $("#escolha-jogo").addEventListener("change", updateSides);
    $("#escolha-regras").addEventListener("change", showRules);
    document.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => {
        if (b.dataset.modo)
            mode = b.dataset.modo;
        go(b.dataset.ir);
    }));
    $("#jogar").addEventListener("click", () => {
        const game = gameById($("#escolha-jogo").value) ?? GAMES[0];
        const difficulty = (document.querySelector('input[name="dificuldade"]:checked')?.value ?? "facil");
        startMatch(game, mode === "um", difficulty);
        go("jogo");
    });
    $("#recomecar").addEventListener("click", () => {
        if (!match)
            return;
        startMatch(match.game, match.vsAI, match.difficulty);
        void nextTurn();
    });
    $("#salvar-cores").addEventListener("click", () => {
        const next = {
            p1: $("#cor-1").value,
            p2: $("#cor-2").value,
            cursor: $("#cor-cursor").value,
        };
        if (next.p1 === next.p2) {
            $("#aviso-cores").hidden = false;
            return;
        }
        colors = next;
        try {
            localStorage.setItem(COLORS_KEY, JSON.stringify(colors));
        }
        catch {
            /* sem armazenamento: vale só nesta visita */
        }
        go("menu");
    });
    window.addEventListener("hashchange", route);
    route();
}
init();
