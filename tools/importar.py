"""Traz o código de um projeto do GitHub para projetos/<slug>/.

O hub guarda uma cópia fiel de cada repositório, fixada no commit anotado em
projetos.json. Assim o projeto continua no ar mesmo que o repositório original
mude, fique privado ou seja apagado, e dá para saber exatamente qual versão
está publicada.

Uso:
    python tools/importar.py                    # todos, no commit de projetos.json
    python tools/importar.py tabuleiro-manual   # só esse
    python tools/importar.py --atualizar        # todos, no último commit do
                                                # branch padrão (e grava o novo
                                                # commit em projetos.json)

Projeto novo: acrescente a entrada em projetos.json sem "commit" e rode
    python tools/importar.py <slug>
que ele pega o último commit e o anota.

Projetos sem "repositorio" (entregues direto, fora do GitHub) ficam guardados
em projetos/<slug>/ neste repositório e são ignorados aqui.

"branch" escolhe a branch acompanhada (padrão: a branch padrão do repositório)
e "pasta" traz só uma pasta do repositório (ex.: "web/www", o site pronto).
Repositórios privados funcionam com as credenciais do git de quem importa.
"""
import argparse
import io
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
CATALOGO = RAIZ / "projetos.json"


def git(*args, cwd):
    return subprocess.run(
        ["git", *args], cwd=cwd, check=True, capture_output=True
    ).stdout


def baixar(repositorio: str, ref: str, destino: Path, pasta: str = "") -> str:
    """Extrai o conteúdo de `ref` (commit, branch ou HEAD) em `destino`; devolve o commit.

    Com `pasta`, extrai só essa pasta do repositório (ex.: "web/www").
    """
    with tempfile.TemporaryDirectory() as tmp:
        git("init", "-q", cwd=tmp)
        git("fetch", "-q", "--depth", "1", repositorio, ref, cwd=tmp)
        commit = git("rev-parse", "FETCH_HEAD", cwd=tmp).decode().strip()
        arvore = f"FETCH_HEAD:{pasta.strip('/')}" if pasta else "FETCH_HEAD"
        arquivo = git("archive", "--format=tar", arvore, cwd=tmp)
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(arquivo)) as tar:
        tar.extractall(destino, filter="data")
    return commit


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("slugs", nargs="*", help="projetos a importar (padrão: todos)")
    p.add_argument("--atualizar", action="store_true",
                   help="usar o último commit do branch padrão em vez do anotado")
    args = p.parse_args()

    catalogo = json.loads(CATALOGO.read_text(encoding="utf8"))
    projetos = catalogo["projetos"]
    conhecidos = {pr["slug"] for pr in projetos}
    for s in args.slugs:
        if s not in conhecidos:
            sys.exit(f"projeto desconhecido: {s} (veja projetos.json)")

    mudou = False
    for pr in projetos:
        if args.slugs and pr["slug"] not in args.slugs:
            continue
        if not pr.get("repositorio"):
            if args.slugs:
                print(f"{pr['slug']}: sem repositório, fica como está em projetos/")
            continue
        ponta = pr.get("branch", "HEAD")
        ref = ponta if args.atualizar or not pr.get("commit") else pr["commit"]
        print(f"{pr['slug']}: {pr['repositorio']} @ {ref[:10]}")
        commit = baixar(pr["repositorio"], ref, RAIZ / "projetos" / pr["slug"], pr.get("pasta", ""))
        if commit != pr.get("commit"):
            print(f"  commit {str(pr.get('commit'))[:10]} -> {commit[:10]}")
            pr["commit"] = commit
            mudou = True

    if mudou:
        CATALOGO.write_text(
            json.dumps(catalogo, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
        )
        print("projetos.json atualizado.")


if __name__ == "__main__":
    main()
