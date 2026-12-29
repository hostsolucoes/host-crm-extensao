# Host CRM Extension v0.6.1 — Limpeza de conversas

## Novidades v0.6.1
- Em cada cartão do Kanban, use o menu **⋯**. Na seleção em massa, use Gerenciar conversas. As ações são feitas por contato único, mesmo com múltiplas oportunidades.
- **Ignorar no CRM**: oculta das listas, do Kanban e da agenda comercial sem alterar o WhatsApp. Persiste após sincronização.
- **Arquivar no WhatsApp**: chama WPP.chat.archive na sessão existente, verifica ID e resultado, depois oculta no CRM. Em Conversas ocultas, Desarquivar reverte a ação.
- **Excluir conversa do WhatsApp**: confirmação explícita, chama WPP.chat.delete e só marca como excluída quando status 200, ID e ausência na lista forem confirmados. Não repete o comando automaticamente. Falha/incerteza aparece por contato; em caso incerto, para o lote para conferência. A ficha comercial, oportunidades, tarefas e cache local não são apagados; em Conversas ocultas, Reexibir ficha não recupera mensagens excluídas no WhatsApp. Nova atividade posterior à exclusão pode reexibir o contato.
- Agendamentos de texto pendentes devem ser cancelados antes da limpeza; o agendador não envia para contatos ocultos. Ação destrutiva nunca executada automaticamente. WA-JS 4.8.6 preservado; apenas adaptador atualizado para 0.3.1.
- Testes JavaScript de contrato/modelo e Python; homologação real de arquivamento/exclusão e interface ainda obrigatória. Use uma conversa de teste descartável antes de limpar em massa.
- Atualize no mesmo diretório, mantendo o ID da extensão, .env e perfil. Exporte o backup comercial; recarregue a extensão e o WhatsApp Web para garantir o carregamento do adaptador atualizado.

---

## Histórico v0.6.0 — Kanban, agendamento e configuração local

## Novidades v0.6.0
- Cards compactos, área de clique de seleção ampliada, selecionar todos os cartões visíveis de uma etapa, Mover para por cartão, navegação por setas e seletor Ir para etapa fora do scroll, seleção em lote acessível sem arrastar. Preserva filtros, ordenação, dados e confirmação de classificação.
- Agendar mensagens de texto a partir de Conversas ou da prévia do Kanban. Tarefas > Mensagens agendadas permite visualizar status e cancelar pendentes. Chrome aberto e exatamente uma sessão WhatsApp Web conectada à mesma conta são necessários. A extensão tenta enviar no horário (alarme a cada minuto, tolerância máxima de 2 minutos); horário perdido ou falha não é reenviado. ACK obrigatório; envio interrompido ou não confirmado fica Não confirmado para conferência manual. Não há D-API, envio de mídia ou disparo em lote.
- Transcrição por .env opcional: chave e configuração lidas pelo pequeno relay Python no computador, sem colocar chave no navegador. A integração manual anterior continua disponível.

