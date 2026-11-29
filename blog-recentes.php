<?php
/**
 * blog-recentes.php: os 3 textos mais recentes do blog, para a faixa "Do nosso blog".
 *
 * A página já sai com 3 textos escritos no HTML; depois de carregar, ela pede este
 * arquivo e, se vier uma lista boa, troca a faixa. Assim um texto novo da Teresa
 * aparece no site em até 1 hora, sem publicar o site de novo.
 *
 * - Guarda a resposta por 1 hora num arquivo FORA da pasta pública
 *   (/home1/teresa46/clorofilla-blog-cache.json na Hostgator).
 * - Se o blog falhar, devolve a última lista boa e só tenta de novo 10 minutos depois.
 * - Sem lista nenhuma: 503 com {"textos": []}, e a página fica com o que já tinha.
 *
 * A regra que lê o blog é a MESMA de ferramentas/faixa-blog/extrair.mjs (repositório do
 * projeto). Mudou aqui, muda lá: o ferramentas/validar-blog-php.mjs compara as duas.
 */

const ORIGEM_BLOG = 'https://blog.clorofillaambiental.com.br/wp-json/wp/v2/posts?per_page=3&_embed=wp:featuredmedia,wp:term';
const PREFIXO_TEXTO = 'https://blog.clorofillaambiental.com.br/';
const PREFIXO_CAPA = 'https://blog.clorofillaambiental.com.br/wp-content/uploads/';
const RESUMO_MAX = 220;
const VALIDADE = 3600;            // 1 h com a lista guardada antes de perguntar de novo ao blog
const ESPERA_DEPOIS_DE_FALHA = 600; // 10 min sem insistir num blog fora do ar
const TEMPO_MAXIMO = 4;           // segundos esperando o blog
const NO_NAVEGADOR = 900;         // 15 min guardado no navegador do visitante

// Os mesmos espaços que o \s do JavaScript reconhece.
const ESPACO = '[\s\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    responder(405, ['textos' => []], false);
}

$cache_arquivo = dirname(__DIR__) . '/clorofilla-blog-cache.json';
$agora = time();
// O arquivo guarda a lista boa (ou nenhuma) e quando o blog foi pedido pela última vez.
$cache = ler_cache($cache_arquivo);
$tem_lista = count($cache['textos']) === 3;

if ($tem_lista && $agora - $cache['gravado'] < VALIDADE) {
    responder(200, ['textos' => $cache['textos']]);
}
// Falhou há menos de 10 min: não insiste no blog (com ou sem lista guardada).
if ($agora - $cache['tentado'] < ESPERA_DEPOIS_DE_FALHA) {
    $tem_lista ? responder(200, ['textos' => $cache['textos']]) : responder(503, ['textos' => []], false);
}

$textos = extrair_textos(json_decode((string) buscar_blog(), true));
if (count($textos) === 3) {
    gravar_cache($cache_arquivo, ['gravado' => $agora, 'tentado' => $agora, 'textos' => $textos]);
    responder(200, ['textos' => $textos]);
}

$cache['tentado'] = $agora;
gravar_cache($cache_arquivo, $cache);
$tem_lista ? responder(200, ['textos' => $cache['textos']]) : responder(503, ['textos' => []], false);


function responder(int $status, array $corpo, bool $guardar = true): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('X-Content-Type-Options: nosniff');
    // O .htaccess manda guardar JSON por 1 mês: estes cabeçalhos valem por cima.
    if ($guardar) {
        header('Cache-Control: public, max-age=' . NO_NAVEGADOR);
        header('Expires: ' . gmdate('D, d M Y H:i:s', time() + NO_NAVEGADOR) . ' GMT');
    } else {
        header('Cache-Control: no-store');
        header('Expires: 0');
    }
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Sempre devolve {gravado, tentado, textos}; textos vazio quando não há lista boa guardada.
function ler_cache(string $arquivo): array
{
    $dados = is_readable($arquivo) ? json_decode((string) @file_get_contents($arquivo), true) : null;
    $dados = is_array($dados) ? $dados : [];
    $textos = (isset($dados['textos']) && is_array($dados['textos']) && count($dados['textos']) === 3)
        ? $dados['textos'] : [];
    return [
        'gravado' => $textos ? (int) ($dados['gravado'] ?? 0) : 0,
        'tentado' => (int) ($dados['tentado'] ?? 0),
        'textos' => $textos,
    ];
}

// Sem pasta gravável, segue sem cache (cada visita pergunta ao blog).
function gravar_cache(string $arquivo, array $dados): void
{
    $temporario = $arquivo . '.' . getmypid() . '.tmp';
    if (@file_put_contents($temporario, json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) !== false) {
        @chmod($temporario, 0600);
        @rename($temporario, $arquivo);
    }
}

// O servidor do blog (Hostgator) recusa com 406 quem não parece navegador.
function buscar_blog(): ?string
{
    $cabecalhos = [
        'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept: application/json',
        'Accept-Language: pt-BR,pt;q=0.9',
    ];
    $origem = ORIGEM_BLOG;
    if (function_exists('curl_init') && strpos($origem, 'http') === 0) {
        $c = curl_init($origem);
        curl_setopt_array($c, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => $cabecalhos,
            CURLOPT_TIMEOUT => TEMPO_MAXIMO,
            CURLOPT_CONNECTTIMEOUT => TEMPO_MAXIMO,
            CURLOPT_FOLLOWLOCATION => false,
        ]);
        $corpo = curl_exec($c);
        $status = (int) curl_getinfo($c, CURLINFO_HTTP_CODE);
        curl_close($c);
        return ($corpo !== false && $status === 200) ? $corpo : null;
    }
    $contexto = stream_context_create(['http' => [
        'method' => 'GET',
        'header' => implode("\r\n", $cabecalhos),
        'timeout' => TEMPO_MAXIMO,
        'follow_location' => 0,
        'ignore_errors' => false,
    ]]);
    $corpo = @file_get_contents($origem, false, $contexto);
    return $corpo === false ? null : $corpo;
}

