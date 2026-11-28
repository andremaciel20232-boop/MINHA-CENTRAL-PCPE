#!/usr/bin/env python3
"""Gera os relatórios em Markdown da pasta analise/ a partir dos CSVs de tools/analise-plano.py.
Uso: python3 tools/gerar-relatorios.py <cadernos.json> <prova24.json> <pasta analise/>"""
import csv, json, collections, re, sys, os
CAD, PROVA24, O = sys.argv[1], sys.argv[2], sys.argv[3].rstrip('/') + '/'
D = list(csv.DictReader(open(O + 'plano-proposto-disciplinas.csv', encoding='utf-8'))); T = list(csv.DictReader(open(O + 'plano-proposto-topicos.csv', encoding='utf-8')))
rows = json.load(open(CAD, encoding='utf-8'))
NOME = {'Legislação_Estadual': 'legislacao_estadual', 'Constitucional': 'constitucional', 'Administrativo': 'administrativo', 'Penal': 'penal', 'Processual_Penal': 'processual_penal', 'Português': 'portugues', 'Informática': 'informatica', 'Raciocínio': 'raciocinio', 'Contabilidade': 'contabilidade', 'Estatística': 'estatistica'}
nomes = {d['disc']: d['nome'] for d in D}; PR = {'alto': 'Alto', 'medio': 'Médio', 'baixo': 'Baixo', '': '—'}
tot = collections.Counter(); ceb = collections.Counter(); pcpe = collections.Counter(); outras = collections.defaultdict(collections.Counter)
for r in rows:
    d = NOME[r['disc']]; tot[d] += 1
    if r['banca'].startswith('CEBRASPE'):
        ceb[d] += 1
        if re.search(r'PC PE|PCPE|PC-PE', r['orgao']): pcpe[d] += 1
    else: outras[d][r['banca']] += 1
por = collections.defaultdict(list)
for t in T: por[t['disc']].append(t)
def soma(d, itens, col='hist_geral'): return sum(float(t[col] or 0) for t in por[d] if t['num'] in itens)
# ---------- relatório 1
L = ['# Relatório 1 · Histórico da Cebraspe', '',
 'Fontes: cadernos da TEC (questões únicas, duplicatas removidas) e planilhas de incidência levantadas pelo Felipe (segmento geral e, quando existe, segmento policial). **Filtro puramente Cebraspe**: questões de outras bancas ficam fora de todas as contas.', '',
 '| Disciplina | Fonte do histórico | Geral (mapeado) | Policial | Cadernos: Cebraspe / outras bancas | Anos (cadernos) |', '|---|---|--:|--:|--:|---|']
for d in D:
    k = d['disc']; L.append(f"| {d['nome']} | {d['fonte_historico']} | {d['hist_mapeado'] or '—'} | {d['hist_policial'] or '—'} | {ceb[k] or '—'} / {tot[k] - ceb[k] if tot[k] else '—'} | {d['hist_anos'] or 'sem caderno'} |")
L += ['', '**Retiradas por não serem da Cebraspe (cadernos):** Penal 69 questões; Legislação Estadual 113 (restaram 19). Principais bancas retiradas: ' + '; '.join(f"{b} {n}" for b, n in (outras['penal'] + outras['legislacao_estadual']).most_common(6)) + '.', '',
 '**Suposição a confirmar:** as planilhas de Constitucional, Português, Estatística e Contabilidade foram tratadas como já filtradas para a Cebraspe (o texto delas não informa a banca). Os cadernos, esses sim, trazem a banca de cada questão.', '',
 '## Cuidados com as amostras', '',
 '- **Legislação Estadual:** 19 questões da Cebraspe (7 de 2024, 10 de 2016). A prova de 2024 pesa tanto quanto o histórico.',
 '- **Direito Penal:** o caderno tem 144 questões da Cebraspe, 111 de 2022. **A planilha policial de 2016 a 2019 ainda não chegou**; Penal segue só com cadernos e prova.',
 '- **Constitucional:** planilhas de 2019 a 2026 (746 questões mapeadas no geral e 82 no segmento policial); o caderno traz só 160 questões de 2025 e 2026. **Administrativo:** 2023 a 2026, quase tudo lei federal.',
 '- **Estatística:** agora tem 125 questões (23 policiais), das quais a prova de 2024 mostra o formato.', '',
 '## Língua Portuguesa: o banco extenso, com nuances', '']
