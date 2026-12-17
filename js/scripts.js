document.addEventListener("DOMContentLoaded", async (event) => {
    // 08/2026 — tarefa 2.5/A: o plugin Observer saiu daqui e do index.html.
    // Ele era baixado do CDN (9,8 KB) em toda visita e nao criava NADA: medido no Chrome,
    // Observer.getAll().length === 0 no celular e no computador. Mesmo caso do ScrollSmoother
    // removido na Fase 1. Junto saiu um bloco de diagnostico esquecido que imprimia
    // "Observer carregado e pronto." no console a cada visita.
    gsap.registerPlugin(ScrollTrigger, SplitText);

    // ======================================================================
    // ETAPA E (01/09/2026) — A REDE DE SEGURANÇA
    // ======================================================================
    //
    // O CSS deste site esconde vários blocos de conteúdo de saída
    // (`opacity: 0`) e conta com a animação para revelá-los. Consequência
    // grave: se a animação não rodar, o visitante vê uma página vazia.
    //
    // Isso não é hipótese. É o que explica os dois relatos de "a página não
    // montou; o reload resolveu" (celular em 29/08, laptop em 01/09) e a
    // quebra dos cartões que nunca foi reproduzida.
    //
    // `mostrarTudoSemAnimacao()` põe esse conteúdo no lugar sem animar nada.
    // Ela é usada em dois casos, e nos dois o resultado é o mesmo: a pessoa
    // vê o site inteiro, montado.
    //
    //   1. quem pede menos movimento no sistema (logo abaixo);
    //   2. se a montagem das animações estourar um erro (no fim do arquivo).
    //
    // O que ela NÃO revela, de propósito: o menu, que deve continuar fechado,
    // e o campo `.hp-field`, que é a armadilha invisível contra robôs de spam.
    function mostrarTudoSemAnimacao() {
        const paraMostrar = [
            '.panel-content-white h2',       // a tela "COMEÇA NO PRESENTE": título,
            '.panel-content-white-paragraph', // texto
            '#lottieLogoVertical',           // e logo, os três escondidos até animar
            // Os quatro cabeçalhos de seção que passam por `animateSectionHeader`.
            // Desde 14/09/2026 os textos são escondidos por opacidade (antes era
            // a máscara do SplitText), e os títulos entram deslocados na
            // horizontal — por isso os três de cada seção precisam estar aqui.
            '.sobre-title',
            '.sobre-primary-text',
            '.sobre-secondary-text',
            '.oqf-title',
            '.oqf-primary-text',
            '.oqf-secondary-text',
            '.diferenciais-title',
            '.diferenciais-primary-text',
            '.diferenciais-secondary-text',
            '.servicos-title',
            '.servicos-primary-text',
            '.servicos-secondary-text',
            '.sobre-logo',     // o logo dessas seções (o seletor se repete nas três)
            '.servicos-logo',
            '.oqf-card-container',
            '.diferenciais-overlay',
            '.diferenciais-text',
            '.minimizando-subtitle-wrapper',
            '.panel-hero-logo',
        ];
        for (const seletor of paraMostrar) {
            const achados = document.querySelectorAll(seletor);
            if (achados.length) gsap.set(achados, { opacity: 1, x: 0, y: 0, clearProps: 'transform' });
        }

        // O carrossel empilha os slides um sobre o outro: mostrar todos vira
        // um borrão. Só o primeiro entra em cena.
        const primeiroSlide = document.querySelector('.its-slide');
        if (primeiroSlide) gsap.set(primeiroSlide, { opacity: 1, visibility: 'visible' });
        const primeiroFundo = document.querySelector('.its-image-frame .its-slide-bg-image');
        if (primeiroFundo) gsap.set(primeiroFundo, { opacity: 1, visibility: 'visible' });

        // Os títulos que a máquina de escrever digitaria ficam escritos de uma vez.
        document.querySelectorAll('.section-typing_text .typewriter-text').forEach((span) => {
            const titulo = span.parentElement;
            gsap.set(titulo, { opacity: 1 });
        });
    }

    // --- A FAIXA "DO NOSSO BLOG" (11/2026) ---
    //
    // A página já sai com os 3 textos mais recentes escritos no HTML (gerados por
    // ferramentas/atualizar-faixa-blog.mjs a cada publicação). Depois do `load`, ela
    // pergunta ao blog-recentes.php, que guarda a lista do blog por 1 hora no servidor,
    // e, se vier uma lista boa, remonta a faixa. Assim um texto novo aparece em até 1 h
    // sem publicar o site. Qualquer falha (blog fora do ar, resposta estranha, mais de
    // 5 s) deixa a faixa como estava, sem escrever nada no console.
    // O texto do blog entra SÓ por textContent/setAttribute: título nenhum vira código.
    // A marcação é a MESMA de ferramentas/faixa-blog/montar-html.mjs (o
    // validar-faixa-blog.mjs compara as duas). Fica ANTES da saída de quem pede menos
    // movimento: a faixa não anima, e essa pessoa também deve ver os textos novos.
    // Na versão de teste (*.vercel.app) o PHP não roda: a página nem pergunta.
    const atualizarFaixaDoBlog = async () => {
        const grade = document.querySelector('[data-blog-textos]');
        if (!grade || /\.vercel\.app$/.test(location.hostname)) return;
        const PREFIXO_TEXTO = 'https://blog.clorofillaambiental.com.br/';
        const PREFIXO_CAPA = 'https://blog.clorofillaambiental.com.br/wp-content/uploads/';
        const texto = (v) => typeof v === 'string';
        const positivo = (v) => typeof v === 'number' && v > 0;
        const valido = (t) => t && texto(t.titulo) && t.titulo.trim() !== ''
            && texto(t.endereco) && t.endereco.startsWith(PREFIXO_TEXTO)
            && texto(t.tema) && texto(t.resumo)
            && (t.capa === null || (t.capa && texto(t.capa.url) && t.capa.url.startsWith(PREFIXO_CAPA)
                && positivo(t.capa.largura) && positivo(t.capa.altura)));

        let textos;
        const desistir = new AbortController();
        const prazo = setTimeout(() => desistir.abort(), 5000);
        try {
            const resposta = await fetch('blog-recentes.php', { credentials: 'omit', signal: desistir.signal });
            if (!resposta.ok) return;
            textos = (await resposta.json()).textos;
        } catch (e) {
            return;
        } finally {
            clearTimeout(prazo);
        }
        if (!Array.isArray(textos) || textos.length !== 3 || !textos.every(valido)) return;

        const elemento = (tag, classe, conteudo) => {
            const el = document.createElement(tag);
            if (classe) el.className = classe;
            if (conteudo !== undefined) el.textContent = conteudo;
            return el;
        };
        const link = (classe, t) => {
            const a = elemento('a', classe);
            a.setAttribute('href', t.endereco);
            // O blog abre em outra aba, para o visitante não sair do site (Teresa, 17/12/2026).
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener');
            return a;
        };
        const tema = (pai, t) => { if (t.tema) pai.append(elemento('p', 'blog-tema', t.tema)); };

        const [primeiro, ...outros] = textos;
        const destaque = elemento('article', 'blog-destaque');
        const aDestaque = link('blog-destaque-link', primeiro);
        if (primeiro.capa) {
            const capa = elemento('div', 'blog-capa');
            const img = document.createElement('img');
            img.setAttribute('src', primeiro.capa.url);
            img.setAttribute('width', String(primeiro.capa.largura));
            img.setAttribute('height', String(primeiro.capa.altura));
            img.setAttribute('alt', '');
            img.setAttribute('loading', 'lazy');
            img.setAttribute('decoding', 'async');
            capa.append(img);
            aDestaque.append(capa);
        } else {
            const capa = elemento('div', 'blog-capa blog-capa-sem-foto');
            capa.append(elemento('span', 'blog-capa-tema', primeiro.tema || 'Blog da Clorofilla'));
            aDestaque.append(capa);
        }
        tema(aDestaque, primeiro);
        aDestaque.append(elemento('h3', 'blog-destaque-titulo', primeiro.titulo));
        aDestaque.append(elemento('p', 'blog-resumo', primeiro.resumo));
        destaque.append(aDestaque);

        const lista = elemento('ul', 'blog-lista');
        outros.forEach((t) => {
            const item = document.createElement('li');
            const a = link('blog-lista-link', t);
            tema(a, t);
            a.append(elemento('h3', 'blog-lista-titulo', t.titulo));
            item.append(a);
            lista.append(item);
        });

        const alturaAntes = grade.offsetHeight;
        grade.replaceChildren(destaque, lista);
        // A faixa mudou de altura: Contato e rodapé descem ou sobem, e os gatilhos das
        // animações deles precisam ser recalculados.
        if (grade.offsetHeight !== alturaAntes && window.ScrollTrigger) ScrollTrigger.refresh();
    };
    if (document.readyState === 'complete') atualizarFaixaDoBlog();
    else window.addEventListener('load', atualizarFaixaDoBlog, { once: true });

    // Quem liga "reduzir movimento" no sistema não recebe animação nenhuma:
    // vê o site inteiro montado. Muita gente liga essa opção por enjoo ou
    // enxaqueca provocados por movimento — meia animação ainda incomoda.
    // A decisão é tomada AQUI, num lugar só, e por isso as faixas de tamanho
    // de tela mais abaixo não precisam repeti-la.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        mostrarTudoSemAnimacao();
        return;
    }

    // --- OS VÍDEOS DE FUNDO (10/2026, C.2 e C.3) ---
    //
    // Três cenas de ~5 s emendadas num loop de 13,6 s, por cima da imagem do
    // hero. A imagem continua sendo a capa e o elemento do LCP: o vídeo nasce
    // sem `src` e só é carregado depois do evento `load` da página, para não
    // disputar a rede com o que o visitante vê primeiro. Quem pede menos
    // movimento não chega aqui (a saída está logo acima); quem pede economia
    // de dados fica só com a imagem. O vídeo aparece com um fade (CSS) quando
    // começa a tocar. O celular recebe a versão 720p; o computador, a 1080p.
    // Desde 03/10 (C.3) serve a TODO vídeo de fundo: o do hero e o do painel ao lado do texto
    // laranja. Vídeo novo = um <video> sem src com data-video-computador e data-video-celular;
    // nada a mudar aqui.
    // Desde 03/10, UM DE CADA VEZ, na ordem do HTML: o seguinte só parte quando o navegador
    // PAUSA por conta própria o download do anterior (evento `suspend`, que o Chrome dispara
    // assim que tem ~2,6 s em cache à frente do relógio, e de novo no fim do arquivo) ou quando
    // o anterior já está inteiro em cache. Com os dois saindo juntos no `load`, o do hero
    // (4,4 MB) dividia a banda com o do painel (1,5 MB) e engasgava na abertura quando a rede
    // apertava. Medido com ferramentas/diagnostico/medir-disputa-videos.mjs: a 3 Mbps o hero
    // andava 0,85 s em 2 s (2,6 s parado nos 6 primeiros) e sozinho andava 1,8 a 2,0 s sem
    // parar; a 4 Mbps, 1,2 s contra 2,1 s. Foi o que o conferir-hero-video acusou na produção
    // em 3 de 4 rodadas. Dois gatilhos testados antes e descartados, com números: soltar no
    // `playing` do anterior não bastou (0,9 s em 2 s a 3 Mbps; 1,4 s a 4), porque ele começa a
    // tocar com pouco em cache; soltar só quando o anterior está inteiro deixava o segundo vídeo
    // para 12 a 14 s depois do `load` em QUALQUER velocidade (o Chrome dosa o download pelo
    // ritmo do vídeo) e, a 20 Mbps, nem isso: o cache é atualizado depois do último `progress`.
    // A leitura é por sondagem (a cada 250 ms), não pelos eventos `suspend`/`progress`: com rede
    // rápida o arquivo chega inteiro antes de o cache ser atualizado, o evento passa com o cache
    // ainda vazio e o seguinte só partiria pelo prazo (medido no site local: 20 s).
    // Se o anterior não baixar (arquivo fora do ar, erro de decodificação), o seguinte parte no
    // `error`; e, aconteça o que acontecer, parte em 20 s: nenhum fica refém do outro.
    const carregarVideosDeFundo = () => {
        const conexao = navigator.connection;
        if (conexao && conexao.saveData) return;
        const celular = window.matchMedia('(max-width: 991px)').matches;
        const fila = Array.from(document.querySelectorAll('video[data-video-computador]'));
        const proximo = () => {
            const video = fila.shift();
            if (!video) return;
            const src = celular ? video.dataset.videoCelular : video.dataset.videoComputador;
            if (!src) { proximo(); return; }
            let seguiu = false;
            let prazo = null;
            let sonda = null;
            const seguir = () => {
                if (seguiu) return;
                seguiu = true;
                clearTimeout(prazo);
                clearInterval(sonda);
                proximo();
            };
            const fimDoCache = () => (video.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0);
            const inteiro = () => video.duration > 0 && fimDoCache() >= video.duration - 0.5;
            // NETWORK_IDLE (1): o navegador parou de buscar por conta própria; com 2 s de reserva, a banda está livre
            const pausadoComReserva = () => video.networkState === 1 && fimDoCache() - video.currentTime >= 2;
            prazo = setTimeout(seguir, 20000);
            sonda = setInterval(() => { if (inteiro() || pausadoComReserva()) seguir(); }, 250);
            video.muted = true; // o atributo sozinho não basta em todo navegador para o autoplay
            video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
            video.addEventListener('error', seguir, { once: true });
            video.src = src;
            const tentativa = video.play();
            if (tentativa && tentativa.catch) tentativa.catch(() => {}); // sem autoplay, fica a imagem
        };
        proximo();
    };
    if (document.readyState === 'complete') carregarVideosDeFundo();
    else window.addEventListener('load', carregarVideosDeFundo, { once: true });

    // --- O SEGURO CONTRA MONTAGEM QUE NÃO TERMINA ---
    //
    // Se qualquer erro interromper a montagem no meio, a bandeira abaixo nunca
    // vira `true` — e o conteúdo escondido pelo CSS ficaria invisível para
    // sempre. O relógio devolve a página ao visitante nesse caso.
    //
    // 8 segundos porque a espera pelas fontes sozinha pode consumir 4 (ver a
    // etapa C). Passou disso, alguma coisa deu errado mesmo.
    let montagemConcluida = false;
    setTimeout(() => {
        if (montagemConcluida) return;
        console.warn('[clorofilla] a montagem das animacoes nao terminou; mostrando a pagina sem elas.');
        mostrarTudoSemAnimacao();
    }, 8000);

    // --- A PRIMEIRA VISITA ---
    //
    // Na primeira visita o cache está vazio: as imagens chegam DEPOIS de o
    // ScrollTrigger já ter calculado onde cada animação começa e termina, e as
    // contas saem erradas. No reload tudo já está em cache e funciona — que é
    // exatamente o relato do Pedro em 29/08 e 01/09.
    // `refresh()` refaz as contas quando a última imagem terminou de carregar.
    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

    // ======================================================================
    // ETAPA C (31/08/2026) — ESPERAR A FONTE ANTES DE PICAR OS TEXTOS
    // ======================================================================
    //
    // O PROBLEMA. Para animar um paragrafo linha por linha, o SplitText corta
    // o texto em linhas perguntando ao navegador ONDE CADA LINHA QUEBRA. E a
    // quebra depende da fonte: com a fonte provisoria do sistema, as letras
    // tem larguras diferentes e as linhas caem em outros lugares. A fonte
    // deste site vem do Adobe TypeKit, servidor externo, e demora.
    //
    // Resultado: o site cortava com a regua errada. Quando a fonte certa
    // chegava, os cortes ja estavam feitos — nos lugares errados. O proprio
    // GSAP avisava, ate 4x por carregamento, nas duas larguras:
    //     "SplitText called before fonts loaded"
    // E a explicacao mais forte para a quebra intermitente que o Pedro viu no
    // celular em 29/08, e para a pagina que variava de 516 para 376 elementos
    // entre duas execucoes sem nenhuma alteracao de codigo.
    //
    // ⚠️ POR QUE NAO BASTA UM `await document.fonts.ready`.
    // Ele resolve CEDO DEMAIS. Medido em 31/08, celular em 4G lento:
    //
    //      274 ms — fonts.ready resolve com ZERO fontes conhecidas
    //     1192 ms — resolve de novo, com 14 (ainda incompleto)
    //     2310 ms — as 45 fontes so agora COMECAM a carregar
    //     4425 ms — DOMContentLoaded (era aqui que se picava o texto)
    //     5158 ms — as fontes realmente terminam
    //
    // `document.fonts.ready` promete "as fontes PENDENTES terminaram". No
    // comeco da vida da pagina nao ha nenhuma pendente — o CSS do TypeKit nem
    // chegou — entao ele resolve na hora, sem nada carregado. Usar so isso
    // deixaria PIOR: picaria aos 274 ms em vez de aos 4425 ms.
    //
    // A SOLUCAO AQUI: esperar o evento `loadingdone` E confirmar, 150 ms
    // depois, que nao comecou outra rodada de carregamento. Com desistencia
    // automatica em 4 s, para que uma fonte que nunca chega nao trave o site.
    //
    // ⚠️ ISTO NAO RESOLVE GIRAR O TELEFONE. Ao girar, a largura muda e as
    // linhas deveriam ser cortadas de novo. A solucao oficial do GSAP para os
    // dois casos e `autoSplit: true` com as animacoes criadas dentro de
    // `onSplit()` — e ela entra na etapa 2.6-C2, que vem logo apos a E.
    //
    // Nota da etapa E (01/09/2026): a espera pelas fontes que este bloco faz
    // continua valendo, mas o `autoSplit` resolve o mesmo problema de origem —
    // ele refaz o corte quando as fontes chegam OU quando a largura muda.
    // Quando a C2 entrar, avaliar se esta espera ainda paga o proprio custo
    // (+96 ms em rede boa, +589 ms em 4G lento ate a primeira animacao).

    function quandoFontesProntas(limiteMs = 4000) {
        return new Promise((resolve) => {
            if (!document.fonts) return resolve("sem-api");

            let encerrado = false;
            const encerrar = (motivo) => {
                if (encerrado) return;
                encerrado = true;
                clearTimeout(relogio);
                document.fonts.removeEventListener("loadingdone", aoTerminarRodada);
                resolve(motivo);
            };

            // `size > 0` e o que separa "terminou de verdade" de "ainda nao
            // comecou": sem o CSS das fontes, o conjunto esta vazio e o status
            // ja diz "loaded".
            const prontas = () => document.fonts.status === "loaded" && document.fonts.size > 0;

            const aoTerminarRodada = () => {
                if (!prontas()) return;
                const quantas = document.fonts.size;
                // Confirma que nao arrancou outra rodada logo em seguida.
                setTimeout(() => {
                    if (encerrado) return;
                    if (document.fonts.status === "loaded" && document.fonts.size === quantas) {
                        encerrar("fontes-carregadas");
                    }
                    // Se mudou, ignora: o proximo loadingdone reavalia.
                }, 150);
            };

            const relogio = setTimeout(() => encerrar("desistiu-por-tempo"), limiteMs);
            document.fonts.addEventListener("loadingdone", aoTerminarRodada);
            aoTerminarRodada();
        });
    }

    window.__clorofillaFontes = { inicio: performance.now() };
    window.__clorofillaFontes.motivo = await quandoFontesProntas();
    window.__clorofillaFontes.fim = performance.now();
    // (as duas linhas acima so servem para a ferramenta de medicao; sao baratas)


    // ======================================================================
    // ETAPA 2.6-C2 (02/09/2026) — O RECORTE QUE SE REFAZ SOZINHO
    // ======================================================================
    //
    // Até aqui o recorte em linhas acontecia UMA VEZ e pronto: as linhas
    // ficavam cortadas para a largura daquele instante. Girar o telefone de pé
    // para deitado mais que dobra a largura, e o texto continuava quebrado nos
    // mesmos lugares. Medido em 02/09, antes desta mudança: os 9 parágrafos
    // passaram de 358 px para 812 px de largura e NENHUM refez o recorte — um
    // parágrafo que caberia folgado seguia espremido nas 13 linhas cortadas
    // para a tela estreita.
    //
    // `autoSplit: true` faz o GSAP refazer o recorte sozinho quando a largura
    // do elemento muda. A condição é que a animação NASÇA dentro de
    // `onSplit()` e seja DEVOLVIDA por ela: é assim que o GSAP sabe desfazer a
    // animação velha, criar a nova sobre as linhas novas e deixá-la no mesmo
    // ponto em que estava. Sem devolver, cada recorte deixaria para trás uma
    // animação órfã, presa a linhas que já não existem.
    //
    // A espera pelas fontes (etapa C, logo acima) CONTINUA valendo: é ela que
    // garante que o PRIMEIRO recorte já sai com a régua certa. O `autoSplit`
    // cuida do que vem depois.
    function recortarTexto(elemento, opcoes, aoRecortar) {
        if (!elemento) return null;
        if (elemento._splitText) elemento._splitText.revert();
        const recorte = SplitText.create(elemento, {
            ...opcoes,
            autoSplit: true,
            // `aria: 'none'` — acrescentado em 04/09/2026, tarefa 2.9.
            //
            // O padrao do SplitText e `aria: 'auto'`, que poe um `aria-label` com o
            // texto inteiro no elemento recortado e `aria-hidden` em cada linha.
            // A intencao e boa, mas o resultado reprova na auditoria: a especificacao
            // do ARIA proibe `aria-label` em `<p>` sem `role`, e eram 8 paragrafos
            // assim. Medido no Lighthouse de 04/09: regra `aria-prohibited-attr`,
            // peso 7 na nota de acessibilidade.
            //
            // Com `'none'` o SplitText nao mexe em atributo nenhum de acessibilidade.
            // O texto continua sendo lido: as linhas sao elementos comuns dentro do
            // paragrafo, e o leitor de tela junta o conteudo como sempre fez.
            aria: 'none',
            onSplit(self) {
                elemento._splitText = self;
                return typeof aoRecortar === 'function' ? aoRecortar(self) : undefined;
            },
        });
        elemento._splitText = recorte;
        return recorte;
    }

    /**
     * --- MÁQUINA DE ESCREVER — uma só implementação para o site inteiro ---
     *
     * Até a etapa 2.6-D (01/09/2026) existiam DUAS cópias idênticas disto,
     * `mobileTypewriter` e `typewriterEffect`, feitas à mão com setTimeout
     * recursivo. A duplicação custou dois defeitos visíveis, ambos no ar:
     *
     *   1. o texto do computador estava escrito DE NOVO dentro do JavaScript,
     *      e essa cópia tinha a acentuação quebrada — o site mostrava
     *      "COMEÃ‡A NO PRESENTE" (corrigido na tarefa 2.2);
     *   2. a cópia do celular lia o texto do título sem descontar o cursor "_"
     *      que já mora no HTML: digitava esse "_" como se fosse letra e ainda
     *      acrescentava outro. O título terminava com DOIS underscores.
     *
     * Os dois somem pela mesma razão: o texto vem sempre do HTML, e o cursor
     * é sempre descontado antes da leitura. Não há mais texto duplicado que
     * possa divergir.
     *
     * Devolve a tween, para quem chamar poder pausar, reverter ou encaixar
     * numa timeline — coisa que o setTimeout não permitia.
     */
    // Era 0,072 até 10/09/2026: o título "COMEÇA NO PRESENTE" levava 1,7 s para
    // ser digitado. O Pedro pediu mais rápido (Fase 3); agora leva 1,0 s.
    const SEGUNDOS_POR_LETRA = 0.045;

    function maquinaDeEscrever(titulo, aoTerminar) {
        // o texto vem do HTML, sem o cursor que já está dentro do título
        const copia = titulo.cloneNode(true);
        copia.querySelectorAll('.cursor').forEach((c) => c.remove());
        const texto = (copia.textContent || '').trim();

        const spanTexto = document.createElement('span');
        spanTexto.className = 'typewriter-text';
        const spanCursor = document.createElement('span');
        spanCursor.className = 'cursor';
        spanCursor.textContent = '_';

        titulo.innerHTML = '';
        titulo.appendChild(spanTexto);
        titulo.appendChild(spanCursor);
        titulo.classList.add('section-typing_text');
        gsap.set(spanCursor, { opacity: 1 });

        // a primeira letra aparece no instante zero, como no código antigo:
        // por isso o contador vai de 0 até (total - 1), e o slice soma 1.
        const contador = { letras: 0 };
        return gsap.to(contador, {
            letras: Math.max(0, texto.length - 1),
            duration: Math.max(0, texto.length - 1) * SEGUNDOS_POR_LETRA,
            ease: 'none',
            onUpdate() {
                spanTexto.textContent = texto.slice(0, 1 + Math.floor(contador.letras));
            },
            onComplete() {
                spanTexto.textContent = texto;
                gsap.set(spanCursor, { opacity: 0.7 }); // o cursor fica aceso no fim
                if (typeof aoTerminar === 'function') aoTerminar();
            },
        });
    }

    /**
     * --- A TELA "COMEÇA NO PRESENTE": a mesma entrada no celular e no computador ---
     *
     * Fase 3, 10/09/2026, pedido do Pedro. A entrada levava 4,4 s no computador.
     * Agora leva cerca de 2,3 s:
     *   1. o título continua datilografado, mais rápido (SEGUNDOS_POR_LETRA);
     *   2. o texto aparece INTEIRO, só com fade. Antes subia linha a linha pelo
     *      SplitText, o que alongava a entrada e poluía a tela. Ele começa com
     *      o título pela METADE, num fade longo e suave (ajuste do Pedro, na
     *      primeira revisão: antes esperava o título terminar, e o fade era
     *      mais curto e mais seco);
     *   3. o logo entra como antes (fade, subindo de baixo), PRESO AO TEXTO:
     *      0,3 s depois de o texto começar, durante a entrada dele. (Na primeira
     *      revisão ficou preso ao fim do título, e o Pedro achou que demorava.)
     *
     * Até esta data eram duas cópias, uma por largura. Cada uma só diz agora
     * QUANDO a entrada começa; COMO ela acontece mora aqui, num lugar só.
     *
     * `zerar` PARA o que estiver tocando, e antes não parava. O defeito estava
     * no ar, medido em 10/09: quem voltava antes de o título terminar deixava a
     * sequência seguindo escondida. No computador, ao retornar, o texto sumia e
     * não voltava mais; no celular, texto e logo já estavam lá antes do título.
     */
    function telaComecaNoPresente(secao) {
        const titulo = secao.querySelector('h2');
        const texto = secao.querySelector('.panel-content-white-paragraph');
        const logo = secao.querySelector('#lottieLogoVertical');
        const tituloOriginal = titulo.innerHTML;
        let entrada = null; // a digitação, o texto e o logo, numa timeline só

        function zerar() {
            if (entrada) entrada.kill();
            entrada = null;
            titulo.innerHTML = tituloOriginal;
            titulo.classList.remove('section-typing_text');
            gsap.set([titulo, texto], { opacity: 0 });
            if (logo) gsap.set(logo, { opacity: 0, y: 20 });
        }

        function iniciar() {
            zerar();
            gsap.set(titulo, { opacity: 1 });
            const digitar = maquinaDeEscrever(titulo);
            const comecaOTexto = digitar.duration() / 2;
            entrada = gsap.timeline()
                .add(digitar, 0)
                .to(texto, { opacity: 1, duration: 1.2, ease: 'sine.inOut' }, comecaOTexto);
            if (logo) entrada.to(logo, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, comecaOTexto + 0.3);
        }

        zerar(); // tudo escondido até o gatilho disparar
        return { iniciar, zerar };
    }

    /**
     * --- ANIMAÇÃO PADRÃO PARA O HEADER DE SEÇÃO ---
     *
     * Serve quatro seções: "SOLUÇÕES AMBIENTAIS COM PROPÓSITO", "O que fazemos
     * por você", "Por que escolher a Clorofilla" e "SERVIÇOS AMBIENTAIS
     * INTEGRADOS". Mexer aqui mexe nas quatro.
     *
     * Fase 3, 14/09/2026, pedido do Pedro. Até esta data os textos subiam
     * PALAVRA POR PALAVRA por trás de uma máscara de linha, feita com
     * SplitText. Eram 179 movimentos separados nas três primeiras seções —
     * o pior caso, o segundo texto de "O que fazemos por você", tinha 59
     * palavras, que no celular viravam 14 linhas em cascata.
     *
     * Agora o parágrafo entra INTEIRO, só com fade, em `sine.inOut`: o mesmo
     * que o Pedro aprovou na tela "COMEÇA NO PRESENTE" em 10/09. São dois
     * movimentos por seção, independentemente do tamanho do texto.
     *
     * O QUE NÃO MUDOU, de propósito: o título e o logo. O Pedro disse que
     * "título e logo entram corretamente", e a regra do projeto é que as
     * relações já aprovadas continuam valendo. Os dois seguem colados à
     * rolagem (`scrub: 2`).
     *
     * ⚠️ Em 14/09 o 1º texto ficou colado ao título (o fade terminava junto
     * com ele). Em 01/10 isso foi DESFEITO, com o sim do Pedro: medido, o
     * fade terminava com o texto ainda abaixo da tela (a 94% da altura em
     * "SOLUÇÕES", no computador), ou seja, o texto chegava pronto. Agora cada
     * texto entra por si, preso à própria posição na tela. Ver TEXTO_* abaixo.
     *
     * De brinde, some um efeito indesejado: era a máscara que fazia o acento
     * piscar sozinho na entrada (a parte alta da letra aparecia antes do
     * resto). Sem máscara, sem piscada.
     *
     * ⚠️ Estes textos passam a ser escondidos por `gsap.set({ opacity: 0 })`,
     * e não mais pela máscara. Quem esconde é quem precisa revelar: os oito
     * parágrafos estão listados em `mostrarTudoSemAnimacao()`, que é a rede
     * de segurança para quem pede menos movimento e para o caso de a montagem
     * estourar um erro. Acrescentar seção nova aqui pede acrescentar lá.
     */

    // --- A VELOCIDADE DO TÍTULO — Fase 3, 14/09/2026 ---
    //
    // O Pedro: "os títulos estão deslizando com muita rapidez... eles só começam
    // a aparecer quando as seções já subiram cerca de 50% da altura da tela,
    // então precisam correr para alcançar o ponto de chegada". Estava certo, e
    // dá para pôr número nisso. O título viaja SEMPRE 700 px na horizontal, mas
    // o trecho de rolagem para fazer esse trajeto variava muito entre as seções:
    //
    //   seção                  trecho    velocidade (comp./cel.)
    //   SOLUÇÕES AMBIENTAIS    568 px    1,23 / 1,61
    //   O que fazemos          292 px    2,40 / 2,48   <- o pior caso
    //   Por que escolher       351 px    1,99 / 2,04
    //   Serviços               675 px    1,04 / 1,11
    //
    // Velocidade 2,48 é o título andando duas vezes e meia mais rápido que o
    // dedo de quem rola. Agora as quatro usam o mesmo trecho: começa quando a
    // seção aponta na base da tela e termina quando ela subiu 80% da altura.
    // A velocidade cai para cerca de 1,0 — o título anda mais devagar que o
    // dedo, que é o que dá a sensação de calma.
    //
    // Os chamadores não passam mais `triggerStart`/`triggerEnd`: o ponto de
    // TODA a regulagem de velocidade é aqui, num lugar só. Quem quiser mexer
    // mexe nestas duas linhas e muda as quatro seções juntas.
    const TITULO_COMECA = 'top bottom';   // a seção aponta na base da tela
    const TITULO_TERMINA = 'top 20%';     // e subiu 80% da altura da tela

    // Era `back.out(0.7)`, que passa do ponto de chegada e volta. Num movimento
    // colado à rolagem esse vai e volta vira um tremidinho no fim. O Pedro pediu
    // para tirar em 14/09, junto do ajuste de velocidade.
    const TITULO_SUAVIDADE = 'power2.out';

    // --- OS DOIS TEXTOS — Fase 3, 01/10/2026 ---
    //
    // O Pedro, olhando as quatro seções no ar: "dependendo da seção, a altura
    // dela é diferente de uma para a outra. Em alguns casos o fade do texto
    // maior começa em um ponto diferente do fade do texto menor". Estava certo,
    // e valia para os DOIS textos:
    //
    //   - o 1º texto era colado ao título, cujo gatilho é o topo da SEÇÃO. Como
    //     o texto fica 300 a 600 px abaixo desse topo, o fade terminava com ele
    //     ainda fora da tela: a 94% da altura em "SOLUÇÕES", a 62% em
    //     "O que fazemos" (computador). Numa seção o fade era invisível, na
    //     outra dava para ver.
    //   - o 2º texto tinha gatilho próprio, 'top top' → 'bottom top' no bloco
    //     de cabeçalho (logo + título): o trecho dele era a ALTURA daquele
    //     bloco, que muda de seção para seção.
    //
    // Medido no computador em 01/10, onde o topo do 2º texto estava na tela
    // do começo ao fim do fade (100% = base da tela, 50% = meio):
    //
    //   seção                  trecho do fade   começo → fim
    //   SOLUÇÕES AMBIENTAIS    254 px           79% → 51%
    //   O que fazemos          147 px           67% → 51%
    //   Por que escolher       539 px           38% → -21%   <- terminava já FORA da tela
    //   Serviços               330 px          106% → 69%    <- começava ANTES de entrar
    //
    // Agora cada texto se guia pela posição DELE MESMO na tela, com uma regra
    // só para os 8 parágrafos: começa a aparecer quando entra pela base e está
    // inteiro ao chegar ao meio. O trecho é sempre metade da altura da tela,
    // seja qual for a seção. O título e o logo continuam como o Pedro aprovou
    // em 14/09, presos à seção. Os chamadores não passam mais
    // `secondaryTrigger`, `secondaryTriggerStart` nem `secondaryTriggerEnd`:
    // a regulagem mora aqui, num lugar só.
    // Quem mede: ferramentas/diagnostico/medir-geometria-cabecalhos.mjs.
    const TEXTO_COMECA = 'top bottom';    // o topo do texto aponta na base da tela
    const TEXTO_TERMINA = 'top 50%';      // e chegou ao meio dela
    const TEXTO_SUAVIDADE = 'sine.inOut'; // o mesmo fade da tela "COMEÇA NO PRESENTE"

    // Um parágrafo de cabeçalho entrando. Escondido por opacidade e revelado
    // ao rolar, preso à própria posição na tela. Quem esconde precisa revelar:
    // os 8 parágrafos estão em `mostrarTudoSemAnimacao()`.
    function entradaDoTexto(texto, id) {
        gsap.set(texto, { opacity: 0 });
        gsap.timeline({
            scrollTrigger: {
                trigger: texto,
                start: TEXTO_COMECA,
                end: TEXTO_TERMINA,
                scrub: 2,
                id
            }
        }).to(texto, { opacity: 1, duration: 1, ease: TEXTO_SUAVIDADE }, 0);
    }

    function animateSectionHeader({
        sectionSelector,
        titleSelector,
        primaryTextSelector,
        secondaryTextSelector = null,
        logoSelector = null,
        titleFromX = -700,
        trigger = null,
        idPrefix = ''
    }) {
        const section = document.querySelector(sectionSelector);
        const title = section && section.querySelector(titleSelector);
        const primaryText = section && section.querySelector(primaryTextSelector);
        // Veja: não depende mais do primary/título existir!
        const secondaryText = secondaryTextSelector ? section.querySelector(secondaryTextSelector) : null;
        const logo = logoSelector ? section.querySelector(logoSelector) : null;

        // O título e o logo viajam juntos, presos à seção (ver TITULO_* acima).
        if (title) {
            gsap.set(title, { opacity: 1, x: titleFromX });

            const tl = gsap.timeline({
                scrollTrigger: {
                    trigger: trigger || section,
                    start: TITULO_COMECA,
                    end: TITULO_TERMINA,
                    scrub: 2,
                    id: idPrefix + 'SectionTrigger'
                }
            });
            // Se houver logo, anima primeiro
            if (logo) {
                gsap.set(logo, { opacity: 0, yPercent: -50 });
                tl.fromTo(logo, { opacity: 0, yPercent: -50 }, { opacity: 1, yPercent: 0, duration: 0.6, ease: 'power3.out' }, '+=0.5');
            }
            tl.to(title, {
                x: 0,
                duration: 1,
                ease: TITULO_SUAVIDADE
            }, 0);
        }

        // Os dois textos entram cada um por si (ver TEXTO_* acima).
        if (primaryText) entradaDoTexto(primaryText, idPrefix + 'PrimaryTextTrigger');

        if (secondaryText) entradaDoTexto(secondaryText, idPrefix + 'SecondaryTextTrigger');
    }


    // 08/2026 — tarefa 2.5/A: removidas 14 linhas de um gsap.to(".section-transition")
    // comentado, que nunca chegou a rodar. Esta no historico do git se fizer falta.


    // ##################################################################################
                        // ANIMAÇÕES DA NAVEGAÇÃO DO MENU //
    // ##################################################################################

    const menuTrigger = document.getElementById('menuTrigger');
    const menuOverlay = document.getElementById('menuOverlay');
    const menuClose = document.getElementById('menuCloseTrigger');

    function openMenu() {
        // avisa quem usa leitor de tela que o menu esta aberto (tarefa 2.9)
        menuTrigger.setAttribute('aria-expanded', 'true');
        menuOverlay.classList.add('menu-open');
        menuOverlay.style.visibility = 'visible';
        gsap.fromTo(menuOverlay, 
          { scaleX: 0, opacity: 0 },
          { 
            scaleX: 1, 
            opacity: 1, 
            duration: 0.65, 
            ease: "power3.inOut",
            onComplete: () => {
              // Após abrir o overlay, faz fade-in stagger dos itens do menu:
              const menuItems = document.querySelectorAll('.menu-nav ul li');
              gsap.to(menuItems, {
                opacity: 1,
                y: 0,
                duration: 0.5,
                stagger: 0.09,
                ease: "power3.out"
              });
            }
          }
        );
      }

      function closeMenu() {
        menuTrigger.setAttribute('aria-expanded', 'false');
        const menuItems = document.querySelectorAll('.menu-nav ul li');
        // Some os itens antes do overlay
        gsap.to(menuItems, {
          opacity: 0,
          y: 32,
          duration: 0.3,
          stagger: { each: 0.04, from: "end" },
          ease: "power2.in"
        });
        // Depois fecha o overlay
        gsap.to(menuOverlay, {
          scaleX: 0,
          opacity: 0,
          duration: 0.5,
          delay: 0.36, // Dá tempo dos itens sumirem primeiro
          ease: "power2.in",
          onComplete: () => {
            menuOverlay.classList.remove('menu-open');
            menuOverlay.style.visibility = 'hidden';
            // Reseta os itens para o próximo open
            gsap.set(menuItems, { opacity: 0, y: 32 });
          }
        });
      }

      // Seleciona todos os links do menu
      const menuLinks = document.querySelectorAll('.menu-nav ul li a');

      // Para cada link, adiciona o evento de fechar o menu ao clicar
      menuLinks.forEach(link => {
        link.addEventListener('click', closeMenu);
      });

    menuTrigger.addEventListener('click', openMenu);
    menuClose.addEventListener('click', closeMenu);


    // ##################################################################################
                        // ROLAGEM SUAVE DOS LINKS DE ÂNCORA //
    // ##################################################################################
    //
    // Até 04/09/2026 quem fazia isto era uma regra herdada do Bootstrap:
    //   @media (prefers-reduced-motion: no-preference) { :root { scroll-behavior: smooth } }
    //
    // Ela saiu do CSS porque quebrava o ScrollTrigger. Para remedir a página, ele
    // leva a rolagem ao topo, mede e devolve, tudo no mesmo quadro. Com a rolagem
    // suave do CSS ligada esse movimento não acontece na hora, então ele media a
    // página onde ela estava: as posições de TODOS os gatilhos saíam deslocadas
    // pelo tanto que a página estivesse rolada. Medido em 04/09 no celular, com a
    // página em 13.580 px, os 39 gatilhos deslocaram exatamente -13.580 px.
    // A logo fixa do topo reaparecia e não sumia mais. É a tarefa 2.16.
    //
    // Feita aqui, a rolagem suave vale só para o clique do visitante. As
    // medições do ScrollTrigger continuam com salto instantâneo, como ele espera.
    const rolarSuave = (evento) => {
      const destino = evento.currentTarget.getAttribute('href');
      if (!destino || destino === '#') return;
      const alvo = document.querySelector(destino);
      if (!alvo) return;
      evento.preventDefault();
      const querMenosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      alvo.scrollIntoView({ behavior: querMenosMovimento ? 'auto' : 'smooth', block: 'start' });
      // a barra de endereços continua mostrando o que o link prometia
      if (history.replaceState) history.replaceState(null, '', destino);
    };
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', rolarSuave);
    });


    // ##################################################################################
                        // ANIMAÇÕES DO SCROLL HORIZONTAL //
    // ##################################################################################

    const panels = gsap.utils.toArray('.panel');
    const horizontalSection = document.querySelector('.horizontal-scroll-section');
    // --- QUEM DECIDE O QUE ANIMAR EM CADA TAMANHO DE TELA ---
    //
    // Até a etapa 2.6-E isto era um `isNarrow` lido UMA VEZ, no carregamento.
    // Duas consequências: a decisão nunca era revista (mudar o tamanho da
    // janela ou girar um tablet não reavaliava nada), e não havia como
    // atender quem pede menos movimento no sistema.
    //
    // Com `gsap.matchMedia()` o GSAP cria as animações quando a faixa passa a
    // valer e as DESFAZ sozinho quando deixa de valer — inclusive quando a
    // janela do computador é redimensionada de um lado para o outro do limite.
    // (quem pede menos movimento nem chega aqui: a saída é lá no começo)
    const CELULAR = '(max-width: 991px)';
    const COMPUTADOR = '(min-width: 992px)';
    const mm = gsap.matchMedia();

    // Mobile-only: fade out fixed hero logo as the hero scrolls out
    mm.add(CELULAR, () => {
      const logoEl = document.querySelector('.panel-hero-logo');
      const heroEl = document.querySelector('#hero');
      if (logoEl && heroEl) {
        // UM tween só controla a opacidade da logo, e ele é `scrub`: descer
        // apaga a logo, subir traz de volta, porque o scrub reverte sozinho.
        //
        // Até 04/09/2026 havia um SEGUNDO tween aqui, de "fade in", no mesmo
        // elemento e na mesma propriedade. Quando o visitante estava abaixo do
        // topo, os dois ficavam com progresso 1 ao mesmo tempo — um levando a
        // opacidade a 0, o outro a 1. Valia quem escrevesse por último, e cada
        // remedição do ScrollTrigger podia inverter essa ordem: a logo então
        // reaparecia por cima da página inteira. Era metade da tarefa 2.16.
        gsap.to(logoEl, {
          autoAlpha: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: 'top top',
            end: 'top -25%',
            scrub: true
          }
        });
      }
    });

    // Celular: a tela "COMEÇA NO PRESENTE", rolando na vertical. A entrada é a
    // mesma do computador (ver `telaComecaNoPresente`); aqui só se diz quando.
    mm.add(CELULAR, () => {
      const panel2 = document.querySelector('.panel.panel-content-white');
      if (panel2) {
        const tela2 = telaComecaNoPresente(panel2);
        ScrollTrigger.create({
          trigger: panel2,
          start: 'top 80%',
          end: 'bottom top',
          onEnter: tela2.iniciar,
          onLeaveBack: tela2.zerar,
        });
      }
    });

    // Mobile-only: Panel 3 and 4 parallax (vertical)
    mm.add(CELULAR, () => {
      // Panel 3: parallax image moves slightly on scroll
      const panel3 = document.querySelector('.panel.panel-image-parallax-container');
      // imagem E vídeo (C.3, 10/2026): a mesma caixa, o mesmo movimento
      const panel3Img = panel3 && panel3.querySelectorAll('.panel-image-parallax-image, .panel-image-parallax-video');
      if (panel3 && panel3Img && panel3Img.length) {
        gsap.fromTo(panel3Img,
          { yPercent: -20 },
          {
            yPercent: 20,
            ease: 'none',
            scrollTrigger: {
              trigger: panel3,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true
            }
          }
        );
      }

      // Panel 4: content moves a bit faster upward to suggest covering panel 3
      const panel4 = document.querySelector('.panel.panel-content-orange');
      const panel4Inner = panel4 && panel4.querySelector('.panel-content-orange-text-container') || panel4;
      if (panel4 && panel4Inner) {
        gsap.fromTo(panel4Inner,
          { yPercent: 6 },
          {
            yPercent: -12,
            ease: 'none',
            scrollTrigger: {
              trigger: panel4,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true
            }
          }
        );
      }
    });

    // Inicialização do ScrollSmoother
    mm.add(COMPUTADOR, () => {
    if (!horizontalSection || !panels.length) return;
        
        let scrollAmount = window.innerWidth * 1.5; // 150vw

        // 17/12/2026: a Teresa achava que o painel laranja "CONSULTORIA AMBIENTAL" passava rápido
        // demais. Causa: a tela ficava presa só enquanto os painéis andavam de lado; no instante
        // em que o laranja terminava de entrar, a página já começava a subir. Agora a tela fica
        // presa mais um trecho (ESPERA_NO_FIM), com o último painel parado e inteiro.
        // Quem prende a tela passou a ser um gatilho próprio, separado do movimento lateral:
        // assim o movimento continua um tween simples e linear, que é o que os gatilhos com
        // containerAnimation (parallax, tela "começa no presente", título laranja) exigem.
        const ESPERA_NO_FIM = () => window.innerHeight * 0.6;
        const prende = ScrollTrigger.create({
            id: 'rolagem-lateral-prende',
            trigger: horizontalSection,
            pin: true,
            start: "top top",
            end: () => "+=" + (scrollAmount + ESPERA_NO_FIM()),
            invalidateOnRefresh: true
        });

        // Navegação do Scroll Horizontal
        const scrollHorizontal = gsap.to(horizontalSection, {
            x: () => -scrollAmount,
            ease: "none",
            scrollTrigger: {
                trigger: horizontalSection,
                // Começa no mesmo ponto em que a tela prende e dura só o trecho lateral.
                // Em número, e não "top top": a seção já está presa pelo gatilho acima, e o
                // ScrollTrigger contaria esse trecho preso antes de começar (testado: o
                // movimento só começava depois de a tela soltar).
                start: () => prende.start,
                scrub: 1,
                end: () => prende.start + scrollAmount,
                invalidateOnRefresh: true
            }
        });


        // Efeito Parallax para a imagem de fundo (e, desde 10/2026, para o vídeo
        // por cima dela: os dois têm a mesma geometria e andam juntos)
        const parallaxImage = document.querySelectorAll('.panel-hero-background-image, .panel-hero-background-video');

        if (parallaxImage.length) {
            gsap.to(parallaxImage, {
                x: '20%', // Movimento horizontal da imagem
                ease: "none",
                scrollTrigger: {
                    trigger: '.panel-hero-background-image-wrap',
                    containerAnimation: scrollHorizontal, // Vincula ao scroll horizontal
                    start: "left center",
                    end: "right center",
                    scrub: true
                }
            });
        }


        // Seleciona os elementos
        const panelHero = document.querySelector('.panel-hero');
        const headingWrapper = document.querySelector('.hero-heading-wrapper');
        const subtextWrapper = document.querySelector('.hero-subtext-wrapper');
        const headingText = document.querySelector('.panel-hero-title');
        const subtextText = document.querySelector('.panel-hero-secondary-text');

        // Split e anima o heading (letras ou palavras)
        if (headingWrapper) {

            recortarTexto(headingText, { type: "lines,words", mask: "lines", }, (recorte) => {
                gsap.set(recorte.words, { yPercent: 100, opacity: 1 }); // Começa "escondido" para baixo

                return gsap.to(recorte.words, {
                    yPercent: 0,
                    duration: 1.2,
                    delay: 1,
                    ease: "power3.out",
                    stagger: 0.02, // Letras vão subindo uma a uma
                    scrollTrigger: {
                        trigger: headingWrapper,
                        // 17/12/2026: era "top 80%". Com o título menor (5rem), o topo dele ficou
                        // abaixo dos 80% da tela e a entrada nunca disparava: o título não aparecia.
                        // "top bottom" dispara assim que ele está na tela, em qualquer tamanho.
                        start: "top bottom",
                        once: true // Só anima uma vez
                    }
                });
            });
        }


        // Split e anima o subtexto (por linha e palavra)
        if (subtextWrapper) {
            recortarTexto(subtextText, { type: "lines,words", mask: "lines" }, (recorte) => {
                gsap.set(recorte.lines, { yPercent: 100, opacity: 1 });

                return gsap.to(recorte.lines, {
                    yPercent: 0,
                    duration: 1.2,
                    delay: 1.5,
                    ease: "power3.out",
                    stagger: 0.07, // Mais espaçado para multiline
                    scrollTrigger: {
                        trigger: subtextWrapper,
                        start: "top 85%",
                        once: true
                    }
                });
            });
        }


        
        // Verifica se os elementos existem
        if (".panel-hero-logo" && ".panel-hero") {

            // Calcula a distância de scroll para o fade
            const distanciaLogoFade = document.querySelector('.panel-hero').offsetWidth * 0.30;
            
            // Fade animation for fixed logo in .panel-hero
            gsap.to(".panel-hero-logo", {
                autoAlpha: 0, // Fade out
                ease: "none",
                scrollTrigger: {
                    trigger: ".horizontal-scroll-section", // Trigger based on the scrolling container
                    containerAnimation: scrollHorizontal, // Animation is controlled by the main horizontal scroll
                    start: "left left", // Start fading as soon as horizontal scroll begins
                    end: () => "+=" + distanciaLogoFade, // End fading when .panel-hero has scrolled 75% of its width
                    scrub: true,
                }
            });
        }


        const imageContainer = document.querySelector('.panel-image-parallax-container');
        const image = document.querySelectorAll('.panel-image-parallax-image, .panel-image-parallax-video');

        // Parallax para a imagem (e o vídeo, desde C.3) do Panel 3.
        // ⚠️ Medido em 03/10/2026: `imageScrollAmount` é 0 no computador, porque
        // responsive.css:42 (`img, video { max-width: 100% }`) vale lá também e a
        // imagem nunca teve os 150% de largura que o CSS pede. O tween existe e não
        // move nada. Deixado assim de propósito (a cliente pediu menos animação);
        // para devolver o deslize, dar à imagem e ao vídeo uma regra que vença o
        // max-width.
        if (imageContainer && image.length) {
            const imageContainerWidth = imageContainer.offsetWidth;
            const imageWidth = image[0].offsetWidth;
            const imageScrollAmount = imageWidth - imageContainerWidth;

            gsap.to(image, {
                x: () => -imageScrollAmount,
                ease: "none",
                scrollTrigger: {
                    trigger: imageContainer,
                    containerAnimation: scrollHorizontal,
                    start: "left right",
                    end: "right left",
                    scrub: 2
                }
            });
        }


        // A tela "COMEÇA NO PRESENTE". A entrada é a mesma do celular (ver
        // `telaComecaNoPresente`); aqui só se diz quando: assim que a tela começa
        // a entrar pela direita, e de novo sempre que se volta para trás dela.
        //
        // Sobre o logo: 08/2026, tarefa 2.14, o Lottie saiu daqui. A biblioteca
        // lottie-web pesava 298,4 KB e a animacao .json outros 26,8 KB, 325 KB
        // baixados em toda visita para animar um logo. O logo agora e um SVG comum
        // de 8,8 KB (assets/logo-clorofilla-cor.svg, extraido do proprio .json e
        // conferido pixel a pixel). Decisao do Pedro em 31/08: entrada simples, com
        // o logo surgindo de baixo. A animacao antiga (o traco se desenhando) NAO foi
        // reproduzida, por escolha consciente dele. Os arquivos .json/.lottie/.webm
        // continuam em assets/ caso um dia queira de volta.
        const section = document.querySelector('.panel.panel-content-white');
        if (section) {
            const tela2 = telaComecaNoPresente(section);
            ScrollTrigger.create({
                trigger: section,
                containerAnimation: scrollHorizontal,
                start: 'left right',
                end: 'right left',
                id: 'tela-comeca-no-presente',
                onEnter: tela2.iniciar,
                onLeaveBack: tela2.zerar,
            });
        }

        // Painel 4: Animação do título vindo da esquerda no scroll horizontal

        // 1. Seletor do título
        const orangeTitle = document.querySelector('.panel-content-orange-title');
        const orangePanel = document.querySelector('.panel.panel-content-orange');

        // 2. Animação: título sai da esquerda e entra na posição original
        if (orangeTitle && orangePanel) {
            // Define o quanto ele vai começar fora da tela (em px ou em %)
            gsap.set(orangeTitle, { x: '-120%', opacity: 0.8 }); // começa bem fora da esquerda

            // 17/12/2026 (noite): o título entrava rápido demais (Teresa na reunião, Pedro depois).
            // Antes: percorria o caminho inteiro em 22% da largura da tela de rolagem (317 px a
            // 1440), com 'expo.out', que gasta quase todo o movimento logo no começo.
            // Agora: começa quando o painel laranja aponta na tela e chega ao lugar junto com o
            // painel, quando ele para (720 px de rolagem a 1440: mais que o dobro do trecho antigo),
            // com 'power1.out', bem mais suave. Terminar depois de o painel parar foi testado e
            // descartado: quem parasse ali via o "C" cortado na borda (queixa de 28/11).
            gsap.to(orangeTitle, {
                x: '0%',
                opacity: 0.8,
                ease: 'power1.out',
                scrollTrigger: {
                    id: 'titulo-laranja',
                    start: () => prende.start + window.innerWidth,
                    end: () => prende.start + scrollAmount,
                    scrub: 1,
                    invalidateOnRefresh: true
                }
            });
        }
    });



    const servicosAccordionTriggers = document.querySelectorAll('.servicos-accordion-trigger');

    if (servicosAccordionTriggers.length) {
      const toggleAccordionPanel = (trigger, expand) => {
        if (!trigger) return;
        const item = trigger.closest('.servicos-accordion-item');
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;

        trigger.setAttribute('aria-expanded', String(expand));
        if (item) {
          item.classList.toggle('is-open', expand);
        }
        if (panel) {
          if (expand) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        }
      };

      // O estado inicial de cada item vem do `aria-expanded` escrito no HTML.
      // Desde 14/09/2026 os três nascem em "false": o Pedro pediu o acordeão
      // com tudo fechado, abrindo só quando a pessoa aperta o "+". Para mudar
      // isso de novo, mexa no HTML — não aqui.
      servicosAccordionTriggers.forEach((trigger) => {
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        toggleAccordionPanel(trigger, isExpanded);
      });

      servicosAccordionTriggers.forEach((trigger) => {
        trigger.addEventListener('click', () => {
          const isExpanded = trigger.getAttribute('aria-expanded') === 'true';

          servicosAccordionTriggers.forEach((otherTrigger) => {
            if (otherTrigger === trigger) return;
            toggleAccordionPanel(otherTrigger, false);
          });

          toggleAccordionPanel(trigger, !isExpanded);
          ScrollTrigger.refresh();
        });

        trigger.addEventListener('keydown', (event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();

          const triggersArray = Array.from(servicosAccordionTriggers);
          const currentIndex = triggersArray.indexOf(trigger);
          if (currentIndex === -1) return;

          const direction = event.key === 'ArrowDown' ? 1 : -1;
          const nextIndex = (currentIndex + direction + triggersArray.length) % triggersArray.length;

          triggersArray[nextIndex].focus();
        });
      });
    }

    const servicosItemTriggers = document.querySelectorAll('.servicos-item-trigger');

    if (servicosItemTriggers.length) {
      const toggleItemPanel = (trigger, expand) => {
        if (!trigger) return;
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;

        trigger.setAttribute('aria-expanded', String(expand));
        if (panel) {
          if (expand) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        }
      };

      servicosItemTriggers.forEach((trigger) => {
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        toggleItemPanel(trigger, isExpanded);

        trigger.addEventListener('click', () => {
          const expanded = trigger.getAttribute('aria-expanded') === 'true';
          toggleItemPanel(trigger, !expanded);
          ScrollTrigger.refresh();
        });

        trigger.addEventListener('keydown', (event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();

          const list = trigger.closest('.servicos-accordion-list');
          if (!list) return;

          const triggers = Array.from(list.querySelectorAll('.servicos-item-trigger'));
          const currentIndex = triggers.indexOf(trigger);
          if (currentIndex === -1) return;

          const direction = event.key === 'ArrowDown' ? 1 : -1;
          const nextIndex = (currentIndex + direction + triggers.length) % triggers.length;

          triggers[nextIndex].focus();
        });
      });
      ScrollTrigger.refresh();
    }




