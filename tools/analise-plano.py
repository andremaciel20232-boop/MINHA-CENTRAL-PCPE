#!/usr/bin/env python3
"""Cruza o histórico da Cebraspe (cadernos da TEC) e a prova de 2024 do PCPE com os itens do edital
e propõe pesos por disciplina e estrela/peso/diagnóstico por tópico.
Uso: python3 tools/analise-plano.py <cadernos.json> <saida: pasta analise/>
cadernos.json = lista de questões extraídas dos cadernos (disc, id, banca, ano, assunto); só a banca Cebraspe entra."""
import json, re, sys, csv, collections, os
CAD, SAIDA = sys.argv[1], sys.argv[2]
PLAN = sys.argv[3] if len(sys.argv) > 3 else None   # pasta com os .txt das planilhas da TEC (opcional)
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

# ---- parâmetros da proposta (todos ajustáveis) ----
PESO_HIST, PESO_PROVA = 0.5, 0.5        # peso do histórico e da prova de 2024 no escore do tópico
PESO_GERAL, PESO_POLICIAL = 0.6, 0.4    # quando há planilha do segmento policial: 60% geral + 40% policial
ESTRELA_COBERTURA = 0.60                # estrela nos tópicos que, somados, cobrem 60% do escore da disciplina
ALTO_X, MEDIO_X = 1.5, 0.75             # peso alto/médio: escore >= X vezes a fatia uniforme (1/nº de tópicos)
DISC_ALTO, DISC_MEDIO = 7, 4            # peso da disciplina pela prova de 2024: >=7 questões alto, 4 a 6 médio, <=3 baixo

DISCS = [('legislacao_estadual', 'Legislação Estadual', 'NOÇÕES DE DIREITO – LEGISLAÇÃO ESTADUAL'), ('constitucional', 'Direito Constitucional', 'NOÇÕES DE DIREITO CONSTITUCIONAL'),
         ('administrativo', 'Direito Administrativo', 'NOÇÕES DE DIREITO ADMINISTRATIVO'), ('penal', 'Direito Penal', 'NOÇÕES DE DIREITO PENAL'),
         ('processual_penal', 'Direito Processual Penal', 'NOÇÕES DE DIREITO PROCESSUAL PENAL'), ('portugues', 'Língua Portuguesa', 'LÍNGUA PORTUGUESA'),
         ('informatica', 'Informática', 'INFORMÁTICA'), ('raciocinio', 'Raciocínio Lógico', 'RACIOCÍNIO LÓGICO'),
         ('contabilidade', 'Contabilidade Geral', 'CONTABILIDADE GERAL'), ('estatistica', 'Estatística', 'ESTATÍSTICA')]
NOME_TEC = {'Estatística': 'estatistica', 'Legislação_Estadual': 'legislacao_estadual', 'Constitucional': 'constitucional', 'Administrativo': 'administrativo', 'Penal': 'penal',
            'Processual_Penal': 'processual_penal', 'Português': 'portugues', 'Informática': 'informatica', 'Raciocínio': 'raciocinio', 'Contabilidade': 'contabilidade'}

# ---- edital (do .txt): folhas por disciplina ----
cab = {c: i for i, _, c in DISCS}; edital = {i: [] for i, _, _ in DISCS}; atual = None
for l in open(os.path.join(RAIZ, 'edital', 'conteudo-pcpe.txt'), encoding='utf-8'):
    l = l.strip()
    if not l: continue
    if l in cab: atual = cab[l]; continue
    m = re.match(r'^(\d+(?:\.\d+)*)\s+(.*)$', l); edital[atual].append((m.group(1), m.group(2)))
def folhas(d):
    nums = [n for n, _ in edital[d]]
    return [(n, t) for n, t in edital[d] if not any(o.startswith(n + '.') and o != n for o in nums)]
FOLHAS = {d: folhas(d) for d in edital}

