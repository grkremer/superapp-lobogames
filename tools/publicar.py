"""Envia dist/ para o servidor do INF por SFTP.

    python tools/construir.py                 # monta dist/ primeiro
    python tools/publicar.py --simular        # mostra o que seria enviado
    python tools/publicar.py                  # envia (pede a senha do usuário)

Usa o cliente sftp do OpenSSH (vem com o Windows 10+, Linux e macOS). Os
arquivos vão para <destino>/ a partir da pasta em que o SFTP entra (a raiz do
usuário); o hub fica numa pasta própria para não sobrescrever a página pessoal
que já existe lá. Arquivos antigos no servidor não são apagados.
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DIST = RAIZ / "dist"


def aspas(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--host", default="portal.inf.ufrgs.br")
    p.add_argument("--usuario", default="rpribas")
    p.add_argument("--destino", default="lobogames",
                   help="pasta remota, relativa à raiz do usuário (padrão: lobogames)")
    p.add_argument("--simular", action="store_true", help="só mostra os comandos")
    args = p.parse_args()

    if not (DIST / "index.php").exists():
        sys.exit("dist/ não existe: rode antes python tools/construir.py")
    destino = args.destino.strip("/")
    if not destino:
        sys.exit("--destino vazio: o hub precisa de uma pasta própria")

    comandos = [f"-mkdir {aspas(destino)}"]
    arquivos = 0
    for item in sorted(DIST.rglob("*")):
        rel = item.relative_to(DIST).as_posix()
        remoto = f"{destino}/{rel}"
        if item.is_dir():
            comandos.append(f"-mkdir {aspas(remoto)}")
        else:
            comandos.append(f"put {aspas(item.as_posix())} {aspas(remoto)}")
            arquivos += 1

    if args.simular:
        print("\n".join(comandos))
        print(f"# {arquivos} arquivos para {args.usuario}@{args.host}:{destino}/")
        return

    with tempfile.NamedTemporaryFile("w", suffix=".sftp", delete=False, encoding="utf8") as f:
        f.write("\n".join(comandos) + "\n")
        lote = f.name
    print(f"Enviando {arquivos} arquivos para {args.usuario}@{args.host}:{destino}/")
    try:
        # BatchMode=no antes de -b: deixa o sftp pedir a senha mesmo em modo lote
        r = subprocess.run(["sftp", "-oBatchMode=no", "-b", lote, f"{args.usuario}@{args.host}"])
    finally:
        Path(lote).unlink(missing_ok=True)
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
