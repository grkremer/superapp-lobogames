/**
 * Jogos de alinhar peças: Jogo da Velha, Tapatan, Tsoro Yematatu e Tonkin
 * (TicTacToe.java, Tapatan.java, TsoroYematatuV2.java e Tonkin.java).
 */
import { EMPTY, P1, P2, State, normalize, opponent, stateFromColumns } from "../engine/core.js";
import { addPlacements, addStepMoves, cellsOf, hasLine, topology } from "../engine/game.js";
const E = EMPTY;
const T3 = topology(3);
const T5 = topology(5);
/** Linhas de 3 no 3x3: colunas, linhas e as duas diagonais. */
const LINES_3 = [
    ...[0, 1, 2].map((x) => cellsOf(3, [[x, 0], [x, 1], [x, 2]])),
    ...[0, 1, 2].map((y) => cellsOf(3, [[0, y], [1, y], [2, y]])),
    cellsOf(3, [[0, 0], [1, 1], [2, 2]]),
    cellsOf(3, [[0, 2], [1, 1], [2, 0]]),
];
export const jogoDaVelha = {
    id: "jogo-da-velha",
    name: "Jogo da Velha",
    rules: "Em sua vez, o jogador pode inserir uma peça em uma posição vazia do tabuleiro. Ganha aquele que conseguir alinhar três peças.",
    size: 3,
    firstPlayer: "random",
    initialState: () => new State(3),
    legalMoves(s, player, out) {
        addPlacements(s, T3, player, out);
    },
    isVictory: (s, player) => hasLine(s.cells, LINES_3, player),
    isDraw(s) {
        for (let c = 0; c < 9; c++)
            if (s.cells[c] === EMPTY)
                return false;
        return !hasLine(s.cells, LINES_3, P1) && !hasLine(s.cells, LINES_3, P2);
    },
    evaluate: (s, player, turn, ctx) => ctx.playouts(s, player, turn),
};
export const tapatan = {
    id: "tapatan",
    name: "Tapatan",
    rules: "Cada jogador possui três peças posicionadas no tabuleiro. É permitido apenas o deslocamento das peças para posições adjacentes conectadas por uma das linhas do tabuleiro. Ganha aquele que conseguir alinhar três peças.",
    size: 3,
    firstPlayer: "random",
    initialState: () => stateFromColumns([[P1, E, P2], [P2, E, P1], [P1, E, P2]]),
    legalMoves(s, player, out) {
        addStepMoves(s, T3, player, out);
    },
    isVictory: (s, player) => hasLine(s.cells, LINES_3, player),
    isDraw: () => false,
    evaluate: (s, player, turn, ctx) => ctx.playouts(s, player, turn),
};
/** Linhas de 4 no 5x5 do Tsoro Yematatu (TsoroYematatuV2.isLineVictory etc.). */
const LINES_TSORO = [];
for (let i = 0; i < 5; i++)
    for (const a of [0, 1]) {
        LINES_TSORO.push(cellsOf(5, [[a, i], [a + 1, i], [a + 2, i], [a + 3, i]]));
        LINES_TSORO.push(cellsOf(5, [[i, a], [i, a + 1], [i, a + 2], [i, a + 3]]));
    }
LINES_TSORO.push(cellsOf(5, [[1, 1], [2, 2], [3, 3], [4, 4]]), cellsOf(5, [[0, 0], [1, 1], [2, 2], [3, 3]]), cellsOf(5, [[0, 4], [1, 3], [2, 2], [3, 1]]), cellsOf(5, [[1, 3], [2, 2], [3, 1], [4, 0]]));
export const tsoroYematatu = {
    id: "tsoro-yematatu",
    name: "Tsoro Yematatu",
    rules: "Em sua vez, o jogador pode inserir uma peça em uma posição vazia do tabuleiro, até atingir 4 peças. Após, pode movimentar uma peça por vez, apenas em áreas adjacentes à atual posição. Ganha aquele que conseguir alinhar 4 peças.",
    size: 5,
    firstPlayer: "random",
    initialState: () => new State(5),
    legalMoves(s, player, out) {
        if (s.count(player) < 4)
            addPlacements(s, T5, player, out);
        else
            addStepMoves(s, T5, player, out);
    },
    isVictory: (s, player) => hasLine(s.cells, LINES_TSORO, player),
    isDraw: () => false,
    evaluate: (s, player, turn, ctx) => ctx.playouts(s, player, turn),
};
/**
 * Linhas do Tonkin: 5 linhas, 5 colunas, as 2 diagonais grandes e as 4
 * diagonais de 3 casas que encostam nas bordas.
 */
