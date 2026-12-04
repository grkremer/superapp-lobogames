<?php
declare(strict_types=1);

/*
 * Hub LoBoGames: lista os projetos de projetos.json, do semestre mais recente
 * para o mais antigo. Cada projeto fica em projetos/<slug>/ e é aberto em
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

$porSemestre = [];
foreach ($projetos as $p) {
    if (!is_dir(__DIR__ . '/projetos/' . basename((string) $p['slug']))) {
        continue; // ainda não publicado
    }
    $porSemestre[(string) ($p['semestre'] ?? '—')][] = $p;
}
krsort($porSemestre, SORT_NATURAL);
$total = array_sum(array_map('count', $porSemestre));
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

  main { padding-bottom: 48px; }
  h2.semestre {
    display: flex; align-items: center; gap: 12px;
    margin: 32px 0 16px;
    font-size: .95rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
    color: var(--muted);
  }
  h2.semestre::after { content: ""; flex: 1; height: 1px; background: var(--line); }

  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; }
  .card {
    position: relative;
    display: flex; flex-direction: column;
    padding: 20px 20px 16px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-top: 4px solid var(--purple);
    border-radius: 14px;
    box-shadow: var(--shadow);
    transition: transform .15s ease, box-shadow .15s ease;
  }
  .card:nth-child(3n+2) { border-top-color: var(--orange); }
  .card:nth-child(3n+3) { border-top-color: var(--cyan); }
  .card:hover { transform: translateY(-2px); }
  .card .topo { display: flex; align-items: center; gap: 14px; margin: 0 0 12px; }
  .card .logo { width: 56px; height: 56px; flex: none; border-radius: 12px; box-shadow: 0 1px 3px rgba(0, 0, 0, .2); }
  .card h3 { margin: 0 0 2px; font-size: 1.15rem; line-height: 1.3; }
  .card h3 a { color: var(--ink); text-decoration: none; }
  .card h3 a::after { content: ""; position: absolute; inset: 0; border-radius: 14px; }
  .card .autores { margin: 0; font-size: .9rem; color: var(--muted); }
  .card .desc { margin: 0 0 14px; font-size: .95rem; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 14px; padding: 0; list-style: none; }
  .tags li {
    padding: 2px 10px; border-radius: 999px;
    background: var(--purple-soft); color: var(--purple);
    font-size: .78rem; font-weight: 600;
  }
  .card .rodape {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    margin-top: auto; padding-top: 12px; border-top: 1px solid var(--line);
    font-size: .88rem;
  }
  .card .abrir { font-weight: 700; color: var(--purple); }
  .card .codigo { position: relative; z-index: 1; color: var(--muted); }

  .vazio, .erro { padding: 24px; border: 1px dashed var(--line); border-radius: 14px; color: var(--muted); }

  footer { border-top: 1px solid var(--line); padding: 24px 0 40px; font-size: .9rem; color: var(--muted); }
  footer p { margin: 4px 0; }

  @media (max-width: 560px) {
    header.hero { padding-top: 28px; }
    .hero .wrap { flex-direction: column; align-items: flex-start; gap: 12px; }
    .hero img { width: 104px; }
    .grid { grid-template-columns: 1fr; }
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

<?php foreach ($porSemestre as $semestre => $lista): ?>
  <section aria-labelledby="sem-<?= e(preg_replace('/\W+/', '-', (string) $semestre)) ?>">
    <h2 class="semestre" id="sem-<?= e(preg_replace('/\W+/', '-', (string) $semestre)) ?>">Semestre <?= e((string) $semestre) ?></h2>
    <div class="grid">
    <?php foreach ($lista as $p): ?>
      <article class="card">
        <div class="topo">
          <?php $logo = (string) ($p['logo'] ?? ''); ?>
          <?php if ($logo !== '' && is_file(__DIR__ . '/' . $logo)): ?>
            <img class="logo" src="<?= e($logo) ?>" alt="" width="56" height="56">
          <?php endif; ?>
          <div>
            <h3><a href="<?= e(rawurlencode(basename((string) $p['slug']))) ?>/"><?= e((string) $p['titulo']) ?></a></h3>
            <?php if (!empty($p['autores'])): ?>
              <p class="autores">por <?= e(implode(', ', (array) $p['autores'])) ?></p>
            <?php endif; ?>
          </div>
        </div>
        <?php if (!empty($p['descricao'])): ?>
          <p class="desc"><?= e((string) $p['descricao']) ?></p>
        <?php endif; ?>
        <?php if (!empty($p['tags'])): ?>
          <ul class="tags">
            <?php foreach ((array) $p['tags'] as $t): ?><li><?= e((string) $t) ?></li><?php endforeach; ?>
          </ul>
        <?php endif; ?>
        <div class="rodape">
          <span class="abrir" aria-hidden="true">Abrir →</span>
          <?php if (!empty($p['repositorio']) && empty($p['repositorio_privado'])): ?>
            <a class="codigo" href="<?= e((string) $p['repositorio']) ?>" rel="noopener">Código-fonte</a>
          <?php endif; ?>
        </div>
      </article>
    <?php endforeach; ?>
    </div>
  </section>
<?php endforeach; ?>
</main>

<footer>
  <div class="wrap">
    <p><strong><a href="../">LoBoGames</a></strong> · projeto de extensão do Instituto de Informática da UFRGS, coordenado pelo Prof. Renato Perez Ribas.</p>
    <p>Cada jogo é de autoria dos estudantes indicados no cartão. Hub desenvolvido por Gustavo Kremer, doutorando no INF/UFRGS.</p>
  </div>
</footer>
</body>
</html>
