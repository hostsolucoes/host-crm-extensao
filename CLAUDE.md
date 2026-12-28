# Host CRM Extensão — orientações de projeto

Fonte oficial interna: CORE Host (AGENTS.md, GATE.md, DS.md e PADRAO_DE_PROJETO).
Documentação e decisões: pasta interna HOST CRM EXTENSÃO no Google Drive. Git é fonte de verdade do código; Drive é fonte de verdade do projeto.
Consultar as normas oficiais vigentes antes de alterar; este arquivo é uma orientação local, não substitui o CORE.
Preservar o motor WA-JS 4.8.6 e o adaptador atual. Não misturar com o CRM interno D-API. Não alterar a tela inicial nem dados comerciais sem escopo aprovado. Atualizar somente arquivos necessários, preservar compatibilidade, ID da extensão e migrações. Não incluir dados reais de clientes, histórico, tokens, credenciais ou backups no Git. Rodar node --test tests/*.test.cjs; distinguir testes simulados e homologação em Chrome real. Atualizar status e decisões no Drive após cada entrega.
