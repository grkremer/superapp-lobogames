/**
 * Jogos de mover, saltar e capturar: Alquerque, Five Field Kono, Halma,
 * Bagh Chal e Tigres e Vacas (os .java de mesmo nome).
 */
import { EMPTY, P1, P2, normalize, opponent, stateFromColumns } from "../engine/core.js";
import { addJumpSequences, addPlacements, addStepMoves, cellsOf, hasCapture, hasStepMove, topology } from "../engine/game.js";
const E = EMPTY;
const T5 = topology(5);
/* ---------- Alquerque ---------- */
const ALQUERQUE_START = stateFromColumns([
    [P1, P1, P1, P2, P2],
    [P1, P1, P1, P2, P2],
    [P1, P1, E, P2, P2],
    [P1, P1, P2, P2, P2],
    [P1, P1, P2, P2, P2],
]);
export const alquerque = {
    id: "alquerque",
    name: "Alquerque",
    rules: "Cada jogador possui doze peças posicionadas no tabuleiro. O jogador pode capturar peças adversárias saltando sobre elas, respeitando as linhas do tabuleiro. Capturas em sequência são permitidas, sendo que o jogador é obrigado a capturar o máximo de peças que puder em sua jogada. Caso não existam possibilidades de captura, as peças podem se deslocar para posições adjacentes. Vence o jogador que capturar todas as peças do adversário.",
    size: 5,
    firstPlayer: "random",
    initialState: () => ALQUERQUE_START.clone(),
    legalMoves(s, player, out) {
        const first = out.count;
        addJumpSequences(s, T5, player, true, out);
        if (out.count === first) {
            addStepMoves(s, T5, player, out);
            return;
        }
        // captura obrigatória do maior número de peças
        let best = 0;
        for (let i = first; i < out.count; i++)
            best = Math.max(best, out.removals(i));
        let kept = first;
        for (let i = first; i < out.count; i++)
            if (out.removals(i) === best)
                out.copy(i, kept++);
        out.count = kept;
    },
    isVictory: (s, player) => s.count(opponent(player)) === 0,
    isDraw: () => false,
    evaluate: (s, player) => normalize(s.count(player) - s.count(opponent(player)), -12, 12),
};
/* ---------- Five Field Kono ---------- */
const KONO_START = stateFromColumns([
    [P1, P1, E, P2, P2],
    [P1, E, E, E, P2],
    [P1, E, E, E, P2],
    [P1, E, E, E, P2],
    [P1, P1, E, P2, P2],
]);
const KONO_INITIAL = KONO_START.cells;
/** As peças do jogador estão exatamente nas posições iniciais? */
function konoOnInitialPosition(cells, player) {
    for (let c = 0; c < 25; c++)
        if ((cells[c] === player) !== (KONO_INITIAL[c] === player))
            return false;
    return true;
}
/** O jogador tem alguma jogada? (mesma regra de legalMoves, parando na primeira) */
function konoHasMove(cells, player) {
    for (const c of T5.order) {
        if (cells[c] !== player)
            continue;
        for (const n of T5.adj[c]) {
            if (cells[n] !== EMPTY)
                continue;
            cells[c] = EMPTY;
            cells[n] = player;
            const backHome = konoOnInitialPosition(cells, player);
            cells[n] = EMPTY;
            cells[c] = player;
            if (!backHome)
                return true;
        }
    }
    return false;
}
export const fiveFieldKono = {
    id: "five-field-kono",
    name: "Five Field Kono",
    rules: "Cada jogador possui sete peças posicionadas no tabuleiro. É permitido apenas o deslocamento das peças para posições adjacentes conectadas por uma das linhas do tabuleiro. O jogador ganha caso as posições iniciais do oponente estejam completamente preenchidas por peças, sejam suas ou do oponente.",
    size: 5,
    firstPlayer: "random",
    initialState: () => KONO_START.clone(),
    legalMoves(s, player, out) {
        // um passo ao longo das linhas, sem voltar à formação inicial
        const cells = s.cells;
        for (const c of T5.order) {
            if (cells[c] !== player)
                continue;
            for (const n of T5.adj[c]) {
                if (cells[n] !== EMPTY)
                    continue;
                cells[c] = EMPTY;
                cells[n] = player;
                const backHome = konoOnInitialPosition(cells, player);
                cells[n] = EMPTY;
                cells[c] = player;
                if (!backHome)
                    out.add(player, c, n);
            }
        }
    },
    isVictory(s, player) {
        // mesma regra do app, com os testes baratos primeiro: vence se o adversário
        // não tem jogada, ou se as casas iniciais dele estão todas ocupadas (e
        // nenhum dos dois está na formação inicial)
        const cells = s.cells;
        const opp = opponent(player);
        let filled = true;
        for (let c = 0; c < 25; c++)
            if (KONO_INITIAL[c] === opp && cells[c] === EMPTY) {
                filled = false;
                break;
            }
        if (filled && !konoOnInitialPosition(cells, P1) && !konoOnInitialPosition(cells, P2))
            return true;
        return !konoHasMove(cells, opp);
    },
    isDraw: () => false,
    evaluate: (s, player, turn, ctx) => ctx.playouts(s, player, turn),
};
/* ---------- Halma ---------- */
const HALMA_SIDE_1 = cellsOf(5, [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]]);
const HALMA_SIDE_2 = cellsOf(5, [[4, 2], [4, 3], [4, 4], [3, 3], [3, 4], [2, 4]]);
const HALMA_START = stateFromColumns([
    [P1, P1, P1, E, E],
    [P1, P1, E, E, E],
    [P1, E, E, E, P2],
    [E, E, E, P2, P2],
    [E, E, P2, P2, P2],
]);
/** Soma das distâncias (Manhattan) de cada peça à casa mais próxima da base adversária, até 28. */
function halmaDistance(cells, player) {
    const target = player === P1 ? HALMA_SIDE_2 : HALMA_SIDE_1;
    let sum = 0;
    for (let c = 0; c < 25; c++) {
        if (cells[c] !== player)
            continue;
        const x = c % 5;
        const y = (c - x) / 5;
        let min = Infinity;
        for (const t of target)
            min = Math.min(min, Math.abs((t % 5) - x) + Math.abs(Math.floor(t / 5) - y));
        sum += min;
    }
    return Math.min(sum, 28);
}
export const halma = {
    id: "halma",
    name: "Halma",
    rules: "Cada jogador possui seis peças posicionadas no tabuleiro. É permitido o deslocamento das peças para posições adjacentes, ou saltar sobre peças uma ou mais vezes. Ganha aquele que conseguir preencher as posições iniciais do adversário, mesmo que sejam preenchidas pelo próprio adversário.",
    size: 5,
    firstPlayer: "random",
    partialJumps: true,
    initialState: () => HALMA_START.clone(),
    legalMoves(s, player, out) {
        addStepMoves(s, T5, player, out);
        addJumpSequences(s, T5, player, false, out);
    },
    isVictory(s, player) {
        const target = player === P1 ? HALMA_SIDE_2 : HALMA_SIDE_1;
        const opp = opponent(player);
        let byOpponent = 0;
        for (const c of target) {
            if (s.cells[c] === EMPTY)
                return false;
            if (s.cells[c] === opp)
                byOpponent++;
        }
        return byOpponent !== target.length;
    },
    isDraw: () => false,
    evaluate: (s, player) => normalize(halmaDistance(s.cells, opponent(player)) - halmaDistance(s.cells, player), -28, 28),
};
/* ---------- Bagh Chal ---------- */
const BAGH_SHEEP = 20;
const BAGH_CAPTURES_TO_WIN = 5;
const BAGH_START = stateFromColumns([
    [P2, E, E, E, P2],
    [E, E, E, E, E],
    [E, E, E, E, E],
    [E, E, E, E, E],
    [P2, E, E, E, P2],
]);
function baghCaptured(s) {
    return s.placed[P1] - s.count(P1);
}
/**
 * Jogador 1: ovelhas, jogador 2: tigres. No app, as contagens de ovelhas
 * colocadas e capturadas ficavam no objeto do jogo e só mudavam com jogadas
 * humanas; aqui fazem parte do estado (State.placed), então a IA também as vê.
 */
