/**
 * Desenho do tabuleiro em SVG, como o BoardView do app: linhas do Alquerque,
 * coordenadas (letras embaixo, números à esquerda), peças com borda e casas
 * vazias como pontos cinza. Cada casa é um botão acessível por teclado.
 */
import { EMPTY, P1, P2, positionName } from "../engine/core.js";
const SVG = "http://www.w3.org/2000/svg";
export function pieceName(player, pieceNames) {
    if (player === EMPTY)
        return "vazio";
    const base = player === P1 ? "Jogador 1" : "Jogador 2";
    return pieceNames ? `${base} (${pieceNames[player - 1]})` : base;
}
function el(name, attrs) {
    const e = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs))
        e.setAttribute(k, String(v));
    return e;
}
export function drawBoard(svg, s, colors, marks, onCell, pieceNames) {
    const n = s.size;
    const step = 100 / (n + 1);
    const px = (x) => step * (x + 1);
    const py = (y) => step * (n - y);
    const r = 100 / (n * 4);
    const focused = document.activeElement instanceof SVGElement ? document.activeElement.getAttribute("data-casa") : null;
    svg.replaceChildren();
    // linhas: horizontais, verticais e as diagonais das casas com x e y de mesma paridade
    const lines = el("g", { "aria-hidden": "true" });
    const seg = (x1, y1, x2, y2) => lines.append(el("line", { class: "linha", x1: px(x1), y1: py(y1), x2: px(x2), y2: py(y2) }));
    for (let i = 0; i < n; i++) {
        seg(i, 0, i, n - 1);
        seg(0, i, n - 1, i);
    }
    for (let x = 0; x < n - 1; x++)
        for (let y = 0; y < n - 1; y++) {
            if (x % 2 === y % 2)
                seg(x, y, x + 1, y + 1);
            if ((x + 1) % 2 === y % 2)
                seg(x + 1, y, x, y + 1);
        }
    svg.append(lines);
    // coordenadas
    const coords = el("g", { "aria-hidden": "true" });
    const fontSize = n === 3 ? 4.6 : 3.6;
    for (let i = 0; i < n; i++) {
        const letter = el("text", { class: "coord", x: px(i), y: py(0) + r * 1.7 + 2, "font-size": fontSize });
        letter.textContent = String.fromCharCode(65 + i);
        const number = el("text", { class: "coord", x: px(0) - r * 1.7 - 2, y: py(i), "font-size": fontSize });
        number.textContent = String(i + 1);
        coords.append(letter, number);
    }
    svg.append(coords);
    // casas
    for (let y = n - 1; y >= 0; y--)
        for (let x = 0; x < n; x++) {
            const c = x + y * n;
            const v = s.cells[c];
            const cx = px(x);
            const cy = py(y);
            const isTarget = marks.targets.includes(c);
            let label = `${positionName(c, n)}: ${pieceName(v, pieceNames)}`;
            if (marks.selected === c)
                label += ", selecionada";
            if (isTarget)
                label += ", destino possível";
            const g = el("g", { class: "casa", role: "button", tabindex: 0, "data-casa": c, "aria-label": label });
            g.append(el("circle", { class: "alvo", cx, cy, r: step / 2 - 0.5 }));
            if (marks.last.includes(c))
                g.append(el("circle", { class: "ultima", cx, cy, r: r + 1.6 }));
            if (v === EMPTY) {
                g.append(el("circle", { class: "vazio", cx, cy, r: r / 2 }));
            }
            else {
                if (marks.selected === c)
                    g.append(el("circle", { cx, cy, r: r + 1.4, fill: colors.cursor }));
                g.append(el("circle", { class: "peca", cx, cy, r, fill: v === P2 ? colors.p2 : colors.p1 }));
            }
            if (isTarget)
                g.append(el("circle", { class: "destino", cx, cy, r: r * 0.72, stroke: colors.cursor }));
            g.addEventListener("click", () => onCell(c));
            g.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onCell(c);
                }
            });
            svg.append(g);
        }
    if (focused !== null)
        svg.querySelector(`[data-casa="${focused}"]`)?.focus();
}
