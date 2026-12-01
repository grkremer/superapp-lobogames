/**
 * Worker da IA: a busca roda aqui para a página não travar enquanto a IA pensa
 * (no app Android, o jogo rodava numa thread separada pelo mesmo motivo).
 *
 * Mensagem recebida: { id, gameId, cells, placed, player, difficulty, timeMs }
 * Resposta: { id, move, depth, nodes, ms, exact } (move = null sem jogadas).
 */
import { State } from "./engine/core.js";
import { Engine } from "./engine/minimax.js";
import { gameById } from "./games/index.js";
const scope = self;
const engines = new Map();
scope.onmessage = (e) => {
    const req = e.data;
    const game = gameById(req.gameId);
    if (!game) {
        scope.postMessage({ id: req.id, error: `jogo desconhecido: ${req.gameId}` });
        return;
    }
    let engine = engines.get(game.id);
    if (!engine)
        engines.set(game.id, (engine = new Engine(game)));
    const state = new State(game.size);
    state.cells.set(req.cells);
    state.placed.set(req.placed);
    const result = engine.think(state, req.player, req.timeMs);
    if (!result) {
        scope.postMessage({ id: req.id, move: null });
        return;
    }
    const chosen = engine.choose(result, req.difficulty);
    scope.postMessage({
        id: req.id,
        move: result.moves[chosen],
        depth: result.depth,
        nodes: result.nodes,
        ms: Math.round(result.ms),
        exact: result.exact,
    });
};
