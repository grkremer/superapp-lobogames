/**
 * Worker da IA: a busca roda aqui para a página não travar enquanto a IA pensa
 * (no app Android, o jogo rodava numa thread separada pelo mesmo motivo).
 *
 * A IA é o motor em Rust compilado para WebAssembly (wasm/lobogames.wasm),
 * cerca de 2× mais rápido. Se o navegador não conseguir carregá-lo, usa o
 * mesmo algoritmo em TypeScript (engine/minimax.ts).
 *
 * Mensagem recebida: { id, gameId, cells, placed, player, difficulty, timeMs }
 * Resposta: { id, move, depth, nodes, ms, exact, engine } (move = null sem jogadas).
 */
import { State } from "./engine/core.js";
import { Engine } from "./engine/minimax.js";
import { WasmEngine } from "./engine/wasm.js";
import { gameById } from "./games/index.js";
const scope = self;
const wasm = fetch(new URL("../wasm/lobogames.wasm", import.meta.url))
    .then((r) => {
    if (!r.ok)
        throw new Error(`HTTP ${r.status}`);
    return r.arrayBuffer();
})
    .then((bytes) => WasmEngine.load(bytes))
    .catch((err) => {
    console.warn("LoBoGames: motor em Rust indisponível, usando TypeScript:", err);
    return null;
});
const engines = new Map();
// as mensagens são atendidas em ordem, uma de cada vez
let queue = Promise.resolve();
scope.onmessage = (e) => {
    queue = queue.then(() => answer(e.data));
};
async function answer(req) {
    const game = gameById(req.gameId);
    if (!game) {
        scope.postMessage({ id: req.id, move: null, error: `jogo desconhecido: ${req.gameId}` });
        return;
    }
    const state = new State(game.size);
    state.cells.set(req.cells);
    state.placed.set(req.placed);
    const rust = await wasm;
    if (rust) {
        const r = rust.think(game.id, state, req.player, req.difficulty, req.timeMs);
        scope.postMessage({ id: req.id, ...r, ms: Math.round(r.ms), engine: "rust" });
        return;
    }
    let engine = engines.get(game.id);
    if (!engine)
        engines.set(game.id, (engine = new Engine(game)));
    const result = engine.think(state, req.player, req.timeMs);
    if (!result) {
        scope.postMessage({ id: req.id, move: null, engine: "typescript" });
        return;
    }
    scope.postMessage({
        id: req.id,
        move: result.moves[engine.choose(result, req.difficulty)],
        depth: result.depth,
        nodes: result.nodes,
        ms: Math.round(result.ms),
        exact: result.exact,
        engine: "typescript",
    });
}
