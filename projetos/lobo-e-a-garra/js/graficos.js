// Qualidade gráfica: escolhe o nível (computador ou celular), configura o
// renderizador e gera o "ambiente" do laboratório, a imagem em volta da cena
// que os materiais refletem (chão semibrilhante, metal, peças envernizadas).
//
// Nada de pós-processamento de tela cheia: o visual vem de tone mapping,
// reflexos de "cube map" (como nos jogos de PS3), uma luz com sombra de
// verdade, halos somados por cima das luzes e texturas geradas em canvas.
// Padrão: nível "baixa" (sem sombra de verdade, reflexos, halos nem
// antisserrilhado, mas na resolução nativa da tela), para rodar em máquinas
// fracas. Os efeitos mais caros ficam no menu de gráficos (tecla G).
import * as THREE from "../vendor/three.module.min.js";

/**
 * Níveis de qualidade.
 *  sombras: mapa de sombras da luz principal (sem ele, só as sombras redondas)
 *  mapa:    resolução do mapa de sombras
 *  meia:    meia largura da área com sombra, em metros (segue o jogador)
 *  reflexos: reflexo do ambiente (cube map) no piso, no metal e nas peças
 *  manchas: mapa de brilho do piso e do tabuleiro (partes mais lisas e mais foscas)
 *  aniso:   filtragem anisotrópica das texturas (piso visto de lado mais nítido)
 *  pixel:   limite do devicePixelRatio (2 = resolução nativa, até telas retina)
 *  halos:   brilho difuso em volta das faixas de luz e dos frisos
 *  forcaReflexo: multiplica a força de todos os reflexos (1 = como foi ajustado)
 */
export const NIVEIS = {
  alta: { antialias: true, sombras: true, mapa: 1024, meia: 9.5, reflexos: true, manchas: true, aniso: 4, pixel: 1, halos: true, forcaReflexo: 0.6 },
  media: { antialias: false, sombras: true, mapa: 512, meia: 6, reflexos: true, manchas: false, aniso: 1, pixel: 1, halos: true, forcaReflexo: 0.6 },
  baixa: { antialias: false, sombras: false, mapa: 0, meia: 0, reflexos: false, manchas: false, aniso: 1, pixel: 2, halos: false, forcaReflexo: 0.6 },
};
export const PADRAO = "baixa";
// ajustes feitos no menu de gráficos (tecla G); "v2" ignora os salvos antes do padrão novo
const GUARDADO = "lobo-garra:graficos-v2";

// Sombra PCF mais barata: o three.js r170 lê o mapa de sombras 17 vezes por
// pixel no modo PCF. Aqui são 4 leituras com interpolação bilinear (o que as
// placas fazem sozinhas com sampler2DShadow): a mesma borda suave de um texel
// por um quarto do custo. Troca só a sombra das luzes direcionais/spot.
{
  const fonte = THREE.ShaderChunk.shadowmap_pars_fragment;
  const ini = fonte.indexOf("#if defined( SHADOWMAP_TYPE_PCF )");
  const fim = fonte.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )", ini);
  if (ini >= 0 && fim > ini) {
    THREE.ShaderChunk.shadowmap_pars_fragment = fonte.slice(0, ini) + `#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			vec2 st = shadowCoord.xy * shadowMapSize - 0.5;
			vec2 f = fract( st );
			vec2 uv = ( floor( st ) + 0.5 ) * texelSize;
			float a = texture2DCompare( shadowMap, uv, shadowCoord.z );
			float b = texture2DCompare( shadowMap, uv + vec2( texelSize.x, 0.0 ), shadowCoord.z );
			float c = texture2DCompare( shadowMap, uv + vec2( 0.0, texelSize.y ), shadowCoord.z );
			float d = texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z );
			shadow = mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
		` + fonte.slice(fim);
  }
}

/**
 * ?q=alta|media|baixa na URL, senão os ajustes salvos no menu de gráficos,
 * senão o nível padrão (baixa), igual no computador e no celular.
 */
export function escolherQualidade() {
  const pedido = new URLSearchParams(location.search).get("q");
  if (NIVEIS[pedido]) return { nome: pedido, ...NIVEIS[pedido] };
  const salvo = lerAjustes();
  if (salvo && NIVEIS[salvo.nome]) return { ...NIVEIS[salvo.nome], ...salvo };
  return { nome: PADRAO, ...NIVEIS[PADRAO] };
}

function lerAjustes() {
  try { return JSON.parse(localStorage.getItem(GUARDADO)); } catch { return null; }
}

/** Guarda os ajustes do menu (valem nas próximas vezes). */
export function salvarAjustes(q) {
  try { localStorage.setItem(GUARDADO, JSON.stringify(q)); } catch { /* navegador sem armazenamento */ }
}

/** Volta para o nível padrão. */
export function esquecerAjustes() {
  try { localStorage.removeItem(GUARDADO); } catch { /* idem */ }
}