n = sum(float(t['hist_geral'] or 0) for t in por['portugues']); r7 = soma('portugues', {'7.1', '7.2', '7.3', '7.4'}); i1 = soma('portugues', {'1'}); c41 = soma('portugues', {'4.1'}); r62 = soma('portugues', {'6.2'})
L += [f'- {round(n)} questões mapeadas (planilha de 922 mais 28 de Redação Oficial dos cadernos; 10 questões da planilha ficaram sem leitura por quebra de linha).',
 f'- **Interpretação de textos (item 1) lidera: {round(i1)} questões ({i1 / n * 100:.1f}%)** e a reescrita (item 6.2) vem com {round(r62)} ({r62 / n * 100:.1f}%).',
 f'- **Redação oficial (7.x) é só {round(r7)} questões ({r7 / n * 100:.1f}%) no banco, mas na prova de 2024 foram 4 das 12 de Português (33%)**: o banco subestima esse bloco para este concurso, e o peso dele vem da prova.',
 f'- **Coesão e conectores (4.1):** {round(c41)} questões ({c41 / n * 100:.1f}%) e 3 das 12 na prova de 2024 (25%): o tópico técnico mais forte.',
 '- Conjunção, pontuação e concordância são cobradas sempre, mas valem pouco isoladas (peso médio). Ortografia, acentuação, crase, regência e colocação pronominal quase não aparecem (peso baixo).', '']
