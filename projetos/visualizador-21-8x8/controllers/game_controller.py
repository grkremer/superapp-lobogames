"""Rotas Flask: página do visualizador e API JSON (partidas, replay e modo Jogar)."""
import json
from dataclasses import replace

from werkzeug.exceptions import RequestEntityTooLarge
from flask import Blueprint, Response, abort, jsonify, render_template, request, send_from_directory

from models.games.game import Game, History
from models.games.registry import LIVRO, get_game, list_games
from models.move import build_history
from models.notation import parse_text, to_text
from models.piece import Piece
from models.play import play, start
from models.replay import replay

bp = Blueprint("game", __name__)
MAX_UPLOAD = 1_000_000  # bytes


def serialize_game(game: Game) -> dict:
    """Jogo no formato de GET /api/games/<id>: metadados, jogadas (com `path`) e posições."""
    # manda o histórico inteiro de uma vez, sem 1 request por jogada
    history = build_history(game.initial_pieces, game.moves)
    return {
        "id": game.id,
        "name": game.name,
        "subtitle": game.subtitle,
        "objective": game.objective,
        "playerGoal": game.player_goal,
        "playable": game.playable,
        "history": [[p.to_dict() for p in state] for state in history],
        "moves": [
            {
                "player": m.player,
                "comment": m.comment,
                "move": m.move_action(),
                "actions": m.actions,
                "path": list(m.path),
                "status": m.status,
            }
            for m in game.moves
        ],
    }


@bp.route("/")
def index():
    games = list_games()
    return render_template(
        "index.html",
        games=[{"id": g.id, "name": g.name} for g in games],
        default_game=games[0].id,
    )


@bp.route("/api/games")
def api_games():
    return jsonify(
        [{"id": g.id, "name": g.name, "subtitle": g.subtitle} for g in list_games()]
    )


@bp.route("/api/games/<game_id>")
def api_game(game_id: str):
    game = get_game(game_id)
    if game is None:
        abort(404)
    return jsonify(serialize_game(game))


@bp.route("/api/games/<game_id>/exemplo.json")
def api_sample(game_id: str):
    """Partida do livro como arquivo, no formato aceito por Carregar partida."""
    if get_game(game_id) is None:
        abort(404)
    return send_from_directory(
        LIVRO, f"{game_id}.json", as_attachment=True,
        download_name=f"{game_id}-exemplo.json", mimetype="application/json",
    )


@bp.route("/api/games/<game_id>/exemplo.txt")
def api_sample_text(game_id: str):
    """A mesma partida do livro, em texto."""
    if get_game(game_id) is None:
        abort(404)
    moves = json.loads((LIVRO / f"{game_id}.json").read_text(encoding="utf8"))["moves"]
    return Response(
        to_text(game_id, moves), mimetype="text/plain",
        headers={"Content-Disposition": f'attachment; filename="{game_id}-exemplo.txt"'},
    )


@bp.route("/api/replay", methods=["POST"])
def api_replay():
    request.max_content_length = MAX_UPLOAD
    try:
        if request.mimetype == "text/plain":
            body = parse_text(request.get_data(as_text=True), request.args.get("game"))
        else:
            body = request.get_json(silent=True)
    except RequestEntityTooLarge:
        return jsonify(error="arquivo maior que 1 MB"), 413
    except ValueError as e:
        return jsonify(error=str(e)), 400
    if not isinstance(body, dict):
        return jsonify(error="o arquivo precisa ser um JSON com game e moves"), 400
    game = get_game(body.get("game"))
    if game is None:
        return jsonify(error=f"jogo desconhecido: {body.get('game')!r}"), 404
    try:
        return jsonify(serialize_game(replace(replay(game, body.get("moves")), subtitle="Partida carregada")))
    except (KeyError, TypeError, ValueError, AttributeError) as e:
        return jsonify(error=str(e) or "partida inválida"), 400


def playable_game(game_id: str) -> Game:
    """Jogo liberado no modo Jogar; 404 se não existir ou ainda não for jogável."""
    game = get_game(game_id)
    if game is None or not game.playable:
        abort(404)
    return game


@bp.route("/api/games/<game_id>/start")
def api_start(game_id: str):
    return jsonify(start(playable_game(game_id)))


@bp.route("/api/games/<game_id>/play", methods=["POST"])
def api_play(game_id: str):
    game = playable_game(game_id)
    body = request.get_json(silent=True)
    try:
        pieces = [Piece(**p) for p in body["pieces"]]
        path = tuple(body["path"])
        player = int(body["player"])
        history = History.from_json(body["history"])
        if player not in (1, 2) or not path or not all(isinstance(q, str) for q in path):
            raise ValueError
        state = play(game, pieces, player, history, path)
    except (KeyError, TypeError, ValueError, AttributeError, IndexError, StopIteration):
        return jsonify(error="estado inválido"), 400
    if state is None:
        return jsonify(error="lance ilegal"), 400
    return jsonify(state)
