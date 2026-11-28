"""Pré-renderiza um app Flask para publicação estática + Pyodide.

Roda dentro do venv do projeto (com Flask instalado), chamado por construir.py:

    python prerender.py <fonte> <saida> <config.json> <info.json>

- renderiza "/" como <saida>/index.html, com os caminhos de /static/ relativos e
  o lobohub/flask-shim.js carregado antes de qualquer outro script;
- copia a pasta estática do Flask para <saida>;
- grava em <saida>/lobohub/rotas/ a resposta das rotas GET listadas em
  "rotas_estaticas" (abrem na hora, sem esperar o Python carregar no navegador);
- escreve em <info.json> o que construir.py ainda precisa (rotas gravadas,
  pasta estática, pacotes instalados no venv).
"""
import importlib
import importlib.metadata
import itertools
import json
import mimetypes
import os
import re
import shutil
import sys
from pathlib import Path

CABECALHOS_GUARDADOS = ("Content-Type", "Content-Disposition")


def carregar_app(fonte: Path, ref: str):
    sys.path.insert(0, str(fonte))
    os.chdir(fonte)
    modulo, _, nome = ref.partition(":")
    return getattr(importlib.import_module(modulo), nome or "app")


def expandir(padrao: str, valores: dict) -> list:
    nomes = re.findall(r"\{(\w+)\}", padrao)
    if not nomes:
        return [padrao]
    rotas = []
    for combinacao in itertools.product(*(valores[n] for n in nomes)):
        rota = padrao
        for n, v in zip(nomes, combinacao):
            rota = rota.replace("{" + n + "}", v)
        rotas.append(rota)
    return rotas


def nome_de_arquivo(rota: str, tipo: str, usados: set) -> str:
    base = re.sub(r"[^A-Za-z0-9._-]+", "_", rota.strip("/")) or "raiz"
    ext = mimetypes.guess_extension(tipo.split(";")[0].strip()) or ".txt"
    if base.endswith(ext):
        base = base[: -len(ext)]
    nome, i = base + ext, 1
    while nome.lower() in usados:
        i += 1
        nome = f"{base}-{i}{ext}"
    usados.add(nome.lower())
    return nome


def main():
    fonte, saida, config, info = map(Path, sys.argv[1:5])
    fonte, saida = fonte.resolve(), saida.resolve()
    cfg = json.loads(config.read_text(encoding="utf8"))
    app = carregar_app(fonte, cfg["app"])
    cliente = app.test_client()

    # página inicial
    r = cliente.get("/")
    if r.status_code != 200:
        sys.exit(f"GET / respondeu {r.status_code}")
    html = r.get_data(as_text=True)
    url_estatica = (app.static_url_path or "/static").rstrip("/") + "/"
    html = re.sub(r"""(["'])""" + re.escape(url_estatica), r"\1" + url_estatica.lstrip("/"), html)
    html, n = re.subn(r"(<head[^>]*>)", r'\1\n  <script src="lobohub/flask-shim.js"></script>', html, count=1)
    if n != 1:
        sys.exit("a página inicial não tem <head>")
    saida.mkdir(parents=True, exist_ok=True)
    (saida / "index.html").write_text(html, encoding="utf8")

    # arquivos estáticos
    pasta_estatica = Path(app.static_folder).resolve()
    destino_estatico = saida / url_estatica.strip("/")
    if pasta_estatica.is_dir():
        shutil.copytree(pasta_estatica, destino_estatico, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("__pycache__"))

    # rotas GET pré-renderizadas
    valores = {}
    for nome, origem in cfg.get("valores", {}).items():
        resp = cliente.get(origem["rota"])
        if resp.status_code != 200:
            sys.exit(f"GET {origem['rota']} respondeu {resp.status_code}")
        valores[nome] = [str(item[origem["campo"]]) for item in resp.get_json()]

    pasta_rotas = saida / "lobohub" / "rotas"
    pasta_rotas.mkdir(parents=True, exist_ok=True)
    rotas, usados = {}, set()
    for padrao in cfg.get("rotas_estaticas", []):
        for rota in expandir(padrao, valores):
            resp = cliente.get(rota)
            if resp.status_code != 200:
                sys.exit(f"GET {rota} respondeu {resp.status_code}")
            arquivo = nome_de_arquivo(rota, resp.content_type or "", usados)
            (pasta_rotas / arquivo).write_bytes(resp.get_data())
            rotas["GET " + rota] = {
                "arquivo": "rotas/" + arquivo,
                "status": resp.status_code,
                "cabecalhos": {k: resp.headers[k] for k in CABECALHOS_GUARDADOS if k in resp.headers},
            }

    distribuicoes = sorted(
        {(d.metadata["Name"], d.version) for d in importlib.metadata.distributions()}
    )
    info.write_text(json.dumps({
        "rotas": rotas,
        "pasta_estatica": os.path.relpath(pasta_estatica, fonte).replace(os.sep, "/"),
        "distribuicoes": [{"nome": n, "versao": v} for n, v in distribuicoes],
    }, ensure_ascii=False, indent=2), encoding="utf8")
    print(f"  {len(rotas)} rotas pré-renderizadas")


if __name__ == "__main__":
    main()
