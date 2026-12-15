"""Partida escrita em texto: um lance por linha, como `c1 c4 h4  # comentário`."""
import re

JOGO = re.compile(r"jogo\s*:\s*(.*)", re.IGNORECASE)
NUMERACAO = re.compile(r"^\d+\.")
SEPARADOR = re.compile(r"[\s\-x→]+")
CASA = re.compile(r"[a-h][1-8]")


def parse_text(text: str, default_game: str | None = None) -> dict:
    """Devolve {"game", "moves": [{"path", "comment", "line"}]}. ValueError se uma linha não for um lance."""
    game, moves = default_game, []
    for n, line in enumerate(text.lstrip("﻿").splitlines(), 1):
        content, _, comment = line.partition("#")
        content = content.strip()
        if not content:
            continue
        if header := JOGO.fullmatch(content):
            game = header[1].lower()
            continue
        path = [t for t in SEPARADOR.split(NUMERACAO.sub("", content).lower()) if t]
        if not path or not all(CASA.fullmatch(t) for t in path):
            raise ValueError(f'linha {n}: não entendi "{content[:40]}"; use casas como d4')
        moves.append({"path": path, "comment": comment.strip(), "line": n})
    if not moves:
        raise ValueError("nenhum lance no texto")
    return {"game": game, "moves": moves}


def to_text(game_id: str, moves: list[dict]) -> str:
    """Inverso de parse_text: cabeçalho `jogo:` e um lance por linha."""
    lines = [f"jogo: {game_id}"]
    for m in moves:
        line = " ".join(m["path"])
        if comment := " ".join(m.get("comment", "").split()):
            line += f"  # {comment}"
        lines.append(line)
    return "\r\n".join(lines) + "\r\n"
