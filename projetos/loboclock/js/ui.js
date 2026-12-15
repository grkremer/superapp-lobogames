/* LoboClock — camada de UI.
 * Monta os cards de seleção (a partir do registro) e renderiza o relógio rodando.
 */
(function (LC) {
  "use strict";

  var UI = {};
  LC.ui = UI;

  var engine = null;          // ClockEngine ativo
  var els = {};               // refs de elementos do relógio

  // layout lado a lado: padrão em computador (mouse), alternável pelo botão ⇆
  var sideBySide = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);

  function applyLayout() {
    var scr = document.getElementById("screen-running");
    scr.classList.toggle("is-side", sideBySide);
    document.getElementById("btn-layout").textContent = sideBySide ? "⇅" : "⇆";
  }

  // Espaço passa a vez (computador)
  function isSpace(e) { return e.key === " " || e.keyCode === 32; }
  document.addEventListener("keydown", function (e) {
    if (!isSpace(e)) return;
    var scr = document.getElementById("screen-running");
    if (!engine || !scr.classList.contains("is-active")) return;
    e.preventDefault();   // evita scroll / clique no botão focado
    if (e.repeat) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    tap(engine.active);
  });
  document.addEventListener("keyup", function (e) {
    if (isSpace(e) && engine) e.preventDefault();
  });

  // -------- FORMULÁRIO DE CONFIG --------
  // Suporta campos numéricos e listas (type:"list") com sub-campos repetíveis.
  // Retorna readConfig(): objeto com os valores atuais.

  function clampNum(f, v) {
    if (isNaN(v)) v = f.def;
    if (f.min != null && v < f.min) v = f.min;
    if (f.max != null && v > f.max) v = f.max;
    return v;
  }

  // cria um <label class="field"> com input numérico; retorna reader()
  function numberField(f, parent, initVal) {
    var row = document.createElement("label");
    row.className = "field";
    row.textContent = f.label;
    var inp = document.createElement("input");
    inp.type = "number";
    inp.value = initVal != null ? initVal : f.def;
    if (f.min != null) inp.min = f.min;
    if (f.max != null) inp.max = f.max;
    inp.inputMode = "numeric";
    row.appendChild(inp);
    parent.appendChild(row);
    return function () { return clampNum(f, parseFloat(inp.value)); };
  }

  // campo booleano (checkbox); retorna reader() -> bool
  function boolField(f, parent, initVal) {
    var row = document.createElement("label");
    row.className = "field field--check";
    var inp = document.createElement("input");
    inp.type = "checkbox";
    inp.checked = initVal != null ? !!initVal : !!f.def;
    var span = document.createElement("span");
    span.textContent = f.label;
    row.appendChild(inp);
    row.appendChild(span);
    parent.appendChild(row);
    return function () { return inp.checked; };
  }

  // campo de seleção (dropdown); retorna reader() -> valor string
  function selectField(f, parent, initVal) {
    var row = document.createElement("label");
    row.className = "field";
    row.textContent = f.label;
    var sel = document.createElement("select");
    f.options.forEach(function (o) {
      var opt = document.createElement("option");
      opt.value = o.value;
      opt.textContent = o.label;
      sel.appendChild(opt);
    });
    sel.value = initVal != null ? initVal : f.def;
    row.appendChild(sel);
    parent.appendChild(row);
    return function () { return sel.value; };
  }

  // campo lista: linhas repetíveis de sub-campos; retorna reader() -> array
  function listField(f, parent) {
    var wrap = document.createElement("div");
    wrap.className = "listfield";
    var title = document.createElement("div");
    title.className = "listfield-title";
    title.textContent = f.label;
    wrap.appendChild(title);

    var rowsBox = document.createElement("div");
    wrap.appendChild(rowsBox);

    var rowReaders = [];

    function addRow(values) {
      var rowEl = document.createElement("div");
      rowEl.className = "listrow";
      var subReaders = {};
      f.item.forEach(function (sf) {
        var iv = values && values[sf.key] != null ? values[sf.key] : sf.def;
        subReaders[sf.key] = numberField(sf, rowEl, iv);
      });
      var del = document.createElement("button");
      del.type = "button";
      del.className = "listrow-del";
      del.textContent = "✕";
      del.setAttribute("aria-label", "Remover");
      rowEl.appendChild(del);

      var reader = function () {
        var o = {};
        f.item.forEach(function (sf) { o[sf.key] = subReaders[sf.key](); });
        return o;
      };
      reader._el = rowEl;
      rowReaders.push(reader);

      del.addEventListener("click", function () {
        var min = f.min != null ? f.min : 1;
        if (rowReaders.length <= min) return;   // mantém o mínimo
        rowsBox.removeChild(rowEl);
        var idx = rowReaders.indexOf(reader);
        if (idx >= 0) rowReaders.splice(idx, 1);
      });

      rowsBox.appendChild(rowEl);
    }

    // linhas iniciais
    (f.def || [{}]).forEach(function (v) { addRow(v); });

    var add = document.createElement("button");
    add.type = "button";
    add.className = "btn-add";
    add.textContent = f.addLabel || "+ Adicionar";
    add.addEventListener("click", function () {
      if (f.max != null && rowReaders.length >= f.max) return;
      addRow(null);
    });
    wrap.appendChild(add);
    parent.appendChild(wrap);

    return function () {
      return rowReaders.map(function (r) { return r(); });
    };
  }

  function makeField(f, parent) {
    if (f.type === "list") return listField(f, parent);
    if (f.type === "bool") return boolField(f, parent);
    if (f.type === "select") return selectField(f, parent);
    return numberField(f, parent);
  }

  function buildForm(fields, parent) {
    var readers = {};
    var conditional = [];   // campos com showIf, p/ visibilidade dinâmica

    fields.forEach(function (f) {
      var wrap = document.createElement("div");
      wrap.className = "field-wrap";
      parent.appendChild(wrap);
      readers[f.key] = makeField(f, wrap);
      if (f.showIf) conditional.push({ wrap: wrap, cond: f.showIf });
    });

    function applyVis() {
      conditional.forEach(function (c) {
        var val = readers[c.cond.key] ? readers[c.cond.key]() : null;
        var vis = c.cond.in.indexOf(val) >= 0;
        c.wrap.style.display = vis ? "" : "none";
      });
    }
    if (conditional.length) {
      parent.addEventListener("change", applyVis);
      applyVis();
    }

    return function () {
      var cfg = {};
      for (var k in readers) if (readers.hasOwnProperty(k)) cfg[k] = readers[k]();
      return cfg;
    };
  }

  // -------- SELEÇÃO: monta cards a partir de LC.types --------
  UI.buildCards = function (onStart) {
    var container = document.getElementById("type-cards");
    container.innerHTML = "";

    LC.typeOrder.forEach(function (typeId) {
      var type = LC.types[typeId];
      var card = document.createElement("div");
      card.className = "card";

      var head = document.createElement("button");
      head.className = "card-head";
      head.type = "button";
      head.innerHTML =
        '<span class="card-name">' + type.name + "</span>" +
        '<span class="card-desc">' + type.desc + "</span>";

      var body = document.createElement("div");
      body.className = "card-body";

      // monta o formulário de config e obtém a função que lê os valores
      var readConfig = buildForm(type.fields, body);

      var start = document.createElement("button");
      start.className = "btn btn--green btn--start";
      start.type = "button";
      start.textContent = "Começar";
      start.addEventListener("click", function () {
        onStart(type, readConfig());
      });
      body.appendChild(start);

      head.addEventListener("click", function () {
        var open = card.classList.contains("is-open");
        // fecha todos, abre só este (comportamento accordion como no Android)
        var all = container.querySelectorAll(".card");
        for (var i = 0; i < all.length; i++) all[i].classList.remove("is-open");
        if (!open) card.classList.add("is-open");
      });

      card.appendChild(head);
      card.appendChild(body);
      container.appendChild(card);
    });
  };

  // -------- RELÓGIO: cria engine e liga a UI --------
  UI.startGame = function (type, cfg) {
    els.panels = [document.getElementById("panel-p0"), document.getElementById("panel-p1")];
    els.time = [
      els.panels[0].querySelector("[data-time]"),
      els.panels[1].querySelector("[data-time]")
    ];
    els.moves = [
      els.panels[0].querySelector("[data-moves]"),
      els.panels[1].querySelector("[data-moves]")
    ];
    els.hint = [
      els.panels[0].querySelector(".player-hint"),
      els.panels[1].querySelector(".player-hint")
    ];
    els.status = [
      els.panels[0].querySelector("[data-status]"),
      els.panels[1].querySelector("[data-status]")
    ];
    els.playpause = document.getElementById("btn-playpause");

    engine = new LC.ClockEngine(type, cfg, render);

    // taps nos painéis (com feedback tátil quando há suporte)
    els.panels[0].onclick = function () { tap(0); };
    els.panels[1].onclick = function () { tap(1); };

    // barra de controle
    document.getElementById("btn-reset").onclick = function () { engine.reset(); };
    els.playpause.onclick = function () { engine.toggle(); };
    document.getElementById("btn-edit").onclick = editTime;
    document.getElementById("btn-layout").onclick = function () {
      sideBySide = !sideBySide;
      applyLayout();
    };
    applyLayout();
    document.getElementById("btn-exit").onclick = function () {
      engine.pause();
      if (UI.onExit) UI.onExit();
    };

    render();
  };

  function vibrate(ms) {
    if (window.navigator && typeof window.navigator.vibrate === "function") {
      try { window.navigator.vibrate(ms); } catch (e) { /* ignora */ }
    }
  }

  // toque no painel; vibra curto ao efetivar troca de turno / início
  function tap(who) {
    var before = engine.startedOnce + "/" + engine.active;
    engine.tapPlayer(who);
    if (engine.loser < 0 && before !== engine.startedOnce + "/" + engine.active) vibrate(35);
  }

  function editTime() {
    if (!engine) return;
    engine.pause();
    var who = engine.active;
    var cur = Math.round(engine.players[who].remainingMs / 1000);
    var ans = window.prompt("Tempo do Jogador " + (who + 1) + " em segundos:", cur);
    if (ans !== null) {
      var v = parseInt(ans, 10);
      if (!isNaN(v)) engine.setTime(who, v * 1000);
    }
  }

  var lastLoser = -1;
  function render() {
    if (!engine) return;
    if (engine.loser >= 0 && lastLoser < 0) vibrate(250);  // esgotou o tempo
    lastLoser = engine.loser;
    for (var i = 0; i < 2; i++) {
      var p = engine.players[i];
      els.time[i].textContent = LC.fmt(p.remainingMs);
      els.moves[i].textContent = p.moves;

      var over = engine.loser >= 0;
      if (over) {
        els.status[i].textContent = engine.loser === i ? "Tempo esgotado" : "Venceu! 🏆";
      } else {
        els.status[i].textContent = engine.statusText(i);
      }

      var panel = els.panels[i];
      var isActive = engine.startedOnce && !over && i === engine.active;
      panel.classList.toggle("is-active", isActive);
      panel.classList.toggle("is-loser", engine.loser === i);
      panel.classList.toggle("is-winner", over && engine.loser !== i);

      // dica visível só antes de começar
      els.hint[i].style.visibility = engine.startedOnce ? "hidden" : "visible";
    }
    els.playpause.textContent = engine.running ? "⏸" : "▶";
  }

})(window.LoboClock = window.LoboClock || {});
