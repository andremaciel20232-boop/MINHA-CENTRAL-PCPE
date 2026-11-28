#!/usr/bin/env python3
"""Lê as planilhas de incidência da TEC (PDF -> texto com `pdftotext -layout`) e devolve os assuntos-folha com a quantidade.
Uso: python3 tools/ler-planilhas.py <arquivo.txt> -> JSON {total, folhas: [[indice, titulo, n]]}"""
import re, sys, json
def ler(path):
    linhas = [l.rstrip() for l in open(path, encoding='utf-8')]
    nos = []; pend = ''
    for l in linhas[1:]:
        l = re.sub(r'\s+', ' ', l.strip())
        if not l: continue
        m = re.match(r'^(\d+(?:\.\d+)*)? ?(.*?) (\d+) ([\d.]+)%$', (pend + ' ' + l).strip() if pend else l)
        if m and (m.group(1) or not nos):
            nos.append((m.group(1) or '', m.group(2).strip(), int(m.group(3)))); pend = ''
        else:
            pend = (pend + ' ' + l).strip() if len(pend) < 400 else ''
    total = nos[0][2] if nos and not nos[0][0] else None
    idx = [n[0] for n in nos if n[0]]
    folhas = [[i, t, c] for i, t, c in nos if i and not any(o.startswith(i + '.') for o in idx)]
    return {'total': total, 'folhas': folhas, 'soma_folhas': sum(f[2] for f in folhas)}
if __name__ == '__main__':
    print(json.dumps(ler(sys.argv[1]), ensure_ascii=False))