# ---- regras: trecho do assunto da TEC (minúsculo) -> folhas do edital ----
R = {
 'legislacao_estadual': [(r'6\.425', ['2']), (r'6\.123', ['3']), (r'complementar estadual n.{0,3}137', ['4']), (r'complementar estadual n.{0,3}317', ['5']), (r'constitui..o do estado de pernambuco|constitui..o estadual', ['1'])],
 'constitucional': [(r'poder constituinte', ['1.2']), (r'princ.pios fundamentais', ['1.1']), (r'aplicabilidade|efic.cia|normas constitucionais no tempo', ['2']),
   (r'advocacia p', ['9.2']), (r'defensoria', ['9.3']), (r'minist.rio p.blico', ['9.1']), (r'fun..es essenciais', ['9.1']),
   (r'servidores|administra..o p.blica', ['5.1']), (r'poder executivo|ministros de estado|atribui..es do presidente|presidente da rep|conselho da rep.blica', ['6']),
   (r'legislativo|medidas provis|leis ordin.rias|congresso nacional|emenda . constitui|atribui..es do congresso|controle interno|organiza..o dos poderes|processo legislativo|senado|c.mara|fiscaliza..o|tribunal de contas|comiss', ['7']), (r'judici.rio|quinto constitucional|juizados especiais|s.mulas vinculantes|tribunais regionais|tribunais e ju.zes|precat.rios|supremo|conselho nacional', ['8']),
   (r'superior tribunal|defesa do estado|estado de defesa|estado de s.tio|for.as armadas|seguran.a p.blica', ['10']),
   (r'organiza..o pol.tico|uni.o|estados|munic.pios|distrito federal|interven..o|compet.ncias|bens', ['4.1']),
   (r'a..o popular|brasileiros natos|direitos|deveres|nacionalidade|soberania popular|alistamento|mandado|habeas|rem.dios|garantias|partidos|trabalhadores|jurisprud.ncia.*individuais', ['3'])],
 'administrativo': [(r'improbidade|8\.429', ['9.4']), (r'controle', ['9.1']), (r'pol.cia|poder hier|poder disciplinar|poder regulamentar|poderes', ['4.1']), (r'abuso de poder|uso e abuso|desvio de', ['4.2']),
   (r'ato administrativo|atos administrativos|atributos|desfazimento|anula..o|revoga..o|motivo|compet.ncia', ['3']), (r'princ.pios', ['5.2']), (r'regime jur.dico', ['5.1']),
   (r'responsabilidade civil|teorias da responsabilidade|excludentes e atenuantes', ['6']), (r'concess|permiss|autoriza..o|servi.os? p.blicos?|11\.079|8\.987|parceria p.blico|formas de extin', ['7']),
   (r'desconcentra|descentraliza', ['8.1']), (r'administra..o direta|administra..o indireta|autarquia|empresa|funda..o|ag.ncia|consorc|11\.107|13\.019|terceiro setor|organiza..o administrativa|entidades', ['8.2']),
   (r'9\.784|direitos e deveres do administrado|processo administrativo|tr.mite do processo|motiva|conv.lid', ['10']), (r'14\.133|licita|contrat|8\.666|preg.o|registro de pre|conv.nio|instrumentos auxiliares', ['11']),
   (r'estabilidade|est.gio probat.rio|remunera..o|mandato eletivo|acumula..o|aposentadoria|subs.dio|teto', ['12.2']), (r'agentes? p.blicos?|servidor|8\.112|cargo|emprego|fun..o p.blica', ['12.1']), (r'estado, governo|governo', ['1']), (r'direito administrativo', ['2'])],
 'penal': [(r'12\.850', ['13']), (r'13\.869', ['10']), (r'9\.605', ['18']), (r'11\.343', ['16']), (r'10\.826', ['19']), (r'9\.503', ['14']), (r'11\.340', ['15']), (r'14\.344', ['17']), (r'7\.716', ['9']),
   (r'8\.072', ['8']), (r'9\.455', ['11']), (r'8\.069|estatuto da crian', ['12']), (r'12\.852|juventude', ['20']),
   (r'extraterritorial|territorialidade|lugar do crime', ['3.4']), (r'lei penal no tempo|conflitos de leis penais|retroativ|irretroativ|tempo do crime', ['3.1']), (r'princ.pio|princ.pios|conflito aparente|legalidade', ['1']),
   (r'sexual|estupro|vulner.vel|lenoc.nio|ass.dio', ['6']), (r'administra..o p.blica|corrup..o|peculato|tr.fico de influ.ncia|concuss|prevarica..o|desacato|resist.ncia|contra a administra|desobedi.ncia|denuncia..o caluniosa|falso testemunho|exerc.cio arbitr.rio|favorecimento|explora..o de prest.gio|fraude processual', ['7']),
   (r'furto|roubo|extors|estelionato|receptaç|apropria..o|dano|patrim.nio', ['5']), (r'homic.dio|feminic.dio|les.es corporais|honra|suic.dio|automutila|rixa|periclita|aborto|ameaça|seq.estro|viola..o de domic', ['4']),
   (r'crime|tipicidade|culpabilidade|excludente|conc.rso|contraven', ['2'])],
 'processual_penal': [(r'7\.960', ['6']), (r'9\.099|juizado|execu..o, das despesas', ['7']), (r'12\.830', ['8']), (r'inqu.rito', ['2']), (r'exame de corpo|cadeia de cust.dia|per.cias', ['3.1']), (r'interrogat', ['3.2']), (r'confiss', ['3.3']), (r'testemunha', ['3.4']),
   (r'reconhecimento', ['3.5']), (r'acarea', ['3.6']), (r'documentos', ['3.7']), (r'ind.cios', ['3.8']), (r'busca e apreens', ['3.9']), (r'medidas cautelares diversas', ['5']),
   (r'pris.o|liberdade provis|fian.a|flagrante|preventiva|domiciliar|medidas cautelares', ['4']), (r'processual penal no tempo|interpreta..o e integra|sistemas e princ.pios', ['1']), (r'teoria geral da prova|provas em esp.cie|prova', [])],
 'portugues': [(r'interpreta..o de textos|compreens', ['1']), (r'tipologia|g.nero textual|g.neros', ['2']), (r'ortografia|acentua|hifen|h.fen|inicial mai|fatos da l.ngua', ['3']),
   (r'coer.ncia|coes|conjun..o|conectores|anáfora|pronomes relativos|pronomes demonstrativos|correla..o|parale', ['4.1']), (r'conjuga..o|modos e tempos|locu..o verbal|quest.es variadas de verbo', ['4.2']),
   (r'orações coordenadas', ['5.2']), (r'subordinadas', ['5.3']), (r'pontua', ['5.4']), (r'concord', ['5.5']), (r'reg.ncia|preposi', ['5.6']), (r'crase', ['5.7']), (r'coloca..o pronominal|pronomes (pessoais|mescl)|colocação', ['5.8']),
   (r'classes? de palavras|adjetivo|substantivo|adv.rbio|pronomes', ['5.1']), (r'significa..o|voc.bulo', ['6.1']), (r'reescrita de frases|substitui..o de palavras', ['6.2']), (r'reorganiza', ['6.3']),
   (r'reda..o oficial|95/1998|padr.o of.cio|correio eletr.nico|pronomes de tratamento|partes do documento|formata..o|atos normativos', ['7.1'])],
 'informatica': [(r'windows|sistemas operacionais|sistemas de arquivos', ['1.1']), (r'word', ['2.1.1']), (r'excel', ['2.2.1']), (r'powerpoint', ['2.3.1']),
   (r'conceitos de internet|intranet|grupos|computa..o em nuvem|extranet', ['3.1']), (r'navegador|chrome|edge|sites de busca|busca', ['3.3']), (r'amea.as|seguran.a|antiv.rus|criptografia', ['3.4']), (r'backup', ['3.5'])],
 'raciocinio': [(r'an.lise combinat', ['7']), (r'equival.ncias', ['11.3']), (r'tabela verdade', ['11.2']), (r'tautologia|contradi', ['11.2']), (r'porcentagem', ['3.3']), (r'n.mero de elementos|subconjuntos|conjunto das partes|opera..es.*conjuntos', ['14']),
   (r'regra de tr.s', ['3.2']), (r'equa..es|inequa..es', ['4']), (r'fun..o|produto cartesiano|interpreta..o de gr.ficos', ['6']), (r'argumentos|lógica de argumenta', ['10']), (r'propor..es|grandezas|partes proporcionais', ['3.1']),
   (r'fra..es|d.zimas|decimais|n.meros inteiros|n.meros reais', ['1']), (r'progress', ['8']), (r'operadores l.gicos|proposi..es:', ['11.1']), (r'diagramas l.gicos|categ.ricas', ['11.5']), (r'quantificadores|primeira ordem', ['12']),
   (r'unidades de medida', ['2']), (r'sistemas lineares', ['5']), (r'probabilidade', ['13'])],
 'estatistica': [(r'gr.fic|forma.*apresenta', ['1.1']), (r'tabela|distribui..o de frequ', ['1.2']), (r'm.dia|moda|quantis|mediana|medidas de posi', ['1.3']), (r'amplitude|desvio|vari.ncia|coeficiente de varia|dispers', ['1.4']),
   (r'assimetria', ['1.5']), (r'curtose', ['1.6']), (r'eventos e espa.o amostral|introdut.rios|equiprov|axiomas', ['2.1']), (r'condicional|independentes|mutuamente', ['2.2']), (r'tamanho', ['3.2']), (r'amostragem|amostra', ['3.1'])],
 'contabilidade': [(r'conceito, objeto|equa..o patrimonial', ['1', '2']), (r'escritura..o|regimes cont.beis', ['6']), (r'atos e fatos', ['3']), (r'plano de contas', ['5']), (r'balancete', ['8']), (r'balan.o patrimonial', ['9']),
   (r'dre|resultado do exerc', ['10']), (r'cpc|mercadorias|deprecia|pcld|cr.ditos|provis|folha', ['7', '11'])]}

