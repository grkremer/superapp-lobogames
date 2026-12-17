"""Monta dist/, a pasta que vai para o servidor do INF.

    python tools/construir.py

dist/
  index.php, assets/, projetos.json     o hub
  projetos/<slug>/                      cada projeto, pronto para servir

Projetos "estatico" (HTML/CSS/JS) são copiados como estão, menos o que estiver
em "nao_publicar". Se o projeto foi exportado para rodar na raiz de um site
(caminhos como "/_expo/..."), "caminhos_da_raiz" lista esses prefixos, e a
cópia em dist/ passa a usá-los relativos à pasta do projeto. Se existir
tools/remendos/<slug>.py, as trocas de texto dele são aplicadas à cópia (para
corrigir um build sem código-fonte, por exemplo). Se a página do jogo não se
chama index.html, "inicio" diz qual é, e ela é copiada como index.html (o
endereço <slug>/ abre o jogo). Projetos "flask" passam a rodar no navegador:
  - um venv em .cache/ com os requisitos do projeto pré-renderiza a página e as
    rotas GET listadas em "rotas_estaticas" (tools/flask_pyodide/prerender.py);
  - o código Python vai em lobohub/app.zip, e os pacotes puros (Flask, Werkzeug,
    Jinja...) em lobohub/wheels/, para o Pyodide carregar;
  - lobohub/flask-shim.js responde às chamadas do app no navegador.
Projetos "npm" (Vite, React...) são compilados com o Node numa cópia em
.cache/ (veja construir_npm), e só a pasta gerada é publicada.
Todo projeto ganha lobohub/app.webmanifest e os ícones de assets/icones/
(gerados por tools/icones.py), e as páginas dele ganham as tags que fazem o
"Adicionar à tela inicial" do celular instalar o app com nome e ícone próprios.
Nenhum arquivo em projetos/ é alterado; os ajustes valem só para dist/.
"""
import fnmatch
import hashlib
import json
import os
import re
import runpy
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

from icones import config as config_do_icone

RAIZ = Path(__file__).resolve().parents[1]
DIST = RAIZ / "dist"
CACHE = RAIZ / ".cache"
FLASK_PYODIDE = RAIZ / "tools" / "flask_pyodide"
REMENDOS = RAIZ / "tools" / "remendos"
TRAVAS = RAIZ / "tools" / "travas"
ICONES = RAIZ / "assets" / "icones"

PYODIDE_VERSAO = "314.0.7"  # Python 3.14
PYODIDE_URL = f"https://cdn.jsdelivr.net/pyodide/v{PYODIDE_VERSAO}/full/"
PYTHON_PYODIDE = "3.14"

HUB = ["index.php", "projetos.json", "manifest.webmanifest", "assets"]
NUNCA_PUBLICAR = [".git", ".gitignore", ".gitattributes", "__pycache__", "*.pyc", ".venv", "venv", ".DS_Store"]
ASSETS_FORA = ["logo-original.png", "fontes"]
# No servidor, cada projeto também é aberto em <slug>/ (link simbólico ao lado
# do index.php), então o slug não pode ter o nome de algo do hub.
SLUG_VALIDO = re.compile(r"^[a-z0-9][a-z0-9-]*$")
SLUGS_RESERVADOS = {"assets", "projetos"}


def ignorado(rel: str, padroes) -> bool:
    """rel é o caminho relativo com '/', padroes valem para o caminho ou qualquer parte."""
    partes = rel.split("/")
    for p in padroes:
        p = p.strip("/")
        if fnmatch.fnmatch(rel, p) or any(fnmatch.fnmatch(x, p) for x in partes):
            return True
    return False


