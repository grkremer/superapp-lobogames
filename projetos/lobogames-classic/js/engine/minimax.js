/**
 * IA minimax com poda alfa-beta e aprofundamento iterativo, como o
 * MinimaxAgent do app:
 * - avalia cada jogada possível com buscas de profundidade 0, 1, 2... até o
 *   tempo acabar (1,5 s no app);
 * - a dificuldade não muda a profundidade: sorteia uma "qualidade" numa normal
 *   (média 0,4 no fácil, 0,6 no médio e 1 no difícil; desvio 0,3) e escolhe a
 *   jogada com nota mais próxima dela.
 *
 * Diferenças, todas para caber no navegador e não travar:
 * - o tempo é conferido durante a busca; a profundidade que não terminou é
 *   descartada (no app, a última profundidade começada ia até o fim, e podia
 *   passar muito do 1,5 s);
 * - se a última profundidade já chegou ao fim de todas as partidas, a resposta
 *   é exata e a busca para antes do tempo;
 * - o tabuleiro é alterado e restaurado no lugar, sem cópias a cada jogada.
 */
import { MAX, MIN, MoveList, NEUTRAL, State, applyListed, opponent } from "./core.js";
import { isTerminal } from "./game.js";
const QUALITY = {
    facil: [0.4, 0.3],
    medio: [0.6, 0.3],
    dificil: [1, 0.3],
};
const EVALUATION_PLAYOUTS = 25;
const MAX_PLAYOUT_DEPTH = 50;
const MAX_DEPTH = 64;
/** Gerador pseudoaleatório rápido (xorshift32). */
export class Rng {
    s;
    constructor(seed = (Math.random() * 0xffffffff) >>> 0 || 1) {
        this.s = seed >>> 0 || 1;
    }
    next() {
        let x = this.s;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.s = x >>> 0;
        return this.s / 4294967296;
    }
    int(n) {
        return Math.floor(this.next() * n);
    }
    gaussian() {
        let u = 0;
        while (u === 0)
            u = this.next();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next());
    }
}
export class Engine {
    game;
    rng;
    now;
    nodes = 0;
    /** Nós + lances de partidas aleatórias: o relógio é conferido a cada 256 unidades. */
    work = 0;
    me = 1;
    deadline = 0;
    canAbort = false;
    aborted = false;
    hitLimit = false;
    lists = [];
    saves = [];
    playoutState;
    playoutMoves = new MoveList(64);
    constructor(game, rng = new Rng(), now = () => performance.now()) {
        this.game = game;
        this.rng = rng;
        this.now = now;
        this.playoutState = new State(game.size);
    }
    /** Pensa por até timeMs e devolve as notas das jogadas de `player`, ou null se não houver jogada. */
    think(state, player, timeMs) {
        const start = this.now();
        this.me = player;
        this.nodes = 0;
        this.deadline = start + timeMs;
        this.aborted = false;
        const root = new MoveList(64);
        this.game.legalMoves(state, player, root);
        if (root.count === 0)
            return null;
        for (let i = root.count - 1; i > 0; i--)
            root.swap(i, this.rng.int(i + 1));
        const work = state.clone();
        const save = state.clone();
        let scores = new Array(root.count).fill(0.5);
        let depth = -1;
        let exact = false;
        for (let d = 0; d <= MAX_DEPTH; d++) {
            this.canAbort = d > 0; // a profundidade 0 sempre termina, como no app
            this.hitLimit = false;
            const next = new Array(root.count);
            for (let i = 0; i < root.count && !this.aborted; i++) {
                applyListed(work, root, i);
                const v = this.minimax(work, d, MIN, MAX, false, 0);
                work.copyFrom(save);
                next[i] = (v - MIN) / (MAX - MIN);
            }
            if (this.aborted)
                break;
            scores = next;
            depth = d;
            if (!this.hitLimit) {
                exact = true;
                break;
            }
            if (this.now() >= this.deadline)
                break;
        }
        const moves = [];
        for (let i = 0; i < root.count; i++)
            moves.push(root.get(i));
        return { moves, scores, depth, nodes: this.nodes, exact, ms: this.now() - start };
    }
    /** MinimaxAgent.selectMoveByScore: índice da jogada escolhida para a dificuldade. */
    choose(result, difficulty) {
        const [mean, sd] = QUALITY[difficulty];
        const quality = this.rng.gaussian() * sd + mean;
        let best = 0;
        let bestDiff = Infinity;
        result.scores.forEach((score, i) => {
            const diff = Math.abs(score - quality);
            if (diff < bestDiff) {
                best = i;
                bestDiff = diff;
            }
        });
        return best;
    }
    /** Conta trabalho e, de tempos em tempos, confere o relógio. */
    tick() {
        if ((++this.work & 255) === 0 && this.canAbort && this.now() >= this.deadline)
            this.aborted = true;
        return this.aborted;
    }
    minimax(s, depth, alpha, beta, maximizing, ply) {
        this.nodes++;
        if (this.tick())
            return NEUTRAL;
        const game = this.game;
        const terminal = isTerminal(game, s);
        if (depth === 0 || terminal) {
            if (terminal)
                return this.terminalValue(s, this.me);
            this.hitLimit = true;
            return game.evaluate(s, this.me, maximizing ? this.me : opponent(this.me), this);
        }
        const list = this.lists[ply] ?? (this.lists[ply] = new MoveList(64));
        const save = this.saves[ply] ?? (this.saves[ply] = new State(game.size));
        list.clear();
        game.legalMoves(s, maximizing ? this.me : opponent(this.me), list);
        save.copyFrom(s);
        if (maximizing) {
            let best = MIN;
            for (let i = 0; i < list.count; i++) {
                applyListed(s, list, i);
                const v = this.minimax(s, depth - 1, alpha, beta, false, ply + 1);
                s.copyFrom(save);
                if (this.aborted)
                    return NEUTRAL;
                if (v > best)
                    best = v;
                if (best >= beta)
                    break;
                if (best > alpha)
                    alpha = best;
            }
            return best;
        }
        let best = MAX;
        for (let i = 0; i < list.count; i++) {
            applyListed(s, list, i);
            const v = this.minimax(s, depth - 1, alpha, beta, true, ply + 1);
            s.copyFrom(save);
            if (this.aborted)
                return NEUTRAL;
            if (v < best)
                best = v;
            if (best <= alpha)
                break;
            if (best < beta)
                beta = best;
        }
        return best;
    }
    /** MinimaxAgent.evaluateTerminalState. */
    terminalValue(s, player) {
        if (this.game.isVictory(s, player))
            return MAX;
        if (this.game.isVictory(s, opponent(player)))
            return MIN;
        return NEUTRAL;
    }
    playouts(s, player, turn) {
        let sum = 0;
        for (let p = 0; p < EVALUATION_PLAYOUTS; p++)
            sum += this.playout(s, player, turn);
        return sum / EVALUATION_PLAYOUTS;
    }
    /** MinimaxAgent.makePlayout: partida com jogadas sorteadas, até 50 lances. */
    playout(s, player, turn) {
        const w = this.playoutState;
        const list = this.playoutMoves;
        w.copyFrom(s);
        let current = turn;
        for (let depth = 0; depth < MAX_PLAYOUT_DEPTH && !isTerminal(this.game, w); depth++) {
            if (this.tick())
                return NEUTRAL;
            list.clear();
            this.game.legalMoves(w, current, list);
            if (list.count === 0)
                return NEUTRAL;
            applyListed(w, list, this.rng.int(list.count));
            current = opponent(current);
        }
        return this.terminalValue(w, player);
    }
}