// ##################################################################################
                        // ANIMAÇÃO DO HEADER "SOBRE NÓS" //
// ##################################################################################    

    
    const sobreTitle = document.querySelector('.sobre-title');
    const sobrePrimaryText = document.querySelector('.sobre-primary-text');
    const sobreSecondaryText = document.querySelector('.sobre-secondary-text');

    // Verifica se os elementos existem
    if (sobreTitle && sobrePrimaryText && sobreSecondaryText) {
        
        animateSectionHeader({
            sectionSelector: '.sobre-section',
            titleSelector: '.sobre-title',
            primaryTextSelector: '.sobre-primary-text',
            logoSelector: '.sobre-logo',
            secondaryTextSelector: '.sobre-secondary-text',
            idPrefix: 'sobre'
        });
    }


// ##################################################################################
// ANIMAÇÃO "MINIMIZANDO RISCOS" COM SCROLLTRIGGER SIMPLES
// ##################################################################################  

    // Elementos
    const minimizandoTitle = document.querySelector('.minimizando-title');
    const riscosTitle = document.querySelector('.riscos-title');
    const subtitleWrapper = document.querySelector('.minimizando-subtitle-wrapper');
    const minimizandoContainer = document.querySelector('.minimizando-riscos-container');

    if (minimizandoContainer && minimizandoTitle && riscosTitle && subtitleWrapper) {
    // Estado inicial dos elementos (fora de lugar, invisível se quiser fade)
    gsap.set(minimizandoTitle, { x: 80 });            // Começa mais à direita
    gsap.set(riscosTitle, { x: -100 });                // Começa mais à esquerda (opcional, para dar mais movimento)
    gsap.set(subtitleWrapper, { x: 80, opacity: 0 }); // Fora e invisível

    // "Minimizando" desliza para a esquerda
    gsap.to(minimizandoTitle, {
        x: -300, // Valor negativo = para a esquerda
        ease: 'power3.out',
        scrollTrigger: {
        trigger: minimizandoContainer,
        start: 'top 50%',
        end: 'bottom 20%',
        scrub: 2,
        // markers: true,
        invalidateOnRefresh: true
        }
    });

    // "Riscos" desliza para a direita
    gsap.to(riscosTitle, {
        x: 200, // Valor positivo = para a direita
        ease: 'power3.out',
        scrollTrigger: {
        trigger: minimizandoContainer,
        start: 'top 30%',
        end: 'bottom 20%',
        scrub: 2,
        // markers: true,
        invalidateOnRefresh: true
        }
    });

    // Subtítulo + seta deslizam para a esquerda e fazem fade in
    gsap.to(subtitleWrapper, {
        x: -80,
        opacity: 1,
        ease: 'power3.out',
        scrollTrigger: {
        trigger: minimizandoContainer,
        start: 'top 20%',
        end: 'bottom 20%',
        scrub: 1.5,
        // markers: true,
        invalidateOnRefresh: true
        }
    });
    }


