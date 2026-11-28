#!/usr/bin/env python3
"""Extrai (disciplina, banca, ano, assunto) das questões dos cadernos da TEC (texto gerado com `pdftotext -layout`).
Uso: python3 tools/extrair-cadernos.py <pasta com os .txt dos cadernos> <saida.json>"""
import re, glob, json, sys, os
PASTA, SAIDA = sys.argv[1], sys.argv[2]
def disc(f):
    k = f.lower()
    for g, n in [('processual', 'Processual_Penal'), ('constitucional', 'Constitucional'), ('administrativo', 'Administrativo'), ('contabilidade', 'Contabilidade'), ('legisla', 'Legislação_Estadual'),
                 ('penal', 'Penal'), ('estat', 'Estatística'), ('racioc', 'Raciocínio'), ('inform', 'Informática'), ('portugu', 'Português')]:
        if g in k: return n
q = {}
for f in sorted(glob.glob(os.path.join(PASTA, '*Caderno*.txt'))):
    d = disc(os.path.basename(f))
    if not d: continue
    partes = re.split(r'www\.tecconcursos\.com\.br/questoes/(\d+)', open(f, encoding='utf-8').read())
    for i in range(1, len(partes), 2):
        linhas = [l.strip() for l in partes[i + 1].strip().split('\n') if l.strip()]
        if len(linhas) < 2: continue
        banca_linha = linhas[0]; assunto = []
        for l in linhas[1:]:
            if re.match(r'^\d+\)', l): break
            assunto.append(l)
        ano = re.search(r'/(\d{4})\s*$', banca_linha)
        q[(d, partes[i])] = {'disc': d, 'id': partes[i], 'banca': banca_linha.split(' - ')[0].strip(), 'ano': int(ano.group(1)) if ano else None, 'orgao': banca_linha, 'assunto': ' '.join(assunto)}
json.dump(list(q.values()), open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False)
print(len(q), 'questões únicas')