def arquivos(pasta: Path, padroes):
    for raiz, dirs, nomes in os.walk(pasta):
        raiz = Path(raiz)
        rel_raiz = raiz.relative_to(pasta).as_posix()
        rel_raiz = "" if rel_raiz == "." else rel_raiz + "/"
        dirs[:] = sorted(d for d in dirs if not ignorado(rel_raiz + d, padroes))
        for n in sorted(nomes):
            if not ignorado(rel_raiz + n, padroes):
                yield raiz / n, rel_raiz + n


def copiar(origem: Path, destino: Path, padroes):
    n = 0
    for arq, rel in arquivos(origem, padroes):
        alvo = destino / rel
        alvo.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(arq, alvo)
        n += 1
    return n


def relativizar(saida: Path, prefixos) -> int:
    """Troca "/prefixo" por "prefixo" nos .html, .js e .css de dist/<slug>/.

    Só serve para projetos com o index.html na raiz da pasta: no navegador,
    caminhos relativos resolvem a partir da página, inclusive os usados no JS.
    """
    trocas = 0
    for arq in saida.rglob("*"):
        if arq.suffix not in (".html", ".js", ".css"):
            continue
        texto = ler(arq)
        novo = texto
        for p in prefixos:
            p = p.lstrip("/")
            for aspas in ('"', "'", "("):
                novo = novo.replace(aspas + "/" + p, aspas + p)
        if novo != texto:
            trocas += 1
            gravar(arq, novo)
    return trocas


def ler(arq: Path) -> str:
    with open(arq, encoding="utf8", newline="") as f:  # mantém as quebras de linha
        return f.read()


def gravar(arq: Path, texto: str):
    with open(arq, "w", encoding="utf8", newline="") as f:
        f.write(texto)


def remendar(slug: str, saida: Path, lista: str = "TROCAS") -> int:
    """Aplica as trocas de tools/remendos/<slug>.py: a lista TROCAS vale para a
    cópia publicada; FONTE, para o código copiado antes do build (projetos
    "npm"). Cada item é (padrão de arquivo, texto original, texto novo), e cada
    texto original tem de aparecer exatamente uma vez: se o projeto mudar, o
    build para."""
    arq = REMENDOS / f"{slug}.py"
    if not arq.exists():
        return 0
    trocas = runpy.run_path(str(arq)).get(lista, [])
    for padrao, antigo, novo in trocas:
        achados = [(a, ler(a)) for a in sorted(saida.glob(padrao))]
        achados = [(a, texto) for a, texto in achados if antigo in texto]
        if len(achados) != 1 or achados[0][1].count(antigo) != 1:
            raise SystemExit(f"{arq.name}: o trecho abaixo devia aparecer uma vez em {padrao}, "
                             f"mas o projeto mudou:\n  {antigo[:120]}")
        a, texto = achados[0]
        gravar(a, texto.replace(antigo, novo))
    return len(trocas)