// ##################################################################################
// SLIDE SEÇÃO SOBRE NÓS
// ##################################################################################


    const itsSection = document.querySelector('.image-text-slider-section');
    if (!itsSection) return;
  
    const itsContainer = itsSection.querySelector('.its-container');
    const itsContentSlider = itsSection.querySelector('.its-content-slider');
    const slides = itsSection.querySelectorAll('.its-slide');
    const itsBgImages = itsSection.querySelectorAll('.its-image-frame .its-slide-bg-image');
  
    // ---- Animação Parallax & Zoom (usando GSAP ScrollTrigger, sem IntersectionObserver) ----
  
    if (itsContainer && itsContentSlider && itsBgImages.length > 0) {
      mm.add(COMPUTADOR, () => {
      // Parallax no container
      gsap.fromTo(
        itsContainer,
        { yPercent: 5 },
        {
          yPercent: -15,
          ease: "none",
          scrollTrigger: {
            trigger: itsSection,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.8,
            invalidateOnRefresh: true,
            id: "imageTextSliderParallax"
            // markers: true
          }
        }
      );
  
      // Zoom nas imagens de fundo (todas, para o efeito de profundidade)
      gsap.to(itsBgImages, {
        scale: 1.25,
        xPercent: -15,
        ease: "none",
        scrollTrigger: {
          trigger: itsSection,
          start: "top bottom",
          end: "bottom top",
          scrub: 1.5,
          invalidateOnRefresh: true,
          id: "imageZoomEffect"
          // markers: true
        }
      });
  
      // Parallax no content slider
      gsap.to(itsContentSlider, {
        y: 160, // era 550: a caixa descia rápido e passava do fim da seção, que a cortava (Pedro, 15/12/2026)
        ease: "none",
        scrollTrigger: {
          trigger: itsSection,
          start: "top bottom",
          end: "bottom top",
          scrub: 1.5,
          invalidateOnRefresh: true,
          id: "contentSliderParallax"
          // markers: true
        }
      });
      });

      mm.add(CELULAR, () => {
        // Mobile: sem parallax/zoom; limpa transforms para respeitar posicionamento natural
        gsap.set([itsContainer, itsContentSlider, itsBgImages], { clearProps: 'transform' });
      });
    }
  
    const nextButton = itsSection.querySelector('.its-slider-navigation .its-arrow.next');
    const nextButtonTitleText = nextButton ? nextButton.querySelector('.its-next-slide-title-text') : null;
  
    // Parallax & zoom anim (mantém igual, omiti para clareza, use seu trecho anterior...)
  
    let currentSlideIndex = 0;
  
    function updateNextSlideTitle() {
      if (!nextButtonTitleText || slides.length === 0) return;
      const nextIdx = (currentSlideIndex + 1) % slides.length;
      const nextSlideTitleElement = slides[nextIdx].querySelector('.its-slide-title');
      nextButtonTitleText.textContent = nextSlideTitleElement ? nextSlideTitleElement.textContent : '';
    }
  
    function animateSlideTransition(oldIndex, newIndex) {
        const DURATION = 0.6;
        const oldSlide = slides[oldIndex];
        const newSlide = slides[newIndex];
      
        // Fade out do box inteiro do slide atual
        gsap.to(oldSlide, {
          autoAlpha: 0,
          duration: DURATION / 2,
          ease: "power1.in",
          onComplete: () => {
            oldSlide.classList.remove('active');
            itsBgImages[oldIndex].classList.remove('active');
      
            // Ativa o próximo slide (box inteiro)
            newSlide.classList.add('active');
            itsBgImages[newIndex].classList.add('active');
      
            // Fade in do box novo
            gsap.fromTo(newSlide,
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: DURATION * 0.7, ease: "power1.out" }
            );
          }
        });
      
        // Crossfade das imagens de fundo continua normal
        gsap.to(itsBgImages[oldIndex], {
          autoAlpha: 0,
          duration: DURATION,
          ease: "power1.inOut"
        });
        gsap.to(itsBgImages[newIndex], {
          autoAlpha: 1,
          duration: DURATION,
          ease: "power1.inOut"
        });
      }
  
    if (
      slides.length > 0 &&
      itsBgImages.length === slides.length &&
      nextButton
    ) {
      gsap.set(slides[0].querySelectorAll('.its-slide-title, .its-slide-text, .its-navigation'), { autoAlpha: 1, y: 0 });
      updateNextSlideTitle();
  
      nextButton.addEventListener('click', () => {
        const oldIndex = currentSlideIndex;
        currentSlideIndex = (currentSlideIndex + 1) % slides.length;
        animateSlideTransition(oldIndex, currentSlideIndex);
        updateNextSlideTitle();
      });
    } else if (nextButton) {
      // Sem botão não há carrossel: é o bloco parado (desde 13/12/2026), e isso não é erro.
      console.warn('Slider não pôde ser inicializado: elementos faltando ou contagem de slides/imagens não corresponde.');
    }



    // ##################################################################################
                        // ANIMAÇÃO TEXTOS HEADER "O QUE FAZEMOS"//
    // ##################################################################################

    const oqfTitle = document.querySelector('.oqf-title');
    const oqfPrimaryText = document.querySelector('.oqf-primary-text');
    const oqfSecondaryText = document.querySelector('.oqf-secondary-text');

    if (oqfTitle && oqfPrimaryText && oqfSecondaryText) {

        animateSectionHeader({
            sectionSelector: '.o-que-fazemos-intro',
            titleSelector: '.oqf-title',
            primaryTextSelector: '.oqf-primary-text',
            logoSelector: '.sobre-logo',
            secondaryTextSelector: '.oqf-secondary-text',
            idPrefix: 'oqf',
            trigger: '.oqf-header-elements' // igual à sua timeline original
        });
        
    }

    // ##################################################################################
                        // HEADER DIFERENCIAIS TOPO //
    // ##################################################################################
    const diffTop = document.querySelector('#diferenciais-topo');
    if (diffTop) {
        // Fade BG em toda a seção "O Que Fazemos"
        const oqfSection = document.querySelector('#o-que-fazemos');
        if (oqfSection) {
            gsap.set(oqfSection, { backgroundColor: 'rgba(153,179,129,0)' });
            gsap.timeline({
                scrollTrigger: {
                    trigger: diffTop, // mantém o header como gatilho
                    start: 'top 75%',
                    end: 'bottom 50%',
                    scrub: true,
                    // markers: true
                }
            })
            .to(oqfSection, {
                backgroundColor: 'rgba(153,179,129,0.75)',
                duration: 0.25,
                ease: 'power2.out'
            })
            .to(oqfSection, {
                backgroundColor: 'rgba(153,179,129,1)',
                duration: 0.25,
                ease: 'power2.out'
            });
        }

        // Header text animation
        animateSectionHeader({
            sectionSelector: '#diferenciais-topo',
            titleSelector: '.diferenciais-title',
            primaryTextSelector: '.diferenciais-primary-text',
            logoSelector: '.sobre-logo',
            secondaryTextSelector: '.diferenciais-secondary-text',
            titleFromX: 700,
            trigger: diffTop,
            idPrefix: 'difTop'
        });
    }



    // ##################################################################################
                        // ANIMAÇÃO ENTRADA DOS CARDS O QUE FAZEMOS//
    // ##################################################################################

    // Timeline de entrada dos cards com ScrollTrigger
    const cardContainers = document.querySelectorAll('.oqf-card-container');

    const cardsTimeline = gsap.timeline({
    scrollTrigger: {
        trigger: '.oqf-grid',
        start: 'top 80%',
        end: 'bottom 20%',
        once: true,
        toggleActions: 'play reverse play reverse',
        // onEnter | onLeave | onEnterBack | onLeaveBack
        // markers: true,
        id: 'oqfCardsGridEntrance'
                    // 08/2026 — tarefa 2.13: removidos os callbacks onEnter / onLeave /
                    // onEnterBack / onLeaveBack. Eles chamavam setupQuestionMarquees() e
                    // resetMarqueeTimelines(), que nao existiam — o efeito marquee havia sido
                    // desativado e so as chamadas ficaram. Cada entrada ou saida desta secao
                    // na tela disparava um ReferenceError dentro do ciclo de atualizacao do
                    // ScrollTrigger. Medido antes e depois em WebKit e Blink: a remocao
                    // elimina a excecao e NAO altera o comportamento visual — os cards
                    // continuam entrando e revertendo exatamente como antes.
    }
    });

    cardsTimeline.fromTo(cardContainers, 
    { opacity: 0, scale: 0.8, y: 50, transformOrigin: "bottom center" },
    { opacity: 1, scale: 1, y: 0, duration: 0.8, stagger: 0.15, ease: "power2.out" }
    );




    // 08/2026 — tarefa 2.5/A: aqui ficava a funcao setupQuestionMarquees(), comentada e
    // sem uso desde antes deste projeto (39 linhas). O efeito "marquee" — a pergunta do
    // card deslizando na horizontal — foi desativado por quem construiu o site. As chamadas
    // que sobraram para ela ja tinham sido removidas na tarefa 2.13. O corpo morto saiu
    // agora. Para reativar o efeito, o codigo esta no historico do git.


    // ##################################################################################
                        // FUNÇÃO PARA CONFIGURAR O EFEITO FLIP NOS CARDS //
    // ##################################################################################

    // Seletores principais
    const oqfCardContainers = document.querySelectorAll('.oqf-card-container');
    const oqfGrid = document.querySelector('.oqf-grid');

    // Array global para armazenar as timelines de flip
    let oqfFlipTimelines = [];

    // Função para configurar flips (independente de qualquer marquee)
    function setupCardFlips(cardContainers) {
        // Limpa flips anteriores
        if (oqfFlipTimelines.length) {
            oqfFlipTimelines.forEach(tl => tl && tl.kill());
            oqfFlipTimelines = [];
        }

        cardContainers.forEach((container, index) => {
            const card = container.querySelector('.oqf-card');
            if (!card) return;

            let isAnimating = false;

            // Set inicial das propriedades 3D
            gsap.set(card, {
                transformStyle: "preserve-3d",
                transformPerspective: 1000,
                rotationY: 0,
                transformOrigin: "center center"
            });

            // Backface visibility para as faces
            const front = card.querySelector('.oqf-card-front');
            const back = card.querySelector('.oqf-card-back');
            if (front && back) {
                gsap.set([front, back], { backfaceVisibility: "hidden" });
            }

            // Timeline do flip
            const flipTl = gsap.timeline({
                paused: true,
                onStart: () => { isAnimating = true; },
                onComplete: () => { isAnimating = false; },
                onReverseComplete: () => { isAnimating = false; }
            })
            .to(card, {
                rotationY: 180,
                duration: 0.6,
                ease: "power2.inOut"
            });

            oqfFlipTimelines[index] = flipTl;

            // Eventos de hover
            container.addEventListener('mouseenter', () => {
                if (!isAnimating && Math.abs(gsap.getProperty(card, 'rotationY') % 360) < 10) {
                    flipTl.play();
                }
            });

            container.addEventListener('mouseleave', () => {
                if (!isAnimating && Math.abs(gsap.getProperty(card, 'rotationY') % 360) > 170) {
                    flipTl.reverse();
                }
            });
        });
    }

    // Função para resetar todos os flips quando grid sai da viewport
    function resetCardFlips(cardContainers) {
        cardContainers.forEach((container, idx) => {
            const card = container.querySelector('.oqf-card');
            if (card) {
                gsap.set(card, { rotationY: 0 });
            }
        });
    }

    // Chama o setup no ScrollTrigger (entrada do grid)
    gsap.timeline({
        scrollTrigger: {
            trigger: oqfGrid,
            start: 'top 80%',
            end: 'bottom 20%',
            toggleActions: 'play reverse play reverse',
            onEnter: () => {
                setupCardFlips(oqfCardContainers);
            },
            onLeave: function () {
                resetCardFlips(oqfCardContainers);
            },
            onEnterBack: () => {
                setupCardFlips(oqfCardContainers);
            },
            onLeaveBack: () => {
                resetCardFlips(oqfCardContainers);
            }
        }
    }).fromTo(oqfCardContainers,
        { opacity: 0, scale: 0.8, y: 50, transformOrigin: "bottom center" },
        { opacity: 1, scale: 1, y: 0, duration: 0.8, stagger: 0.15, ease: "power2.out" }
    );





