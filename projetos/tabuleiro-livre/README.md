# Tabuleiro Livre

Tabuleiro digital para jogos de tabuleiro, pensado para crianças e para quem joga com elas. O sistema **não conhece regras**: não valida jogada, não detecta vitória e não joga sozinho. Quem está na mesa combina o jogo e usa as ferramentas para mover, capturar, promover, virar cor e marcar casas.

A inspiração é o livro *Divirta-se com 21 Jogos Lógicos no Mesmo Tabuleiro*, volume 3, de Renato Perez Ribas. Os presets só montam tamanho, peças e posição inicial.

## Como rodar

Requisitos: Node.js 22.

```bash
npm install
npm run dev
```

O servidor sobe só em [http://127.0.0.1:5173](http://127.0.0.1:5173), sem acesso pela rede.

Outros comandos:

```bash
npm run lint
npm run build
npm run preview
```

O projeto é um workspace npm. A interface usa o pacote `packages/ui-components` (botões, campos, tema e as peças). `npm run build` compila esse pacote antes do aplicativo.

Todo o estado da partida fica no React. Não há backend, banco nem gravação obrigatória no navegador: ao recarregar a página, a partida recomeça.

## Como usar

1. **Tamanho e jogadores.** A homepage já abre na customização do tabuleiro. Os jogos prontos ficam em **Jogos**, no menu lateral. O tabuleiro vai de 1×1 até 8×8 e pode ser retangular (por exemplo 6×7). Há de 2 a 4 jogadores, e um lado opcional de peças de bloqueio.
2. **Peças.** Para cada tipo: nome, cor, forma (círculo, quadrado, losango, triângulo, estrela, coroa, rei, rainha, torre, bispo, cavalo, peão, escudo ou emoji) e quantidade. Peças especiais ganham anel dourado e uma estrela. Dá para ter várias especiais no mesmo jogador.
3. **Tabuleiro.** Casas alternadas ou cor única. Dá para mudar essas cores também durante a partida. Neste passo, toque num tipo e depois numa casa para montar a posição inicial à mão.
4. **Partida.** Arraste uma peça ou toque nela e depois na casa de destino. Se a casa tiver uma peça do adversário, ela é capturada. Também dá para selecionar a peça do outro e usar **Capturar**.

Na partida:

| Ação | Para que serve |
| --- | --- |
| Capturar | Tira uma peça do **adversário** e manda para as capturadas de quem está na vez. Também acontece ao mover ou colocar a sua peça na casa do outro. O botão continua disponível: toque na peça do outro e em **Capturar**. |
| Promover / Despromover | Troca para uma peça especial do mesmo jogador (dama, rei) e volta. |
| Virar cor | Passa a peça para o próximo jogador, no tipo correspondente. Serve para Othello e Ming Mang. |
| À reserva | Devolve a peça para quem é dono dela. |
| Bloquear, Destacar, Destino, Limpar marca | Marcam casas. Útil em Rastros, Amazonas e Se Liga. A marca não impede uma peça de entrar: a regra fica com vocês. |
| Vez | O nome colorido é só um lembrete. Depois de mover ou colocar uma peça, a vez passa ao próximo. **Passar a vez** serve quando não houver movimento. Também dá para tocar no nome de um jogador. |
| Desfazer, Refazer, Reiniciar | Voltam o movimento, refazem ou restauram a posição inicial. Reiniciar mantém as cores atuais do tabuleiro. |
| Configuração | Volta ao assistente. A partida em andamento é descartada. |

Atalhos: Ctrl+Z desfaz, Ctrl+Shift+Z ou Ctrl+Y refaz, Esc tira a seleção.

A linha 1 fica embaixo e a coluna *a* fica à esquerda, como no livro.

## Jogos do livro

Nenhum destes presets aplica a regra. A tabela diz só como montar e quais botões ajudam.

| Jogo | Preset | Como conduzir à mão |
| --- | --- | --- |
| Rastros | Rastros | A peça de ouro começa em d4. Depois de mover, bloqueie a casa de origem. Destinos: h8 (jogador 1) e a1 (jogador 2). |
| Amazonas | Amazonas | Quatro amazonas de cada lado. Arraste um bloqueio para fechar a casa. A posição 8×8 é uma adaptação da figura do livro. |
| Konane | Konane | Tabuleiro cheio, cores alternadas. Na abertura, capture uma peça. No salto, mova a peça e capture a que foi pulada. |
| Gomoku / Quina | Gomoku / Quina | Peças na reserva. Na Quina, capture o par à mão. |
| Ligue 4 | Ligue 4 | 6×7, 21 discos de cada cor. A gravidade não é automática: coloquem a partir da base se quiserem jogar assim. |
| Pah Tum | Pah Tum | Coloquem os bloqueios primeiro e depois as peças. A pontuação dos alinhamentos fica com vocês. |
| Dai Hasami Shogi | Dai Hasami Shogi | 16 peças nas duas primeiras linhas de cada lado. |
| Campanha | Campanha | Um cavalo no tabuleiro e marcas na reserva. Movam o cavalo e deixem uma marca onde ele estava. |
| Interseções | Interseções | A guia do jogador 1 anda na coluna *a*; a do jogador 2, na linha 8. A peça entra na casa em que a fila e a coluna se cruzam. Se a casa já tiver peça, usem **Virar cor**. |
| Halma | Halma e Halma a quatro | 10 peças em cantos opostos, ou 6 peças nos quatro cantos. O salto é arrastar até a casa de destino. |
| Batalha dos Peões | Batalha dos Peões | Oito peões na segunda linha de cada lado. |
| Gogol | Gogol | Oito soldados na primeira linha. O rei está na reserva, para as quatro linhas centrais. |
| Dama Turca | Dama Turca | 16 peões na segunda e na terceira linhas. **Promover** vira dama. |
| Hasami Shogi, Petteia | Hasami Shogi | Oito peças na primeira linha. A captura por custódia é retirar a peça cercada. |
| Latrunculi | Latrunculi | Como o Hasami, com um rei na reserva. Se o rei não puder ser capturado, simplesmente não o retirem. |
| Mak-Yek | Mak-Yek | 16 peças em duas fileiras. Custódia e intervenção são retiradas à mão. |
| Ming Mang | Ming Mang | 16 peças na reserva, para montar as bordas como na figura. A conquista troca a cor com **Virar cor**. |
| Othello | Othello | Quatro discos no centro e 30 na reserva. Coloquem um disco e virem a cor dos conquistados. |
| Linhas de Ação | Linhas de Ação | 12 peças nas bordas, cantos livres. Para capturar, retirem a peça e ocupem a casa. |
| Se Liga | Se Liga | 12 peças na reserva. As quatro casas centrais começam destacadas. Grupos desconectados são retirados à mão. |
| Epaminondas | Epaminondas | 16 peças em duas fileiras. Movam a falange peça por peça e retirem o que for capturado. |
| Sz’kwa, Go, Envio | Sz’kwa / Go e Envio | Sz’kwa traz 50 pedras na reserva, nas casas. Envio já coloca quatro pedras; ajustem se quiserem copiar a figura. Grupo sem casa livre ao redor é capturado à mão. |

Também há **Damas** (8×8, 12 peças de cada lado nas casas escuras, promoção para dama), **Xadrez** (8×8, rei, rainha, torre, bispo, cavalo e peão na posição inicial; **Promover** vira rainha) e **Jogo da Velha** (3×3).

## Jogar nas interseções

O livro usa as **casas** de um tabuleiro 8×8 para todos os jogos, inclusive Sz’kwa, Go e Envio. Gomoku, no original, usa cruzamentos; aqui o preset padrão segue o livro e joga nas casas.

O interruptor **Jogar nas interseções** desenha a mesma quantidade de pontos (no máximo 8×8) sobre os cruzamentos de uma grade. Há presets prontos: **Gomoku nas interseções** e **Go nas interseções**. Um Go de 19×19 não cabe no limite de 8×8 deste tabuleiro.

O jogo chamado Interseções, do capítulo 10, não é esse modo. Nele, duas peças-guia andam pela coluna *a* e pela linha 8, e a jogada acontece na casa em que essa linha e essa coluna se encontram.