# ---- prova de 2024 (60 questões): folhas tocadas por questão; cada questão vale 1 e se divide entre as folhas ----
PROVA = {1:('legislacao_estadual',['1']),2:('legislacao_estadual',['2']),3:('legislacao_estadual',['3']),4:('legislacao_estadual',['4']),
 5:('constitucional',['1.1','1.2','2','3']),6:('constitucional',['4.1','5.1']),7:('constitucional',['6','7','8']),
 8:('administrativo',['1','5.2','7','8.2','11']),9:('administrativo',['6']),10:('administrativo',['9.1','9.4','12.1','12.2','13']),
 11:('penal',['5']),12:('penal',['10']),13:('penal',['6']),14:('penal',['7','14']),15:('penal',['7']),
 16:('processual_penal',['1']),17:('processual_penal',['2']),18:('processual_penal',['2']),19:('processual_penal',['3.1']),20:('processual_penal',['5']),
 21:('portugues',['1']),22:('portugues',['4.1']),23:('portugues',['5.5']),24:('portugues',['4.1']),25:('portugues',['4.1']),26:('portugues',['6.3','5.4']),27:('portugues',['5.3']),28:('portugues',['6.1']),
 29:('portugues',['7.1']),30:('portugues',['7.2','7.4']),31:('portugues',['7.4']),32:('portugues',['7.1','7.3']),
 33:('informatica',['2.1.1']),34:('informatica',['2.2.1']),35:('informatica',['3.1']),36:('informatica',['2.3.1']),37:('informatica',['2.2.1']),38:('informatica',['3.1']),
 39:('raciocinio',['3.2']),40:('raciocinio',['14']),41:('raciocinio',['3.3']),42:('raciocinio',['11.2']),43:('raciocinio',['11.1']),44:('raciocinio',['11.3']),45:('raciocinio',['10']),
 46:('contabilidade',['1']),47:('contabilidade',['2']),48:('contabilidade',['3']),49:('contabilidade',['4','5','6']),50:('contabilidade',['7']),51:('contabilidade',['8']),52:('contabilidade',['9','11']),53:('contabilidade',['10']),
 54:('estatistica',['1.3','1.5']),55:('estatistica',['1.1']),56:('estatistica',['2.2']),57:('estatistica',['2.2']),58:('estatistica',['3.1']),59:('estatistica',['3.1']),60:('estatistica',['3.2'])}

