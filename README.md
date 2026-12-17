# SuperApp LoBoGames — hub de projetos

Hub dos jogos e apps digitais criados por estudantes de graduação da UFRGS no
projeto de extensão **LoBoGames** (Instituto de Informática, coordenação do
Prof. Renato Perez Ribas). Todo semestre entram projetos novos; este
repositório mantém todos eles no ar, publicados no site do projeto, no INF:
<https://www.inf.ufrgs.br/lobogames/superapp/>. O resto do site
(<https://www.inf.ufrgs.br/lobogames/>) está no repositório `lobogames-site`.

## Como funciona

- Cada projeto continua tendo o seu próprio repositório no GitHub, de quem o
  criou (ou, se foi entregue sem repositório, fica só aqui; veja
  [Projeto sem repositório](#projeto-sem-repositório)). O hub guarda uma **cópia fiel** dele em `projetos/<slug>/`, fixada no
  commit anotado em `projetos.json`. Assim o projeto segue no ar mesmo que o
  repositório original mude, fique privado ou seja apagado, e sempre se sabe
  exatamente qual versão está publicada.
- O código dos estudantes **não é editado** aqui. Correções vão para o
  repositório original e são trazidas com `tools/importar.py` (sem
  repositório, ficam em `tools/remendos/`, aplicadas só na cópia publicada).
- A página institucional serve arquivos estáticos e PHP, mas não roda um
  servidor Python. Projetos HTML/CSS/JS vão como estão. Projetos em **Flask**
  passam a rodar **no navegador**, com [Pyodide](https://pyodide.org) (Python
  compilado para WebAssembly). Veja [Projetos em Python](#projetos-em-python-flask).

## Estrutura

```
superapp-lobogames/
├── index.php                 página do hub: lista os projetos de projetos.json
├── projetos.json             catálogo: título, autores, semestre, repositório,
│                             commit publicado e como construir cada projeto
├── manifest.webmanifest      nome e ícone do hub instalado na tela inicial
├── assets/                   logo e favicon do hub
│   ├── projetos/             ícone de cada projeto, mostrado no cartão
│   ├── icones/               ícones da tela inicial (gerados por icones.py)
│   │   └── fontes/           imagens usadas no lugar do logo (não publicadas)
│   └── logo-original.png     arte original em alta resolução (não é publicada)
├── projetos/                 cópia de cada repositório, no commit anotado
│   ├── visualizador-21-8x8/
│   ├── visualizador-21-alquerque/
│   ├── tabuleiro-manual/
│   ├── sistema-suico/
│   ├── relogio-xadrez/       entregue sem repositório; guardado só aqui
│   ├── lobo-e-a-garra/       jogo 3D sem repositório público; cópia do repo local
│   └── lobogames-classic/    só a pasta web/www do repositório do app
├── tools/
│   ├── importar.py           traz/atualiza projetos do GitHub para projetos/
│   ├── construir.py          monta dist/, a pasta publicada
│   ├── publicar.py           envia dist/ ao servidor do INF por SFTP
│   ├── icones.py             gera os ícones da tela inicial a partir dos logos
│   ├── remendos/             ajustes no código (antes do build) ou na cópia publicada
│   ├── travas/               package-lock.json dos projetos npm (builds iguais)
│   └── flask_pyodide/        adaptador que roda apps Flask no navegador
│       ├── prerender.py      gera a página e as rotas GET fixas (no build)
│       ├── runtime.py        atende as requisições dentro do Pyodide
│       └── flask-shim.js     intercepta o fetch do app e chama o Python
├── dist/                     (gerado, fora do git) o que vai para o servidor
└── .cache/                   (gerado, fora do git) venvs e arquivos temporários
```

Publicado, o hub fica assim no servidor, dentro da página do projeto
(`/home/www/lobogames/public_html`, onde ficam também as páginas do site):

```
/home/www/lobogames/public_html/superapp/
├── index.php, projetos.json, assets/
├── projetos/<slug>/          cada projeto
└── <slug> -> projetos/<slug> link simbólico: o endereço do projeto é
                              superapp/<slug>/, sem o "projetos/"
```

O nginx do INF não aceita regras de reescrita (`.htaccess`), mas segue links
simbólicos. Por isso os links são criados pelo `publicar.py` (com o comando
`symlink` do sftp), e os slugs `assets` e `projetos` são recusados pelo
`construir.py`.

Até dezembro de 2026 o hub ficava na página pessoal do Prof. Ribas. Os
endereços antigos têm só arquivos `index.php` que redirecionam (301) para o
endereço novo, na conta `rpribas`:

- `public_html/superapp/` (`~rpribas/superapp/`), `superapp/<slug>/` e
  `superapp/projetos/<slug>/`, para os seis projetos daquela época;
- `public_html/superapp-lobogames/` e `superapp-lobogames/projetos/<slug>/`, o
  endereço anterior a esse.

Projetos incluídos depois não precisam de redirecionamento.

## Requisitos

Python 3.10 ou mais novo, git e o cliente `sftp` do OpenSSH (já vem no
Windows 10+, Linux e macOS). Para projetos do tipo `npm`, também o Node.js
(22 ou mais novo). Nada precisa ser instalado no servidor além de PHP.

No Git Bash do Windows, caminhos começados por `/` em argumentos viram caminhos
do Windows (`/home/...` vira `C:/Program Files/Git/home/...`). Para passar um
`--destino` absoluto ao `publicar.py`, use `MSYS_NO_PATHCONV=1 python tools/publicar.py ...`
(ou rode no PowerShell).

## Tarefas comuns

### Publicar o que está no repositório

```bash
python tools/construir.py            # monta dist/
python tools/publicar.py --simular   # confere a lista de arquivos
python tools/publicar.py             # envia
```

O hub vai para `/home/www/lobogames/public_html/superapp/` em
**`html.inf.ufrgs.br`**, o servidor que o site lê, publicado em
<https://www.inf.ufrgs.br/lobogames/superapp/> (`--destino`,
`--usuario`, `--host` e `--chave` mudam isso). É uma página de projeto: pode
ser editada por qualquer conta do INF no grupo `lobogames-w` (hoje, a do Prof.
Ribas, `rpribas`, que é a usada por padrão). Guia do INF:
<https://www.inf.ufrgs.br/admrede/paginas-web/informacoes/>.

> **Atenção:** `portal.inf.ufrgs.br` é outro servidor. O que for enviado para
> lá **não aparece no site**.

O envio usa a chave SSH `~/.ssh/id_lobogames`, que fica só no computador de quem
publica (nunca no repositório). Para outra pessoa publicar, gere uma chave para
ela e acrescente a parte pública (`.pub`) ao `~/.ssh/authorized_keys` da conta
em `html.inf.ufrgs.br`, sem apagar as chaves que já estiverem lá. A primeira
conexão é com a senha do INF:

```
sftp rpribas@html.inf.ufrgs.br
sftp> ls -la .ssh          # se já houver authorized_keys, não sobrescreva
sftp> put C:/Users/<voce>/.ssh/id_lobogames.pub .ssh/authorized_keys
sftp> chmod 600 .ssh/authorized_keys
```

O `publicar.py` aplica as permissões que o guia exige (`755` nas pastas e
`644` nos arquivos), só nos arquivos do hub. Endereços pedidos antes de existir
podem continuar dando 404 por alguns minutos, por causa de um cache do servidor;
para conferir na hora, acrescente `?v=1` ao endereço.

### Incluir um projeto novo

1. Acrescente uma entrada em `projetos.json`, sem `commit`:

   ```json
   {
     "slug": "nome-curto-do-projeto",
     "titulo": "Nome que aparece no hub",
     "descricao": "Uma ou duas frases sobre o projeto.",
     "autores": ["Nome Sobrenome"],
     "semestre": "2027/1",
     "tags": ["jogo", "2 jogadores"],
     "logo": "assets/projetos/nome-curto-do-projeto.svg",
     "repositorio": "https://github.com/usuario/repositorio",
     "tipo": "estatico",
     "nao_publicar": ["tests"]
   }
   ```

2. `python tools/importar.py nome-curto-do-projeto` — baixa o código e anota o
   commit.
3. `python tools/icones.py nome-curto-do-projeto` — gera os ícones da tela
   inicial a partir do logo (precisa do Edge ou do Chrome instalado).
4. Teste: `python tools/construir.py` e sirva `dist/` localmente (veja
   [Testar localmente](#testar-localmente)).
5. Faça commit (inclusive de `assets/icones/`) e publique.

Campos:

| Campo | Para quê |
|-------|----------|
| `slug` | nome da pasta em `projetos/` e no endereço do projeto |
| `titulo`, `descricao`, `autores`, `semestre` | o que aparece no cartão do hub (a descrição mostra até 3 linhas, com "Leia mais"; o semestre vira etiqueta e filtro) |
| `tags` | opcional; hoje não aparecem no cartão |
| `nome_curto` | nome embaixo do ícone na tela inicial do celular (até uns 12 caracteres; padrão: `titulo`) |
| `logo` | ícone do cartão (ex.: `assets/projetos/<slug>.svg`, quadrado); também é a base do ícone da tela inicial |
| `icone` | opcional: outra imagem, cor de fundo ou escala para o ícone da tela inicial (veja `tools/icones.py`) |
| `repositorio` | repositório original (o cartão leva a ele em "Código-fonte") |
| `repositorio_privado` | `true` se o repositório é privado: o cartão não mostra "Código-fonte" (a importação usa as credenciais do git de quem importa) |
| `branch` | branch acompanhada por `importar.py` (padrão: a branch padrão do repositório) |
| `pasta` | traz só esta pasta do repositório (ex.: `web/www`, quando o site pronto fica numa subpasta) |
| `inicio` | página do jogo, se não for `index.html` (ex.: `pentalfa.html`): no build, vira também o `index.html`, para `<slug>/` abrir o jogo |
| `commit` | versão publicada; preenchido por `importar.py` |
| `tipo` | `estatico` (HTML/CSS/JS), `flask` ou `npm` (projeto com build: Vite, React...) |
| `npm` | só para `tipo: npm`: `saida` (pasta gerada pelo build, padrão `dist`) e `script` (padrão `build`) |
| `nao_publicar` | arquivos/pastas do repositório que não vão para o servidor (testes, ferramentas, slides...) |
| `origem` | só para projeto sem `repositorio`: de onde veio o código |
| `caminhos_da_raiz` | prefixos de caminhos absolutos (ex.: `"/_expo/"`) que o build deixa relativos, para apps exportados para a raiz de um site |
| `flask` | só para `tipo: flask`, veja abaixo |

### Atualizar um projeto

```bash
python tools/importar.py --atualizar nome-do-projeto   # último commit do branch padrão
python tools/importar.py                               # refaz todos no commit anotado
```

`git diff projetos/` mostra o que mudou antes de publicar.

### Projeto sem repositório

Quando o aluno entrega só os arquivos (por exemplo, o build web de um app
Expo/React Native), eles ficam versionados direto em `projetos/<slug>/`, e a
entrada em `projetos.json` não tem `repositorio` nem `commit`, e sim `origem`.
`importar.py` ignora esses projetos, e o cartão não mostra "Código-fonte". Para
atualizar, substitua a pasta pelos arquivos novos.

O build web do Expo (`npx expo export --platform web`) aponta para a raiz do
site (`/_expo/...`, `/assets/...`). Em vez de editar os arquivos, liste esses
prefixos em `caminhos_da_raiz`, e `construir.py` os torna relativos na cópia
em `dist/`.

Sem código-fonte, correções vão em `tools/remendos/<slug>.py`: uma lista de
trocas de texto que `construir.py` aplica só na cópia em `dist/`. Cada trecho
original precisa aparecer exatamente uma vez; se o aluno mandar um build novo,
o build para e avisa, em vez de publicar sem o ajuste. O do relógio
(`tools/remendos/relogio-xadrez.py`) liga o layout de celular que o build web
tinha desligado e faz as fontes acompanharem o tamanho da tela.

### Projeto com build (npm)

Projetos em React, Vite e afins (`"tipo": "npm"`) são compilados pelo
`construir.py` numa cópia em `.cache/npm-<slug>/`, e só a pasta gerada
(`dist/`) é publicada. Duas coisas costumam ser necessárias:

- **Versões fixas.** Muitos projetos não versionam o `package-lock.json`, e
  então cada build baixaria versões diferentes das dependências. No primeiro
  build, o hub grava a trava em `tools/travas/<slug>.package-lock.json`, que
  entra no commit; dali em diante o build usa `npm ci` com ela e sai sempre
  igual. Ao atualizar o projeto, se o `npm ci` reclamar que o `package.json`
  mudou, apague a trava e construa de novo para gerar outra.
- **Rodar numa subpasta.** Apps feitos para a raiz de um site (`base` padrão do
  Vite, roteador com o endereço inteiro) quebram em `superapp/<slug>/`. A lista
  `FONTE` de `tools/remendos/<slug>.py` faz trocas no código antes do build,
  sem mexer no repositório do aluno. O do Tabuleiro Livre
  (`tools/remendos/tabuleiro-livre.py`) põe `base: './'` no Vite e troca o
  roteador por um com `#` nos endereços. O ideal é o próprio projeto fazer
  isso; aí o remendo pode sair.

### Adicionar à tela inicial

O hub e cada projeto podem ser instalados no celular pelo menu do navegador
("Adicionar à tela inicial" / "Instalar app"), cada um com nome, ícone e cor
próprios, e abrem em tela cheia, sem a barra do navegador. Para isso,
`construir.py` põe em `dist/projetos/<slug>/lobohub/` um `app.webmanifest` e os
ícones de `assets/icones/`, e acrescenta as tags `<link rel="manifest">`,
`apple-touch-icon` e `theme-color` nas páginas do projeto (se o projeto já tiver
um manifest, o dele é mantido). O app instalado fica restrito a `<slug>/`.
Ainda é preciso internet para usar: não há service worker nem cache offline.

## Projetos em Python (Flask)

No build, `construir.py`:

1. cria um venv em `.cache/` com o `requirements.txt` do projeto (menos o que
   estiver em `ignorar_requisitos`, como o `gunicorn`);
2. pré-renderiza a página inicial e as rotas GET de `rotas_estaticas` com o
   próprio Flask — elas abrem na hora, sem carregar Python;
3. empacota o código em `lobohub/app.zip` e baixa as wheels puras (Flask,
   Werkzeug, Jinja...) para `lobohub/wheels/`.

No navegador, `flask-shim.js` intercepta as chamadas do app às suas rotas
(`/api/...`). Se a resposta foi pré-renderizada, usa o arquivo. Senão, carrega o
Pyodide (só na primeira vez, alguns segundos) e passa a requisição ao app Flask
original pelo `test_client` do Flask. O código do projeto não muda.

```json
"tipo": "flask",
"flask": {
  "app": "app:app",
  "ignorar_requisitos": ["gunicorn"],
  "rotas_estaticas": ["/api/games", "/api/games/{id}"],
  "valores": { "id": { "rota": "/api/games", "campo": "id" } }
}
```

`{id}` é preenchido com o campo `id` de cada item que `GET /api/games` devolve.

**Funciona** em apps cujo estado vive no navegador ou em arquivos do próprio
repositório, com dependências em Python puro ou disponíveis no Pyodide (NumPy,
Pandas e muitas outras).

**Precisa de adaptação** (converse com quem fez o projeto) se o app depende de
um banco de dados ou de estado guardado no servidor entre requisições (cada
visitante tem o seu próprio "servidor"), de sockets, threads, tarefas em
segundo plano ou de pacotes com código nativo fora do Pyodide.

O Pyodide é carregado do CDN jsDelivr, numa versão fixa (`PYODIDE_VERSAO` em
`tools/construir.py`).

## Testar localmente

`index.php` precisa de PHP (`php -S localhost:8000 -t dist`). Os projetos
funcionam com qualquer servidor estático, desde que a pasta do projeto **não**
seja a raiz do servidor (o shim dos projetos Flask considera rota do app tudo
o que estiver fora da pasta do projeto). Por exemplo:

```bash
python -m http.server 8000      # na raiz do repositório
# abra http://localhost:8000/dist/projetos/visualizador-21-8x8/
```

Localmente não há os links simbólicos, então os cartões do hub (que apontam
para `<slug>/`) só funcionam no servidor; abra os projetos por
`dist/projetos/<slug>/`.

## Projetos

| Projeto | Autoria | Semestre | Tipo |
|---------|---------|----------|------|
| [Rastros](https://github.com/VPiacini/Visualizador_21) | Vinícius Piacini | 2026/2 | Flask |
| [21 Jogos — Visualizador de partidas](https://github.com/Goldenkiuren/visualizador-21-jogos-logicos) | Augusto Mattei Grohmann | 2026/2 | estático |
| [Tabuleiro Manual](https://github.com/gcsimon/tabuleiro-manual) | Giovani Simon | 2026/2 | estático |
| [Sistema Suíço — Gerenciador de Torneios](https://github.com/kekobreyer/Sistema_Suico) | Erico Breyer | 2026/2 | estático |
| Relógio para Jogos (sem repositório; build web do Expo) | Matheus Damasceno de Lima | 2026/1 | estático |
| LoBoGames Classic (minimax) (repositório privado, branch `webapp-port`, pasta `web/www`) | Marco Antônio Vieira | 2022/2 | estático |
| [Visualizador de Partidas de Xadrez](https://github.com/pedromews/chess-viewer) | pedromews | 2026/2 | estático |
| [LoboClock](https://github.com/jfhmunhoz/loboclock-web) (versão web do app Android de Matheus dos Anjos) | João Francisco Hirtenkauf Munhoz | 2026/2 | estático |
| [Tabuleiro Livre](https://github.com/nikname22/tabuleiro-livre) | Nikolas Cunha Chemale | 2026/2 | npm (Vite + React) |
| [Pulo dos Sapos (Frog Hop)](https://github.com/AntonioSarti/frog_hop) | Antonio Sarti | 2026/2 | estático |
| [Pentalfa Mágico](https://github.com/AntonioSarti/pentalfa) | Antonio Sarti | 2026/2 | estático |
| [Pentalfa Kids](https://github.com/EduHDuarte/pentalfa-kids) (só a pasta `game/dist`, o jogo pronto) | Eduardo Aurélio Halmenschlager Duarte | 2026/2 | estático |
| LoBo e a Garra (jogo 3D; sem repositório público, cópia do repositório local) | Gustavo Kremer | 2026/2 | estático |

## Créditos

- **LoBoGames**: projeto de extensão do Instituto de Informática da UFRGS,
  coordenado pelo Prof. Renato Perez Ribas.
- **Hub** (este repositório): desenvolvido por Gustavo Kremer, doutorando no
  INF/UFRGS.
- **Projetos**: cada um é de autoria dos estudantes indicados acima e no
  próprio repositório, e segue a licença definida por eles.
