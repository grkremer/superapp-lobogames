"""Gera os ícones de "Adicionar à tela inicial" do hub e de cada projeto.

    python tools/icones.py             # todos
    python tools/icones.py <slug>...   # só estes ("hub" é o do próprio hub)

Saída: assets/icones/<slug>-512.png, -192.png e -180.png (o de 180 é o do
iPhone). Os ícones são quadrados e sem transparência: o fundo ocupa tudo e a
imagem fica centralizada, longe das bordas, porque o Android recorta o ícone
em círculo ou outro formato (ícone "maskable") e o iPhone arredonda os cantos.

Por padrão a imagem é o "logo" do projeto em projetos.json, e o fundo é a
primeira cor (fill) do SVG. Para mudar, use o campo "icone" do projeto:
  "icone": {"imagem": "assets/icones/fontes/x.png", "fundo": "#f5f5f6", "escala": 0.8}
"escala" é a largura da imagem em relação ao ícone (padrão 0,78; acima de 1
corta as bordas da imagem).

Os PNGs ficam no repositório; tools/construir.py só os copia. Este script
precisa do Edge ou do Chrome (para desenhar os SVGs); se não achar, defina
NAVEGADOR com o caminho do executável.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "assets" / "icones"
TAMANHOS = [512, 192, 180]
ESCALA = 0.78
HUB = {"imagem": "assets/lobo.png", "fundo": "#f3e6f7", "escala": 0.72}

NAVEGADORES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]


def navegador() -> str:
    if os.environ.get("NAVEGADOR"):
        return os.environ["NAVEGADOR"]
    for n in NAVEGADORES:
        if Path(n).exists():
            return n
    for n in ("microsoft-edge", "google-chrome", "chromium", "chromium-browser"):
        if shutil.which(n):
            return shutil.which(n)
    raise SystemExit("Edge ou Chrome não encontrado: defina NAVEGADOR com o caminho do executável")


def config(pr: dict) -> dict:
    cfg = dict(pr.get("icone", {}))
    cfg.setdefault("imagem", pr["logo"])
    cfg.setdefault("escala", ESCALA)
    if "fundo" not in cfg:
        imagem = RAIZ / cfg["imagem"]
        cor = re.search(r"fill=['\"](#[0-9a-fA-F]{3,6})['\"]", imagem.read_text(encoding="utf8")) \
            if imagem.suffix == ".svg" else None
        cfg["fundo"] = cor.group(1) if cor else "#ffffff"
    return cfg


def desenhar(exe: str, cfg: dict, n: int, destino: Path, tmp: Path):
    lado = round(n * cfg["escala"])
    html = tmp / "icone.html"
    html.write_text(
        "<!doctype html><html><body style=\"margin:0;width:{n}px;height:{n}px;overflow:hidden;"
        "background:{fundo};position:relative\">"
        "<img src=\"{src}\" style=\"position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);"
        "width:{lado}px;height:{lado}px;object-fit:contain\">"
        "</body></html>".format(n=n, lado=lado, fundo=cfg["fundo"], src=(RAIZ / cfg["imagem"]).as_uri()),
        encoding="utf8",
    )
    png = tmp / "icone.png"
    png.unlink(missing_ok=True)
    subprocess.run(
        [exe, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
         f"--user-data-dir={tmp / 'perfil'}", f"--screenshot={png}", f"--window-size={n},{n}",
         html.as_uri()],
        capture_output=True, timeout=120,
    )
    # no Windows, o executável pode voltar antes de o navegador gravar a imagem
    tamanho = -1
    for _ in range(300):
        if png.exists() and png.stat().st_size > 0 and png.stat().st_size == tamanho:
            break
        tamanho = png.stat().st_size if png.exists() else -1
        time.sleep(0.1)
    else:
        raise SystemExit(f"o navegador não gerou {destino.name}")
    time.sleep(0.2)
    shutil.move(png, destino)


def main():
    catalogo = json.loads((RAIZ / "projetos.json").read_text(encoding="utf8"))
    alvos = {"hub": HUB} | {pr["slug"]: config(pr) for pr in catalogo["projetos"]}
    pedidos = sys.argv[1:] or list(alvos)
    for slug in pedidos:
        if slug not in alvos:
            raise SystemExit(f"desconhecido: {slug}")
    exe = navegador()
    SAIDA.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for slug in pedidos:
            cfg = alvos[slug]
            for n in TAMANHOS:
                desenhar(exe, cfg, n, SAIDA / f"{slug}-{n}.png", Path(tmp))
            print(f"{slug}: {cfg['imagem']} sobre {cfg['fundo']}")


if __name__ == "__main__":
    main()
