/* LoboClock — bootstrap + roteador de telas. */
(function (LC) {
  "use strict";

  function showScreen(name) {
    var all = document.querySelectorAll(".screen");
    for (var i = 0; i < all.length; i++) all[i].classList.remove("is-active");
    var el = document.getElementById("screen-" + name);
    if (el) el.classList.add("is-active");
    window.scrollTo(0, 0);
  }

  function init() {
    // botões com data-go navegam entre telas
    var navs = document.querySelectorAll("[data-go]");
    for (var i = 0; i < navs.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () { showScreen(btn.getAttribute("data-go")); });
      })(navs[i]);
    }

    document.getElementById("btn-sobre").addEventListener("click", function () {
      window.alert(
        "LoboClock — relógio para jogos de tabuleiro.\n" +
        "Projeto de extensão da UFRGS / LoboGames.\n\n" +
        "Versão Android: Matheus dos Anjos\n" +
        "Versão Web: João Francisco Hirtenkauf Munhoz\n\n" +
        "© 2026 LoboClock"
      );
    });

    // monta cards de seleção; ao começar, cria o jogo e vai para a tela do relógio
    LC.ui.buildCards(function (type, cfg) {
      LC.ui.startGame(type, cfg);
      showScreen("running");
    });

    // botão sair (⌂) do relógio volta para a seleção
    LC.ui.onExit = function () { showScreen("select"); };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})(window.LoboClock = window.LoboClock || {});