// ##################################################################################
//                  ANIMAÇÃO SLIDES DIFERENCIAIS + SPLITTEXT não scrubbado
// ##################################################################################

const diferenciaisSlides = gsap.utils.toArray('.diferenciais-section');
const container = document.querySelector('.vertical-section-diferenciais');
const totalSlides = diferenciaisSlides.length;

// Recorta o título de cada slide em letras.
//
// Aqui a animação NÃO nasce no recorte: quem a dispara é a rolagem, mais
// abaixo, e o estado de cada slide vive no campo `revealed`. Por isso o objeto
// de dados é criado ANTES do recorte — quando o recorte se refizer (etapa
// 2.6-C2), as letras novas precisam nascer no mesmo estado em que as antigas
// estavam: escondidas se o slide ainda não entrou, no lugar se já entrou.
const headingSplitData = diferenciaisSlides.map(slide => {
  const heading = slide.querySelector('.diferenciais-heading');
  if (!heading) return null;
  const dados = { split: null, heading, slide, revealed: false, timeline: null };
  dados.split = recortarTexto(heading, { type: "lines,chars" }, (recorte) => {
    gsap.set(recorte.chars, dados.revealed
      ? { yPercent: 0, opacity: 1, display: 'inline-block' }
      : { yPercent: 100, opacity: 0, display: 'inline-block' });
  });
  return dados;
}).filter(Boolean);

