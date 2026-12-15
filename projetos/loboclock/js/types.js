/* LoboClock — registro de tipos de relógio.
 * Cada tipo declara os campos de config e o comportamento por jogada.
 * Adicionar um tipo novo = mais uma entrada aqui; o motor não muda.
 */
(function (LC) {
  "use strict";

  // helper: cria estado dos 2 jogadores com o mesmo tempo inicial (ms)
  function mkPlayers(ms) {
    return [
      { remainingMs: ms, moves: 0 },
      { remainingMs: ms, moves: 0 }
    ];
  }

  LC.mkPlayers = mkPlayers;

  LC.types = {
    classic: {
      id: "classic",
      name: "Clássico",
      desc: "Contagem regressiva simples, sem tempo adicional.",
      fields: [
        { key: "initialMin", label: "Tempo inicial (min)", def: 5, min: 1, max: 180 }
      ],
      init: function (cfg) {
        return mkPlayers(cfg.initialMin * 60000);
      },
      onMoveEnd: function () { /* sem ajuste */ }
    },

    fischer: {
      id: "fischer",
      name: "Incremento (Fischer)",
      desc: "Após cada jogada, soma tempo fixo ao relógio do jogador.",
      fields: [
        { key: "initialMin", label: "Tempo inicial (min)", def: 5, min: 1, max: 180 },
        { key: "incrementSec", label: "Incremento (s)", def: 5, min: 0, max: 120 }
      ],
      init: function (cfg) {
        this._incMs = cfg.incrementSec * 1000;
        return mkPlayers(cfg.initialMin * 60000);
      },
      // p = jogador que acabou de jogar; ganha o incremento
      onMoveEnd: function (engine, p) {
        p.remainingMs += this._incMs;
      }
    },

    bronstein: {
      id: "bronstein",
      name: "Atraso Bronstein",
      desc: "Devolve o tempo usado na jogada, até um atraso máximo.",
      fields: [
        { key: "initialMin", label: "Tempo inicial (min)", def: 5, min: 1, max: 180 },
        { key: "delaySec", label: "Atraso máximo (s)", def: 5, min: 0, max: 60 }
      ],
      init: function (cfg) {
        this._delayMs = cfg.delaySec * 1000;
        return mkPlayers(cfg.initialMin * 60000);
      },
      // devolve o menor entre o tempo gasto no turno e o atraso máximo
      onMoveEnd: function (engine, p) {
        var back = Math.min(engine.moveElapsed, this._delayMs);
        p.remainingMs += back;
      }
    },

    hourglass: {
      id: "hourglass",
      name: "Ampulheta",
      desc: "Enquanto o relógio de um jogador cai, o do outro sobe.",
      fields: [
        { key: "initialSec", label: "Tempo inicial (s)", def: 60, min: 5, max: 3600 }
      ],
      init: function (cfg) {
        return mkPlayers(cfg.initialSec * 1000);
      },
      // ativo perde, inativo ganha a mesma quantidade
      tick: function (engine, elapsed) {
        var a = engine.active, o = engine.other(a);
        engine.players[a].remainingMs -= elapsed;
        engine.players[o].remainingMs += elapsed;
      }
    },

    byoyomi: {
      id: "byoyomi",
      name: "Byo-Yomi",
      desc: "Após o tempo principal, períodos fixos por jogada.",
      fields: [
        { key: "mainMin", label: "Tempo principal (min)", def: 5, min: 0, max: 180 },
        { key: "periodSec", label: "Período (s)", def: 30, min: 5, max: 300 },
        { key: "periods", label: "Nº de períodos", def: 5, min: 1, max: 20 }
      ],
      init: function (cfg) {
        this._periodMs = cfg.periodSec * 1000;
        var mk = function () {
          return {
            remainingMs: cfg.mainMin * 60000,
            moves: 0,
            inByo: false,
            periodsLeft: cfg.periods
          };
        };
        return [mk(), mk()];
      },
      // jogada concluída dentro do período: período volta ao cheio
      onMoveEnd: function (engine, p) {
        if (p.inByo) p.remainingMs = this._periodMs;
      },
      // tempo zerou
      onFlag: function (engine, i) {
        var p = engine.players[i];
        if (!p.inByo) {                 // acabou o tempo principal -> entra no byo
          p.inByo = true;
          p.remainingMs = this._periodMs;
          return true;
        }
        p.periodsLeft -= 1;             // período estourou
        if (p.periodsLeft > 0) {
          p.remainingMs = this._periodMs;
          return true;
        }
        return false;                   // sem períodos -> perde
      },
      status: function (engine, i) {
        var p = engine.players[i];
        return p.inByo ? "Byo-yomi: " + p.periodsLeft : "";
      }
    },

    canadian: {
      id: "canadian",
      name: "Canadian Overtime",
      desc: "Após o principal, um bloco de tempo para um conjunto de jogadas.",
      fields: [
        { key: "mainMin", label: "Tempo principal (min)", def: 5, min: 0, max: 180 },
        { key: "blockMin", label: "Bloco extra (min)", def: 10, min: 1, max: 120 },
        { key: "movesPerBlock", label: "Jogadas por bloco", def: 20, min: 1, max: 100 }
      ],
      init: function (cfg) {
        this._blockMs = cfg.blockMin * 60000;
        this._movesPerBlock = cfg.movesPerBlock;
        var self = this;
        var mk = function () {
          return {
            remainingMs: cfg.mainMin * 60000,
            moves: 0,
            inOT: false,
            movesLeft: self._movesPerBlock
          };
        };
        return [mk(), mk()];
      },
      onMoveEnd: function (engine, p) {
        if (!p.inOT) return;
        p.movesLeft -= 1;
        if (p.movesLeft <= 0) {         // completou o bloco: reinicia bloco
          p.remainingMs = this._blockMs;
          p.movesLeft = this._movesPerBlock;
        }
      },
      onFlag: function (engine, i) {
        var p = engine.players[i];
        if (!p.inOT) {                  // principal acabou -> entra no bloco extra
          p.inOT = true;
          p.remainingMs = this._blockMs;
          p.movesLeft = this._movesPerBlock;
          return true;
        }
        return false;                   // bloco estourou antes das jogadas -> perde
      },
      status: function (engine, i) {
        var p = engine.players[i];
        return p.inOT ? "Faltam " + p.movesLeft + " jog." : "";
      }
    },

    tournament: {
      id: "tournament",
      name: "Torneio",
      desc: "Controle de tempo em fases (torneios profissionais).",
      fields: [
        {
          key: "phases", type: "list", label: "Fases", addLabel: "+ Fase",
          min: 1, max: 6,
          def: [
            { moves: 40, min: 90, incSec: 0 },
            { moves: 0, min: 30, incSec: 0 }
          ],
          item: [
            { key: "moves", label: "Jogadas (0=resto)", def: 40, min: 0, max: 200 },
            { key: "min", label: "Minutos", def: 90, min: 1, max: 300 },
            { key: "incSec", label: "Incr. (s)", def: 0, min: 0, max: 120 }
          ]
        }
      ],
      init: function (cfg) {
        this._phases = cfg.phases;
        var base = cfg.phases[0].min * 60000;
        var mk = function () {
          return { remainingMs: base, moves: 0, phaseIdx: 0, phaseMoves: 0 };
        };
        return [mk(), mk()];
      },
      onMoveEnd: function (engine, p) {
        var ph = this._phases[p.phaseIdx];
        p.remainingMs += ph.incSec * 1000;      // incremento da fase atual
        p.phaseMoves += 1;
        var last = this._phases.length - 1;
        if (ph.moves > 0 && p.phaseMoves >= ph.moves && p.phaseIdx < last) {
          p.phaseIdx += 1;
          p.phaseMoves = 0;
          p.remainingMs += this._phases[p.phaseIdx].min * 60000;  // soma tempo da nova fase
        }
      },
      status: function (engine, i) {
        var p = engine.players[i];
        return "Fase " + (p.phaseIdx + 1) + "/" + this._phases.length;
      }
    },

    // Personalizado — espelha o app Android: tempo principal + tempo extra por
    // jogada (com opção de acumular = Fischer, ou não = atraso estilo Bronstein)
    // + overtime opcional (Byo-Yomi por períodos OU Canadian por bloco).
    custom: {
      id: "custom",
      name: "Personalizado",
      desc: "Tempo principal + tempo extra por jogada + overtime configurável.",
      fields: [
        { key: "mainMin", label: "Tempo principal (min)", def: 5, min: 0, max: 180 },
        { key: "extraSec", label: "Tempo extra por jogada (s)", def: 3, min: 0, max: 120 },
        { key: "accumulate", type: "bool", label: "Acumular tempo extra", def: true },
        {
          key: "overtimeMode", type: "select", label: "Overtime",
          def: "none",
          options: [
            { value: "none", label: "Nenhum" },
            { value: "byoyomi", label: "Byo-Yomi (períodos)" },
            { value: "canadian", label: "Canadian (bloco)" }
          ]
        },
        { key: "periodSec", label: "Tempo do período (s)", def: 30, min: 5, max: 300,
          showIf: { key: "overtimeMode", in: ["byoyomi"] } },
        { key: "periods", label: "Nº de períodos", def: 5, min: 1, max: 20,
          showIf: { key: "overtimeMode", in: ["byoyomi"] } },
        { key: "blockMin", label: "Bloco extra (min)", def: 10, min: 1, max: 120,
          showIf: { key: "overtimeMode", in: ["canadian"] } },
        { key: "blockMoves", label: "Jogadas por bloco", def: 20, min: 1, max: 100,
          showIf: { key: "overtimeMode", in: ["canadian"] } }
      ],
      init: function (cfg) {
        this._extraMs = cfg.extraSec * 1000;
        this._accumulate = cfg.accumulate;
        this._mode = cfg.overtimeMode;
        this._periodMs = cfg.periodSec * 1000;
        this._periods = cfg.periods;
        this._blockMs = cfg.blockMin * 60000;
        this._blockMoves = cfg.blockMoves;
        var mk = function () {
          return {
            remainingMs: cfg.mainMin * 60000,
            moves: 0,
            stage: "main",          // "main" | "byo" | "ot"
            periodsLeft: cfg.periods,
            movesLeft: cfg.blockMoves
          };
        };
        return [mk(), mk()];
      },
      onMoveEnd: function (engine, p) {
        if (p.stage === "main") {
          if (this._accumulate) {
            p.remainingMs += this._extraMs;                          // acumula (Fischer)
          } else {
            p.remainingMs += Math.min(engine.moveElapsed, this._extraMs); // atraso (Bronstein)
          }
        } else if (p.stage === "byo") {
          p.remainingMs = this._periodMs;                            // período volta ao cheio
        } else if (p.stage === "ot") {
          p.movesLeft -= 1;
          if (p.movesLeft <= 0) {                                    // completou bloco: reabastece
            p.remainingMs = this._blockMs;
            p.movesLeft = this._blockMoves;
          }
        }
      },
      onFlag: function (engine, i) {
        var p = engine.players[i];
        if (p.stage === "main") {
          if (this._mode === "byoyomi" && this._periods > 0) {
            p.stage = "byo";
            p.remainingMs = this._periodMs;
            return true;
          }
          if (this._mode === "canadian") {
            p.stage = "ot";
            p.remainingMs = this._blockMs;
            p.movesLeft = this._blockMoves;
            return true;
          }
          return false;                                             // sem overtime -> perde
        }
        if (p.stage === "byo") {
          p.periodsLeft -= 1;
          if (p.periodsLeft > 0) {
            p.remainingMs = this._periodMs;
            return true;
          }
          return false;
        }
        return false;                                               // bloco canadian estourou
      },
      status: function (engine, i) {
        var p = engine.players[i];
        if (p.stage === "byo") return "Byo-yomi: " + p.periodsLeft;
        if (p.stage === "ot") return "Faltam " + p.movesLeft + " jog.";
        return "";
      }
    }
  };

  // ordem de exibição dos cards
  LC.typeOrder = [
    "classic", "fischer", "bronstein", "hourglass",
    "byoyomi", "canadian", "tournament", "custom"
  ];

})(window.LoboClock = window.LoboClock || {});
