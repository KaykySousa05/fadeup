# FadeUp • primeira versão para testes

React, TypeScript, Vite, Tailwind e Supabase. Use Node 24 e npm. Na raiz extraída, execute `npm ci`, depois `npm test` e `npm run dev`. Abra o endereço indicado pelo Vite. Sem variáveis no desenvolvimento, a demonstração usa localStorage com acesso livre aos painéis. Use apenas dados fictícios. Para recriar o HTML independente, rode `npx vite build --mode demo`. Não publique esse arquivo.

## Projeto de teste no Supabase

1. Em um projeto vazio, execute supabase/001.sql uma vez no SQL Editor. O teste com PostgreSQL embarcado simula auth.uid e os papéis do Supabase. Ainda é necessário validar Auth e API reais.
2. Crie um usuário de proprietário e um de administrador no Auth com e-mail e senha. Substitua os dois identificadores abaixo pelos UUIDs desses usuários e execute o SQL no painel.

```sql
insert into public.shops(id,name,owner_id,staff)
values ('central','Barbearia Central','UUID_DO_PROPRIETARIO',array['Lucas','André']);
insert into public.masters(uid) values ('UUID_DO_ADMINISTRADOR');
```

3. Copie .env.example para .env.local. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Use somente a chave publicável. Nunca inclua service_role, segredos ou senhas. Reinicie o Vite.
4. Abra /#booking/central e agende. No /#business entre como proprietário, escolha a data e atualize a agenda. Teste em outra janela com outro proprietário. Em /#master entre como administrador e pause a unidade. Verifique se novas reservas são bloqueadas. Reservas existentes permanecem.
5. Para testar a compilação, execute `npm run build` e `npm run preview`. A versão de produção exige as variáveis. No GitHub, mantenha package.json na raiz do projeto e exclua arquivos .env locais. No Cloudflare Pages vincule a branch de teste, configure Node 24 e as duas variáveis públicas, comando `npm run build` e saída `dist`. Use ambiente de teste antes de liberar acesso.

## Escopo

Horários diários das 9h às 18h em Fortaleza, próximos 14 dias contando hoje, intervalos de 30 minutos. Serviços e preços ilustrativos estão em src/data.ts e na função reserve do SQL. Altere juntos. Cadastre nomes distintos de profissionais por unidade. O painel Master pausa e reativa unidades. O cadastro inicial é via SQL. O painel Business tem atualização manual. O exemplo da página inicial é ilustrativo.

Antes de usar com clientes reais, configurar horários e serviços reais, política de privacidade, retenção e exclusão, recuperação de conta, controle de abuso e confirmação de telefone. A reserva pública hoje aceita telefone sem verificação. Para limitar requisições via Worker, retire a permissão de execução direta da função reserve pelos clientes e valide o fluxo pelo servidor. WhatsApp e Workers ainda não estão integrados.
