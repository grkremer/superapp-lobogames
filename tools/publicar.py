"""Envia dist/ para o servidor do INF por SFTP.

    python tools/construir.py                 # monta dist/ primeiro
    python tools/publicar.py --simular        # mostra o que seria enviado
    python tools/publicar.py                  # envia (com a chave SSH cadastrada)

Usa o cliente sftp do OpenSSH (vem com o Windows 10+, Linux e macOS) e a chave
SSH ~/.ssh/id_lobogames instalada em html.inf.ufrgs.br (veja o README). Os arquivos vão para
/home/www/lobogames/public_html/superapp/, publicado em
https://www.inf.ufrgs.br/lobogames/superapp/, dentro do site do projeto
LoBoGames (repositório lobogames-site), que tem as outras pastas de
public_html/. Páginas de projeto podem ser editadas por qualquer conta do grupo
lobogames-w; o padrão é a conta rpribas. Arquivos antigos no servidor não são
apagados.

Os projetos ficam em superapp/projetos/<slug>/, mas são abertos em
superapp/<slug>/: para cada um, é criado o link simbólico <slug> -> projetos/<slug>
(o nginx do INF não aceita regras de reescrita, mas segue links simbólicos).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DIST = RAIZ / "dist"


def aspas(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def cliente_sftp() -> str:
    # No Windows, o sftp do sistema usa o ssh-agent do Windows (onde fica a
    # chave); o do Git Bash, que pode vir antes no PATH, não o enxerga.
    sistema = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "OpenSSH" / "sftp.exe"
    if os.name == "nt" and sistema.exists():
        return str(sistema)
    return shutil.which("sftp") or "sftp"


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--host", default="html.inf.ufrgs.br",
                   help="servidor das páginas web do INF (padrão: html.inf.ufrgs.br)")
    p.add_argument("--chave", default=str(Path.home() / ".ssh" / "id_lobogames"),
                   help="chave SSH (padrão: ~/.ssh/id_lobogames, se existir)")
    p.add_argument("--usuario", default="rpribas")
    p.add_argument("--destino", default="/home/www/lobogames/public_html/superapp",
                   help="pasta remota (padrão: /home/www/lobogames/public_html/superapp)")
    p.add_argument("--simular", action="store_true", help="só mostra os comandos")
    args = p.parse_args()

    if not (DIST / "index.php").exists():
        sys.exit("dist/ não existe: rode antes python tools/construir.py")
    destino = args.destino.rstrip("/")
    if destino.strip("/") in ("", "home/www/lobogames/public_html") or destino.endswith("public_html"):
        sys.exit("--destino vazio: o hub precisa de uma pasta própria")

    # O guia do INF exige leitura global nos arquivos e execução nas pastas
    # (https://www.inf.ufrgs.br/admrede/paginas-web/informacoes/); só os
    # arquivos do hub são tocados.
    comandos = [f"-mkdir {aspas(destino)}", f"chmod 755 {aspas(destino)}"]
    arquivos = 0
    for item in sorted(DIST.rglob("*")):
        rel = item.relative_to(DIST).as_posix()
        remoto = f"{destino}/{rel}"
        if item.is_dir():
            comandos.append(f"-mkdir {aspas(remoto)}")
            comandos.append(f"chmod 755 {aspas(remoto)}")
        else:
            comandos.append(f"put {aspas(item.as_posix())} {aspas(remoto)}")
            comandos.append(f"chmod 644 {aspas(remoto)}")
            arquivos += 1

    # Endereço curto de cada projeto: <slug> -> projetos/<slug>. O "-" ignora o
    # erro quando o link já existe.
    for pr in json.loads((DIST / "projetos.json").read_text(encoding="utf8"))["projetos"]:
        comandos.append(f"-symlink {aspas('projetos/' + pr['slug'])} {aspas(destino + '/' + pr['slug'])}")

    if args.simular:
        print("\n".join(comandos))
        print(f"# {arquivos} arquivos para {args.usuario}@{args.host}:{destino}/")
        return

    with tempfile.NamedTemporaryFile("w", suffix=".sftp", delete=False, encoding="utf8") as f:
        f.write("\n".join(comandos) + "\n")
        lote = f.name
    print(f"Enviando {arquivos} arquivos para {args.usuario}@{args.host}:{destino}/")
    try:
        # BatchMode=no antes de -b: se a chave pedir frase-senha, o sftp ainda pode perguntar
        chave = ["-i", args.chave] if Path(args.chave).exists() else []
        r = subprocess.run([cliente_sftp(), "-oBatchMode=no", *chave, "-b", lote,
                            f"{args.usuario}@{args.host}"])
    finally:
        Path(lote).unlink(missing_ok=True)
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
