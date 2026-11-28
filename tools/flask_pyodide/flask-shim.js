/*
 * Lobogames: roda no navegador o app Flask deste projeto.
 *
 * A página institucional só serve arquivos (e PHP), não um servidor Python.
 * Este script fica na frente do fetch: requisições do app para rotas fora da
 * pasta do projeto (as rotas do Flask, como /api/...) são respondidas aqui:
 *   1. pelas respostas pré-renderizadas em lobohub/rotas/, quando existem
 *      (abrem na hora);
 *   2. senão, pelo próprio app Flask rodando no Pyodide (Python em
 *      WebAssembly), carregado só na primeira vez que for preciso.
 * Links <a href="/rota"> para essas rotas (downloads) também passam por aqui.
 *
 * Gerado por tools/construir.py; não edite a cópia em dist/.
 */
(function () {
  'use strict';

  var HERE = new URL('./', document.currentScript.src); // .../projeto/lobohub/
  var BASE = new URL('../', HERE);                       // .../projeto/
  var originalFetch = window.fetch.bind(window);
  var configPromise = null;
  var pythonPromise = null;

  function baixar(url) {
    return originalFetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status + ' em ' + url);
      return r;
    });
  }

  function config() {
    if (!configPromise) {
      configPromise = baixar(new URL('config.json', HERE)).then(function (r) { return r.json(); });
    }
    return configPromise;
  }

  // Rota do Flask para esta URL, ou null se ela não for do app.
  function rotaDe(url) {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null; // blob:, data:...
    if (url.origin !== location.origin) return null;
    if (url.pathname.indexOf(BASE.pathname) === 0) return null; // arquivo do projeto
    return url.pathname + url.search;
  }

  function aviso(ligado) {
    var id = 'lobohub-aviso';
    var el = document.getElementById(id);
    if (!ligado) { if (el) el.remove(); return; }
    if (el || !document.body) return;
    el = document.createElement('div');
    el.id = id;
    el.setAttribute('role', 'status');
    el.textContent = 'Carregando o Python no navegador…';
    el.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);' +
      'z-index:2147483647;padding:10px 16px;border-radius:999px;font:14px/1.3 system-ui,sans-serif;' +
      'background:#1f1530;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.3)';
    document.body.appendChild(el);
  }

  function carregarScript(src) {
    return new Promise(function (ok, falha) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = function () { falha(new Error('não foi possível baixar ' + src)); };
      document.head.appendChild(s);
    });
  }

  async function iniciarPython(cfg) {
    aviso(true);
    try {
      if (typeof loadPyodide !== 'function') await carregarScript(cfg.pyodide + 'pyodide.js');
      var py = await loadPyodide({ indexURL: cfg.pyodide });
      if (cfg.pacotes.length) await py.loadPackage(cfg.pacotes);
      var site = py.runPython("import sysconfig; sysconfig.get_paths()['purelib']");
      for (var i = 0; i < cfg.wheels.length; i++) {
        var whl = await (await baixar(new URL('wheels/' + cfg.wheels[i], HERE))).arrayBuffer();
        py.unpackArchive(whl, 'zip', { extractDir: site });
      }
      var app = await (await baixar(new URL('app.zip', HERE))).arrayBuffer();
      py.unpackArchive(app, 'zip', { extractDir: '/lobohub/app' });
      var runtime = await (await baixar(new URL('runtime.py', HERE))).text();
      py.FS.writeFile('/lobohub/lobohub_runtime.py', runtime);
      py.runPython("import sys; sys.path.insert(0, '/lobohub')");
      var rt = py.pyimport('lobohub_runtime');
      rt.iniciar(cfg.app, '/lobohub/app');
      return function (metodo, rota, cabecalhos, corpo) {
        var res = rt.requisicao(metodo, rota, py.toPy(cabecalhos), corpo);
        try { return res.toJs(); } finally { res.destroy(); }
      };
    } finally {
      aviso(false);
    }
  }

  function python(cfg) {
    if (!pythonPromise) {
      pythonPromise = iniciarPython(cfg).catch(function (e) {
        pythonPromise = null; // deixa tentar de novo na próxima requisição
        throw e;
      });
    }
    return pythonPromise;
  }

  function semCorpo(status) { return status === 204 || status === 205 || status === 304; }

  async function atender(req, rota) {
    var cfg = await config();
    var pre = cfg.rotas[req.method + ' ' + rota];
    if (pre) {
      try {
        var r = await baixar(new URL(pre.arquivo, HERE));
        return new Response(await r.arrayBuffer(), { status: pre.status, headers: pre.cabecalhos });
      } catch (e) { /* cai para o Python */ }
    }
    try {
      var chamar = await python(cfg);
      var corpo = (req.method === 'GET' || req.method === 'HEAD')
        ? null : new Uint8Array(await req.arrayBuffer());
      var cabecalhos = [];
      req.headers.forEach(function (v, k) { cabecalhos.push([k, v]); });
      var res = chamar(req.method, rota, cabecalhos, corpo);
      return new Response(semCorpo(res[0]) ? null : res[2], { status: res[0], headers: res[1] });
    } catch (e) {
      console.error('[lobohub]', e);
      return new Response(
        JSON.stringify({ error: 'Não foi possível rodar o Python no navegador (' + e.message + ').' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  window.fetch = function (input, init) {
    var req;
    try { req = new Request(input, init); } catch (e) { return originalFetch(input, init); }
    var rota = rotaDe(new URL(req.url));
    if (rota === null) return originalFetch(input, init);
    return atender(req, rota);
  };

  function nomeDoArquivo(disposicao) {
    var m = /filename\*=UTF-8''([^;]+)/i.exec(disposicao || '');
    if (m) return decodeURIComponent(m[1]);
    m = /filename="?([^";]+)"?/i.exec(disposicao || '');
    return m ? m[1] : null;
  }

  // Links para rotas do app (ex.: "Baixar exemplo"). Fase de bolha: se o
  // próprio app já tratou o clique (preventDefault), não interfere.
  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || (a.target && a.target !== '_self')) return;
    var url = new URL(a.href);
    var rota = rotaDe(url);
    if (rota === null) return;
    ev.preventDefault();
    if (url.pathname === '/') { location.href = BASE.href; return; }
    atender(new Request(url), rota).then(async function (resp) {
      if (!resp.ok) { alert('Não foi possível abrir ' + rota + ' (' + resp.status + ').'); return; }
      var disposicao = resp.headers.get('Content-Disposition');
      var blobUrl = URL.createObjectURL(await resp.blob());
      if (a.hasAttribute('download') || /attachment/i.test(disposicao || '')) {
        var tmp = document.createElement('a');
        tmp.href = blobUrl;
        tmp.download = nomeDoArquivo(disposicao) || a.getAttribute('download') || rota.split('/').pop();
        document.body.appendChild(tmp);
        tmp.click();
        tmp.remove();
      } else {
        location.href = blobUrl;
      }
      setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 60000);
    });
  });
})();