const parallaxAmount = 20;
const scrollDuration = (totalSlides - 1) * window.innerHeight;

// Inicializa todos os slides: só o primeiro visível no início
diferenciaisSlides.forEach((slide, i) => {
  slide.style.zIndex = i;
  slide.style.visibility = i === 0 ? 'visible' : 'hidden';
  gsap.set(slide, { y: 0 });
});

// Mobile vs Desktop behavior
mm.add(CELULAR, () => {
  // Mobile fallback: per-slide triggers (no pin)
  diferenciaisSlides.forEach((slide, i) => {
    slide.style.visibility = 'visible';
    const overlay = slide.querySelector('.diferenciais-overlay');
    const splitData = headingSplitData[i];

    // Initial state
    if (overlay) gsap.set(overlay, { opacity: 0 });

    const textElem = slide.querySelector('.diferenciais-text');

    function revealText() {
      if (!splitData) return;
      if (!splitData.revealed) {
        splitData.revealed = true;
        const tl = gsap.timeline();
        tl.to(splitData.split.chars, {
          yPercent: 0,
          opacity: 1,
          stagger: { each: 0.02, amount: 0.6, from: 'random' },
          duration: 0.5,
          ease: 'power2.out'
        });
        if (textElem) {
          tl.fromTo(
            textElem,
            { x: -40, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.5, ease: 'power2.out' },
            '-=0.35'
          );
        }
        splitData.timeline = tl;
      }
    }

    function hideText() {
      if (!splitData) return;
      if (splitData.revealed) {
        splitData.revealed = false;
        if (splitData.timeline) splitData.timeline.kill();
        gsap.to(splitData.split.chars, {
          yPercent: 100,
          opacity: 0,
          duration: 0.35,
          ease: 'power2.in'
        });
        if (textElem) {
          gsap.to(textElem, { x: -40, opacity: 0, duration: 0.35, ease: 'power2.in' });
        }
      }
    }

    // 1) Scroll down: when top approaches top → overlay fade in, reveal text
    //    when slide leaves upwards → overlay fade out, hide text
    ScrollTrigger.create({
      trigger: slide,
      start: 'top 12%',
      end: 'bottom top',
      onEnter: () => {
        if (overlay) gsap.to(overlay, { opacity: 0.75, duration: 0.5, ease: 'power2.out' });
        revealText();
      },
      onLeave: () => {
        if (overlay) gsap.to(overlay, { opacity: 0, duration: 0.3, ease: 'power2.out' });
        hideText();
      }
    });

    // 2) Scroll up: fade in when slide bottom nears viewport bottom (~80% visible)
    ScrollTrigger.create({
      trigger: slide,
      start: 'bottom 65%',
      end: 'top bottom',
      onEnterBack: () => {
        if (overlay) {
          const tl = gsap.timeline();
          tl.to(overlay, { opacity: 0.75, duration: 0.45, ease: 'power2.out' })
            .add(() => revealText(), '>-0.05');
        } else {
          revealText();
        }
      },
      onLeaveBack: () => {
        if (overlay) gsap.to(overlay, { opacity: 0, duration: 0.3, ease: 'power2.out' });
        hideText();
      }
    });

    // 3) Scroll up: hide exactly when slide leaves the viewport by the bottom
    ScrollTrigger.create({
      trigger: slide,
      start: 'top bottom',
      end: 'top top',
      onLeaveBack: () => {
        if (overlay) gsap.to(overlay, { opacity: 0, duration: 0.3, ease: 'power2.out' });
        hideText();
      }
    });
  });

  // Safety reset: leaving the Diferenciais section upward resets all overlays/text
  const diffSectionEl = document.querySelector('#diferenciais');
  if (diffSectionEl) {
    ScrollTrigger.create({
      trigger: diffSectionEl,
      start: 'top bottom',
      end: 'bottom top',
      onLeaveBack: () => {
        diferenciaisSlides.forEach((slide, i) => {
          const overlay = slide.querySelector('.diferenciais-overlay');
          if (overlay) gsap.set(overlay, { opacity: 0 });
          const textElem = slide.querySelector('.diferenciais-text');
          if (textElem) gsap.set(textElem, { x: -40, opacity: 0 });
          const hd = headingSplitData[i];
          if (hd && hd.split) {
            gsap.set(hd.split.chars, { yPercent: 100, opacity: 0 });
            hd.revealed = false;
            if (hd.timeline) hd.timeline.kill();
            hd.timeline = null;
          }
        });
      }
    });
  }
});