const LINES_TONKIN = [];
for (let i = 0; i < 5; i++) {
    LINES_TONKIN.push(cellsOf(5, [0, 1, 2, 3, 4].map((j) => [i, j])));
    LINES_TONKIN.push(cellsOf(5, [0, 1, 2, 3, 4].map((j) => [j, i])));
}
LINES_TONKIN.push(cellsOf(5, [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]), cellsOf(5, [[0, 4], [1, 3], [2, 2], [3, 1], [4, 0]]), cellsOf(5, [[0, 2], [1, 1], [2, 0]]), cellsOf(5, [[2, 0], [3, 1], [4, 2]]), cellsOf(5, [[0, 2], [1, 3], [2, 4]]), cellsOf(5, [[2, 4], [3, 3], [4, 2]]));
/**
 * Padrões da heurística do Tonkin. No Java são índices i de 0 a 24, lidos como
 * board[i / 5][i % 5], ou seja, x = i / 5 e y = i % 5.
 */
const TONKIN_PATTERNS = [
    [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
    [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
    [0, 6, 12, 18, 24], [4, 8, 12, 16, 20],
    [0, 6, 12], [2, 6, 10], [12, 16, 20], [10, 16, 22], [12, 18, 24], [14, 18, 22],
].map((p) => p.map((i) => Math.floor(i / 5) + (i % 5) * 5));
const CENTER = 2 + 2 * 5;
/** Maior pontuação possível da heurística do app, para levá-la a [-1, 1]. */
const TONKIN_SCORE_LIMIT = TONKIN_PATTERNS.length * 1000 + 50;
export const tonkin = {
    id: "tonkin",
    name: "Tonkin",
    rules: "O jogo consiste em até duas etapas. Na primeira, os jogadores alternam-se colocando uma peça de sua cor em um dos espaços vazios do tabuleiro, o espaço vazio no centro do tabuleiro não pode ser preenchido na fase de colocar as peças. Vale notar que é possível ganhar o jogo ainda na fase 1. Caso o jogo não acabe, na segunda etapa os jogadores alternam-se movendo uma de suas peças para um espaço vazio adjacente. O objetivo é alinhar cinco peças da mesma cor em uma linha reta vertical, horizontal ou nas diagonais (considerando todas as diagonais que encostam nas bordas do tabuleiro e tenham tamanho igual a 3 ou 5).",
    size: 5,
    firstPlayer: "random",
    initialState: () => new State(5),
    legalMoves(s, player, out) {
        if (s.count(player) < 5)
            addPlacements(s, T5, player, out, CENTER);
        else
            addStepMoves(s, T5, player, out);
    },
    isVictory: (s, player) => hasLine(s.cells, LINES_TONKIN, player),
    isDraw: () => false,
    evaluate(s, player) {
        const cells = s.cells;
        const opp = opponent(player);
        let score = 0;
        for (const pattern of TONKIN_PATTERNS) {
            let mine = 0;
            let theirs = 0;
            for (const c of pattern) {
                if (cells[c] === player)
                    mine++;
                else if (cells[c] === opp)
                    theirs++;
            }
            if (mine === 4)
                score += 1000;
            else if (theirs === 4)
                score -= 1000;
            else if (mine === 3 && theirs === 0)
                score += 100;
            else if (theirs === 3 && mine === 0)
                score -= 100;
        }
        if (s.count(player) + s.count(opp) < 5 && cells[CENTER] === player)
            score += 50;
        // O app devolvia a pontuação crua (centenas ou milhares), fora de [-1, 1].
        return normalize(score, -TONKIN_SCORE_LIMIT, TONKIN_SCORE_LIMIT);
    },
};
