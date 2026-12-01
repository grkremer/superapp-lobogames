/**
 * Núcleo do LoBoGames web: jogadores, estado do tabuleiro e jogadas.
 *
 * Equivale a Player, Movement, Move e às funções estáticas de Game no app
 * Android, com duas mudanças para a IA pensar mais rápido no navegador:
 * - o tabuleiro é um vetor só (Int8Array), indexado por x + y * tamanho;
 * - as jogadas geradas ficam num MoveList (Int16Array reaproveitado), sem
 *   criar objetos durante a busca.
 */
export const EMPTY = 0;
export const P1 = 1;
export const P2 = 2;
/** Fora do tabuleiro: origem de uma inserção ou destino de uma remoção. */
export const OUT = -1;
/** Limites da avaliação, como MinimaxAgent.MAX/MIN/NEUTRAL. */
export const MAX = 1;
export const MIN = -1;
export const NEUTRAL = 0;
export function opponent(player) {
    return player === P1 ? P2 : P1;
}
/** MinimaxAgent.normalizeToEvaluationLimits: leva value de [vmin, vmax] para [MIN, MAX]. */
export function normalize(value, vmin, vmax) {
    return MIN + ((value - vmin) * (MAX - MIN)) / (vmax - vmin);
}
export function playerName(player) {
    return player === P1 ? "Jogador 1" : player === P2 ? "Jogador 2" : "Vazio";
}
/** Nome da casa como no app: coluna em letra (A, B...) e linha a partir de 1, de baixo para cima. */
export function positionName(cell, size) {
    return String.fromCharCode(65 + (cell % size)) + String(Math.floor(cell / size) + 1);
}
/**
 * Estado de uma partida: as casas e quantas peças cada jogador já inseriu
 * (o Bagh Chal precisa disso para saber quando acaba a fase de colocar).
 */
export class State {
    size;
    cells;
    placed; // índices 1 e 2
    constructor(size) {
        this.size = size;
        this.cells = new Int8Array(size * size);
        this.placed = new Int16Array(3);
    }
    copyFrom(other) {
        this.cells.set(other.cells);
        this.placed.set(other.placed);
    }
    clone() {
        const s = new State(this.size);
        s.copyFrom(this);
        return s;
    }
    count(player) {
        const c = this.cells;
        let n = 0;
        for (let i = 0; i < c.length; i++)
            if (c[i] === player)
                n++;
        return n;
    }
}
/**
 * Monta o estado a partir de colunas, como os getInitialBoard() do Java:
 * columns[x][y], com y = 0 na linha de baixo.
 */
export function stateFromColumns(columns) {
    const n = columns.length;
    const s = new State(n);
    for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++)
            s.cells[x + y * n] = columns[x][y];
    return s;
}
/** Maior jogada possível: 11 saltos e 11 remoções num 5x5, com folga. */
export const MAX_STEPS = 26;
const STRIDE = 2 + 3 * MAX_STEPS; // [jogador, nº de passos, (de, para, peça) × MAX_STEPS]
/** Lista de jogadas guardada num Int16Array que cresce quando precisa e é reaproveitado. */
export class MoveList {
    data;
    count = 0;
    cur = 0;
    constructor(capacity = 32) {
        this.data = new Int16Array(capacity * STRIDE);
    }
    clear() {
        this.count = 0;
    }
    /** Começa uma jogada; termine com end(). */
    begin(player) {
        const o = this.count * STRIDE;
        if (o + STRIDE > this.data.length) {
            const bigger = new Int16Array(this.data.length * 2);
            bigger.set(this.data);
            this.data = bigger;
        }
        this.cur = o;
        this.data[o] = player;
        this.data[o + 1] = 0;
    }
    step(from, to, piece) {
        const d = this.data;
        const o = this.cur;
        const n = d[o + 1];
        if (n >= MAX_STEPS)
            throw new Error("jogada com passos demais");
        const i = o + 2 + 3 * n;
        d[i] = from;
        d[i + 1] = to;
        d[i + 2] = piece;
        d[o + 1] = n + 1;
    }
    end() {
        this.count++;
    }
    /** Jogada de um passo, movendo a peça do jogador. */
    add(player, from, to) {
        this.begin(player);
        this.step(from, to, player);
        this.end();
    }
    /** Inserção de uma peça nova. */
    place(player, cell) {
        this.begin(player);
        this.step(OUT, cell, player);
        this.end();
    }
    player(i) {
        return this.data[i * STRIDE];
    }
    steps(i) {
        return this.data[i * STRIDE + 1];
    }
    from(i, k) {
        return this.data[i * STRIDE + 2 + 3 * k];
    }
    to(i, k) {
        return this.data[i * STRIDE + 3 + 3 * k];
    }
    piece(i, k) {
        return this.data[i * STRIDE + 4 + 3 * k];
    }
    get(i) {
        const steps = [];
        for (let k = 0; k < this.steps(i); k++)
            steps.push({ from: this.from(i, k), to: this.to(i, k), piece: this.piece(i, k) });
        return { player: this.player(i), steps };
    }
    push(move) {
        this.begin(move.player);
        for (const s of move.steps)
            this.step(s.from, s.to, s.piece);
        this.end();
    }
    /** Copia a jogada src por cima da dst (para filtrar a lista sem alocar). */
    copy(src, dst) {
        if (src !== dst)
            this.data.copyWithin(dst * STRIDE, src * STRIDE, src * STRIDE + STRIDE);
    }
    static tmp = new Int16Array(STRIDE);
    swap(i, j) {
        if (i === j)
            return;
        const t = MoveList.tmp;
        const d = this.data;
        t.set(d.subarray(i * STRIDE, i * STRIDE + STRIDE));
        d.copyWithin(i * STRIDE, j * STRIDE, j * STRIDE + STRIDE);
        d.set(t, j * STRIDE);
    }
    /** Quantas remoções a jogada i tem. */
    removals(i) {
        let n = 0;
        for (let k = 0; k < this.steps(i); k++)
            if (this.to(i, k) === OUT)
                n++;
        return n;
    }
}
/** Game.applyMovement: aplica um passo no estado. */
export function applyStep(s, from, to, piece) {
    if (from !== OUT)
        s.cells[from] = EMPTY;
    if (to !== OUT) {
        s.cells[to] = piece;
        if (from === OUT)
            s.placed[piece]++;
    }
}
/** Game.applyMove para a jogada i de uma lista. */
export function applyListed(s, list, i) {
    const n = list.steps(i);
    for (let k = 0; k < n; k++)
        applyStep(s, list.from(i, k), list.to(i, k), list.piece(i, k));
}
export function applyMove(s, move) {
    for (const st of move.steps)
        applyStep(s, st.from, st.to, st.piece);
}
/** Texto da jogada como no app ("Jogador 1: A1 para B2"), para leitores de tela. */
export function describeMove(move, size) {
    const parts = [];
    for (const s of move.steps) {
        if (s.from === OUT)
            parts.push(positionName(s.to, size));
        else if (s.to !== OUT)
            parts.push(positionName(s.from, size) + " para " + positionName(s.to, size));
    }
    return parts.length ? playerName(move.player) + ": " + parts.join(", ") : "";
}
