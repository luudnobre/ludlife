# Lud Life 27’s

Planejador pessoal em português. O guia interativo que acompanha o ZIP contém o SQL, os comandos e a sequência de publicação. Abra **esta pasta**, que contém `package.json`, no VS Code.

## Rodar no seu computador

Use o Node.js 24 com npm e Git. O mínimo aceito pelo projeto é Node 22.12.

```sh
npm ci
npm run dev
```

Abra [localhost:5173](http://localhost:5173). Sem as variáveis você verá um exemplo editável em IndexedDB. Em **Ajustes → Começar do zero**, a confirmação remove a demonstração inteira, incluindo suas alterações. Faça isso **antes** de registrar dados pessoais. Para criar uma rotina sem pontos fictícios, use **Ver 6 sugestões de rotina** na lista vazia ou **Nova meta**.

## Conectar e publicar

1. No [Supabase](https://supabase.com/dashboard), crie um projeto exclusivo, com a Data API ativa e o schema public exposto. Execute **todo** o arquivo [supabase/01_instalar.sql](supabase/01_instalar.sql) no SQL Editor do mesmo projeto. Ele instala a tabela, a verificação de revisão, as políticas privadas e o bucket de imagens. Use a configuração padrão de RLS do Storage. Mantenha o bucket privado.
2. Em Authentication → Users → Add user → Create new user, crie sua conta com e-mail confirmado. Use uma senha única. Desative novos cadastros públicos nas configurações de autenticação se for de uso pessoal. O site oferece login e recuperação de senha. Só o painel cria a conta.
3. Na raiz, copie `.env.example` para `.env.local`. Preencha os dois valores de um único projeto. Use a Project URL e a chave publicável que começa com `sb_publishable_`. Nunca exponha a senha do banco, uma chave secreta ou a service_role. Encerre o servidor com Ctrl+C e rode `npm run dev` novamente. O primeiro login cria um diário vazio.
4. Se quiser levar dados locais, exporte em Ajustes **antes** de configurar as variáveis. Entre na conta, exporte o que já houver e importe o arquivo desejado. Importar substitui o diário inteiro. A cópia inclui fotos e não é criptografada. Guarde-a fora do repositório.
5. Rode `npm test` e `npm run build`. No GitHub crie um repositório privado vazio, sem README inicial. Execute os comandos abaixo trocando SEU_USUARIO pelo nome da sua conta. Confira se o status não inclui arquivos pessoais, .env.local ou backups antes do commit.

```sh
git init -b main
git add .
git status
git commit -m "Inicia Lud Life 27"
git remote add origin https://github.com/SEU_USUARIO/lud-life-27.git
git push -u origin main
```

6. Importe esse repositório em [Vercel](https://vercel.com/new). Selecione Vite, diretório `./`, Node 24.x, comando `npm run build` e saída `dist`. Em Environment Variables, adicione separadamente `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` para Production e publique. Garanta as duas em cada ambiente que quiser usar. Para previews, prefira um projeto Supabase separado. A compilação na Vercel exige as duas variáveis. Depois de alterá-las, refaça o deploy.
7. Use o domínio estável de produção em Authentication → URL Configuration → Site URL do Supabase. Em Redirect URLs inclua a mesma URL com barra no fim e `http://localhost:5173/` se for testar a recuperação local. Acesse a produção e confira login, foto e marcação pelo celular. Aguarde salvar e recarregue a página no segundo dispositivo. Mudanças simultâneas podem exigir que você refaça a última edição.

## Uso e manutenção

- Configure até 60 ações por meta, de 1 a 100 XP cada. Só há um registro por ação e dia, com horário de Recife. O calendário mostra XP por intensidade. O gráfico soma XP e conta ações, com filtro por área. As setas do teclado percorrem o calendário e Enter abre o resumo. O início mostra o ano atual e Meu ano abre em 2027 ou no ano corrente se já for posterior.
- Editar o valor em XP ou trocar a área recalcula o histórico. Arquivar mantém pontos. Excluir apaga os registros vinculados. A sequência mede dias seguidos com pelo menos uma ação. Os pontos não expiram.
- Cada 250 XP aumenta o nível da Lud Now. Os nove visuais 2D e os quatro cenários representam o jogo. O modo automático escolhe o visual com base na área dominante e nas faixas de XP. Em empate vale a primeira área da lista. As imagens não simulam mudanças físicas reais.
- O Vision Board aceita imagens JPG, PNG e WebP de até 20 MB cada. O app grava versões JPEG com lado maior de até 1.560 px e até 3 MiB. Guarde os originais. O painel mostra os primeiros três sonhos e os desejos fixados ainda em andamento.
- O diário pessoal usa um documento JSONB por conta (limite de 5.000.000 bytes de texto no banco), revisões e regras RLS. Só a própria conta acessa o documento pela aplicação. O administrador do projeto tem acesso técnico. As fotos ficam separadas por usuário no Storage. A versão com conta precisa de internet. Sincronize a outra tela recarregando. Uma interrupção entre o envio e a gravação pode deixar uma foto sem vínculo no Storage.
- `src/model.ts` contém os tipos, as regras e a pontuação. `storage.ts` cuida do diário e das fotos. `dashboard.tsx` traz os gráficos e a personagem. `goals.tsx`, `memories.tsx` e `settings.tsx` organizam as páginas. Cores e medidas estão em `src/style.css`. Fontes locais DM Sans e Newsreader sob SIL OFL, licenças em `public`.
- `npm test` usa o executor do Node e PostgreSQL local em PGlite com simulação dos schemas de autenticação e Storage. Não usa a sua conta. Para checar a instalação real, crie uma segunda conta de teste via painel e verifique que o diário está vazio. Confira que o bucket continua privado.
- Nos próximos envios, teste e use `git add .`, `git status`, `git commit -m "Descreva a mudança"` e `git push`. A integração de Git publica a branch de produção na Vercel. Alterações SQL precisam ser executadas no banco correto separadamente.