### Transcrição por .env (Windows)
1. No diretório original da extensão, execute `powershell -ExecutionPolicy Bypass -File .\run_transcricao.ps1`. Na primeira vez cria .env a partir de .env.example se ausente, sem sobrescrever configuração existente. Requer Python 3.10+.
2. Edite .env: CRM_EXTENSION_ID (em chrome://extensions), TRANSCRIPTION_PROVIDER=openai, TRANSCRIPTION_MODEL=gpt-transcribe, OPENAI_API_KEY. Para motor local/Host, provider=local, URL completa TRANSCRIPTION_ENDPOINT, modelo e TRANSCRIPTION_API_KEY se necessário. Não compartilhe o .env.
3. Execute novamente o script, deixe aberto quando quiser transcrever. No CRM abra Configurações > Configurar transcrição > Usar configuração .env local > Salvar. Conceda a permissão do host local solicitada. A origem autorizada é apenas o ID da extensão e o serviço escuta somente 127.0.0.1:8765; não publique a porta. Sem dependências Python adicionais. Se alterar .env, o relay relê a configuração a cada requisição.
4. O envio agendado WA-JS não depende do relay. Se já possui API Host com credenciais no servidor, continue usando o perfil manual API local/Host sem executar o relay.

### Atualização e validação
Atualize via Git na mesma pasta carregada no Chrome, mantendo ID e perfil. Exporte backup comercial antes, recarregue a extensão e aceite a permissão de alarmes, se solicitada. Não remova a extensão. Rollback de código para v0.5.0 preserva dados comerciais mas não executa os agendamentos da v0.6.0; cancele pendências antes de retornar e confira status incertos. Agendamentos ficam no armazenamento local separado e não entram no backup comercial.
Testes Node e Python: `node --test tests/*.test.cjs`, `python tests/transcription_proxy_test.py`. Teste real de sessão, Chrome e OpenAI ainda necessário; nenhum envio real realizado.

---

## Histórico v0.5.0 — Design System Host e Kanban operacional

## Novidades v0.5.0
- Logo oficial Host Soluções, menu branco recolhível com preferência local, cabeçalho claro, paleta oficial roxo/petróleo, campos e estados padronizados, fontes Inter e Plus Jakarta Sans incluídas localmente com licenças OFL. O ícone da extensão usa um pictograma funcional de Kanban, sem recriar o logotipo.
- Busca do Kanban por nome, empresa, telefone, título de oportunidade ou unidade; filtros Todos, Não lidas, Retornos hoje, Atrasados e A classificar. Contadores dos filtros representam contatos únicos dentro da busca e unidade atual. Filtros não alteram etapas; seleção invisível não é movida. O botão Limpar filtros não altera a unidade global.
- Trecho da última mensagem nos cartões, atalhos Conversa e Retorno. Prévia lateral com resposta manual, habilitada somente após confirmação de conta e contato pelo motor existente; o envio é explicitamente acionado, com ACK e tratamento de envio incerto. Nenhum envio automático.
- Classificação sem descrição obrigatória preservada. A tela inicial continua Conversas; uso do Kanban fica a critério do usuário.
- Não alteramos bridge.js, background.js, cache.js, transcription.js nem WA-JS. Sem migração de dados.

Atualização sobre a v0.4.6: título de oportunidade opcional, classificação individual ou em lote por confirmação curta, sem exigir preenchimento. Cartões sem título exibem apenas o indicador “Sem título”; a identificação comercial pode ser completada depois.

Atualização sobre a v0.4.5: ordenação automática por última atividade da conversa, sem alterar tela inicial ou etapas. Correção preservada sobre a v0.4.4: correção do scroll e prévia da conversa no funil. Ajuste preservado sobre a v0.4.3: transcrição sob demanda e seleção múltipla. Ajuste preservado sobre a v0.4.2: agenda mensal dos retornos comerciais. Ajuste preservado da v0.4.1: nome e empresa locais, editáveis por contato, reutilizados em todas as oportunidades. Correção preservada da v0.4: contatos sem oportunidade voltam a aparecer na coluna Novo contato, sem criar registros comerciais fictícios. Atualização comercial sobre a v0.3. O motor WA-JS 4.8.6, adaptador e comunicação da v0.3 permanecem intactos; o IndexedDB foi ampliado sem excluir o histórico existente. Não altera o CRM interno com D-API.

## Instalação preservando a base atual (histórico v0.5.0)
1. Exporte o backup comercial na sua versão atual e copie a pasta da extensão.
2. Extraia o ZIP. Copie **o conteúdo da pasta Host_CRM_v0.5.0 para a pasta original já carregada no Chrome**, mantendo o ID da extensão. Não desinstale a versão anterior.
3. Em chrome://extensions, recarregue Host CRM. Recarregue WhatsApp Web e volte ao CRM. Use a mesma conta e apenas uma aba WhatsApp Web.
4. Faça a primeira sincronização. A migração local é feita uma vez. Não copie o arquivo ZIP inteiro para o diretório de instalação; copie seu conteúdo extraído.
5. Não volte a editar a mesma base com v0.3 após a migração. Mantenha uma cópia do backup anterior.

## Cadastros
- Funil > Configurar funil (ou Configurações > Configurar funil).
- Unidades iniciais: Windel, Host Apps, Host IA, Host 90 e Prestadores. Elas são sugestões editáveis. Cadastre, renomeie e mude a cor.
- Etapas iniciais são as seis já existentes no CRM; cadastre, renomeie, mude a cor e reorganize com as setas. As etapas são compartilhadas entre as unidades; cada oportunidade tem sua própria etapa.
- Para excluir uma unidade ou etapa que possui oportunidades, reclassifique-as antes. Pelo menos uma etapa deve permanecer.
- Filtro de unidade no topo atua em Conversas, Funil, Tarefas e Contatos. "Sem unidade" mostra oportunidades ainda não classificadas; "Sem oportunidade" mostra os contatos sem negócios cadastrados. Na ficha do contato, todas as suas oportunidades continuam visíveis.

## Identificação de contatos
- Na ficha comercial, informe Nome do contato e Empresa do cliente e clique em Salvar ficha.
- No formulário de oportunidade, informe Nome do contato e Empresa do contato; Salvar contato registra apenas a identidade, inclusive de contatos sem oportunidade. Salvar oportunidade também salva os dados de identificação.
- O nome local tem prioridade sobre o nome do WhatsApp na interface. Nome e empresa podem ser pesquisados em Conversas e Contatos. O número original permanece na ficha e no seletor de contato, quando disponível.
- A empresa é um campo do contato (com sugestões de empresas já cadastradas), distinto da unidade de negócio de cada oportunidade. Não há cadastro separado de empresas nesta versão.
- O identificador técnico WA-JS não muda; nome e empresa são armazenados em metadados locais, preservados em sincronizações e no backup comercial. Nenhum contato é alterado na agenda do WhatsApp.

## Oportunidades
- Abra a conversa e clique em Nova oportunidade na ficha; ou use Nova oportunidade no Funil para selecionar o contato.
- Cada oportunidade tem título, unidade, etapa, observações, próxima ação, data de retorno e conclusão independente. Pode haver várias oportunidades inclusive na mesma unidade.
- Clique no cartão do Kanban para editar, ou arraste para mudar somente sua etapa. Abrir conversa abre a conversa correspondente. A ficha de contato mantém empresa do cliente e anotações gerais separadas dos negócios.
- Excluir uma oportunidade exige confirmação e não apaga contato ou histórico do WhatsApp.
- O funil mostra oportunidades e cartões virtuais de contatos sem negociação na etapa Novo contato (ou na primeira etapa se Novo contato tiver sido excluída). Clique para editar a ficha, ou arraste um cartão novo para classificar em uma confirmação curta; título e unidade são opcionais. Cancelar mantém o contato como novo. Ao salvar a primeira oportunidade, o cartão virtual desaparece e o cartão comercial assume seu lugar. Os cartões de novos contatos aparecem nos filtros Todas as unidades e Sem oportunidade, mas não em filtros de unidades específicas ou Sem unidade. O contador A classificar informa os novos contatos; Oportunidades conta somente registros comerciais reais. As tarefas são por oportunidade.

## Atualização por atividade
- Cada coluna do funil ordena seus cartões pela última atividade de WhatsApp, da mais recente para a mais antiga, usando a data/hora da conversa sincronizada.
- Novas mensagens recebidas ou enviadas atualizam essa ordem na próxima sincronização automática. Todas as oportunidades do mesmo contato acompanham a atividade, cada uma em sua etapa atual.
- Contatos não classificados e oportunidades na etapa de entrada são ordenados em conjunto. Editar uma oportunidade ou mover de etapa não simula uma nova mensagem.
- Os cartões mostram a data/hora da última atividade e a quantidade de mensagens não lidas informada pela sessão WA-JS, quando disponível. Nenhuma mensagem é marcada como lida por essa ordenação.
- Durante um arraste, a reordenação é adiada. Filtro, seleção e posição de scroll são preservados durante atualizações; se não houver alteração visível, o DOM não é reconstruído.
- A tela inicial e a navegação permanecem iguais às da versão anterior.

## Prévia da conversa no Kanban
- Clique no nome/avatar de um contato em qualquer cartão para abrir uma prévia lateral, permanecendo no funil.
- A prévia mostra até seis mensagens recentes com remetente, data/hora e transcrição já salva, quando existente. Ao consultar o WhatsApp, utiliza a operação de leitura existente, sem trocar a conversa ativa do CRM nem enviar mensagens.
- Quando não houver acesso à sessão, usa histórico local ou a última mensagem sincronizada, indicando a origem. Não baixa mídia ou transcreve automaticamente.
- Clique no título da oportunidade (ou em Criar oportunidade) para editar normalmente. Fechar a prévia não modifica filtros, seleção nem etapa.

## Seleção múltipla no funil
- Marcar e desmarcar cartões atualiza somente os checkboxes e o destaque de seleção, sem reconstruir as colunas.
- Atualizações do funil preservam a posição horizontal e a posição vertical de cada coluna quando possível; se uma coluna fica menor, a posição é limitada pelo navegador.
- Marque a caixa de seleção dos cartões desejados e arraste um dos cartões selecionados até a coluna de destino. Também é possível escolher a etapa na barra de seleção e clicar em Mover selecionados.
- Selecionar todos visíveis respeita o filtro de unidade atual. A seleção é descartada ao trocar o filtro.
- Oportunidades existentes mudam somente de etapa, preservando unidade, título, tarefas e contexto.
- Para novos contatos ainda sem oportunidade, a movimentação em lote para outra etapa abre uma confirmação com título e unidade opcionais. Uma oportunidade é criada por contato somente após confirmação; cancelar não altera registros. Contatos movidos para a própria etapa de entrada permanecem sem oportunidade.
- A movimentação combinada é validada antes de gravar, e contatos duplicados são bloqueados.

## Transcrição de áudio (modo manual legado, ainda disponível)
1. Configurações > Configurar transcrição. Escolha API local / Host ou OpenAI.
2. API local: informe a URL completa de um servidor já disponível, por exemplo http://localhost:8000/v1/audio/transcriptions, e o nome de modelo aceito pelo servidor. O contrato é POST multipart com file e model, retornando JSON com text (compatível com API OpenAI). A extensão não instala ou inicia o Whisper local.
3. OpenAI: o endereço é https://api.openai.com/v1/audio/transcriptions, modelo padrão gpt-transcribe; informe sua chave de API. Pode haver cobrança. Referência: https://developers.openai.com/api/docs/guides/speech-to-text
4. Salve e conceda a permissão do Chrome para o host selecionado. Um provedor por vez fica ativo, mas os parâmetros de ambos são conservados. Chaves são mantidas apenas na sessão do navegador; após reiniciar o Chrome ou recarregar a extensão, informe novamente se necessário.
5. Na conversa confirmada, clique em Transcrever ao lado de Ouvir áudio. O áudio de voz normal é enviado apenas ao motor ativo, sem fallback automático. O texto e a origem ficam visíveis no histórico e são salvos no IndexedDB por conta, contato e ID da mensagem. O áudio original não é alterado. A transcrição não aplica correção automática do texto.
6. A integração usa o limite pré-existente de 8 MB para áudio de voz (PTT) e tempo limite de três minutos de requisição ao motor. Mensagens protegidas/temporárias não são transcritas. Não há envio automático em background.
7. Use HTTPS fora da máquina/rede privada; chaves remotas exigem HTTPS. O provedor escolhido poderá processar dados pessoais; use um endpoint autorizado e proteja a credencial. O backup comercial não inclui áudios, transcrições ou chaves.

## Agenda de tarefas
- Tarefas exibe calendário mensal com semana de segunda a domingo, navegação anterior/próximo mês e botão Hoje.
- Cada ação com data de retorno aparece no dia correspondente, com nome do contato e status. Clique no dia para consultar todas suas tarefas; clique no cartão para editar a oportunidade.
- O painel lateral permite concluir ou reabrir um retorno e consultar tarefas atrasadas e sem data. Em Sem data, abra a oportunidade para agendar o retorno.
- O filtro global por unidade continua válido. Não há mudança no modelo de dados: as tarefas continuam sendo próximas ações vinculadas às oportunidades, uma por oportunidade, com data e sem horário.
- Os retornos concluídos permanecem no calendário; os atrasados deixam a lista de atraso quando concluídos.

## Migração
- Os dados da v0.3 continuam em hostCRM.v1; configurações e oportunidades foram adicionadas à mesma estrutura. O histórico consultado continua em IndexedDB.
- Fichas antigas que tinham etapa diferente de "Novo contato", empresa, notas ou retorno são migradas uma única vez para uma oportunidade "Oportunidade anterior" sem unidade, com etapa e retorno preservados; empresa e notas gerais permanecem no contato. Fichas sem dados comerciais não geram oportunidades automaticamente.
- Registros de contato com chave legada (apenas nome) permanecem disponíveis para vínculo manual na ficha do contato estável. O vínculo move também as oportunidades, sem associar nomes automaticamente.
- O backup comercial JSON v2 inclui contatos, unidades, etapas e oportunidades, mas não copia o banco IndexedDB de mensagens e não implementa importação automática.

## Testes
- Testes de contrato com WA-JS simulado e modelo comercial (migração, múltiplas oportunidades, filtros, edição, ordenação, exclusão protegida, envio, histórico, eventos, áudio).
- Dois smokes DOM da versão anterior com jsdom/fake-indexeddb (incluindo nome/empresa, cadastro independente, persistência após sincronização, busca, entrada posterior de novo contato, filtro, cancelamento e arrastar/criar): migração, vínculo de ficha antiga, configurações, múltiplas oportunidades, filtro, reclassificação, tarefa, envio simulado, áudio e histórico.
- Teste adicional de renderização e navegação da agenda com DOM simulado (37 testes Node no total, agora também com movimentação em lote, renderização de seleção transcrição com HTTP simulado, preservação de scroll horizontal/vertical prévia sem trocar de conversa e ordenação por atividade). Os smokes DOM completos não foram executados; o teste Chromium não conseguiu iniciar porque o binário está ausente no ambiente; o script tests/ui_agenda.py está incluído para homologação local com Playwright e Chromium.
- Sintaxe dos scripts JavaScript e integridade do ZIP conferidas.
- Teste ainda necessário no Chrome com sessão real autorizada; nenhum envio real realizado neste ambiente.
- Para rodar testes Node: node --test tests/*.test.cjs. O smoke DOM (tests/ui_commercial.cjs e tests/ui_pending.cjs) requerem jsdom e fake-indexeddb no ambiente de desenvolvimento; não são necessários na instalação.

## Limitações e segurança
Integração independente e não oficial, sujeita a mudanças do WhatsApp Web. Somente conversas individuais existentes. Use a mesma conta da base; a extensão bloqueia divergência de conta. O histórico salva conversas consultadas, não faz cópia integral automática. A transcrição depende do provedor configurado; não foi homologada com áudio ou credenciais reais. Correção automática de português permanece fora do escopo. Dados locais do perfil Chrome: proteja o dispositivo e faça backups. Não desinstale a extensão ou limpe o perfil sem avaliar a perda de dados. WA-JS distribuído com licença Apache-2.0 e avisos de terceiros em vendor/.
