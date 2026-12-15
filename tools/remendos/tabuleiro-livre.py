"""Ajustes no código do Tabuleiro Livre antes do build, para rodar numa subpasta.

O app foi feito para a raiz de um site (http://127.0.0.1:5173/): o Vite gera
caminhos "/assets/..." e o roteador usa o endereço inteiro da página. Em
superapp/tabuleiro-livre/, o roteador não reconhecia o caminho, redirecionava
para "/" (a raiz do servidor) e, ao recarregar, o servidor dava 404. Aqui:

  - base "./" no Vite: os arquivos gerados passam a ser relativos à página;
  - roteador por hash (#/partida em vez de /partida): funciona em qualquer
    pasta e ao recarregar, sem configurar o servidor.

Seria melhor que o próprio projeto fizesse isso; aí este arquivo pode sair.
"""

FONTE = [
    ("vite.config.ts",
     "  plugins: [react()],",
     "  base: './',\n  plugins: [react()],"),
    ("src/App.tsx",
     "import { createBrowserRouter, RouterProvider } from 'react-router-dom';",
     "import { createHashRouter, RouterProvider } from 'react-router-dom';"),
    ("src/App.tsx",
     "const router = createBrowserRouter([",
     "const router = createHashRouter(["),
]
