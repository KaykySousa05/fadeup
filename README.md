# FadeUp 2.0

## Atualizar a instalação existente

1. Faça uma cópia do banco e guarde a versão atual do repositório. Prefira validar primeiro em uma cópia de teste. O pacote parte do código original FadeUp-Codigo.zip. Compare alterações próprias antes de substituir arquivos.
2. No Supabase, abra uma nova consulta no SQL Editor do projeto correto. Execute apenas supabase/002.sql inteiro, uma vez. O arquivo FadeUp-2.0-Banco.txt é uma cópia idêntica. Nunca execute os dois. O 001.sql é exclusivo de uma instalação vazia. A atualização usa uma transação. Se ocorrer erro, não publique o novo código. Guarde a mensagem para diagnóstico.
3. Confira que a versão anterior ainda abre e mostra os dados. Para verificar o resultado da migração em uma consulta separada, use o comando abaixo.

```sql
select id, name, active, settings->'services' as servicos
from public.shops where id='fadeup-teste';
```

4. Extraia o ZIP. No GitHub, abra o repositório fadeup na raiz, onde aparece package.json. Crie uma branch para teste e use Add file → Upload files. Arraste as pastas src, supabase, tests e o README.md da versão extraída. Confira se aparecem src/main.tsx, src/master.tsx e src/business.tsx. As demais dependências e arquivos de configuração são os mesmos da versão 1.0. Não envie a pasta externa, o ZIP ou credenciais. Salve em Commit changes.
5. Confira a prévia do Cloudflare Pages antes de integrar a branch à main. A prévia pode usar o mesmo banco da produção. Use dados fictícios. Mantenha Node 24, npm run build e dist. Preserve VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY nos ambientes adequados. Use apenas a chave publicável.
6. Após os testes, abra um pull request e integre à main. Confira o deploy e atualize o navegador. Para recuar, restaure o código 1.0 anterior no GitHub. O banco mantém as funções antigas. Antes de voltar, restaure preços, catálogo e expediente padrão se os tiver personalizado, pois a tela 1.0 usa valores fixos. Não exclua tabelas.

## Testar os painéis

- Master → Nova barbearia. Primeiro crie e confirme o usuário proprietário em Authentication → Users no Supabase. Digite o e-mail confirmado no formulário. Crie um identificador único com letras minúsculas sem acentos, números e hífens. As unidades começam pausadas, com 14 dias de teste sugeridos. Edite o plano clicando na linha de vencimento. O atraso não suspende automaticamente. Em plano Mensal com valor positivo e data definida, registre apenas pagamentos recebidos e informe a próxima data. Sem cobrança automática ou conciliação. A previsão inclui as mensalidades ativas. Registros de recebimento não têm estorno na interface.
- Business → Configurar. Use os links HTTPS diretos de imagens públicas autorizadas. Personalize nome, endereço, logo, equipe, fotos, comissões e catálogo. Use horários de Brasília, em blocos de 30 min, com uma faixa comum aos dias abertos e à equipe. A janela de reserva inclui hoje e mais 13 dias. Evite renomear profissionais com histórico. Cada nome identifica um profissional. Alterações incompatíveis com reservas futuras confirmadas são recusadas. As comissões são calculadas ao reservar, exibidas no total ao concluir e não são retroativas.
- Booking → Abra o link da unidade em uma janela anônima. Verifique serviço, dia e horário. Teste também um serviço de 60 minutos. Confira o bloqueio de dois intervalos, o cancelamento e a liberação.
- Business → Agenda. Filtre por data e profissional. Confirmação e lembrete abrem o WhatsApp com texto pronto. Confira destinatário, permissão e conteúdo antes do envio manual. Clientes agrupa o histórico pelo telefone informado no período. Telefones compartilhados podem agrupar pessoas diferentes. Relatórios mostram serviços concluídos, sem comprovar pagamento.
- Em produção, use contas separadas para Master e proprietário. Antes de expandir o uso real, configure proteção contra abuso, recuperação de conta, verificação de telefone, política de privacidade e retenção. Ainda não há disparo automático de WhatsApp ou gateway de pagamentos.

## Ambiente local

Node 24. Execute npm ci, npm test e npm run dev. Sem variáveis de ambiente, o desenvolvimento usa demonstração local com acesso aos dois perfis. Para reproduzir o HTML isolado use npx vite build --mode demo. Não publique essa demonstração como site real. Para produção use npm run build. O teste de integração roda PostgreSQL embarcado com papéis simulados. Ele não acessa os clientes nem o projeto real.

Para um projeto totalmente vazio, execute 001.sql e depois 002.sql. Crie o administrador no Supabase Auth, confirme o e-mail e vincule o UUID correto em public.masters pelo SQL Editor com privilégios administrativos. Nunca use chaves secretas no navegador.