def construir_npm(pr: dict, fonte: Path, saida: Path):
    """Compila um projeto Node (Vite, React...) e copia a pasta gerada.

    O build roda numa cópia em .cache/npm-<slug>/, com as trocas FONTE de
    tools/remendos/<slug>.py. As versões exatas das dependências ficam em
    tools/travas/<slug>.package-lock.json, no repositório do hub: com ela o
    build usa `npm ci` e sai sempre igual; sem ela (primeiro build), usa
    `npm install` e grava a trava, que deve entrar no commit.
    """
    cfg = pr.get("npm", {})
    npm = shutil.which("npm")
    if not npm:
        raise SystemExit("npm não encontrado: instale o Node.js (https://nodejs.org) para construir " + pr["slug"])
    trabalho = CACHE / f"npm-{pr['slug']}"
    if trabalho.exists():  # mantém node_modules entre builds
        for item in trabalho.iterdir():
            if item.name != "node_modules":
                shutil.rmtree(item) if item.is_dir() else item.unlink()
    copiar(fonte, trabalho, NUNCA_PUBLICAR + ["node_modules", "dist", "package-lock.json"])
    if n := remendar(pr["slug"], trabalho, "FONTE"):
        print(f"  {n} trocas no código antes do build (FONTE de tools/remendos/{pr['slug']}.py)")

    trava = TRAVAS / f"{pr['slug']}.package-lock.json"
    marca = trabalho / "node_modules" / ".lobohub-trava"
    if trava.exists():
        shutil.copy2(trava, trabalho / "package-lock.json")
        assinatura = hashlib.sha256(trava.read_bytes()).hexdigest()
        if not marca.exists() or marca.read_text() != assinatura:
            print("  npm ci")
            rodar(npm, "ci", "--no-audit", "--no-fund", cwd=trabalho)
            marca.write_text(assinatura)
    else:
        print("  npm install (sem trava ainda)")
        rodar(npm, "install", "--no-audit", "--no-fund", cwd=trabalho)
        TRAVAS.mkdir(exist_ok=True)
        shutil.copy2(trabalho / "package-lock.json", trava)
        marca.write_text(hashlib.sha256(trava.read_bytes()).hexdigest())
        print(f"  trava gravada em {trava.relative_to(RAIZ)}: faça commit dela")
    print(f"  npm run {cfg.get('script', 'build')}")
    rodar(npm, "run", cfg.get("script", "build"), cwd=trabalho)
    gerado = trabalho / cfg.get("saida", "dist")
    n = copiar(gerado, saida, NUNCA_PUBLICAR + pr.get("nao_publicar", []))
    print(f"  {n} arquivos de {cfg.get('saida', 'dist')}/")


