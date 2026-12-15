<?php
declare(strict_types=1);

/*
 * Hub LoBoGames: lista os projetos de projetos.json numa grade só, do semestre
 * mais recente para o mais antigo (o semestre aparece em cada cartão e num
 * filtro no topo). Cada projeto fica em projetos/<slug>/ e é aberto em
 * <slug>/, um link simbólico criado por tools/publicar.py.
 * Para incluir um projeto, veja o README.md do repositório superapp-lobogames.
 */

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}

$projetos = [];
$erro = null;
try {
    $catalogo = json_decode(
        (string) file_get_contents(__DIR__ . '/projetos.json'),
        true,
        512,
        JSON_THROW_ON_ERROR
    );
    $projetos = $catalogo['projetos'] ?? [];
} catch (Throwable $t) {
    $erro = 'Não foi possível ler a lista de projetos.';
}

$lista = [];
foreach ($projetos as $i => $p) {
    if (!is_dir(__DIR__ . '/projetos/' . basename((string) $p['slug']))) {
        continue; // ainda não publicado
    }
    $p['_ordem'] = $i;
    $lista[] = $p;
}
// semestre mais recente primeiro; no mesmo semestre, o incluído por último primeiro
usort($lista, fn($a, $b) => strnatcmp((string) ($b['semestre'] ?? ''), (string) ($a['semestre'] ?? ''))
    ?: $b['_ordem'] <=> $a['_ordem']);
$semestres = array_values(array_unique(array_map(fn($p) => (string) ($p['semestre'] ?? '—'), $lista)));
$total = count($lista);
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SuperApp LoBoGames</title>
<meta name="description" content="Jogos e apps digitais criados por estudantes de graduação da UFRGS no projeto de extensão LoBoGames.">
<link rel="icon" type="image/png" href="assets/favicon.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="assets/icones/hub-180.png">
<meta name="theme-color" content="#fbf8f3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#141018" media="(prefers-color-scheme: dark)">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="SuperApp">
<script>document.documentElement.classList.add('js');</script>
<style>
  :root {
    --bg: #fbf8f3;
    --surface: #ffffff;
    --ink: #1d1724;
    --muted: #5e5668;
    --line: #e7e0d6;
    --purple: #7d1a98;
    --purple-soft: #f3e6f7;
    --orange: #e8701a;
    --cyan: #138a9c;
    --shadow: 0 1px 2px rgba(29, 23, 36, .06), 0 8px 24px rgba(29, 23, 36, .06);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #141018;
      --surface: #1e1924;
      --ink: #f2edf5;
      --muted: #b2a8bb;
      --line: #342c3c;
      --purple: #d18ae6;
      --purple-soft: #2f2238;
      --orange: #f6a25e;
      --cyan: #5fd3e3;
      --shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 8px 24px rgba(0, 0, 0, .25);
    }
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 16px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  a { color: var(--purple); }
  a:focus-visible, .card:focus-within { outline: 3px solid var(--cyan); outline-offset: 2px; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 16px; }

  header.hero { padding: 40px 0 28px; }
  .hero .wrap { display: flex; align-items: center; gap: 28px; }
  .hero img { width: 148px; height: auto; flex: none; }
  .hero h1 {
    margin: 0;
    font-size: clamp(1.9rem, 6vw, 3.4rem);
    line-height: 1.05;
    letter-spacing: -.02em;
  }
  .hero h1 span { color: var(--orange); }
  .hero p { margin: 10px 0 0; max-width: 46ch; color: var(--muted); font-size: 1.08rem; }

  main.wrap { padding-bottom: 72px; }
  .barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 8px 0 18px; }
  .barra p { margin: 0; color: var(--muted); font-size: .95rem; }
  .filtro { display: flex; flex-wrap: wrap; gap: 6px; }
  .filtro button {
    font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer;
    padding: 4px 12px; border-radius: 999px;
    border: 1px solid var(--line); background: var(--surface); color: var(--ink);
  }
  .filtro button:hover { border-color: var(--purple); }
  .filtro button[aria-pressed="true"] { background: var(--purple); border-color: var(--purple); color: var(--surface); }

  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; }
  .card {
    position: relative;
    display: flex; flex-direction: column;
    padding: 18px 18px 14px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 16px;
    box-shadow: var(--shadow);
    transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease;
  }
  .card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--purple) 45%, var(--line)); }
  .card[hidden] { display: none; }
  .card .topo { display: flex; align-items: center; gap: 14px; margin: 0 0 10px; }
  .card .logo { width: 64px; height: 64px; flex: none; border-radius: 14px; box-shadow: 0 1px 3px rgba(0, 0, 0, .2); }
  .card h3 { margin: 0 0 3px; font-size: 1.12rem; line-height: 1.25; }
  .card h3 a { color: var(--ink); text-decoration: none; }
  .card h3 a::after { content: ""; position: absolute; inset: 0; border-radius: 16px; }
  .card .autores { margin: 0; font-size: .88rem; color: var(--muted); line-height: 1.4; }
  .semestre {
    display: inline-block; margin-left: 4px; padding: 0 8px; border-radius: 999px;
    background: var(--purple-soft); color: var(--purple); font-size: .78rem; font-weight: 700; white-space: nowrap;
  }
  .card .desc { margin: 0; font-size: .94rem; color: var(--ink); }
  .js .card .desc:not(.aberta) {
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
  }
  .mais {
    position: relative; z-index: 1; align-self: flex-start;
    margin: 4px 0 0; padding: 2px 0; border: 0; background: none; cursor: pointer;
    font: inherit; font-size: .88rem; font-weight: 600; color: var(--purple);
  }
  .mais[hidden] { display: none; }
  .card .rodape {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    margin-top: auto; padding-top: 12px;
    font-size: .88rem;
  }
  .card .corpo { flex: 1; margin-bottom: 12px; }
  .card .abrir {
    font-weight: 700; color: var(--surface); background: var(--purple);
    padding: 5px 14px; border-radius: 999px;
  }
  .card .codigo { position: relative; z-index: 1; color: var(--muted); }

  .vazio, .erro { padding: 24px; border: 1px dashed var(--line); border-radius: 14px; color: var(--muted); }

  footer { border-top: 1px solid var(--line); padding: 24px 0 40px; font-size: .9rem; color: var(--muted); }
  footer p { margin: 4px 0; }

  @media (max-width: 560px) {
    header.hero { padding-top: 28px; }
    .hero .wrap { flex-direction: column; align-items: flex-start; gap: 12px; }
    .hero img { width: 104px; }
    .grid { grid-template-columns: 1fr; }
    .card .logo { width: 56px; height: 56px; }
  }
  @media (prefers-reduced-motion: reduce) { .card { transition: none; } .card:hover { transform: none; } }