export const baghChal = {
    id: "bagh-chal",
    name: "Bagh Chal",
    rules: "Nesse jogo o Jogador 1 é as Ovelhas e o Jogador 2 os Tigres. O objetivo dos Tigres é capturar 5 ovelhas e o das Ovelhas, impedir o movimento de todos os tigres. Os Tigres têm 4 peças, que começam nos 4 cantos. As Ovelhas têm 20 peças a serem inseridas no tabuleiro. Para um Tigre capturar, é necessário pular por uma ovelha, podendo capturar múltiplas em 1 turno. As Ovelhas têm que colocar todas as suas peças antes de se movimentar. Após todas as ovelhas serem colocadas, começa o movimento das ovelhas.",
    size: 5,
    firstPlayer: 1,
    pieceNames: ["Ovelhas", "Tigres"],
    initialState: () => BAGH_START.clone(),
    legalMoves(s, player, out) {
        if (player === P1) {
            if (s.placed[P1] < BAGH_SHEEP)
                addPlacements(s, T5, P1, out);
            else
                addStepMoves(s, T5, P1, out);
            return;
        }
        addStepMoves(s, T5, P2, out);
        addJumpSequences(s, T5, P2, true, out);
    },
    isVictory(s, player) {
        if (player === P2)
            return baghCaptured(s) >= BAGH_CAPTURES_TO_WIN;
        return !hasStepMove(s, T5, P2) && !hasCapture(s, T5, P2);
    },
    isDraw: () => false,
    evaluate(s, player) {
        // O app contava tigres menos ovelhas no tabuleiro, sem levar a [-1, 1] e
        // sempre do lado dos tigres. Entre jogadas do mesmo momento, isso só
        // diferencia as capturas, que é o que fica aqui, do lado de quem avalia.
        const tigers = normalize(baghCaptured(s), 0, BAGH_CAPTURES_TO_WIN);
        return player === P2 ? tigers : -tigers;
    },
};
/* ---------- Tigres e Vacas ---------- */
const TV_START = stateFromColumns([
    [E, E, P1, P1, P1],
    [E, E, P2, P1, P1],
    [E, E, P1, P1, P1],
    [E, E, P2, P1, P1],
    [E, E, P1, P1, P1],
]);
/**
 * Captura do Tigres e Vacas como no app: de uma casa com diagonais, o tigre
 * salta sobre uma casa vazia e cai na casa da vaca, que sai do jogo.
 */