# ---- histórico: só Cebraspe ----
rows = [r for r in json.load(open(CAD, encoding='utf-8')) if r['banca'].startswith('CEBRASPE')]
hist = {d: collections.Counter() for d, _, _ in DISCS}; recente = {d: collections.Counter() for d, _, _ in DISCS}
naomap = collections.Counter(); semfolha = collections.Counter(); totais = collections.Counter(); anos = {d: collections.Counter() for d, _, _ in DISCS}
for r in rows:
    d = NOME_TEC[r['disc']]; totais[d] += 1; anos[d][r['ano']] += 1
    a = ' - '.join(r['assunto'].split(' - ')[1:]).lower() or r['assunto'].lower()
    alvo = None
    for pat, folhas_ in R[d]:
        if re.search(pat, a): alvo = folhas_; break
    nums = {n for n, _ in FOLHAS[d]}
    if alvo is None: naomap[(d, ' - '.join(r['assunto'].split(' - ')[1:3])[:90])] += 1; continue
    alvo = [x for x in alvo if x in nums]
    if not alvo: semfolha[(d, ' - '.join(r['assunto'].split(' - ')[1:3])[:90])] += 1; continue
    for x in alvo:
        hist[d][x] += 1 / len(alvo)
        if (r['ano'] or 0) >= 2024: recente[d][x] += 1 / len(alvo)
