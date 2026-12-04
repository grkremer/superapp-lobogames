"""Ajustes no build do Relógio para Jogos para celular.

O build web do Expo sempre usava o layout de computador (relógio | botões |
relógio, lado a lado) com fontes fixas (272 px no tempo), que no celular
estouram a tela. O código do aluno já tinha o layout de celular (um relógio
em cima, virado para o outro jogador, e os botões numa faixa no meio), mas o
build web o desligava. Aqui:

  - em retrato (altura > largura), usa o layout de celular, com o relógio de
    cima girado 180°; em paisagem, mantém o layout lado a lado;
  - o tamanho das fontes acompanha o espaço de cada relógio e a quantidade de
    caracteres do tempo (máximo de 272 px, o original);
  - o layout é refeito quando a tela gira ou a janela muda de tamanho;
  - o título da tela inicial diminui em telas estreitas.

Cada troca precisa achar o trecho original exatamente uma vez; se o aluno
mandar um build novo, tools/construir.py avisa em vez de publicar sem ajuste.
"""

BUNDLE = "_expo/static/js/web/AppEntry-*.js"

# Botões da faixa do meio (no retrato): sem a largura mínima de 150 px, que
# não cabe três vezes numa tela de celular.
_BOTAO = "{minWidth:0,marginVertical:0,marginHorizontal:0,paddingVertical:8,paddingHorizontal:14}"

_CONTROLES = (
    "(0,y.jsxs)(n.default,{style:p.webControls,children:["
    "(0,y.jsx)(r.default,{style:p.controlButton,onPress:q,children:(0,y.jsx)(o.default,{style:p.controlText,children:w?'Start':'Pause'})}),"
    "(0,y.jsx)(r.default,{style:p.controlButton,onPress:H,children:(0,y.jsx)(o.default,{style:p.controlText,children:\"Reset\"})}),"
    "(0,y.jsx)(r.default,{style:p.controlButton,onPress:()=>i.navigate('TimerSelection'),children:(0,y.jsx)(o.default,{style:p.controlText,children:\"Change Timer\"})})]})"
)

TROCAS = [
    # Dimensions (s.default) fica acessível dentro do componente, onde "s" é outra variável
    (BUNDLE,
     "const{height:C}=s.default.get('window'),p=i.default.create({",
     "const{height:C}=s.default.get('window'),LBD=s.default,LBC=" + _BOTAO + ",p=i.default.create({"),

    # tamanho atual da janela, atualizado quando ela muda; LBV = retrato;
    # LBA = espaço de cada relógio; LBF(n) = fonte para um tempo de n caracteres
    (BUNDLE,
     "_e.default=()=>{const e=(0,u.useRoute)(),",
     "_e.default=()=>{const[LBW,LBS]=(0,t.useState)(()=>LBD.get('window'));"
     "(0,t.useEffect)(()=>{const e=LBD.addEventListener('change',({window:e})=>LBS(e));return()=>{e&&e.remove&&e.remove()}},[]);"
     "const LBV=LBW.height>LBW.width,"
     "LBA=LBV?{w:LBW.width,h:(LBW.height-60)/2}:{w:(LBW.width-182)/2,h:LBW.height},"
     "LBF=n=>Math.max(12,Math.min(272,.92*LBA.w/(.6*n),.42*LBA.h)),LBB=LBF(5),"
     "e=(0,u.useRoute)(),"),

    # a altura mínima de meia tela (calculada uma vez, ao carregar) não vale mais
    (BUNDLE,
     "style:[p.playerClock,i?p.player2Clock:p.player1Clock,",
     "style:[p.playerClock,{minHeight:0},i?p.player2Clock:p.player1Clock,"),

    # no retrato, o relógio de cima fica virado para o jogador do outro lado
    (BUNDLE,
     "(0,y.jsxs)(n.default,{style:[p.playerInfoContainer,!1],",
     "(0,y.jsxs)(n.default,{style:[p.playerInfoContainer,LBV&&0===e&&{transform:[{rotate:'180deg'}]}],"),

    # fontes proporcionais ao espaço
    (BUNDLE,
     "(0,y.jsx)(o.default,{style:p.timeText,children:(0,f.formatTime)(S[e][0],l)})",
     "(LBX=>(0,y.jsx)(o.default,{style:[p.timeText,{fontSize:LBF(String(LBX).length)}],children:LBX}))((0,f.formatTime)(S[e][0],l))"),
    (BUNDLE,
     "(0,y.jsxs)(o.default,{style:p.playerLabel,",
     "(0,y.jsxs)(o.default,{style:[p.playerLabel,{fontSize:.25*LBB}],"),
    (BUNDLE,
     "(0,y.jsxs)(o.default,{style:p.moveCountText,",
     "(0,y.jsxs)(o.default,{style:[p.moveCountText,{fontSize:.2*LBB,marginTop:0}],"),

    # retrato: relógios um sobre o outro, botões numa faixa entre eles
    (BUNDLE,
     "style:[p.clockContainer,p.webClockContainer]",
     "style:[p.clockContainer,LBV?p.mobileClockContainer:p.webClockContainer]"),
    (BUNDLE,
     _CONTROLES,
     _CONTROLES.replace("style:p.webControls", "style:LBV?p.mobileControls:p.webControls")
               .replace("style:p.controlButton", "style:[p.controlButton,LBV&&LBC]")
               .replace("style:p.controlText", "style:[p.controlText,LBV&&{fontSize:16}]")),

    # tela inicial: o título de 90 px ocupava três linhas no celular
    (BUNDLE,
     "title:{fontSize:90,fontWeight:'bold',marginBottom:40}",
     "title:{fontSize:'min(90px, 12vw)',fontWeight:'bold',marginBottom:40,textAlign:'center'}"),

    # o bundle mantém o nome; o parâmetro faz o navegador não usar a versão sem
    # ajustes que já estiver no cache (aumente o número a cada mudança acima)
    ("index.html", '.js" defer>', '.js?remendo=1" defer>'),
]