export function configurarRenderer(renderer, q) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixel));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // ACES: realces que "estouram" com suavidade e um contraste de cinema,
  // o que dá o ar de fim de PS2 / começo de PS3 da referência
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = q.sombras;
  renderer.shadowMap.type = THREE.PCFShadowMap; // com a troca lá em cima: 4 leituras por pixel
  window.graficos = { renderer, qualidade: q }; // para depurar no console e para os testes
}

/**
 * Ambiente refletido: uma maquete do laboratório (paredes de concreto, teto
 * escuro com faixas de luz, janela fria, luz âmbar da porta e frisos ciano)
 * desenhada uma vez num cubo. Custa um instante na carga.
 */
export function criarAmbiente(renderer, { larg = 16, prof = 16, alt = 5, tamanho = 64 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const maquete = new THREE.Scene();
  const OLHO = 1.4; // altura de onde o cubo é "fotografado"
  const geos = [], mats = [];
  const luz = (r, g, b) => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.setRGB(r, g, b); mats.push(m); return m; };
  const caixa = (w, h, d, mat, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y - OLHO, z);
    maquete.add(m);
    return m;
  };
  // sala: +x, -x, teto, chão, +z, -z (vista por dentro)
  const parede = luz(0.2, 0.215, 0.23), paredeQuente = luz(0.23, 0.215, 0.2);
  const sala = caixa(larg, alt, prof, [parede, paredeQuente, luz(0.035, 0.04, 0.045), luz(0.025, 0.027, 0.03), parede, parede], 0, alt / 2, 0);
  sala.material.forEach((m) => (m.side = THREE.BackSide));
  // faixa escura no alto das paredes
  const escuro = luz(0.04, 0.045, 0.05);
  caixa(larg - 0.1, 0.45, 0.05, escuro, 0, alt - 0.22, -prof / 2 + 0.05);
  caixa(larg - 0.1, 0.45, 0.05, escuro, 0, alt - 0.22, prof / 2 - 0.05);
  caixa(0.05, 0.45, prof - 0.1, escuro, -larg / 2 + 0.05, alt - 0.22, 0);
  caixa(0.05, 0.45, prof - 0.1, escuro, larg / 2 - 0.05, alt - 0.22, 0);
  // faixas de luz do teto (as mesmas da sala de verdade)
  const branca = luz(9, 9.6, 10.5);
  for (const z of [-4, 0, 4]) caixa(larg * 0.72, 0.05, 0.36, branca, 0, alt - 0.04, z);
  // janela de observação no fundo (fria) e a porta com luz âmbar na frente
  caixa(5, 1.3, 0.05, luz(1.3, 1.7, 2.2), -3.5, 3.65, -prof / 2 + 0.06);
  caixa(2.6, 0.12, 0.05, luz(4, 1.7, 0.45), 0, 3.15, prof / 2 - 0.06);
  caixa(0.12, 3, 0.05, luz(4, 1.7, 0.45), -1.3, 1.5, prof / 2 - 0.06);
  caixa(0.12, 3, 0.05, luz(4, 1.7, 0.45), 1.3, 1.5, prof / 2 - 0.06);
  // frisos ciano junto ao chão
  const ciano = luz(0.15, 1.6, 2.1);
  caixa(larg, 0.05, 0.05, ciano, 0, 0.34, -prof / 2 + 0.05);
  caixa(larg, 0.05, 0.05, ciano, 0, 0.34, prof / 2 - 0.05);
  caixa(0.05, 0.05, prof, ciano, -larg / 2 + 0.05, 0.34, 0);
  caixa(0.05, 0.05, prof, ciano, larg / 2 - 0.05, 0.34, 0);

  // A maquete vira duas texturas: filtrada pelo PMREM, para os materiais PBR
  // (MeshStandard), e um "cube map" clássico (uma leitura de textura por
  // pixel: o reflexo do piso, das peças e do metal, bem de PS3).
  const cubo = new THREE.WebGLCubeRenderTarget(tamanho, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.05, 60, cubo).update(renderer, maquete);
  const alvo = pmrem.fromCubemap(cubo.texture);
  cubo.dispose();
  // para o Phong, um cubo minúsculo (16 px): já sai borrado, como um reflexo
  // de piso encerado, sem cintilar; as faixas de luz bem mais fracas, para o
  // reflexo delas não estourar em branco no piso escuro
  branca.color.multiplyScalar(0.15);
  // (sem mipmaps: com 16 px não há o que serrilhar, e a leitura fica mais barata)
  const borrado = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.05, 60, borrado).update(renderer, maquete);
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  pmrem.dispose();
  return { pmrem: alvo.texture, cubo: borrado.texture };
}

/**
 * Reflexo de Fresnel barato num MeshPhongMaterial com envMap: o reflexo do
 * ambiente fica fraco olhando de cima e forte olhando de lado, como num piso
 * encerado. Só mexe na força do reflexo (não no brilho das luzes).
 */
export function comFresnel(material, minimo = 0.3, expoente = 3) {
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <envmap_fragment>",
      `specularStrength *= mix(${minimo.toFixed(3)}, 1.0, pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), ${expoente.toFixed(1)}));
#include <envmap_fragment>`);
  };
  material.customProgramCacheKey = () => `fresnel${minimo}_${expoente}`;
  return material;
}
