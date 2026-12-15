/* LoboClock — motor genérico do relógio.
 * Contagem baseada em timestamp (Date.now) para não derivar com throttling.
 * Agnóstico ao tipo: comportamento por tipo vem de hooks opcionais no registro.
 *
 * Hooks que um tipo (types.js) pode declarar:
 *   init(cfg)              -> [player0, player1]   (obrigatório)
 *   tick(engine, elapsed)  -> substitui o desconto padrão (ex.: Ampulheta)
 *   onMoveStart(engine, i) -> início do turno do jogador i (ex.: Bronstein)
 *   onMoveEnd(engine, p)   -> fim do turno; p = jogador que jogou (ex.: Fischer)
 *   onFlag(engine, i)      -> jogador i zerou; retorna true se tratou (ex.: Byo-Yomi)
 *   status(engine, i)      -> string opcional exibida no painel (ex.: "Período 2/5")
 */
(function (LC) {
  "use strict";

  function ClockEngine(type, cfg, onTick) {
    this.type = type;
    this.cfg = cfg;
    this.onTick = onTick || function () {};
    this.players = type.init(cfg);   // [{remainingMs, moves, ...}, ...]
    this.active = 0;
    this.running = false;
    this.startedOnce = false;
    this.loser = -1;                 // índice do jogador que perdeu, ou -1
    this.moveElapsed = 0;            // ms gastos no turno atual (p/ Bronstein)
    this._interval = null;
    this._anchor = 0;
  }

  var P = ClockEngine.prototype;

  P.other = function (i) { return i === 0 ? 1 : 0; };

  P._step = function () {
    var now = Date.now();
    var elapsed = now - this._anchor;
    this._anchor = now;
    this.moveElapsed += elapsed;

    if (this.type.tick) {
      this.type.tick(this, elapsed);
    } else {
      this.players[this.active].remainingMs -= elapsed;
    }

    var a = this.players[this.active];
    if (a.remainingMs <= 0) {
      a.remainingMs = 0;
      var handled = this.type.onFlag && this.type.onFlag(this, this.active);
      if (!handled) {
        this.loser = this.active;
        this.pause();
      }
    }
    this.onTick();
  };

  P._loop = function () {
    var self = this;
    this._interval = setInterval(function () { self._step(); }, 100);
  };

  P.resume = function () {
    if (this.running || this.loser >= 0) return;
    this.running = true;
    this.startedOnce = true;
    this._anchor = Date.now();
    this._loop();
    this.onTick();
  };

  P.pause = function () {
    if (this._interval) { clearInterval(this._interval); this._interval = null; }
    this.running = false;
    this.onTick();
  };

  P.toggle = function () {
    if (this.running) this.pause(); else this.resume();
  };

  P._beginMove = function (i) {
    this.active = i;
    this.moveElapsed = 0;
    this._anchor = Date.now();
    if (this.type.onMoveStart) this.type.onMoveStart(this, i);
  };

  // Jogador `who` tocou no próprio painel.
  P.tapPlayer = function (who) {
    if (this.loser >= 0) return;

    // primeiro toque: quem toca passa a vez -> relógio do OUTRO começa a cair
    if (!this.startedOnce) {
      this._beginMove(this.other(who));
      this.resume();
      return;
    }

    if (who !== this.active || !this.running) return;

    var p = this.players[this.active];
    if (this.type.onMoveEnd) this.type.onMoveEnd(this, p);
    p.moves += 1;
    this._beginMove(this.other(this.active));
    this.onTick();
  };

  P.reset = function () {
    this.pause();
    this.players = this.type.init(this.cfg);
    this.active = 0;
    this.startedOnce = false;
    this.loser = -1;
    this.moveElapsed = 0;
    this.onTick();
  };

  // Edição manual do tempo de um jogador (ms).
  P.setTime = function (who, ms) {
    if (ms < 0) ms = 0;
    this.players[who].remainingMs = ms;
    if (this.loser === who && ms > 0) this.loser = -1;
    this.onTick();
  };

  P.statusText = function (i) {
    return this.type.status ? this.type.status(this, i) : "";
  };

  LC.ClockEngine = ClockEngine;

  // formata ms -> "MM:SS" / "H:MM:SS"; abaixo de 20s mostra décimos "SS,d"
  LC.fmt = function (ms) {
    if (ms < 0) ms = 0;
    var totalSec = ms / 1000;
    if (ms < 20000) return totalSec.toFixed(1).replace(".", ",");
    var s = Math.ceil(totalSec);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    if (h > 0) return h + ":" + pad(m) + ":" + pad(sec);
    return pad(m) + ":" + pad(sec);
  };

})(window.LoboClock = window.LoboClock || {});