# ---- planilhas da TEC (levantamento do usuário): substituem os cadernos onde são mais completas e trazem o segmento policial ----
pol = {d: collections.Counter() for d, _, _ in DISCS}; fonte_hist = {d: 'cadernos' for d, _, _ in DISCS}
if PLAN:
    import glob, importlib.util
    spec = importlib.util.spec_from_file_location('lp', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ler-planilhas.py')); lp = importlib.util.module_from_spec(spec); spec.loader.exec_module(lp)
    ARQ = {'constitucional': {'geral': '4267ff49', 'policial': '247166ed'}, 'estatistica': {'geral': '5a510baa', 'policial': '36dc18a4'},
           'contabilidade': {'geral': '90bab881', 'policial': '571589a0'}, 'portugues': {'geral': '27ce0a40'}}
    for d, seg in ARQ.items():
        for nome_seg, pref in seg.items():
            f = glob.glob(os.path.join(PLAN, pref + '*.txt'))
            if not f: continue
            c = collections.Counter(); nums = {n for n, _ in FOLHAS[d]}
            for _, titulo, n in lp.ler(f[0])['folhas']:
                alvo = None
                for pat, fo in R[d]:
                    if re.search(pat, titulo.lower()): alvo = [x for x in fo if x in nums]; break
                if not alvo: naomap[(d + ' [planilha ' + nome_seg + ']', titulo[:90])] += n; continue
                for x in alvo: c[x] += n / len(alvo)
            if nome_seg == 'geral':
                if d == 'portugues':   # a planilha de Português não inclui Redação Oficial: soma as questões dos cadernos
                    for r in rows:
                        if r['disc'] == 'Português' and 'reda..o oficial'.replace('..', 'çã') in r['assunto'].lower(): c['7.1'] += 1
                hist[d] = c; recente[d] = collections.Counter(); fonte_hist[d] = 'planilhas'
            else: pol[d] = c
prova = {d: collections.Counter() for d, _, _ in DISCS}; qprova = collections.Counter()
for q, (d, itens) in PROVA.items():
    qprova[d] += 1
    for i in itens: prova[d][i] += 1 / len(itens)

# ---- escore, estrela, peso ----
os.makedirs(SAIDA, exist_ok=True)
plano_topicos = []; saida_disc = []
for d, nome, _ in DISCS:
    F = FOLHAS[d]; k = len(F); nh = sum(hist[d].values()); npv = sum(prova[d].values()); npol = sum(pol[d].values())
    tem_hist = nh > 0
    esc = {}
    for n, t in F:
        sh = hist[d][n] / nh if nh else 0
        if npol and nh: sh = PESO_GERAL * sh + PESO_POLICIAL * pol[d][n] / npol
        sp = prova[d][n] / npv if npv else 0
        esc[n] = (PESO_HIST * sh + PESO_PROVA * sp) if tem_hist else sp
    ordem = sorted([n for n in esc if esc[n] > 0], key=lambda n: -esc[n]); cum = 0; estr = set()
    tot = sum(esc.values()) or 1
    for n in ordem:
        if cum >= ESTRELA_COBERTURA: break
        estr.add(n); cum += esc[n] / tot
    for n, t in F:
        s = esc[n]; u = 1 / k
        peso = '' if s <= 0 else 'alto' if s >= ALTO_X * u else 'medio' if s >= MEDIO_X * u else 'baixo'
        plano_topicos.append({'disc': d, 'num': n, 'topico': t, 'hist_geral': round(hist[d][n], 1), 'hist_policial': round(pol[d][n], 1) if npol else '', 'hist_pct': round((PESO_GERAL * hist[d][n] / nh + PESO_POLICIAL * pol[d][n] / npol if npol else hist[d][n] / nh) * 100, 1) if nh else '', 'hist_2024_em_diante': round(recente[d][n], 1),
                              'prova_2024': round(prova[d][n], 2), 'escore': round(s, 4), 'estrela': 'sim' if n in estr else '', 'peso': peso, 'diagnostico': 'nao_estudado' if s > 0 else ''})
    qd = qprova[d]; pd = 'alto' if qd >= DISC_ALTO else 'medio' if qd >= DISC_MEDIO else 'baixo'
    saida_disc.append({'disc': d, 'nome': nome, 'questoes_prova_2024': qd, 'pct_prova': round(qd / 60 * 100, 1), 'peso_disciplina': pd, 'hist_cebraspe_total': totais[d], 'hist_mapeado': round(nh), 'hist_policial': round(npol), 'fonte_historico': fonte_hist[d],
                       'hist_anos': ' '.join(f'{a}:{n}' for a, n in sorted((a, n) for a, n in anos[d].items() if a)), 'folhas_edital': k, 'folhas_com_estrela': len(estr)})
def grava(nome, linhas):
    with open(os.path.join(SAIDA, nome), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0].keys())); w.writeheader(); w.writerows(linhas)
