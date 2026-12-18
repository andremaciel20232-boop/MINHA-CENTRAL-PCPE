#!/usr/bin/env node
// Testes das melhorias portadas de outra central: revisão final, tópico estudado, Iniciar adiantado, letras puladas,
// Caderno de Favoritos, Plano estratégico/Simulados, trava branda e "Depois do simulado".
// Uso: node tools/teste-melhorias.js   (com CDN_LOCAL, como em teste-navegador.js, se os CDNs estiverem bloqueados)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const servirCDNLocal = require('./cdn-local');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
let falhas = 0;
const ok = (c, msg, extra = '') => { console.log((c ? 'OK    ' : 'FALHA ') + msg + (extra ? ' ' + extra : '')); if (!c) falhas++; };

(async () => {
  const browser = await chromium.launch();
  const novaPagina = async (larg = 390) => {
    const ctx = await browser.newContext({ viewport: { width: larg, height: 844 }, acceptDownloads: true });
    await servirCDNLocal(ctx);
    const page = await ctx.newPage();
    page.erros = []; page.dialogos = [];
    page.on('pageerror', e => page.erros.push(String(e)));
    page.on('dialog', d => { page.dialogos.push(d.message()); d.accept(); });
    await page.goto(URL); await page.waitForTimeout(700);
    return page;
  };
  const semRolagem = async (page, rot) => {
    const r = await page.evaluate(() => { const m = document.getElementById('main-content'); return [m.scrollWidth, m.clientWidth, document.documentElement.scrollWidth, innerWidth]; });
    ok(r[0] <= r[1] && r[2] <= r[3], `layout 390px · ${rot}: sem rolagem lateral`, JSON.stringify(r));
  };
  const futuro = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

  // ============ 4. Dias de revisão final (0 a 14) ============
  let page = await novaPagina();
  const rd = await page.evaluate(() => {
    cronograma.plano = { revisaoFinal: true }; const sim = planoAtual().revisaoDias;
    cronograma.plano = { revisaoFinal: false }; const nao = planoAtual().revisaoDias;
    cronograma.plano = null; const novo = planoAtual().revisaoDias;
    return { sim, nao, novo };
  });
  ok(rd.novo === 3 && rd.sim === 7 && rd.nao === 0, 'revisão final: plano novo = 3 dias; plano antigo mantém 7 (sim) ou 0 (não)', JSON.stringify(rd));
  await page.evaluate(d => { cronograma.plano = null; definirDataProva(d); navigate('cronograma'); abrirMontarCiclo(); }, futuro(60)); await page.waitForTimeout(300);
  const txtRev = await page.evaluate(() => document.getElementById('cron-montar').innerText);
  ok(/Dias de revisão final/i.test(txtRev) && !/Reservar a última semana/.test(txtRev), 'Montar ciclo mostra o contador "Dias de revisão final"');
  await page.click('#cron-montar [data-mc="rv"][data-d="1"]'); await page.waitForTimeout(200);
  let rv = await page.evaluate(() => ({ d: planoAtual().revisaoDias, ini: mcCalcular().revIni, fim: mcCalcular().fim }));
  ok(rv.d === 4, 'contador sobe de 3 para 4 dias', JSON.stringify(rv));
  const clicar = (d, n) => page.evaluate(([d, n]) => { for (let i = 0; i < n; i++) { const b = document.querySelector(`#cron-montar [data-mc="rv"][data-d="${d}"]`); if (b && !b.disabled) b.click(); } }, [d, n]);
  await clicar(1, 20);
  rv = await page.evaluate(() => ({ d: planoAtual().revisaoDias, f: planoAtual().revisaoFinal, ini: mcCalcular().revIni, fim: mcCalcular().fim, dias: Math.round((new Date(mcCalcular().fim) - new Date(mcCalcular().revIni)) / 864e5) }));
  ok(rv.d === 14 && rv.dias === 14 && rv.f === true, 'limite máximo de 14 dias', JSON.stringify(rv));
  await clicar(-1, 20);
  rv = await page.evaluate(() => ({ d: planoAtual().revisaoDias, f: planoAtual().revisaoFinal, ini: mcCalcular().revIni, fim: mcCalcular().fim, txt: document.getElementById('cron-montar').innerText }));
  ok(rv.d === 0 && rv.f === false && rv.ini === rv.fim && /0: o ciclo vai até a véspera/.test(rv.txt), 'limite mínimo de 0 dias: o ciclo vai até a véspera da prova', JSON.stringify({ d: rv.d, f: rv.f }));
  await semRolagem(page, 'Montar ciclo com contador de revisão');
  await page.close();

  // ============ 3, 5, 6. Cronograma: tópico estudado, Iniciar adiantado, letras puladas ============
  page = await novaPagina();
  const montar = () => page.evaluate(() => {
    cronograma = { dias: [
      { id: 1, nome: 'Letra A', sessoes: [{ id: 11, disc: 'penal', min: 50, topicoId: '', feita: false }, { id: 12, disc: 'portugues', min: 50, topicoId: '', feita: false }] },
      { id: 2, nome: 'Letra B', sessoes: [{ id: 21, disc: 'penal', min: 50, topicoId: '', feita: false }] }], diaAtual: 0, rodada: 1, historico: [], modo: 'ciclo', plano: null };
    salvarTudo(); navigate('cronograma'); cronAbertos.set(2, true); renderizarCronograma();
  });
  await montar(); await page.waitForTimeout(200);
  const ini = await page.evaluate(() => [...document.querySelectorAll('#cron-dias .cr-ini')].map(b => b.getAttribute('aria-label')));
  ok(ini.length === 3 && ini.filter(l => /adiantando um bloco de outra letra/.test(l)).length === 1, 'botão Iniciar também no bloco da letra seguinte', JSON.stringify(ini));
  const ev = await page.evaluate(() => {
    const sgA = sugestoesDia(cronograma.dias[0]), idA = sgA[11].id;
    const sgB = sugestoesDia(cronograma.dias[1], undefined, { penal: new Set([idA]) });
    return { a: idA, b: sgB[21].id };
  });
  ok(ev.a !== ev.b, 'tópico sugerido do bloco adiantado não repete o da letra atual', JSON.stringify(ev));
  // Iniciar de verdade em outra letra: o cronômetro abre com tópico diferente do sugerido para a letra atual
  const alvoTimer = await page.evaluate(() => { iniciarSessaoCron(1, 21); const t = document.getElementById('timer-topico').value; const sgA = sugestoesDia(cronograma.dias[0])[11].id; zerarCronometro && 0; return { t, sgA }; });
  ok(alvoTimer.t && alvoTimer.t !== alvoTimer.sgA, 'Iniciar na letra B abre o cronômetro com outro tópico', JSON.stringify(alvoTimer));
  await page.evaluate(() => { descartarCronometro(); }); await montar(); await page.waitForTimeout(200);
  // marcar à mão guarda o tópico e mostra "Estudado:"
  await page.evaluate(() => alternarSessao(0, 11)); await page.waitForTimeout(200);
  let est = await page.evaluate(() => ({ e: cronograma.dias[0].sessoes[0].estudado, txt: document.getElementById('cron-dias').innerText, aj: [...document.querySelectorAll('#cron-dias .cr-troca')].map(b => b.innerText.trim()) }));
  ok(est.e && est.e.origem === 'sugerido' && /Estudado:/.test(est.txt) && est.aj.includes('Ajustar'), 'bloco marcado guarda o tópico estudado, mostra "Estudado:" e o botão Ajustar', JSON.stringify(est.e));
  ok(await page.evaluate(() => /Estudado:/.test(document.getElementById('ms').innerText)), 'Missão do Dia também mostra "Estudado:"') || 0;
  // desmarcar apaga
  await page.evaluate(() => alternarSessao(0, 11)); ok(await page.evaluate(() => !cronograma.dias[0].sessoes[0].estudado), 'desmarcar o bloco apaga o tópico estudado');
  // letras puladas + rodadas concluídas
  await montar();
  const rd2 = await page.evaluate(() => {
    alternarSessao(1, 21); alternarSessao(0, 11); alternarSessao(0, 12);
    const h = cronograma.historico[0];
    return { diaAtual: cronograma.diaAtual, rodada: cronograma.rodada, hist: cronograma.historico.length, blocos: h && h.blocos && h.blocos.length, limpo: cronograma.dias.every(d => d.sessoes.every(s => !s.feita && !s.estudado)) };
  });
  ok(rd2.diaAtual === 0 && rd2.rodada === 2 && rd2.hist === 1 && rd2.blocos === 3 && rd2.limpo, 'letra adiantada é pulada, a rodada fecha e os 3 blocos ficam guardados', JSON.stringify(rd2));
  await page.evaluate(() => { navigate('cronograma'); renderizarCronograma(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !!document.querySelector('#cron-historico details.cr-rod') && /3 blocos/.test(document.getElementById('cron-historico').innerText)), 'Rodadas concluídas mostra os blocos da rodada');
  // rodada antiga (sem blocos) continua aparecendo
  await page.evaluate(() => { cronograma.historico.push({ rodada: 0, concluidaEm: '2026-01-01' }); renderizarCronograma(); });
  ok(await page.evaluate(() => /Rodada 0/.test(document.getElementById('cron-historico').innerText)), 'rodada antiga, sem blocos, continua aparecendo');
  await semRolagem(page, 'Cronograma com blocos estudados');
  await page.close();

  // ============ 2. Caderno de Favoritos ============
  for (const tema of ['dark', 'light']) {
    page = await novaPagina();
    await page.evaluate(t => document.body.classList.toggle('light-mode', t === 'light'), tema);
    ok(await page.evaluate(() => !!document.getElementById('nav-favoritos') && !!document.querySelector('.mais-lk[data-tela="favoritos"]') && !('favoritos' in estadoAtual())), `Favoritos (${tema}): item no menu e na folha Mais; sem dados, nada é gravado`);
    await page.evaluate(() => { navigate('edital'); expandirTodosEdital(); }); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('#edital-container .fav-bt').length > 10), `Favoritos (${tema}): botão Favoritar nos tópicos do Edital`);
    await semRolagem(page, `Edital com o botão Favoritar (${tema})`);
    await page.evaluate(() => { alternarFavorito('penal', 't_0'); alternarFavorito('penal', 't_3'); alternarFavorito('constitucional', 't_1'); });
    let f = await page.evaluate(() => ({ n: favoritos.length, salvo: JSON.parse(localStorage.getItem(STORAGE_KEY)).favoritos.length, btn: document.querySelectorAll('#edital-container .fav-bt.on').length }));
    ok(f.n === 3 && f.salvo === 3 && f.btn >= 3, `Favoritos (${tema}): favoritar grava e marca o botão`, JSON.stringify(f));
    await page.evaluate(() => navigate('favoritos')); await page.waitForTimeout(300);
    const pastas = await page.evaluate(() => [...document.querySelectorAll('#fav-corpo details.fv-pasta')].map(d => d.querySelector('summary').innerText.replace(/\s+/g, ' ').trim()).filter(t => /\d$/.test(t) && !/ 0$/.test(t)));
    ok(pastas.length === 2 && pastas.some(t => /Direito Penal.*2$/.test(t)), `Favoritos (${tema}): uma pasta por disciplina com a contagem`, JSON.stringify(pastas));
    await semRolagem(page, `Caderno de Favoritos (${tema})`);
    // observação
    const idPrim = await page.evaluate(() => favoritos[0].id);
    await page.fill(`#fv-obs-${idPrim}`, 'Cair em prova: lembrar do princípio da legalidade'); await page.waitForTimeout(600);
    ok(await page.evaluate(id => JSON.parse(localStorage.getItem(STORAGE_KEY)).favoritos.find(x => x.id === id).obs.includes('legalidade'), idPrim), `Favoritos (${tema}): observação é salva`);
    // reordenar dentro da pasta
    const ordem0 = await page.evaluate(() => favoritos.filter(x => x.discId === 'penal').map(x => x.nodeId).join());
    await page.click(`[data-fv="${idPrim}"] [data-mv="1"]`); await page.waitForTimeout(250);
    const ordem1 = await page.evaluate(() => favoritos.filter(x => x.discId === 'penal').map(x => x.nodeId).join());
    ok(ordem0 === 't_0,t_3' && ordem1 === 't_3,t_0', `Favoritos (${tema}): reordenar troca a posição`, ordem1);
    // agendar revisão
    await page.evaluate(id => document.querySelector(`[data-fv="${id}"] details.fv-ag`).open = true, idPrim);
    await page.fill(`[data-fv="${idPrim}"] input[type=date]`, futuro(2)); await page.check(`[data-fv="${idPrim}"] input[value="questoes"]`);
    await page.click(`[data-fv="${idPrim}"] form button[type=submit]`); await page.waitForTimeout(300);
    const rv2 = await page.evaluate(id => { const f = favoritos.find(x => x.id === id); return minhasRevisoes.filter(r => r.fav && r.nodeId === f.nodeId).map(r => ({ fav: r.fav, tipo: r.tipo })); }, idPrim);
    ok(rv2.length === 1 && rv2[0].fav === 'questoes' && rv2[0].tipo === 'Questões', `Favoritos (${tema}): agendar revisão cria a revisão (questões)`, JSON.stringify(rv2));
    await page.evaluate(() => navigate('revisoes')); await page.waitForTimeout(300);
    ok(await page.evaluate(() => /favorito 🏅/i.test(document.getElementById("view-revisoes").innerText)), `Favoritos (${tema}): revisão aparece em Pendências e Revisões como "Favorito 🏅"`);
    await semRolagem(page, `Pendências e Revisões com revisão de favorito (${tema})`);
    // não entra em métricas/ciclo
    const mt = await page.evaluate(() => { const a = JSON.stringify(totaisDoEdital()); const b = mcCalcular().discs.length; return { a, b }; });
    ok(mt.b === 10 && !/favorit/i.test(mt.a), `Favoritos (${tema}): não entra em ciclo nem em métricas`);
    // backup leva e devolve
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportarBackup())]);
    const arq = path.join(os.tmpdir(), `bk-fav-${tema}.json`); await dl.saveAs(arq);
    const bk = JSON.parse(fs.readFileSync(arq, 'utf8'));
    ok(Array.isArray(bk.favoritos) && bk.favoritos.length === 3 && bk.revisoes.some(r => r.fav), `Favoritos (${tema}): backup leva favoritos e a revisão agendada`);
    // remover com observação pede confirmação
    page.dialogos.length = 0;
    await page.evaluate(() => navigate('favoritos')); await page.waitForTimeout(200);
    await page.click(`[data-fv="${idPrim}"] [onclick^="removerFavorito"]`); await page.waitForTimeout(250);
    ok(page.dialogos.some(m => /observação será apagada/.test(m)) && await page.evaluate(id => !favoritos.find(x => x.id === id), idPrim), `Favoritos (${tema}): remover pede confirmação e apaga`);
    // restaurar backup num contexto limpo
    const p2 = await novaPagina();
    await p2.evaluate(() => abrirModalBackup());
    await p2.setInputFiles('#modal-backup input[type=file]', arq); await p2.waitForTimeout(1500);
    ok(await p2.evaluate(() => favoritos.length === 3 && minhasRevisoes.some(r => r.fav)), `Favoritos (${tema}): restaurar o backup devolve favoritos e revisão`);
    await p2.close();
    // renovar revisão de favorito mantém o rótulo
    ok(page.erros.length === 0, `Favoritos (${tema}): sem erros de JavaScript`, page.erros.join('|'));
    await page.close();
  }


  // ============ Simulados (registro, validação, gráfico) ============
  for (const tema of ['dark', 'light']) {
    page = await novaPagina();
    await page.evaluate(t => document.body.classList.toggle('light-mode', t === 'light'), tema);
    ok(await page.evaluate(() => !!document.getElementById('sm') && /Nenhum simulado registrado/.test(document.getElementById('sm-corpo').innerText) && !('simulados' in estadoAtual())), `Simulados (${tema}): card no Painel, vazio e sem gravar nada`);
    await page.click('#sm-novo'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => document.querySelectorAll('#sm-form [data-sm]').length === 10 && document.querySelectorAll('#sm-form [data-smq]').length === 10), `Simulados (${tema}): formulário com as 10 disciplinas (acertos e total)`);
    await semRolagem(page, `Painel com o formulário de simulado aberto (${tema})`);
    // validação: acertos acima do total
    await page.evaluate(() => { const a = document.querySelector('#sm-form [data-sm="penal"]'), q = document.querySelector('#sm-form [data-smq="penal"]'); a.value = '9'; q.value = '5'; document.getElementById('sm-form').requestSubmit(); });
    ok(await page.evaluate(() => /acertos não podem passar do total/.test(document.getElementById('sm-erro').textContent) && simulados.length === 0), `Simulados (${tema}): acertos acima do total é recusado`);
    await page.evaluate(() => { document.getElementById('sm-form').querySelectorAll('input[type=number]').forEach(i => i.value = ''); document.getElementById('sm-form').requestSubmit(); });
    ok(await page.evaluate(() => /pelo menos uma disciplina/.test(document.getElementById('sm-erro').textContent)), `Simulados (${tema}): formulário vazio é recusado`);
    const reg = (rot, data, pares) => page.evaluate(([rot, data, pares]) => {
      if (document.getElementById('sm-form').hidden) abrirFormSimulado();
      document.getElementById('sm-rot').value = rot; document.getElementById('sm-data').value = data;
      document.querySelectorAll('#sm-form input[type=number]').forEach(i => i.value = '');
      Object.entries(pares).forEach(([id, [a, q]]) => { document.querySelector(`#sm-form [data-sm="${id}"]`).value = a; document.querySelector(`#sm-form [data-smq="${id}"]`).value = q; });
      document.getElementById('sm-form').requestSubmit();
    }, [rot, data, pares]);
    await reg('Simulado 1', '2026-12-06', { penal: [5, 10], constitucional: [3, 5], portugues: [6, 10], informatica: [2, 5] }); await page.waitForTimeout(250);
    ok(await page.evaluate(() => simulados.length === 1 && simulados[0].questoes.penal === 10 && JSON.parse(localStorage.getItem(STORAGE_KEY)).simulados.length === 1 && /1\. Simulado 1/.test(document.getElementById('sm-corpo').innerText) && !!document.querySelector('#sm-corpo svg.sm-graf')), `Simulados (${tema}): salvar grava, lista e desenha o gráfico`);
    ok(await page.evaluate(() => !/mínimo|30%/.test(document.getElementById('sm').innerText) && !/mínimo|30%/.test(document.querySelector('#sm svg').getAttribute('aria-label') || '')), `Simulados (${tema}): gráfico sem linha de corte nem menção a 30%`);
    ok(await page.evaluate(() => !document.getElementById('ds') || document.getElementById('ds').style.display === 'none'), `Simulados (${tema}): "Depois do simulado" continua escondido com 1 simulado`);
    await reg('Simulado 2', '2026-12-13', { penal: [6, 10], constitucional: [4, 5], portugues: [7, 10], informatica: [3, 5] }); await page.waitForTimeout(250);
    ok(await page.evaluate(() => simulados.length === 2 && /Simulado 2/.test(document.getElementById('sm-corpo').innerText)), `Simulados (${tema}): segundo simulado registrado`);
    ok(await page.evaluate(() => { const m = SIM_META; SIM_META = {}; renderizarDepoisSimulado(); const oculto = document.getElementById('ds').style.display === 'none'; SIM_META = m; renderizarDepoisSimulado(); return oculto; }), `Simulados (${tema}): com 2 simulados mas sem metas, "Depois do simulado" fica escondido`);
    ok(await page.evaluate(() => document.getElementById('ds').style.display !== 'none'), `Simulados (${tema}): com 2 simulados e as metas de ${'níveis'} carregadas, "Depois do simulado" aparece`);
    await semRolagem(page, `Painel com 2 simulados e gráfico (${tema})`);
    // editar e excluir
    await page.evaluate(() => abrirFormSimulado(simulados[1].id)); await page.waitForTimeout(150);
    ok(await page.evaluate(() => document.getElementById('sm-rot').value === 'Simulado 2' && document.querySelector('#sm-form [data-sm="penal"]').value === '6'), `Simulados (${tema}): editar traz os valores salvos`);
    await page.evaluate(() => { document.querySelector('#sm-form [data-sm="penal"]').value = '7'; document.getElementById('sm-form').requestSubmit(); });
    ok(await page.evaluate(() => simulados[1].acertos.penal === 7 || simuladosOrdenados()[1].acertos.penal === 7), `Simulados (${tema}): salvar edição`);
    await page.evaluate(() => excluirSimulado(simulados[0].id)); ok(await page.evaluate(() => simulados.length === 1), `Simulados (${tema}): excluir pede confirmação e remove`);
    ok(page.erros.length === 0, `Simulados (${tema}): sem erros de JavaScript`, page.erros.join('|'));
    await page.close();
  }

  // ============ Depois do simulado (comparação com a meta, horas, Adequar ciclo) ============
  page = await novaPagina();
  const fimProva = futuro(60), antes = futuro(59);
  await page.evaluate(d => { definirDataProva(d); cronograma.plano = null; planoAtual().horasSemana = [0, 3, 3, 3, 3, 3, 3]; salvarTudo(); }, fimProva);
  const regs = () => page.evaluate(([antes]) => {
    simulados.push({ id: 'a', rotulo: 'S1', data: antes, acertos: { penal: 5, constitucional: 9, portugues: 5, informatica: 3 }, questoes: { penal: 10, constitucional: 10, portugues: 10, informatica: 5 } });
    simulados.push({ id: 'b', rotulo: 'S2', data: antes, acertos: { penal: 5, constitucional: 9, portugues: 5, informatica: 3 }, questoes: { penal: 10, constitucional: 10, portugues: 10, informatica: 5 } });
    SIM_META = { penal: 70, constitucional: 70, portugues: 50, informatica: 60 }; salvarTudo();
  }, [antes]);
  await regs();
  const dp = await page.evaluate(() => { const P = simPainel(); return { ok: P.ok, mudou: P.mudou, prog: P.prog, l: Object.fromEntries(P.linhas.filter(x => x.media !== null).map(x => [x.id, { gap: Math.round(x.gap * 100) / 100, f: Math.round(x.f * 1000) / 1000, hoje: x.hoje, sug: x.sug }])), soma: P.linhas.reduce((a, x) => a + x.sug, 0), H: P.H, vis: document.getElementById('ds').style.display }; });
  ok(dp.ok && dp.vis !== 'none' && dp.prog === 1, 'Depois do simulado aparece com 2 simulados e metas definidas', JSON.stringify({ ok: dp.ok, prog: dp.prog }));
  ok(dp.l.penal.gap === 2 && dp.l.penal.f === 1.2, 'abaixo da meta: 2 acertos de diferença somam +20% de horas', JSON.stringify(dp.l.penal));
  ok(dp.l.constitucional.gap === -2 && dp.l.constitucional.f === 0.85, 'acima da meta: tira no máximo 15% das horas', JSON.stringify(dp.l.constitucional));
  ok(dp.l.portugues.gap === 0 && dp.l.portugues.f === 1, 'na meta: horas mantidas', JSON.stringify(dp.l.portugues));
  ok(dp.l.penal.sug > dp.l.penal.hoje && dp.l.constitucional.sug < dp.l.constitucional.hoje && Math.abs(dp.soma - dp.H) < 0.01, 'horas sugeridas sobem para quem está abaixo, descem para quem está acima e somam o total', JSON.stringify({ soma: dp.soma, H: dp.H }));
  const txtDS = await page.evaluate(() => document.getElementById('ds').innerText);
  ok(/Adequar ciclo a estas horas/.test(txtDS) && !/zerad|risco de zerar|Bloco II|Espanhol|Química/i.test(txtDS), 'card tem o botão Adequar ciclo e nenhuma regra especial de outra disciplina');
  await semRolagem(page, 'Painel com Depois do simulado');
  await page.evaluate(() => document.body.classList.add('light-mode')); await semRolagem(page, 'Painel com Depois do simulado (claro)'); await page.evaluate(() => document.body.classList.remove('light-mode'));
  // Adequar ciclo: só preenche o Montar ciclo; o Cronograma não muda
  await page.evaluate(() => { cronograma = { dias: [{ id: 1, nome: 'Letra A', sessoes: [{ id: 11, disc: 'penal', min: 50, topicoId: '', feita: false }] }], diaAtual: 0, rodada: 1, historico: [], modo: 'ciclo', plano: cronograma.plano }; salvarTudo(); });
  const cronAntes = await page.evaluate(() => JSON.stringify(cronograma.dias));
  await page.evaluate(() => adequarCicloAoSimulado()); await page.waitForTimeout(300);
  const ad = await page.evaluate(() => ({ aj: Object.keys(planoAtual().ajustes).length, nota: !!planoAtual().ajustesSim, montar: !document.getElementById('cron-montar').classList.contains('hidden'), txt: document.getElementById('cron-montar').innerText, cron: JSON.stringify(cronograma.dias) }));
  ok(ad.aj === 10 && ad.nota && ad.montar && /Horas sugeridas pelo simulado/.test(ad.txt), 'Adequar ciclo abre o Montar ciclo com as horas preenchidas e a nota do simulado', JSON.stringify({ aj: ad.aj }));
  ok(ad.cron === cronAntes, 'Adequar ciclo não muda nada no Cronograma');
  await semRolagem(page, 'Montar ciclo com horas do simulado');
  await page.click('#cron-montar [data-mc="restaurar"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => Object.keys(planoAtual().ajustes).length === 0 && !planoAtual().ajustesSim), 'Restaurar sugestão volta ao cálculo do plano e apaga a nota');
  ok(page.erros.length === 0, 'Depois do simulado: sem erros de JavaScript', page.erros.join('|'));
  await page.close();

  // ============ Plano estratégico dormente + trava branda ============
  page = await novaPagina();
  ok(await page.evaluate(() => { window.__plano = PLANO_PCPE; PLANO_PCPE = null; renderizarBotaoPlano(); return document.getElementById('cron-btn-plano').hidden && (abrirModalPlano(), document.getElementById('modal-plano').classList.contains('hidden')); }), 'Plano estratégico: sem PLANO_PCPE o botão fica escondido e inofensivo');
  // sem plano aplicado: nenhuma pergunta ao mudar estrela ou peso
  page.dialogos.length = 0;
  await page.evaluate(() => { alternarEstrela('penal', 't_0'); ciclarPeso('penal', 't_0'); });
  ok(page.dialogos.length === 0, 'Trava branda: sem plano aplicado, mudar estrela e peso não pergunta nada');
  await page.evaluate(() => { alternarEstrela('penal', 't_0'); const n = getNodeRef('penal', 't_0').node; n.peso = ''; salvarTudo(); });
  // plano de teste injetado
  await page.evaluate(() => {
    PLANO_PCPE = { versao: 1, horasSemana: [0, 2, 2, 2, 2, 2, 2], garantir: false, pesoDisc: { penal: 'alto', portugues: 'medio' },
      itens: { penal: { '1': { e: true, p: 'alto', d: 'nao_estudado' }, '2': { e: true, p: 'medio', d: 'revisar' }, '3.1': { e: true, p: 'alto', d: 'nao_estudado' }, '99': { e: true } }, portugues: { '1': { e: true, p: 'alto', d: 'revisar' } } },
      simulados: [{ rotulo: 'Antigo 1', acertos: { penal: 4 }, questoes: { penal: 10 } }, { rotulo: 'Antigo 2', acertos: { penal: 5 }, questoes: { penal: 10 } }] };
    getNodeRef('penal', 't_1').node.estrela = 'sim';   // o tópico "2" já tinha estrela: não pode ser sobrescrito
    getNodeRef('penal', 't_1').node.peso = 'baixo';
    salvarTudo();
  });
  ok(await page.evaluate(() => !document.getElementById('cron-btn-plano').hidden), 'Plano estratégico: botão aparece quando há PLANO_PCPE');
  await page.evaluate(() => { navigate('cronograma'); abrirModalPlano(); }); await page.waitForTimeout(250);
  const prev = await page.evaluate(() => document.getElementById('plano-modal-corpo').innerText);
  ok(/Só preenche o que estiver vazio/.test(prev) && /1 itens do plano não foram achados/.test(prev) && /Fazer backup e aplicar/.test(prev), 'Plano estratégico: preview mostra o que será preenchido e o item que não existe no edital');
  await semRolagem(page, 'Cronograma com o modal do plano');
  const penalAntes = await page.evaluate(() => { const n = getNodeRef('penal', 't_1').node; return { e: n.estrela, p: n.peso, d: n.diagnostico }; });
  await page.evaluate(() => { cronograma.dias = [{ id: 1, nome: 'Letra A', sessoes: [{ id: 11, disc: 'penal', min: 50, topicoId: '', feita: false }] }]; cronograma.modo = 'ciclo'; salvarPlano(); });
  const cronAntesPlano = await page.evaluate(() => JSON.stringify(cronograma.dias));
  const [dlp] = await Promise.all([page.waitForEvent('download'), page.click('#plano-aplicar')]); await page.waitForTimeout(500);
  ok(/antes_do_plano/.test(dlp.suggestedFilename()), 'Plano estratégico: baixa a cópia de segurança antes de aplicar', dlp.suggestedFilename());
  const ap = await page.evaluate(() => { const a = getNodeRef('penal', 't_0').node, b = getNodeRef('penal', 't_1').node, c = getNodeRef('portugues', 't_0').node; return { t0: [a.estrela, a.peso, a.diagnostico], t1: [b.estrela, b.peso, b.diagnostico], pt: [c.estrela, c.peso, c.diagnostico], pd: [planoAtual().questoes.penal.p, planoAtual().questoes.portugues.p], horas: planoAtual().horasSemana.join(), garantir: planoAtual().garantir, sim: simulados.length, aplicado: !!planoAplicado }; });
  ok(ap.t0.join() === 'sim,alto,nao_estudado' && ap.pt.join() === 'sim,alto,revisar', 'Plano estratégico: preenche estrela, peso e diagnóstico dos tópicos vazios', JSON.stringify(ap.t0));
  ok(ap.t1.join() === 'sim,baixo,revisar', 'Plano estratégico: não sobrescreve o que já estava marcado (peso baixo fica; só o diagnóstico vazio é preenchido)', JSON.stringify(ap.t1));
  ok(ap.pd.join() === 'alto,medio' && ap.horas === '0,2,2,2,2,2,2' && ap.garantir === false && ap.sim === 2 && ap.aplicado, 'Plano estratégico: pesos por disciplina, horas, garantir passada e simulados', JSON.stringify({ pd: ap.pd, horas: ap.horas, sim: ap.sim }));
  ok(await page.evaluate(a => JSON.stringify(cronograma.dias) === a, cronAntesPlano), 'Plano estratégico: não refaz o cronograma sozinho');
  // trava branda com plano aplicado
  page.removeAllListeners('dialog'); const perguntas = [];
  page.on('dialog', d => { perguntas.push(d.message()); d.dismiss(); });
  await page.evaluate(() => { alternarEstrela('penal', 't_0'); });   // tópico do plano
  await page.evaluate(() => { ciclarPeso('penal', 't_4'); });          // tópico fora do plano
  ok(perguntas.length === 2 && /faz parte do plano estratégico/.test(perguntas[0]) && /fora do plano/.test(perguntas[1]) && perguntas.every(m => /Alterar mesmo\?/.test(m)), 'Trava branda: com plano aplicado pergunta "Alterar mesmo?" (tópico do plano e fora do plano)', JSON.stringify(perguntas.map(m => m.slice(0, 40))));
  ok(await page.evaluate(() => getNodeRef('penal', 't_0').node.estrela === 'sim' && !getNodeRef('penal', 't_4').node.peso), 'Trava branda: Cancelar não muda nada');
  page.removeAllListeners('dialog'); page.on('dialog', d => { page.dialogos.push(d.message()); d.accept(); });
  await page.evaluate(() => { alternarEstrela('penal', 't_0'); });
  ok(await page.evaluate(() => getNodeRef('penal', 't_0').node.estrela === ''), 'Trava branda: confirmando, a mudança é feita (nada fica travado)');
  // desfazer
  await page.evaluate(() => desfazerPlano()); await page.waitForTimeout(250);
  const des = await page.evaluate(() => { const b = getNodeRef('penal', 't_1').node, c = getNodeRef('portugues', 't_0').node; return { b: [b.estrela, b.peso, b.diagnostico], c: [c.estrela, c.peso, c.diagnostico], pd: [planoAtual().questoes.penal.p, planoAtual().questoes.portugues.p], horas: planoAtual().horasSemana.join(), sim: simulados.length, aplicado: !!planoAplicado }; });
  ok(des.b.join() === 'sim,baixo,' && des.c.join() === ',,' && des.pd.join() === ',' && des.horas === '0,3,3,3,3,3,3' && des.sim === 0 && !des.aplicado, 'Plano estratégico: Desfazer devolve tudo ao que era', JSON.stringify(des));
  ok(page.erros.length === 0, 'Plano estratégico: sem erros de JavaScript', page.erros.join('|'));
  await page.close();


  // ============ PLANO_PCPE real (proposta aprovada): aplicar e desfazer ============
  page = await novaPagina();
  ok(await page.evaluate(() => !document.getElementById('cron-btn-plano').hidden && Object.keys(PLANO_PCPE.pesoDisc).length === 10), 'PLANO_PCPE real: botão Plano estratégico visível e 10 pesos de disciplina');
  const esperado = await page.evaluate(() => { const it = PLANO_PCPE.itens; let e = 0, p = 0, d = 0, n = 0; Object.values(it).forEach(o => Object.values(o).forEach(m => { n++; if (m.e) e++; if (m.p) p++; if (m.d) d++; })); return { e, p, d, n }; });
  await page.evaluate(() => { navigate('cronograma'); abrirModalPlano(); }); await page.waitForTimeout(250);
  const txtPl = await page.evaluate(() => document.getElementById('plano-modal-corpo').innerText);
  ok(!/não foram achados no edital/.test(txtPl) && /Peso por disciplina/.test(txtPl) && /Dias de revisão final: 3 → 5/.test(txtPl) && /Horas por semana: 18 h → 24 h/.test(txtPl), 'PLANO_PCPE real: todos os itens existem no edital; preview mostra horas 18→24 h e revisão final 3→5', JSON.stringify(esperado));
  const estadoAntes = await page.evaluate(() => JSON.stringify({ h: planoAtual().horasSemana, g: planoAtual().garantir }));
  const [dlr] = await Promise.all([page.waitForEvent('download'), page.click('#plano-aplicar')]); await page.waitForTimeout(600);
  const ap2 = await page.evaluate(() => { let e = 0, p = 0, d = 0; meusDados.forEach(x => percorrerNos(x.topicos, n => { if (n.estrela) e++; if (n.peso) p++; if (n.diagnostico) d++; })); const pd = Object.fromEntries(Object.entries(planoAtual().questoes).map(([k, v]) => [k, v.p])); return { e, p, d, pd, h: JSON.stringify({ h: planoAtual().horasSemana, g: planoAtual().garantir }), rev: mcRevDias(planoAtual()), sim: simulados.length }; });
  ok(ap2.e === esperado.e && ap2.p === esperado.p && ap2.d === esperado.d, 'PLANO_PCPE real: marca exatamente as estrelas, pesos e diagnósticos da proposta', JSON.stringify({ e: ap2.e, p: ap2.p, d: ap2.d }));
  ok(ap2.pd.portugues === 'alto' && ap2.pd.constitucional === 'baixo' && ap2.pd.informatica === 'medio' && ap2.h === '{"h":[0,4,4,4,4,4,4],"g":true}' && ap2.rev === 5 && ap2.sim === 0, 'PLANO_PCPE real: peso por disciplina, 4 h/dia de seg a sáb, garantir passada ligado e 5 dias de revisão; simulados intocados', JSON.stringify(ap2.pd));
  const gar = await page.evaluate(() => { const R = mcCalcular(), tp = R.p.tempoTopico; const so = R.hs.info.reduce((a, x) => a + x.need, 0) * 60 / tp; const marc = Object.values(PLANO_PCPE.itens).reduce((a, o) => a + Object.keys(o).length, 0); return { so: Math.round(so), marc, txt: mcSecDisc(R).includes('tópicos do plano estratégico') }; });
  ok(gar.so === gar.marc && gar.txt, 'garantir passada com o plano aplicado conta só os tópicos do plano (não o edital inteiro)', JSON.stringify(gar));
  await page.evaluate(() => desfazerPlano()); await page.waitForTimeout(250);
  const des2 = await page.evaluate(() => { let e = 0, p = 0, d = 0; meusDados.forEach(x => percorrerNos(x.topicos, n => { if (n.estrela) e++; if (n.peso) p++; if (n.diagnostico) d++; })); return { e, p, d, pd: Object.values(planoAtual().questoes).filter(v => v.p).length, ap: !!planoAplicado, rev: mcRevDias(planoAtual()), h: planoAtual().horasSemana.join() }; });
  ok(await page.evaluate(() => !mcGarantirSoPlano() && mcCalcular().hs.info.reduce((a, x) => a + x.pend, 0) > 150), 'sem plano aplicado, a passada volta a cobrir o edital inteiro');
  ok(des2.e === 0 && des2.p === 0 && des2.d === 0 && des2.pd === 0 && !des2.ap && des2.rev === 3 && des2.h === '0,3,3,3,3,3,3', 'PLANO_PCPE real: Desfazer devolve tudo ao vazio', JSON.stringify(des2));
  ok(page.erros.length === 0, 'PLANO_PCPE real: sem erros de JavaScript', page.erros.join('|'));
  await page.close();


  // ============ Botão Simulados no menu (Acompanhamento) ============
  for (const larg of [1280, 390]) {
    page = await novaPagina(larg);
    if (larg === 390) { await page.click('#bn-mais'); await page.waitForTimeout(150); await page.click('.mais-lk[data-tela="simulados"]'); }
    else { await page.click('#nav-simulados'); }
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const sec = document.getElementById('sm').getBoundingClientRect(), dash = !document.getElementById('view-dashboard').classList.contains('hidden');
      return { dash, perto: sec.top < innerHeight && sec.bottom > 0, foco: document.activeElement && document.activeElement.id === 'sm-novo' };
    });
    ok(r.dash && r.perto && r.foco, `Simulados (${larg}px): botão leva ao Painel, rola até a seção e foca "Novo simulado"`, JSON.stringify(r));
    await semRolagem(page, `botão Simulados (${larg}px)`);
    ok(page.erros.length === 0, `Simulados (${larg}px): botão sem erros de JavaScript`, page.erros.join('|'));
    await page.close();
  }

  // ============ Migração: dados que já existiam continuam iguais ============
  page = await novaPagina();
  const legado = await page.evaluate(() => {
    // estado "como era antes das melhorias": sem nenhum campo novo
    const e = JSON.parse(JSON.stringify(estadoAtual())); ['favoritos', 'simulados', 'planoAplicado'].forEach(k => delete e[k]);
    e.cronograma = { dias: [{ id: 1, nome: 'Letra A', sessoes: [{ id: 11, disc: 'penal', min: 50, topicoId: 't_0', feita: true }] }], diaAtual: 0, rodada: 3, historico: [{ rodada: 1, concluidaEm: '2026-11-01' }], modo: 'ciclo', plano: { questoes: { penal: { q: 10, p: 'alto' } }, horasSemana: [0, 3, 3, 3, 3, 3, 3], inicio: null, fim: '', revisaoFinal: true, descanso: [], garantir: true, tempoTopico: 60, ajustes: {}, letrasModo: 'auto', letrasFixo: 3, bloco: null, outro: 50 } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(e)); return JSON.stringify(e);
  });
  await page.reload(); await page.waitForTimeout(800);
  const mig = await page.evaluate(() => ({ rev: planoAtual().revisaoDias, q: planoAtual().questoes.penal, hist: cronograma.historico.length, rodada: cronograma.rodada, feita: cronograma.dias[0].sessoes[0].feita, estudado: cronograma.dias[0].sessoes[0].estudado, fav: favoritos.length, sim: simulados.length, plano: planoAplicado, chaves: Object.keys(estadoAtual()).filter(k => ['favoritos', 'simulados', 'planoAplicado'].includes(k)) }));
  ok(mig.rev === 7 && mig.q.p === 'alto' && mig.hist === 1 && mig.rodada === 3 && mig.feita === true && mig.estudado === undefined && mig.fav === 0 && mig.sim === 0 && mig.plano === null && mig.chaves.length === 0, 'migração: dados antigos carregam iguais, plano antigo mantém 7 dias e nenhum campo novo é gravado', JSON.stringify(mig));
  await page.evaluate(() => { navigate('cronograma'); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /Disciplina inteira \(tópico não registrado\)|Direito Penal/.test(document.getElementById('cron-dias').innerText)), 'migração: bloco antigo concluído continua aparecendo no Cronograma');
  ok(page.erros.length === 0, 'migração: sem erros de JavaScript', page.erros.join('|'));
  await page.close();

  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo nos testes das melhorias'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