function tvLegalMoves(s, player, out) {
    addStepMoves(s, T5, player, out);
    if (player !== P2)
        return;
    const cells = s.cells;
    for (const c of T5.order) {
        if (cells[c] !== P2)
            continue;
        const x = c % 5;
        if (x % 2 !== ((c - x) / 5) % 2)
            continue;
        const js = T5.jumps[c];
        for (let k = 0; k < js.length; k += 2)
            if (cells[js[k]] === EMPTY && cells[js[k + 1]] === P1)
                out.add(P2, c, js[k + 1]);
    }
}
/** Quantas jogadas os tigres têm (mesma regra de tvLegalMoves, só contando). */
function tvTigerMoves(s) {
    const cells = s.cells;
    let n = 0;
    for (const c of T5.order) {
        if (cells[c] !== P2)
            continue;
        for (const a of T5.adj[c])
            if (cells[a] === EMPTY)
                n++;
        const x = c % 5;
        if (x % 2 !== ((c - x) / 5) % 2)
            continue;
        const js = T5.jumps[c];
        for (let k = 0; k < js.length; k += 2)
            if (cells[js[k]] === EMPTY && cells[js[k + 1]] === P1)
                n++;
    }
    return n;
}
export const tigresEVacas = {
    id: "tigres-e-vacas",
    name: "Tigres e Vacas",
    rules: "Um jogador controla os 2 tigres e outro as 13 vacas. O tabuleiro é 5x5 e o movimento ocorre sobre as linhas. O objetivo das vacas é deixar ambos os tigres sem movimento, e dos tigres é capturar (comer) 7 vacas. Para capturar uma vaca, deve haver uma casa vazia entre o tigre e a vaca. O tigre precisa saltar sobre uma casa vazia (1 apenas) e chegar até onde se encontra a vaca, tomando o lugar desta e eliminando-a do jogo.",
    size: 5,
    firstPlayer: 2,
    pieceNames: ["Vacas", "Tigres"],
    initialState: () => TV_START.clone(),
    legalMoves: tvLegalMoves,
    isVictory(s, player) {
        if (player === P2)
            return s.count(P1) < 7;
        return tvTigerMoves(s) === 0;
    },
    isDraw: () => false,
    evaluate(s, player) {
        // 50% vacas em jogo, 50% movimentos disponíveis dos tigres
        const cows = s.count(P1);
        const tigerMoves = tvTigerMoves(s);
        if (player === P1)
            return (normalize(cows, 6, 13) + normalize(17 - tigerMoves, 0, 17)) / 2;
        return (normalize(13 - cows, 0, 7) + normalize(tigerMoves, 0, 17)) / 2;
    },
};