grava('plano-proposto-disciplinas.csv', saida_disc); grava('plano-proposto-topicos.csv', plano_topicos)
grava('historico-cebraspe-nao-mapeado.csv', [{'disc': d, 'assunto_tec': a, 'questoes': n, 'motivo': 'sem item do edital'} for (d, a), n in naomap.most_common()] + [{'disc': d, 'assunto_tec': a, 'questoes': n, 'motivo': 'só item pai no edital (sem folha)'} for (d, a), n in semfolha.most_common()] or [{'disc': '', 'assunto_tec': '', 'questoes': 0, 'motivo': ''}])
# JSON no formato do app (PLANO_PCPE) — só proposta
itens = {}
for t in plano_topicos:
    if t['diagnostico']: itens.setdefault(t['disc'], {})[t['num']] = {k: v for k, v in {'e': True if t['estrela'] else None, 'p': t['peso'] or None, 'd': t['diagnostico']}.items() if v}
json.dump({'versao': 1, 'garantir': False, 'pesoDisc': {s['disc']: s['peso_disciplina'] for s in saida_disc}, 'itens': itens, 'metas': 'definir depois dos 2 ou 3 primeiros simulados', 'horasSemana': 'definir depois dos 2 ou 3 primeiros simulados'},
          open(os.path.join(SAIDA, 'proposta-PLANO_PCPE.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(saida_disc, ensure_ascii=False, indent=0)[:3000])
print('não mapeado:', sum(naomap.values()), '| sem folha:', sum(semfolha.values()), '| Cebraspe total:', sum(totais.values()))
