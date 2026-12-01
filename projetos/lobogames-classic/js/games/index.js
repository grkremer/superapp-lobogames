import { jogoDaVelha, tapatan, tonkin, tsoroYematatu } from "./alinhamento.js";
import { alquerque, baghChal, fiveFieldKono, halma, tigresEVacas } from "./captura.js";
export const GAMES = [
    alquerque,
    baghChal,
    fiveFieldKono,
    halma,
    jogoDaVelha,
    tapatan,
    tigresEVacas,
    tonkin,
    tsoroYematatu,
];
export function gameById(id) {
    return GAMES.find((g) => g.id === id);
}
