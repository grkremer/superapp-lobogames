/**
 * Ponte para o motor em Rust compilado para WebAssembly (web/rust, copiado
 * para www/wasm/lobogames.wasm por `npm run build:wasm`). É a IA usada pelo
 * worker; as regras para a tela continuam em TypeScript, e o teste
 * tests/rust.test.js confere que as duas versões concordam.
 */
import { OUT } from "./core.js";
import { GAMES } from "../games/index.js";
const DIFFICULTY = { facil: 0, medio: 1, dificil: 2 };
export class WasmEngine {
    x;
    constructor(x) {
        this.x = x;
    }
    /** Instancia o módulo (bytes do .wasm). Confere que os jogos estão na mesma ordem. */
    static async load(bytes) {
        const { instance } = await WebAssembly.instantiate(bytes, { env: { js_now: () => performance.now() } });
        const x = instance.exports;
        if (x.game_count() !== GAMES.length || GAMES.some((g, i) => x.game_size(i) !== g.size))
            throw new Error("os jogos do motor em Rust não batem com os do TypeScript");
        return new WasmEngine(x);
    }
    index(gameId) {
        const i = GAMES.findIndex((g) => g.id === gameId);
        if (i < 0)
            throw new Error(`jogo desconhecido: ${gameId}`);
        return i;
    }
    setCells(s) {
        new Int8Array(this.x.memory.buffer, this.x.cells_ptr(), s.cells.length).set(s.cells);
    }
    readMove(ptr) {
        const d = new Int16Array(this.x.memory.buffer, ptr, this.x.stride());
        const steps = [];
        for (let k = 0; k < d[1]; k++)
            steps.push({ from: d[2 + 3 * k], to: d[3 + 3 * k], piece: d[4 + 3 * k] });
        return { player: d[0], steps };
    }
    /** Pensa por até timeMs e devolve a jogada escolhida para a dificuldade. */
    think(gameId, s, player, difficulty, timeMs) {
        this.setCells(s);
        const seed = (Math.random() * 0xffffffff) >>> 0 || 1;
        const steps = this.x.think_move(this.index(gameId), player, s.placed[1], s.placed[2], timeMs, seed, DIFFICULTY[difficulty]);
        return {
            move: steps > 0 ? this.readMove(this.x.move_buf_ptr()) : null,
            depth: this.x.last_depth(),
            nodes: this.x.last_nodes(),
            ms: this.x.last_ms(),
            exact: this.x.last_exact() === 1,
        };
    }
    /** Jogadas legais segundo o motor em Rust (para os testes de concordância). */
    legalMoves(gameId, s, player) {
        this.setCells(s);
        const n = this.x.legal_moves(this.index(gameId), player, s.placed[1], s.placed[2]);
        const stride = this.x.stride() * 2;
        const base = this.x.list_buf_ptr();
        return Array.from({ length: n }, (_, i) => this.readMove(base + i * stride));
    }
    isVictory(gameId, s, player) {
        this.setCells(s);
        return this.x.is_victory(this.index(gameId), player, s.placed[1], s.placed[2]) === 1;
    }
    isDraw(gameId, s) {
        this.setCells(s);
        return this.x.is_draw(this.index(gameId), s.placed[1], s.placed[2]) === 1;
    }
}
/** Texto canônico de uma jogada, para comparar listas. */
export function moveKey(m) {
    return m.player + ":" + m.steps.map((s) => `${s.from === OUT ? "-" : s.from}>${s.to === OUT ? "-" : s.to}/${s.piece}`).join(",");
}