mm.add(COMPUTADOR, () => {
// ============== OVERLAY DO PRIMEIRO SLIDE (fade independente, sem scrub) ==============
const firstSlide = diferenciaisSlides[0];
if (firstSlide) {
  const firstOverlay = firstSlide.querySelector('.diferenciais-overlay');
  if (firstOverlay) {
    gsap.set(firstOverlay, { opacity: 0 });

    let userScrolled = false;

    // Escuta qualquer rolagem de usuário
    window.addEventListener('scroll', () => {
      userScrolled = true;
    }, { once: true });

    ScrollTrigger.create({
      trigger: firstSlide,
      start: 'top 15%',
      end: 'bottom top',
      onEnter: () => {
        // Só faz fade-in se foi scroll do usuário
        if (userScrolled) {
          gsap.to(firstOverlay, { opacity: 0.75, duration: 1.2, ease: 'power2.out' });
        } else {
          gsap.set(firstOverlay, { opacity: 0.75 });
        }
      },
      onLeave: function () {
        gsap.to(firstOverlay, { opacity: 0, duration: 0.4, ease: 'power2.out' });
      },
      onEnterBack: () => {
        gsap.to(firstOverlay, { opacity: 0.75, duration: 0.4, ease: 'power2.out' });
      },
      onLeaveBack: () => {
        gsap.to(firstOverlay, { opacity: 0, duration: 0.4, ease: 'power2.out' });
      }
    });
  }
}

// ============== SCROLLTRIGGER PRINCIPAL DOS SLIDES ==============
ScrollTrigger.create({
  trigger: container,
  start: "top top",
  end: `+=${scrollDuration}`,
  pin: true,
  anticipatePin: 0.15,
  scrub: 3,
  onUpdate: (self) => {
    const progress = self.progress * (totalSlides - 1);

    diferenciaisSlides.forEach((slide, i) => {
      const overlay = slide.querySelector('.diferenciais-overlay');
      const prevSlide = diferenciaisSlides[i - 1];
      const splitData = headingSplitData[i];
      let localProgress = progress - (i - 1);

      // ========== SCRUB PART (overlay etc) ==========
      if (progress > i - 1 && progress <= i) {
        // Slide está entrando
        slide.style.visibility = "visible";
        slide.style.zIndex = totalSlides + 2;
        gsap.set(slide, { y: (1 - localProgress) * 100 + "vh" });

        // Overlay
        let overlayOpacity = 0;
        if (localProgress >= 0.75) {
          overlayOpacity = gsap.utils.mapRange(0.75, 1, 0, 0.75, localProgress);
        }
        if (overlay && i > 0) gsap.set(overlay, { opacity: overlayOpacity });

        // Parallax do anterior
        if (i > 0 && prevSlide) {
          prevSlide.style.visibility = "visible";
          prevSlide.style.zIndex = totalSlides;
          gsap.set(prevSlide, { y: -parallaxAmount * localProgress + "vh" });
          const prevOverlay = prevSlide.querySelector('.diferenciais-overlay');
          if (prevOverlay) gsap.set(prevOverlay, { opacity: 0.75 });
        }
      } else if (progress > i && progress <= i + 1) {
        // Slide fixo no topo
        slide.style.visibility = "visible";
        slide.style.zIndex = totalSlides + 2;
        gsap.set(slide, { y: 0 });
        if (overlay && i > 0) gsap.set(overlay, { opacity: 0.75 });
      } else {
        // Fora de cena
        slide.style.visibility = "hidden";
        gsap.set(slide, { y: 0 });
        if (overlay) gsap.set(overlay, { opacity: 0 });
      }

      // ========== NON-SCRUB PART (SplitText trigger apenas uma vez) ==========
      if (splitData) {
        // Quando slide está animando: dispara reveal uma única vez
        if (!splitData.revealed && progress > i - 1 && progress <= i && localProgress >= 0.75) {
          splitData.revealed = true;
          // Timeline com ease!
          splitData.timeline = gsap.timeline();

          // Array randomizado para stagger
          splitData.timeline.to(splitData.split.chars, {
            yPercent: 0,
            opacity: 1,
            stagger: { each: 0.02, amount: 0.6, from: "random" },
            duration: 0.5,
            ease: "power2.out"
          });

          // Animação do <p>
          const textElem = slide.querySelector('.diferenciais-text');
          if (textElem) {
            splitData.timeline.fromTo(
              textElem,
              { x: -40, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.5, ease: "power2.out" },
              "-=0.35"
            );
          }
        }

        // Quando slide volta a ser escondido: reseta (com hack para o primeiro)
        let shouldReset = false;

        if (splitData.revealed) {
          if (i === 0) {
            const slideRect = slide.getBoundingClientRect();
            if (slideRect.top > 1 || progress <= i - 1) shouldReset = true;
          } else {
            const slideRect = slide.getBoundingClientRect();
            const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
            if (progress <= i - 1 || slideRect.top >= viewportHeight) shouldReset = true;
          }

          if (shouldReset) {
            splitData.revealed = false;
            if (splitData.timeline) splitData.timeline.kill();
            // Anima o fade out das letras (SplitText)
            gsap.to(splitData.split.chars, {
              yPercent: 100,
              opacity: 0,
              duration: 0.4,
              stagger: { each: 0.01, amount: 0.2, from: "random" },
              ease: "power2.in"
            });
            // Fade out do <p>
            const textElem = slide.querySelector('.diferenciais-text');
            if (textElem) {
              gsap.to(textElem, {
                x: -40,
                opacity: 0,
                duration: 0.4,
                ease: "power2.in"
              });
            }
          }
        }
      }
    });
  }
});
});