</style>
</head>
<body>
<header class="hero">
  <div class="wrap">
    <picture>
      <source srcset="assets/lobo.webp" type="image/webp">
      <img src="assets/lobo.png" alt="Mascote do LoBoGames, um lobo de cartola roxa correndo" width="422" height="480">
    </picture>
    <div>
      <h1>SuperApp LoBo<span>Games</span></h1>
      <p>Jogos e apps digitais criados por estudantes de graduação da UFRGS no projeto de extensão <a href="../">LoBoGames</a>.</p>
    </div>
  </div>
</header>

<main class="wrap">
<?php if ($erro !== null): ?>
  <p class="erro"><?= e($erro) ?></p>
<?php elseif ($total === 0): ?>
  <p class="vazio">Nenhum projeto publicado ainda.</p>
<?php endif; ?>

<?php if ($total > 0): ?>
  <div class="barra">
    <p><?= $total ?> <?= $total === 1 ? 'app' : 'apps' ?></p>
    <?php if (count($semestres) > 1): ?>
      <div class="filtro" role="group" aria-label="Filtrar por semestre" hidden>
        <button type="button" data-semestre="" aria-pressed="true">Todos</button>
        <?php foreach ($semestres as $s): ?><button type="button" data-semestre="<?= e($s) ?>" aria-pressed="false"><?= e($s) ?></button><?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>
  <div class="grid">
  <?php foreach ($lista as $p): ?>
    <article class="card" data-semestre="<?= e((string) ($p['semestre'] ?? '—')) ?>">
      <div class="topo">
        <?php $logo = (string) ($p['logo'] ?? ''); ?>
        <?php if ($logo !== '' && is_file(__DIR__ . '/' . $logo)): ?>
          <img class="logo" src="<?= e($logo) ?>" alt="" width="64" height="64">
        <?php endif; ?>
        <div>
          <h3><a href="<?= e(rawurlencode(basename((string) $p['slug']))) ?>/"><?= e((string) $p['titulo']) ?></a></h3>
          <p class="autores"><?php if (!empty($p['autores'])): ?><?= e(implode(', ', (array) $p['autores'])) ?><?php endif; ?>
            <?php if (!empty($p['semestre'])): ?><span class="semestre" title="Semestre"><?= e((string) $p['semestre']) ?></span><?php endif; ?></p>
        </div>
      </div>
      <div class="corpo">
        <?php if (!empty($p['descricao'])): ?>
          <p class="desc"><?= e((string) $p['descricao']) ?></p>
          <button class="mais" type="button" aria-expanded="false" hidden>Leia mais</button>
        <?php endif; ?>
      </div>
      <div class="rodape">
        <span class="abrir" aria-hidden="true">Abrir</span>
        <?php if (!empty($p['repositorio']) && empty($p['repositorio_privado'])): ?>
          <a class="codigo" href="<?= e((string) $p['repositorio']) ?>" rel="noopener">Código-fonte</a>
        <?php endif; ?>
      </div>
    </article>
  <?php endforeach; ?>
  </div>
<?php endif; ?>
</main>

<footer>
  <div class="wrap">
    <p><strong><a href="../">LoBoGames</a></strong> · projeto de extensão do Instituto de Informática da UFRGS, coordenado pelo Prof. Renato Perez Ribas.</p>
    <p>Cada jogo é de autoria dos estudantes indicados no cartão. Hub desenvolvido por Gustavo Kremer, doutorando no INF/UFRGS.</p>
  </div>
</footer>
<script>
// "Leia mais" só onde o texto passa de três linhas; filtro por semestre.
// Sem JavaScript, as descrições aparecem inteiras e o filtro fica escondido.
(function () {
  function ajustar() {
    document.querySelectorAll('.card .desc').forEach(function (d) {
      var b = d.nextElementSibling;
      if (!d.classList.contains('aberta')) b.hidden = d.scrollHeight <= d.clientHeight + 1;
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.mais');
    if (b) {
      var d = b.previousElementSibling, aberta = d.classList.toggle('aberta');
      b.textContent = aberta ? 'Mostrar menos' : 'Leia mais';
      b.setAttribute('aria-expanded', String(aberta));
      return;
    }
    var f = e.target.closest('.filtro button');
    if (f) {
      var s = f.dataset.semestre;
      document.querySelectorAll('.filtro button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === f)); });
      document.querySelectorAll('.card').forEach(function (c) { c.hidden = s !== '' && c.dataset.semestre !== s; });
      ajustar();
    }
  });
  var filtro = document.querySelector('.filtro');
  if (filtro) filtro.hidden = false;
  ajustar();
  window.addEventListener('resize', ajustar);
})();
</script>
</body>
</html>
