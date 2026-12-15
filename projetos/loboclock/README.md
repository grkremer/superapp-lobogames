# LoboClock Web

Relógio para jogos de tabuleiro — versão web do **LoboClock**, projeto de extensão da
UFRGS ligado ao [LoboGames](https://www.inf.ufrgs.br/lobogames/) (Instituto de
Informática / UFRGS).

Funciona como um relógio de xadrez, mas com vários modos de controle de tempo, para uso
em diferentes jogos de tabuleiro. Porte da [versão Android](https://play.google.com/store/apps/details?id=com.matheusdosanjos.LoboClock)
para a web.

## Telas

| Início | Seleção de modo | Relógio rodando |
|:------:|:---------------:|:---------------:|
| ![Tela inicial](docs/screenshots/home.png) | ![Seleção de tipo de relógio](docs/screenshots/selecao.png) | ![Relógio em jogo](docs/screenshots/relogio.png) |

## Modos de relógio

| Modo | Descrição |
|------|-----------|
| **Clássico** | Contagem regressiva simples, sem tempo adicional. |
| **Incremento (Fischer)** | Após cada jogada, soma tempo fixo ao relógio do jogador. |
| **Atraso Bronstein** | Devolve o tempo usado na jogada, até um atraso máximo. |
| **Ampulheta** | Enquanto o relógio de um jogador cai, o do outro sobe. |
| **Byo-Yomi** | Após o tempo principal, períodos fixos por jogada. |
| **Canadian Overtime** | Após o principal, um bloco de tempo para um conjunto de jogadas. |
| **Torneio** | Controle de tempo em fases (torneios profissionais). |
| **Personalizado** | Tempo principal + tempo extra por jogada (com opção de acumular) + overtime opcional (Byo-Yomi ou Canadian). |

## Como usar

Não precisa de servidor nem build. Abra o `index.html` no navegador:

```sh
xdg-open index.html      # Linux
# ou arraste o arquivo para o navegador
```

Para servir via HTTP (opcional):

```sh
python3 -m http.server   # depois acesse http://localhost:8000
```

Fluxo: **Jogar** → escolha um modo e configure → **Começar**. Toque no próprio painel
para passar a vez. A barra central tem **voltar ao menu**, **reiniciar**, **play/pause**
e **editar tempo**. O painel de cima fica girado 180° para quem senta do outro lado da mesa.

## Stack

- **HTML + CSS + JavaScript puro** — sem frameworks, sem dependências, sem etapa de build.
- Prioriza compatibilidade e leveza: roda em celular, tablet e portáteis antigos.
- Contagem baseada em timestamp (`Date.now`), sem drift mesmo com throttling do navegador.

## Estrutura

```
index.html        # 3 telas: home, seleção, relógio
css/styles.css    # estilos e responsividade (phone/tablet)
js/types.js       # registro dos 8 modos (campos de config + regras por jogada)
js/clock.js       # motor genérico (contagem, turnos, pause, flag) via hooks
js/ui.js          # montagem dos formulários e da tela do relógio
js/app.js         # bootstrap e navegação entre telas
assets/           # mascote e logos (UFRGS, INF)
```

Adicionar um novo modo = uma entrada em `js/types.js` (campos + hooks
`init`/`onMoveEnd`/`onFlag`/`tick`/`status`); o motor não muda.

## Créditos

- **LoboGames / UFRGS** — Instituto de Informática, Universidade Federal do Rio Grande do Sul.
- Versão Android original: Matheus dos Anjos.
- Assets (mascote, logos) extraídos do app Android oficial.

© 2026 LoboClock