def instalavel(pr: dict, saida: Path):
    """Manifest e ícones para o "Adicionar à tela inicial" (em lobohub/), e as
    tags nas páginas do projeto. O app abre em <slug>/ e fica restrito a ela."""
    slug = pr["slug"]
    pasta = saida / "lobohub"
    pasta.mkdir(parents=True, exist_ok=True)
    for n in (512, 192, 180):
        icone = ICONES / f"{slug}-{n}.png"
        if not icone.exists():
            raise SystemExit(f"{icone.relative_to(RAIZ)} não existe: rode python tools/icones.py {slug}")
        shutil.copy2(icone, pasta / f"icone-{n}.png")
    cor = config_do_icone(pr)["fundo"]
    nome = pr.get("nome_curto", pr["titulo"])
    manifest = {
        "name": pr["titulo"],
        "short_name": nome,
        "description": pr["descricao"],
        "lang": "pt-BR",
        "start_url": "../",
        "scope": "../",
        "display": "standalone",
        "background_color": cor,
        "theme_color": cor,
        "icons": [
            {"src": "icone-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icone-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icone-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }
    (pasta / "app.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf8")

    paginas = 0
    for arq in saida.rglob("*.html"):
        rel = arq.relative_to(saida)
        if rel.parts[0] == "lobohub":
            continue
        texto = ler(arq)
        if re.search(r"rel=[\"']?manifest", texto, re.I):
            print(f"  {rel.as_posix()} já tem manifest; mantido o do projeto")
            continue
        fim = re.search(r"</head\s*>", texto, re.I)
        if not fim:
            continue
        p = "../" * (len(rel.parts) - 1) + "lobohub/"
        tags = (f'<link rel="manifest" href="{p}app.webmanifest">\n'
                f'<link rel="apple-touch-icon" href="{p}icone-180.png">\n'
                f'<meta name="theme-color" content="{cor}">\n'
                f'<meta name="mobile-web-app-capable" content="yes">\n'
                f'<meta name="apple-mobile-web-app-capable" content="yes">\n'
                f'<meta name="apple-mobile-web-app-title" content="{html_attr(nome)}">\n')
        gravar(arq, texto[:fim.start()] + tags + texto[fim.start():])
        paginas += 1
    return paginas


def html_attr(s: str) -> str:
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")


def rodar(*cmd, **kw):
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", env=env, **kw)
    if r.returncode != 0:
        sys.stderr.write(r.stdout + r.stderr)
        raise SystemExit(f"falhou: {' '.join(map(str, cmd))}")
    return r.stdout


def nome_normalizado(nome: str) -> str:
    return nome.lower().replace("_", "-").replace(".", "-")


def venv_do_projeto(slug: str, fonte: Path, ignorar) -> Path:
    """Venv com os requisitos do projeto (menos os ignorados); refeito se mudarem."""
    req = fonte / "requirements.txt"
    linhas = []
    if req.exists():
        for linha in req.read_text(encoding="utf8").splitlines():
            linha = linha.split("#")[0].strip()
            nome = linha.split(";")[0]
            for sep in "<>=!~[ ":
                nome = nome.split(sep)[0]
            if linha and nome_normalizado(nome) not in {nome_normalizado(i) for i in ignorar}:
                linhas.append(linha)
    requisitos = "\n".join(linhas) + "\n"
    venv = CACHE / f"venv-{slug}"
    python = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    marca = venv / "lobohub-requisitos.txt"
    if not python.exists() or not marca.exists() or marca.read_text(encoding="utf8") != requisitos:
        print("  criando venv com:", ", ".join(linhas) or "(nada)")
        if venv.exists():
            shutil.rmtree(venv)
        rodar(sys.executable, "-m", "venv", venv)
        reqs = venv / "requisitos.txt"
        reqs.write_text(requisitos, encoding="utf8")
        rodar(python, "-m", "pip", "install", "-q", "-r", reqs)
        marca.write_text(requisitos, encoding="utf8")
    return python


def pacotes_do_pyodide() -> set:
    arq = CACHE / f"pyodide-lock-{PYODIDE_VERSAO}.json"
    if not arq.exists():
        CACHE.mkdir(exist_ok=True)
        with urllib.request.urlopen(PYODIDE_URL + "pyodide-lock.json") as r:
            arq.write_bytes(r.read())
    return set(json.loads(arq.read_text(encoding="utf8"))["packages"])


def wheels_para_o_navegador(python: Path, distribuicoes, destino: Path):
    """Baixa wheels puras (py3-none-any) para o Pyodide; pacotes com código
    compilado (ex.: MarkupSafe) vêm do próprio repositório do Pyodide."""
    destino.mkdir(parents=True, exist_ok=True)
    pyodide = None
    wheels, pacotes = [], []
    for d in distribuicoes:
        nome, versao = d["nome"], d["versao"]
        if nome_normalizado(nome) in {"pip", "setuptools", "wheel"}:
            continue
        antes = set(destino.iterdir())
        r = subprocess.run(
            [str(python), "-m", "pip", "download", "-q", "--no-deps", "--only-binary=:all:",
             "--platform", "any", "--python-version", PYTHON_PYODIDE,
             "--implementation", "py", "--abi", "none", "-d", str(destino), f"{nome}=={versao}"],
            capture_output=True, text=True,
        )
        novos = set(destino.iterdir()) - antes
        if r.returncode == 0 and novos:
            wheels += [p.name for p in novos]
            continue
        pyodide = pyodide or pacotes_do_pyodide()
        if nome.lower() in pyodide:
            pacotes.append(nome.lower())
        elif nome_normalizado(nome) in pyodide:
            pacotes.append(nome_normalizado(nome))
        else:
            raise SystemExit(
                f"{nome} {versao} não tem wheel pura nem pacote no Pyodide {PYODIDE_VERSAO}"
            )
    return sorted(wheels), sorted(pacotes)


def construir_flask(pr: dict, fonte: Path, saida: Path):
    cfg = pr["flask"]
    python = venv_do_projeto(pr["slug"], fonte, cfg.get("ignorar_requisitos", []))
    CACHE.mkdir(exist_ok=True)
    cfg_arq = CACHE / f"flask-{pr['slug']}.json"
    info_arq = CACHE / f"flask-{pr['slug']}-info.json"
    cfg_arq.write_text(json.dumps(cfg), encoding="utf8")
    # cópia descartável: o app roda nela, então __pycache__ e afins não sujam projetos/
    trabalho = CACHE / f"fonte-{pr['slug']}"
    if trabalho.exists():
        shutil.rmtree(trabalho)
    copiar(fonte, trabalho, NUNCA_PUBLICAR)
    print(rodar(python, FLASK_PYODIDE / "prerender.py", trabalho, saida, cfg_arq, info_arq), end="")
    info = json.loads(info_arq.read_text(encoding="utf8"))

    lobohub = saida / "lobohub"
    wheels, pacotes = wheels_para_o_navegador(python, info["distribuicoes"], lobohub / "wheels")
    print(f"  wheels: {', '.join(wheels)}")
    print(f"  pacotes do Pyodide: {', '.join(pacotes) or '(nenhum)'}")

    fora_do_zip = NUNCA_PUBLICAR + pr.get("nao_publicar", []) + [info["pasta_estatica"]]
    with zipfile.ZipFile(lobohub / "app.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for arq, rel in arquivos(fonte, fora_do_zip):
            z.write(arq, rel)

    shutil.copy2(FLASK_PYODIDE / "flask-shim.js", lobohub / "flask-shim.js")
    shutil.copy2(FLASK_PYODIDE / "runtime.py", lobohub / "runtime.py")
    (lobohub / "config.json").write_text(json.dumps({
        "pyodide": PYODIDE_URL,
        "app": cfg["app"],
        "pacotes": pacotes,
        "wheels": wheels,
        "rotas": info["rotas"],
    }, ensure_ascii=False, indent=1), encoding="utf8")


def main():
    catalogo = json.loads((RAIZ / "projetos.json").read_text(encoding="utf8"))
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()

    for item in HUB:
        origem = RAIZ / item
        if origem.is_dir():
            copiar(origem, DIST / item, NUNCA_PUBLICAR + ASSETS_FORA)
        else:
            shutil.copy2(origem, DIST / item)

    for pr in catalogo["projetos"]:
        if not SLUG_VALIDO.match(pr["slug"]) or pr["slug"] in SLUGS_RESERVADOS:
            raise SystemExit(f"slug inválido: {pr['slug']!r} (minúsculas, números e hífen; "
                             f"não pode ser {', '.join(sorted(SLUGS_RESERVADOS))})")
        fonte = RAIZ / "projetos" / pr["slug"]
        saida = DIST / "projetos" / pr["slug"]
        if not fonte.is_dir():
            raise SystemExit(f"{fonte} não existe: rode python tools/importar.py {pr['slug']}")
        print(f"{pr['slug']} ({pr['tipo']})")
        if pr["tipo"] == "estatico":
            n = copiar(fonte, saida, NUNCA_PUBLICAR + pr.get("nao_publicar", []))
            print(f"  {n} arquivos")
            if pr.get("caminhos_da_raiz"):
                print(f"  caminhos da raiz relativizados em {relativizar(saida, pr['caminhos_da_raiz'])} arquivos")
        elif pr["tipo"] == "flask":
            construir_flask(pr, fonte, saida)
        elif pr["tipo"] == "npm":
            construir_npm(pr, fonte, saida)
        else:
            raise SystemExit(f"tipo desconhecido: {pr['tipo']}")
        if pr.get("inicio") and not (saida / "index.html").exists():
            shutil.copy2(saida / pr["inicio"], saida / "index.html")
            print(f"  {pr['inicio']} copiado como index.html")
        if remendos := remendar(pr["slug"], saida):
            print(f"  {remendos} trocas de tools/remendos/{pr['slug']}.py")
        print(f"  instalável: manifest e ícones em lobohub/, tags em {instalavel(pr, saida)} páginas")

    total = sum(f.stat().st_size for f in DIST.rglob("*") if f.is_file())
    print(f"dist/ pronto ({total / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