// ============== HACK: Força animação do texto do primeiro slide ao entrar no topo ==============
ScrollTrigger.create({
  trigger: container,
  start: "top top",
  end: "+=1", // só para executar uma vez
  onEnter: () => {
    const splitData = headingSplitData[0];
    if (splitData && !splitData.revealed) {
      splitData.revealed = true;
      splitData.timeline = gsap.timeline();

      splitData.timeline.to(splitData.split.chars, {
        yPercent: 0,
        opacity: 1,
        stagger: { each: 0.02, amount: 0.6, from: "random" },
        duration: 0.5,
        ease: "power2.out"
      });

      const textElem = diferenciaisSlides[0].querySelector('.diferenciais-text');
      if (textElem) {
        splitData.timeline.fromTo(
          textElem,
          { x: -40, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.5, ease: "power2.out" },
          "-=0.35"
        );
      }
    }
  }
});



    const servicosTitle = document.querySelector('.servicos-title');
    const servicosPrimaryText = document.querySelector('.servicos-primary-text');

    if (servicosTitle && servicosPrimaryText) {
        animateSectionHeader({
            sectionSelector: '.servicos-intro',
            titleSelector: '.servicos-title',
            primaryTextSelector: '.servicos-primary-text',
            secondaryTextSelector: '.servicos-secondary-text',
            logoSelector: '.servicos-logo',
            idPrefix: 'servicos',
            trigger: '.servicos-header-elements'
        });

        ScrollTrigger.refresh();
    }





