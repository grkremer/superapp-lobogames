// Local copies of the annotated TXT examples for offline use.
const textExamples = {
    "abertura-italiana": `[Event "Abertura italiana"]
[Result "*"]

1. e4 {As brancas ocupam o centro. O avanço também abre caminho para o bispo de f1.}
e5 {As pretas disputam o centro da mesma forma.}
2. Nf3 {O cavalo se desenvolve e ataca o peão de e5.}
Nc6 {O cavalo de c6 defende o peão de e5.}
3. Bc4 {O bispo aponta para f7, casa defendida apenas pelo rei.}
Bc5
4. O-O {Com o roque, as brancas protegem o rei e colocam a torre em f1.} *`,
    "mate-do-pastor": `[Event "Mate do pastor"]
[Result "1-0"]

1. e4 e5
2. Bc4 {O bispo branco já mira f7.}
Nc6
3. Qh5 {A dama também ataca f7. Observe como as duas peças cooperam.}
Nf6 {O cavalo ataca a dama, mas não impede a captura em f7.}
4. Qxf7# {A dama dá mate. O bispo de c4 protege f7, então o rei não pode capturá-la.} 1-0`,
    "promocao-de-peao": `[Event "Promoção de peão"]
[SetUp "1"]
[FEN "4k3/p7/8/8/8/8/4P3/4K3 b - - 0 12"]
[Result "*"]

12... Kf7 {As pretas afastam o rei da coluna e. A posição começa no lance 12, com as pretas a jogar.}
13. e4 Kf6
14. e5+ {O peão dá xeque ao atacar f6.}
Kf5
15. e6 {Este é um exemplo de promoção. As pretas poderiam capturar o peão com Kxe6.}
Kf4
16. e7 Kf3
17. e8=Q {Ao chegar à última fileira, o peão é promovido. Neste exemplo, as brancas escolhem uma dama.} *`
};
