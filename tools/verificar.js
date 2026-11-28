#!/usr/bin/env node
// Conferências estáticas do index.html e do edital. Uso: node tools/verificar.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const txt = fs.readFileSync(path.join(raiz, 'edital', 'conteudo-pcpe.txt'), 'utf8');
let falhas = 0;
const ok = (c, msg) => { console.log((c ? 'OK    ' : 'FALHA ') + msg); if (!c) falhas++; };

// 1. Disciplinas e tópicos batem com a lista pedida e com o .txt
const m = html.match(/const EDITAL_DADOS = (\[[\s\S]*?\n  \]);\n  \/\/ <<< EDITAL_DADOS/);
const EDITAL = vm.runInNewContext(m[1]);
const esperadas = ['Legislação Estadual', 'Direito Constitucional', 'Direito Administrativo', 'Direito Penal', 'Direito Processual Penal',
  'Língua Portuguesa', 'Informática', 'Raciocínio Lógico', 'Contabilidade Geral', 'Estatística'];
ok(JSON.stringify(EDITAL.map(d => d.nome)) === JSON.stringify(esperadas), 'disciplinas = lista da seção 3 (' + EDITAL.map(d => d.nome).join(' | ') + ')');
ok(!EDITAL.some(d => /atualidades/i.test(d.nome)), 'não existe a disciplina Atualidades');
const topicosTxt = txt.split(/\r?\n/).map(l => l.trim()).filter(l => /^\d/.test(l));
const topicosApp = EDITAL.flatMap(d => d.linhas.map(l => l.replace(/^\d /, '')));
ok(topicosTxt.length === topicosApp.length && topicosTxt.every(t => topicosApp.includes(t)), `tópicos do app = tópicos do .txt (${topicosApp.length})`);
ok(EDITAL.every(d => d.linhas.length > 0), 'nenhuma disciplina vazia');
ok(!/\[guia/.test(html + txt), 'sem sufixo [guia: ...]');

// 2. Pesos e estrelas nunca vêm preenchidos nos dados-base
ok(/diagnostico: '', estrela: '', peso: ''/.test(html), 'tópicos nascem com peso e estrela vazios');
ok(!/EDITAL_DADOS[\s\S]{0,200000}"(peso|estrela)"/.test(m[1]), 'edital embutido não traz peso nem estrela');

// 3. Textos proibidos
const alvo = html + '\n' + txt;
// Padrões montados em pedaços para que este arquivo não contenha as próprias palavras proibidas.
const J = (...p) => p.join(''), R = (src, f = '') => new RegExp(src, f);
const proibidos = [R(J('iza', 'bela'), 'i'), R(J('Sol', 'dado')), R(J('J', 'éssica|Jess', 'ica'), 'i'), R(J('Ama', 'nda'), 'i'), R(J('AO', 'CP'), 'i'), R(J('PM', 'PE'), 'i'), R(J('CB', 'MPE'), 'i'),
  R(J('\\bOfi', 'cial\\b')), R(J('pm', 'pe-fundo|pm', 'pe-banner|lo', 'go\\.png')), R(J('21/', '02|20', '27-02-21')), R(J('place', 'hold\\.co'))];
proibidos.forEach(r => ok(!r.test(alvo), 'não contém ' + r));

// 4. Sem alerta de eliminação de 30%
ok(!/elimin/i.test(html) && !/\b30 ?%/.test(html), 'sem alerta de eliminação de 30%');

// 5. Chaves de armazenamento
['central_estudos_felipe_v1', 'central_cronometro_felipe_v1', 'central_ui_prefs_felipe_v1', 'central_estudos_felipe_imgs', 'central_tema'].forEach(k => ok(html.includes(k), 'usa a chave ' + k));
[J('central_estudos_', 'iza', 'bela_v1'), J('central_cronometro_', 'iza', 'bela_v1'), J('central_ui_prefs_', 'iza', 'bela_v1'), J('central_estudos_', 'iza', 'bela_imgs'), J('central_estudos_', 'jess', 'ica_v1'), J('central_cronometro_', 'jess', 'ica_v1'), J('central_ui_prefs_', 'jess', 'ica_v1'), J('central_estudos_', 'jess', 'ica_imgs'), J('estudei_', 'cb', 'mpe_', 'ama', 'nda_v9')].forEach(k => ok(!html.includes(k), 'não aparece a chave antiga ' + k));
const lidas = [...html.matchAll(/(?:localStorage\.(?:getItem|setItem|removeItem)|indexedDB\.open)\(\s*'([^']+)'/g)].map(x => x[1]);
console.log('      chaves usadas literalmente:', [...new Set(lidas)].join(', '));

// 5b. Fotos padrão de Minha Força & Inspiração (foto1.jpg a foto4.jpg): opcionais. Sem elas o app mostra "Sem foto" e
// a pessoa carrega as suas em "Editar fotos". Se existirem, precisam ser leves.
[1, 2, 3, 4].forEach(n => {
  const f = path.join(raiz, `foto${n}.jpg`);
  if (!fs.existsSync(f)) { console.log(`AVISO foto${n}.jpg não está no repositório (opcional): o app mostra "Sem foto" até a pessoa carregar a dela`); return; }
  const t = fs.statSync(f).size; ok(t > 0 && t < 400 * 1024, `foto${n}.jpg existe e é leve (${Math.round(t / 1024)} KB)`);
});

['img/painel.jpg', 'img/lateral.jpg', 'img/perfil.png'].forEach(f => { const a = path.join(raiz, f); const t = fs.existsSync(a) ? fs.statSync(a).size : 0; ok(t > 0 && t < 300 * 1024 && html.includes(f), `${f} existe, é leve (${Math.round(t / 1024)} KB) e é usada no index.html`); });

// 5c. Frases do Painel: só versículos bíblicos (4), todos com referência
const fr = html.match(/const versiculos = \[([\s\S]*?)\n  \];/);
const refs = fr ? [...fr[1].matchAll(/ref: '([^']*)'/g)].map(x => x[1]) : [];
ok(refs.length === 4 && refs.every(r => /^— (Provérbios|Isaías|Colossenses|Salmos) \d+:\d+$/.test(r)), 'frases do Painel: só os 4 versículos bíblicos', refs.join(' | '));
ok(!/ser avisada|estiver pronta/.test(html), 'textos do app sem formas no feminino');

// 5d. Nada específico de outra central veio junto com as melhorias; os dados do plano começam vazios
ok(!/PLANO_V1|QUESTOES_PADRAO|penal_militar|legislacao_pe\b|Espanhol|Química|Biologia|\bBloco I{1,3}\b/.test(html), 'sem dados nem nomes específicos de outra central (PLANO_V1, QUESTOES_PADRAO, blocos I a III, disciplinas dela)');
const mp = html.match(/let PLANO_PCPE = (\{.*?\});\n/); const PL = mp ? JSON.parse(mp[1]) : null;
ok(PL && Object.keys(PL.pesoDisc).length === 10 && Object.keys(PL.itens).length === 10, 'PLANO_PCPE carregado com as 10 disciplinas');
const folhasEd = {}; { const cab = { 'NOÇÕES DE DIREITO – LEGISLAÇÃO ESTADUAL': 'legislacao_estadual', 'NOÇÕES DE DIREITO CONSTITUCIONAL': 'constitucional', 'NOÇÕES DE DIREITO ADMINISTRATIVO': 'administrativo', 'NOÇÕES DE DIREITO PENAL': 'penal', 'NOÇÕES DE DIREITO PROCESSUAL PENAL': 'processual_penal', 'LÍNGUA PORTUGUESA': 'portugues', 'INFORMÁTICA': 'informatica', 'RACIOCÍNIO LÓGICO': 'raciocinio', 'CONTABILIDADE GERAL': 'contabilidade', 'ESTATÍSTICA': 'estatistica' }; let at = null; const nums = {};
  txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => { if (cab[l]) { at = cab[l]; nums[at] = []; return; } nums[at].push(l.match(/^(\d+(?:\.\d+)*)/)[1]); });
  Object.entries(nums).forEach(([d, ns]) => { folhasEd[d] = new Set(ns.filter(n => !ns.some(o => o !== n && o.startsWith(n + '.')))); }); }
const orfaos = PL ? Object.entries(PL.itens).flatMap(([d, it]) => Object.keys(it).filter(n => !folhasEd[d].has(n)).map(n => d + ' ' + n)) : ['sem plano'];
ok(orfaos.length === 0, 'todo item do PLANO_PCPE existe como folha do edital', orfaos.join(', '));
const ms = html.match(/let SIM_META = (\{.*?\});/); const META = ms ? JSON.parse(ms[1]) : {};
ok(Object.keys(META).length === 10 && Object.values(META).every(x => [60, 65, 70, 75, 85].includes(x)), 'SIM_META com as 10 metas por nível (60, 65, 70, 75 ou 85%)', JSON.stringify(META));
ok(PL && JSON.stringify(PL.horasSemana) === '[0,4,4,4,4,4,4]' && PL.garantir === true && PL.revisaoDias === 5, 'plano com 4 h/dia de segunda a sábado, garantir passada ligado e 5 dias de revisão final');
ok(!/alertaEliminacao|calcularEliminacao|renderizarAlertaEliminacao/.test(html), 'sem alerta de eliminação');
ok(/const SIM_MIN = 2;/.test(html) && /function confirmarMarcaPlano/.test(html) && /function adequarCicloAoSimulado/.test(html), 'trava branda, card Depois do simulado (mínimo de 2 simulados) e Adequar ciclo presentes');

// 6. Marcador das fases pendentes
ok(/FASES CONFIRMADAS \(Edital nº 1\/2026 PCPE/.test(html) && !/A CONFIRMAR/.test(html), 'fases do edital confirmadas (sem marcador pendente)');
ok(/parsed\.app !== APP_BACKUP/.test(html), 'restauração bloqueia backup de outra versão');

// 7. Edital gerado em dia
const { status } = require('child_process').spawnSync('node', [path.join(__dirname, 'gerar-edital.js'), '--check'], { stdio: 'inherit' });
ok(status === 0, 'index.html em dia com edital/conteudo-pcpe.txt');
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo nas conferências estáticas');
process.exit(falhas ? 1 : 0);