// ##################################################################################
//                  ANIMAÇÃO TÍTULO CONTATO
// ##################################################################################

    // Certifique-se de que gsap esteja carregado
    gsap.set('.word-esq', { x: '120%', opacity: 0 });
    gsap.set('.word-dir', { x: '-120%', opacity: 0 });
    gsap.set('#contato-form', { opacity: 0 });
    gsap.set('.contato-card', { opacity: 0 });

    // Fade in do formulário (sem scrub)
    gsap.to('#contato-form', {
      opacity: 1,
      duration: 2.5,
      //delay: 0.9,
      ease: 'power3.out',
      scrollTrigger: {
        id: 'contatoForm',
        trigger: '#contato-form',
        start: 'top 60%',
        end: 'bottom top',
        toggleActions: 'play none none reverse',
        //markers: true // remover depois de testar
      }
    });

    // Fade in dos cards com stagger (sem scrub)
    gsap.to('.contato-card', {
      opacity: 1,
      duration: 2,
      ease: 'power3.out',
      stagger: { each: 0.3, from: 'start' },
      scrollTrigger: {
        id: 'contatoCards',
        trigger: '#contato-card',
        start: 'top 80%',
        end: 'bottom top',
        toggleActions: 'play none none reverse',
        //markers: true // remover depois de testar
      }
    });
  
    gsap.timeline({
      scrollTrigger: {
        trigger: '.contato-title',
        start: 'top 75%', // ajuste para iniciar a animação quando desejar
        // once: true,
        scrub: 2,
        //markers: true
      }
    })
    .to(['.word-esq', '.word-dir'], {
        x: '0%',
        opacity: 1,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0 // zero = juntos
      }, 0);

    const contatoForm = document.getElementById('contato-form');
    const contatoFeedback = document.getElementById('contato-feedback');

    if (contatoForm) {
      const submitButton = contatoForm.querySelector('button[type="submit"]');

      const setFeedback = (message, type = '') => {
        if (!contatoFeedback) return;
        contatoFeedback.textContent = message;
        contatoFeedback.classList.remove('is-success', 'is-error');
        if (type) contatoFeedback.classList.add(type);
      };

      // Travas contra robôs (22/11/2026; o porquê está no form-handler.php).
      // A ficha é pedida quando o visitante começa a mexer no formulário, e
      // não ao abrir a página, para não custar nada a quem só navega. O
      // servidor recusa envio feito menos de 3 s depois da ficha; aqui se
      // espera 3,5 s, para a pessoa nunca ver essa recusa.
      const ESPERA_MINIMA_MS = 3500;
      const RENOVAR_FICHA_MS = 60 * 60 * 1000; // a ficha vale 24 h no servidor
      let ficha = '';
      let fichaRecebidaEm = 0;
      let pedidoDeFicha = null;

      const pedirFicha = () => {
        if (pedidoDeFicha) return pedidoDeFicha;
        pedidoDeFicha = fetch(contatoForm.action + '?ficha=1', {
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
          cache: 'no-store'
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && d.ficha) {
              ficha = d.ficha;
              fichaRecebidaEm = Date.now();
            }
          })
          .catch(() => {})
          .finally(() => { pedidoDeFicha = null; });
        return pedidoDeFicha;
      };

      // "Não sou um robô" da Cloudflare (Turnstile), na conta da Kriya Build.
      // Também só carrega quando o visitante mexe no formulário, e só no
      // domínio da Clorofilla: a chave da Cloudflare não vale em outro
      // endereço (preview da Vercel, computador local), onde o widget só
      // mostraria erro. Fica invisível, a não ser que a Cloudflare desconfie.
      const caixaVerificacao = contatoForm.querySelector('.contato-verificacao');
      const CHAVE_TURNSTILE = (caixaVerificacao && caixaVerificacao.dataset.chaveTurnstile) || '';
      const DOMINIO_CERTO = /(^|\.)clorofillaambiental\.com\.br$/.test(location.hostname);
      let idDoWidget = null;
      let carregandoTurnstile = null;

      const carregarTurnstile = () => {
        if (!CHAVE_TURNSTILE || !DOMINIO_CERTO) return Promise.resolve();
        if (carregandoTurnstile) return carregandoTurnstile;
        carregandoTurnstile = new Promise((ok) => {
          window.__clorofillaTurnstilePronto = () => {
            try {
              idDoWidget = window.turnstile.render(caixaVerificacao, {
                sitekey: CHAVE_TURNSTILE,
                appearance: 'interaction-only',
                language: 'pt-br',
                action: 'contato'
              });
            } catch (erro) { console.error(erro); }
            ok();
          };
          const s = document.createElement('script');
          s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__clorofillaTurnstilePronto';
          s.async = true;
          s.onerror = () => ok(); // bloqueado ou fora do ar: o servidor decide
          document.head.appendChild(s);
        });
        return carregandoTurnstile;
      };

      // Espera a Cloudflare dar o "ok" (normalmente 1 a 2 s, sem o visitante
      // fazer nada). Se ela pedir um clique, dá tempo para a pessoa clicar.
      const respostaTurnstile = async (limiteMs) => {
        await carregarTurnstile();
        const fim = Date.now() + limiteMs;
        while (idDoWidget !== null && window.turnstile) {
          const r = window.turnstile.getResponse(idDoWidget);
          if (r) return r;
          if (Date.now() > fim) break;
          await new Promise((ok) => setTimeout(ok, 250));
        }
        return '';
      };

      contatoForm.addEventListener('focusin', () => {
        if (!ficha) pedirFicha();
        carregarTurnstile();
      }, { once: true });

      contatoForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (contatoForm.reportValidity && !contatoForm.reportValidity()) return;

        const formData = new FormData(contatoForm);
        formData.append('ajax', '1');

        if (submitButton) {
          submitButton.disabled = true;
          submitButton.textContent = 'Enviando...';
        }
        setFeedback('Enviando mensagem...');

        try {
          if (!ficha || Date.now() - fichaRecebidaEm > RENOVAR_FICHA_MS) await pedirFicha();
          const falta = ESPERA_MINIMA_MS - (Date.now() - fichaRecebidaEm);
          if (ficha && falta > 0) await new Promise((ok) => setTimeout(ok, falta));
          formData.set('ficha', ficha);
          const tokenTurnstile = await respostaTurnstile(20000);
          if (tokenTurnstile) formData.set('cf-turnstile-response', tokenTurnstile);

          const response = await fetch(contatoForm.action, {
            method: 'POST',
            body: formData,
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
          });

          const data = await response.json().catch(() => ({ success: false }));

          if (response.ok && data.success) {
            contatoForm.reset();
            setFeedback('Mensagem enviada com sucesso! Entraremos em contato em breve.', 'is-success');
          } else {
            const errorMessage = (data && data.message) || 'Não foi possível enviar sua mensagem. Tente novamente.';
            setFeedback(errorMessage, 'is-error');
          }
        } catch (error) {
          console.error(error);
          setFeedback('Erro de conexão. Verifique sua internet e tente novamente.', 'is-error');
        } finally {
          // O "ok" da Cloudflare só vale para um envio: pede um novo.
          if (idDoWidget !== null && window.turnstile) {
            try { window.turnstile.reset(idDoWidget); } catch (erro) { /* nada a fazer */ }
          }
          if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = 'ENVIAR';
          }
        }
      });
    }



      // ##################################################################################
      //                  ANIMAÇÃO FUNDO MINIMIZANDO RISCOS
      // ##################################################################################
      
      // Fade in/out background color for the “Sobre” section
      const riscosContainer = document.querySelector('.minimizando-riscos-container');
      const sobreSection = document.querySelector('.vertical-section-sobre');
      if (riscosContainer && sobreSection) {
        // Start with transparent background
        // Ensure inner container is transparent so section color is visible
        gsap.set(riscosContainer, { backgroundColor: 'transparent' });
        // Start section with transparent color
        gsap.set(sobreSection, { backgroundColor: 'rgba(251, 244, 234, 0)' });

        gsap.timeline({
          scrollTrigger: {
            trigger: riscosContainer,
            start: 'top 75%',   // container top reaches 25% from viewport top
            end: 'bottom 10%', // 10% before container bottom reaches viewport bottom
            scrub: true,
            // toggleActions: 'play pause resume reset', // follows project conventions
            // markers: true // uncomment for debugging
          }
        })
        // Fade in
        .to(sobreSection, {
          backgroundColor: 'rgba(245, 235, 220, 1)',
          duration: 0.25,
          ease: 'power2.out'
        })
        // Fade out
        .to(sobreSection, {
          backgroundColor: 'rgba(245, 235, 220, 0)',
          duration: 0.25,
          ease: 'power2.out'
        });
      }

      
      
    
    
    



    // chegou ate aqui: a montagem terminou inteira, o relogio de seguranca
    // la de cima nao precisa entrar em acao.
    montagemConcluida = true;
});