// ---- A regra que lê o blog (igual à de ferramentas/faixa-blog/extrair.mjs) ----

function decodificar(string $html): string
{
    static $nomeadas = [
        'amp' => '&', 'lt' => '<', 'gt' => '>', 'quot' => '"', 'apos' => "'", 'nbsp' => ' ', 'hellip' => '…',
        'ndash' => '–', 'mdash' => '—', 'lsquo' => '‘', 'rsquo' => '’', 'ldquo' => '“', 'rdquo' => '”',
    ];
    return preg_replace_callback('/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/i', function ($m) use ($nomeadas) {
        $corpo = $m[1];
        if ($corpo[0] === '#') {
            $n = ($corpo[1] === 'x' || $corpo[1] === 'X') ? hexdec(substr($corpo, 2)) : (int) substr($corpo, 1);
            return ($n > 0 && $n <= 0x10FFFF && ($n < 0xD800 || $n > 0xDFFF)) ? mb_chr((int) $n, 'UTF-8') : $m[0];
        }
        return $nomeadas[strtolower($corpo)] ?? $m[0];
    }, $html);
}

function texto_puro($html): string
{
    $sem_tags = preg_replace('/<[^>]*>/', '', is_string($html) ? $html : '');
    $texto = preg_replace('/' . ESPACO . '+/u', ' ', decodificar((string) $sem_tags));
    return (string) preg_replace('/^' . ESPACO . '+|' . ESPACO . '+$/u', '', (string) $texto);
}

function resumo_de($html): string
{
    $sem_links = preg_replace('/<a\b[^>]*>.*?<\/a>/is', '', is_string($html) ? $html : '');
    $texto = texto_puro((string) $sem_links);
    $texto = (string) preg_replace('/' . ESPACO . '*(\[(…|\.\.\.)\]|…|\.\.\.)$/u', '', $texto);
    if (mb_strlen($texto, 'UTF-8') <= RESUMO_MAX) {
        return $texto;
    }
    $espaco = mb_strrpos(mb_substr($texto, 0, RESUMO_MAX + 1, 'UTF-8'), ' ', 0, 'UTF-8');
    $corte = mb_substr($texto, 0, ($espaco !== false && $espaco > 0) ? $espaco : RESUMO_MAX, 'UTF-8');
    return preg_replace('/(' . ESPACO . '|[,;:–—-])+$/u', '', $corte) . '…';
}

function tema_de(array $post): string
{
    $termos = $post['_embedded']['wp:term'][0] ?? [];
    foreach (is_array($termos) ? $termos : [] as $termo) {
        if (!is_array($termo) || ($termo['taxonomy'] ?? '') !== 'category') {
            continue;
        }
        $nome = texto_puro($termo['name'] ?? '');
        if ($nome !== '' && !in_array(mb_strtolower($nome, 'UTF-8'), ['sem categoria', 'uncategorized'], true)) {
            return $nome;
        }
    }
    return '';
}

function capa_de(array $post): ?array
{
    $midia = $post['_embedded']['wp:featuredmedia'][0] ?? null;
    if (!is_array($midia)) {
        return null;
    }
    $media = $midia['media_details']['sizes']['medium_large'] ?? null;
    if (is_array($media)) {
        $url = $media['source_url'] ?? null;
        $largura = $media['width'] ?? null;
        $altura = $media['height'] ?? null;
    } else {
        $url = $midia['source_url'] ?? null;
        $largura = $midia['media_details']['width'] ?? null;
        $altura = $midia['media_details']['height'] ?? null;
    }
    if (!is_string($url) || strpos($url, PREFIXO_CAPA) !== 0) {
        return null;
    }
    // Só número (a API manda número; texto ou true não valem), como no extrair.mjs.
    $largura = (is_int($largura) || is_float($largura)) ? $largura : 0;
    $altura = (is_int($altura) || is_float($altura)) ? $altura : 0;
    if ($largura <= 0 || $altura <= 0) {
        return null;
    }
    return ['url' => $url, 'largura' => $largura, 'altura' => $altura];
}

function extrair_textos($posts): array
{
    if (!is_array($posts) || !array_is_list($posts)) {
        return [];
    }
    $textos = [];
    foreach ($posts as $post) {
        if (!is_array($post)) {
            continue;
        }
        $endereco = $post['link'] ?? null;
        if (!is_string($endereco) || strpos($endereco, PREFIXO_TEXTO) !== 0) {
            continue;
        }
        $titulo = texto_puro($post['title']['rendered'] ?? '');
        if ($titulo === '') {
            continue;
        }
        $textos[] = [
            'titulo' => $titulo,
            'endereco' => $endereco,
            'tema' => tema_de($post),
            'resumo' => resumo_de($post['excerpt']['rendered'] ?? ''),
            'capa' => capa_de($post),
        ];
    }
    return $textos;
}
