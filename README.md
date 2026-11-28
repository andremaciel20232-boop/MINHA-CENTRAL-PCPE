# Central de Estudos · Agente de Polícia · PCPE (Cebraspe) · Felipe

Página única (`index.html`), sem servidor. Os dados ficam no navegador (`localStorage`) e podem ser exportados em **Backup & Segurança**.

## Estrutura
- `index.html`: o app inteiro.
- `edital/conteudo-pcpe.txt`: fonte dos tópicos (conferido com o item 22.2.3 do Edital nº 1/2026, cargo de Agente de Polícia) (disciplinas em MAIÚSCULAS; tópicos como `1.1 Texto`). O nível vem da numeração.
- `tools/gerar-edital.js`: copia o `.txt` para o bloco `EDITAL_DADOS` do `index.html`. Depois de editar o `.txt`: `node tools/gerar-edital.js`.
- `tools/verificar.js`: conferências estáticas (disciplinas, textos proibidos, chaves de armazenamento, edital em dia).
- `tools/teste-navegador.js`: regressão no navegador (Playwright): layout em 390 px nos dois temas, data da prova, peso, estrela, fotos e backup.
- `tools/teste-melhorias.js`: testes das melhorias de 11/2026 (revisão final, tópico estudado, Iniciar adiantado, letras puladas, Favoritos, Simulados, Plano estratégico, trava branda e Depois do simulado).
- `tools/cdn-local.js`: onde os CDNs (Tailwind e Font Awesome) estiverem bloqueados, defina `CDN_LOCAL` (veja o comentário no arquivo).

## Chaves de armazenamento
`central_estudos_felipe_v1`, `central_cronometro_felipe_v1`, `central_ui_prefs_felipe_v1`, IndexedDB `central_estudos_felipe_imgs`, além de `central_tema` e `central_bilhete`. A versão começa vazia (só a data da prova vem preenchida): nenhuma chave de outra versão é lida.

## Banca e data da prova
Banca Cebraspe. Prova objetiva e discursiva em **07/03/2027** (valor inicial em `DATA_PROVA_PADRAO`, no `index.html`). O Felipe pode mudar ou limpar a data no Painel; limpa, o app mostra "data a definir", não conta dias e o Montar ciclo pede a data. A coluna de datas do cronograma do edital veio cortada no PDF, então vale confirmar a data no site do Cebraspe.

## Fotos
- Topo do Painel: `img/painel.jpg`. Faixa lateral: `img/lateral.jpg`. Para trocar, substitua o arquivo mantendo o nome (otimizar antes: JPEG ou WebP, até 1600 px, de preferência abaixo de 200 KB). O véu escuro já está nos dois lugares; `tools/teste-navegador.js` mede o contraste do texto sobre a foto.
- Foto de perfil: `img/perfil.png` (brasão da Polícia Civil de Pernambuco, fundo transparente); se faltar, aparece uma silhueta.
- Minha Força & Inspiração: 4 posições. Este repositório **não traz fotos padrão**: cada posição mostra "Sem foto" até o Felipe carregar as dele em **Editar fotos** (setas para mudar a ordem e **Trocar** para escolher uma foto do aparelho). A foto é reduzida a 1200 px, guardada no banco de imagens do navegador (`preferencias.fotosInspiracao` guarda a ordem) e vai no backup; "Voltar às fotos originais" volta ao estado sem fotos. Se preferir fotos fixas no repositório, coloque `foto1.jpg` a `foto4.jpg` na raiz (JPEG até 1200 px, sem metadados).

## Fases do concurso (confirmadas no Edital nº 1/2026, retificado até o Edital nº 3)
Agente de Polícia: provas objetivas (20 questões de Noções de Direito e 40 de Conhecimentos Específicos), prova discursiva (redação, com Atualidades, que só cai nela), exames médicos, prova de capacidade física, investigação social e avaliação psicológica (todas eliminatórias); depois, curso de formação (ACADEPOL). A prova oral é só do cargo de Delegado. O app não tem funções para essas fases.

## Backup
A restauração só aceita arquivos exportados por esta versão (campo `app` = `Central_Estudos_Felipe_PCPE`); qualquer outro é recusado sem alterar nada.

## Melhorias de 11/2026 (portadas de outra central, sem os dados dela)
Todas usam **só campos opcionais novos**, gravados apenas quando usados: `plano.revisaoDias`, `sessao.estudado`, `historico[].blocos`, `favoritos`, `revisao.fav`, `simulados`, `planoAplicado`, `plano.ajustesSim`. Dados e backups antigos continuam valendo; as chaves de armazenamento não mudaram.
- **Dias de revisão final (0 a 14)** no Montar ciclo. Planos novos começam com 3; planos que já existiam mantêm o que valia (sim = 7 dias, não = 0).
- **Cronograma:** o bloco concluído guarda o tópico estudado ("Estudado:" e "Ajustar"); o fim da rodada guarda os blocos em "Rodadas concluídas"; Iniciar também nas letras seguintes (sem repetir o tópico sugerido da letra atual); ao avançar, letras já adiantadas por completo são puladas.
- **Caderno de Favoritos 🏅:** botão Favoritar no Edital e no Cronograma, pastas por disciplina, observações, reordenar, remover e agendar revisão (aparece em Pendências e Revisões como "Favorito 🏅"). Não entra em ciclo nem em métricas.
- **Simulados** (Painel): registro por disciplina (acertos e total de questões), edição, exclusão e gráfico de evolução por bloco e total, sem linha de corte.
- **Depois do simulado** (Painel): aparece com 2 ou mais simulados e metas em `SIM_META`. Compara a média dos 3 últimos com a meta (que sobe da média dos 3 primeiros até a meta final, no início da revisão final) e sugere horas por semana: +10% por acerto abaixo da meta (até +30%) e até −15% por acerto acima. "Adequar ciclo" só preenche o Montar ciclo; o Cronograma não muda sem confirmação.
- **Plano estratégico** (Cronograma): dormente (botão escondido) até existir `PLANO_PCPE`. Aplica pesos por disciplina, horas por semana e estrela, peso e diagnóstico por tópico (só campos vazios), com backup antes, pré-visualização e Desfazer.
- **Trava branda:** com o plano aplicado, mudar estrela ou peso de qualquer tópico pede "Alterar mesmo?".

### Dados que faltam (virão dos arquivos do Felipe)
No `index.html`, bloco "Simulados, Plano estratégico e Depois do simulado": `PLANO_PCPE = null` e `SIM_META = {}`. Formato:
- `SIM_META`: meta final por disciplina em % de acertos, ex.: `{ penal: 70 }` (ids: legislacao_estadual, constitucional, administrativo, penal, processual_penal, portugues, informatica, raciocinio, contabilidade, estatistica).
- `PLANO_PCPE`: `{ versao, horasSemana: [7 números], garantir: false, pesoDisc: { id: 'alto'|'medio'|'baixo' }, itens: { id: { 'número no edital': { e: true, p: 'alto'|'medio'|'baixo', d: 'nao_estudado'|'revisar'|'dominio'|'menor' } } }, simulados: [{ rotulo, acertos: { id: n }, questoes: { id: n } }] }`.
