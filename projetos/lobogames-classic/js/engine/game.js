/**
 * Interface dos jogos (Game.java) e as regras de movimento que vários jogos
 * compartilham (os métodos isAdjacentInline... de Movement.java).
 *
 * O tabuleiro é sempre o do Alquerque, quadrado, de 3x3 ou 5x5: linhas
 * horizontais e verticais em todas as casas, e diagonais só a partir das casas
 * em que x e y têm a mesma paridade.
 */
import { EMPTY, OUT, opponent } from "./core.js";
export function isTerminal(game, s) {
    return game.isVictory(s, 1) || game.isVictory(s, 2) || game.isDraw(s);
}
/* ---------- topologia ---------- */
/** Ordem das direções do app ({0,1}, {1,1}, {1,0}, ...). */
const DIRS = [
    [0, 1], [1, 1], [1, 0], [0, -1], [-1, -1], [-1, 0], [1, -1], [-1, 1],
];
const cache = new Map();
export function topology(size) {
    let t = cache.get(size);
    if (t)
        return t;
    const order = [];
    for (let x = 0; x < size; x++)
        for (let y = 0; y < size; y++)
            order.push(x + y * size);
    const adj = [];
    const jumps = [];
    for (let c = 0; c < size * size; c++) {
        const x = c % size;
        const y = Math.floor(c / size);
        const hasDiagonals = x % 2 === y % 2;
        const a = [];
        const j = [];
        for (const [dx, dy] of DIRS) {
            if (dx !== 0 && dy !== 0 && !hasDiagonals)
                continue;
            if (inside(x + dx, y + dy, size))
                a.push(x + dx + (y + dy) * size);
            if (inside(x + 2 * dx, y + 2 * dy, size))
                j.push(x + dx + (y + dy) * size, x + 2 * dx + (y + 2 * dy) * size);
        }
        adj.push(a);
        jumps.push(j);
    }
    t = { size, order, adj, jumps };
    cache.set(size, t);
    return t;
}
function inside(x, y, size) {
    return x >= 0 && y >= 0 && x < size && y < size;
}
/* ---------- regras compartilhadas ---------- */
/** Movimentos de uma casa ao longo das linhas (isAdjacentInlineMovement), na ordem do app. */
export function addStepMoves(s, t, player, out) {
    const cells = s.cells;
    for (const c of t.order) {
        if (cells[c] !== player)
            continue;
        for (const n of t.adj[c])
            if (cells[n] === EMPTY)
                out.add(player, c, n);
    }
}
/** O jogador tem algum passo de uma casa? (para de procurar no primeiro) */
export function hasStepMove(s, t, player) {
    const cells = s.cells;
    for (const c of t.order) {
        if (cells[c] !== player)
            continue;
        for (const n of t.adj[c])
            if (cells[n] === EMPTY)
                return true;
    }
    return false;
}
/** O jogador tem algum salto de captura? (uma sequência existe se o primeiro salto existe) */
export function hasCapture(s, t, player) {
    const cells = s.cells;
    const opp = opponent(player);
    for (const c of t.order) {
        if (cells[c] !== player)
            continue;
        const js = t.jumps[c];
        for (let k = 0; k < js.length; k += 2)
            if (cells[js[k + 1]] === EMPTY && cells[js[k]] === opp)
                return true;
    }
    return false;
}
/** Inserções em casas vazias (isInsertion), na ordem do app. */
export function addPlacements(s, t, player, out, except = OUT) {
    const cells = s.cells;
    for (const c of t.order)
        if (cells[c] === EMPTY && c !== except)
            out.place(player, c);
}
const pathFrom = new Int16Array(64);
const pathTo = new Int16Array(64);
const pathMid = new Int16Array(64);
/**
 * Sequências de saltos que não podem mais continuar, como os
 * getEliminationMovementSequences / getJumpMovementSequences do app:
 * - capture = true: salta sobre peça adversária (Alquerque, Bagh Chal), e a
 *   jogada termina com a remoção das peças saltadas;
 * - capture = false: salta sobre qualquer peça, sem remover (Halma).
 * Durante a sequência as peças saltadas continuam no tabuleiro e não podem ser
 * saltadas de novo.
 */
export function addJumpSequences(s, t, player, capture, out) {
    for (const c of t.order)
        if (s.cells[c] === player)
            jumpFrom(s.cells, t, player, capture, c, 0, out);
}
function jumpFrom(cells, t, player, capture, pos, depth, out) {
    const opp = opponent(player);
    const js = t.jumps[pos];
    let any = false;
    for (let k = 0; k < js.length; k += 2) {
        const mid = js[k];
        const land = js[k + 1];
        if (cells[land] !== EMPTY)
            continue;
        const m = cells[mid];
        if (capture ? m !== opp : m === EMPTY)
            continue;
        let seen = false;
        for (let j = 0; j < depth; j++)
            if (pathMid[j] === mid)
                seen = true;
        if (seen)
            continue;
        any = true;
        pathFrom[depth] = pos;
        pathTo[depth] = land;
        pathMid[depth] = mid;
        cells[pos] = EMPTY;
        cells[land] = player;
        const continues = jumpFrom(cells, t, player, capture, land, depth + 1, out);
        cells[land] = EMPTY;
        cells[pos] = player;
        if (!continues) {
            out.begin(player);
            for (let j = 0; j <= depth; j++)
                out.step(pathFrom[j], pathTo[j], player);
            if (capture)
                for (let j = 0; j <= depth; j++)
                    out.step(pathMid[j], OUT, opp);
            out.end();
        }
    }
    return any;
}
/** Alguma linha (lista de casas) toda ocupada pelo jogador? */
export function hasLine(cells, lines, player) {
    for (const line of lines) {
        let all = true;
        for (const c of line)
            if (cells[c] !== player) {
                all = false;
                break;
            }
        if (all)
            return true;
    }
    return false;
}
/** Converte coordenadas [x, y] em casas para um tabuleiro de lado `size`. */
export function cellsOf(size, coords) {
    return coords.map(([x, y]) => x + y * size);
}