open(O + 'relatorio-fase1-historico-cebraspe.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
# ---------- relatório 2
prova = json.load(open(PROVA24, encoding='utf-8'))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'analise-plano.py'), encoding='utf-8').read()
ns = {}; exec(re.search(r'PROVA = \{.*?\n\n# ---- histórico', src, re.S).group(0).replace('\n\n# ---- histórico', ''), ns); PRV = ns['PROVA']
txt = {(t['disc'], t['num']): t['topico'] for t in T}
with open(O + 'prova-pcpe-2024-classificacao.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['questao', 'disciplina', 'itens_do_edital', 'topicos'])
    for q, (d, it) in PRV.items(): w.writerow([q, nomes[d], ' + '.join(it), ' | '.join(txt.get((d, i), '')[:60] for i in it)])
pq = collections.defaultdict(list)
for q, (d, it) in PRV.items(): pq[d].append((q, it))
L = ['# Relatório 2 · Prova de 2024 do PC-PE (Agente), Cebraspe', '', 'Fonte: caderno oficial, com os itens do edital citados nas justificativas do gabarito. 60 questões de 1 ponto (nota mínima 30). **É a base do peso por disciplina.**', '',
 '| Disciplina | Questões | % da prova | Peso proposto |', '|---|--:|--:|---|']
for d in D: L.append(f"| {d['nome']} | {d['questoes_prova_2024']} | {d['pct_prova']}% | **{PR[d['peso_disciplina']]}** |")
L += ['', 'Critério: **alto** com 7 ou mais questões, **médio** com 4 a 6, **baixo** com 3 ou menos. As planilhas novas não mudam esse peso: o volume de questões de um banco histórico reflete o tamanho do banco, não o peso da disciplina na prova.', '', '## O que cada disciplina cobriu', '']
for d in D:
    k = d['disc']; L += [f"**{d['nome']}** (questões {pq[k][0][0]} a {pq[k][-1][0]}): " + '; '.join(f"Q{q} → {', '.join(it)}" for q, it in pq[k]) + '.', '']
L += ['Observações:', '- Legislação Estadual: 1 questão para cada uma de 4 normas (CE-PE, Lei 6.425, Lei 6.123, LC 137); a **LC 317/2015 não caiu**.',
 '- Estatística: média e mediana com assimetria (Q54), gráfico de série temporal (Q55), probabilidade condicional e independência (Q56 e Q57), amostragem por conglomerados e estratificada (Q58 e Q59) e tamanho amostral (Q60).',
 '- Contabilidade: uma questão por grande item do edital; cobertura quase uniforme.', '- Questões com várias afirmações citam vários itens; cada questão vale 1 e é dividida entre eles.', '', 'Classificação completa: `prova-pcpe-2024-classificacao.csv`.']
open(O + 'relatorio-fase2-prova-pcpe-2024.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
# ---------- proposta
L = ['# Proposta de plano estratégico (para aprovação)', '',
 '**Nada disto está aplicado.** Gerada por `tools/analise-plano.py` a partir de: (1) histórico **só da Cebraspe** (cadernos e planilhas), (2) prova de 2024 do PC-PE (Agente) e (3) edital de 2026. Aprovada, entra no app como `PLANO_PCPE`.', '',
 '## Regras (todas ajustáveis)', '',
 '1. **Peso por disciplina:** só pela prova de 2024. **Alto** com 7 ou mais questões, **médio** com 4 a 6, **baixo** com 3 ou menos.',
 '2. **Histórico da disciplina:** onde existe o segmento policial (Constitucional, Estatística e Contabilidade), vale **60% geral + 40% policial**; nas demais, só o geral.',
 '3. **Escore do tópico** = 50% da fatia no histórico + 50% da fatia na prova de 2024.',
 '4. **Estrela:** os tópicos de maior escore que, somados, cobrem 60% do escore da disciplina.',
 '5. **Peso do tópico:** **alto** com escore de pelo menos 1,5 vez a fatia uniforme (1 ÷ nº de tópicos); **médio** a partir de 0,75 vez; **baixo** abaixo disso. Sem evidência, sem marca.',
 '6. **Diagnóstico inicial:** "Não estudado" em todo tópico marcado.', '7. **Fora desta proposta:** horas por semana, metas por disciplina e calendário (depois dos 2 ou 3 primeiros simulados).', '',
 '## Peso por disciplina', '', '| Disciplina | Questões em 2024 | Peso |', '|---|--:|---|']
for d in D: L.append(f"| {d['nome']} | {d['questoes_prova_2024']} ({d['pct_prova']}%) | **{PR[d['peso_disciplina']]}** |")
L += ['', '## Tópicos marcados', '', 'Legenda: ★ estrela; "Geral" e "Policial" = questões do histórico; "2024" = questões da prova (divididas quando a questão toca vários itens).', '']
for d in D:
    k = d['disc']; marc = sorted([t for t in por[k] if t['diagnostico']], key=lambda x: -float(x['escore'])); sem = [t for t in por[k] if not t['diagnostico']]
    L += [f"### {d['nome']} · peso {PR[d['peso_disciplina']]}", '', f"{len(marc)} de {d['folhas_edital']} tópicos com evidência; {d['folhas_com_estrela']} com estrela. Fonte do histórico: {d['fonte_historico']}.", '', '| Item | Tópico | ★ | Peso | Geral | Policial | 2024 |', '|---|---|:-:|---|--:|--:|--:|']
    for t in marc: L.append(f"| {t['num']} | {t['topico'][:70]} | {'★' if t['estrela'] else ''} | {PR[t['peso']]} | {t['hist_geral']} | {t['hist_policial'] or '—'} | {t['prova_2024']} |")
    if sem: L += ['', 'Sem evidência (sem marca): ' + '; '.join(t['num'] for t in sem) + '.']
    L.append('')
L += ['## Limites', '', '- **Direito Penal:** falta a planilha policial de 2016 a 2019; o histórico é só dos cadernos (111 de 144 questões são de 2022).',
 '- **Legislação Estadual:** 19 questões da Cebraspe; a prova de 2024 manda.', '- **Planilhas:** tratadas como já filtradas para a Cebraspe (suposição a confirmar).',
 '- **Português:** o item 7.4 só aparece pela prova; Redação oficial é 33% da prova de 2024 contra poucos pontos percentuais no banco.',
 '- Assuntos sem item no edital e "Teoria geral da prova" (item pai) estão em `historico-cebraspe-nao-mapeado.csv`.', '', '## Para aprovar', '', 'Diga "aprovado" ou o que mudar. Depois, o JSON `proposta-PLANO_PCPE.json` entra no `index.html` da branch de desenvolvimento e os testes rodam de novo.']
open(O + 'proposta-plano-pcpe.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('relatórios gerados')
