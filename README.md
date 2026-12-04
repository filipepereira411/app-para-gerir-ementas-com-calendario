# Gestor de Ementas (HTML puro)

Aplicação para gerir ementas e um calendário no estilo Google Calendar. Funciona sem servidor (abrindo os HTML) e inclui um `server.js` opcional que serve a app por HTTP e sincroniza os dados com Supabase.

## Arranque rápido (Windows)

- Duplo clique em `index.html` → menu inicial.
- Ou duplo clique em `Lancador.exe` → abre `index.html` no browser predefinido.
- `Lancador.exe ementas` abre diretamente `ementas.html`; `Lancador.exe calendario` abre `calendario.html`.
- Atalhos diretos: `ementas.html` e `calendario.html`.

Também se pode servir com o servidor incluído (útil para sincronizar e testar como PWA):

```powershell
npm start
# abre http://localhost:3000
```

A porta padrão é 3000. Para usar outra: `$env:PORT=8080; npm start` (ou `node server.js --port=8080`).

## Ficheiros

| Ficheiro | Função |
| --- | --- |
| `index.html` | Entrada da aplicação |
| `ementas.html` | Receitas + plano semanal |
| `calendario.html` | Calendário mês / semana / agenda |
| `server.js` | Servidor HTTP estático + API `/api/estado` com Supabase |
| `css/estilo.css` | Estilo comum (claro/escuro, responsivo) |
| `js/armazenamento.js` | Dados partilhados em `localStorage` |
| `js/comum.js` | Utilitários, tema, pesquisa, importar/exportar |
| `js/ementas.js` | Lógica das ementas |
| `js/calendario.js` | Lógica do calendário |
| `js/sincronizacao.js` | Painel “Sincronização”, login e Enviar/Receber |
| `sql/supabase.sql` | Tabela `estados` e políticas RLS para o Supabase |
| `.env.example` | Modelo das variáveis Supabase (sem segredos) |
| `Lancador.exe` | Launcher Windows (código em `launcher/Lancador.cs`) |
| `android/` | Projeto Android gerado pelo Capacitor |

## Funcionalidades

**Ementas**

- Criar, editar e apagar receitas (nome, tipo, tempo, ingredientes, preparação).
- Filtrar por tipo e pesquisar.
- Plano semanal: escolher almoço e jantar para cada dia.
- Botão “Sincronizar com calendário” cria/atualiza eventos na semana escolhida.
- Botão “Adicionar ao calendário” em cada receita.

**Calendário**

- Vistas Mês, Semana e Agenda.
- Criar/editar/apagar eventos com data, hora, categoria, ementa associada e notas.
- Mini-calendário lateral com pontos de cor nos dias com eventos.
- Painel do dia selecionado: navegar dia a dia, ver os eventos, adicionar evento rápido por título e apagar com 1 clique.
- Navegação por mês/semana, botão “Hoje”.
- Filtros por categoria e pesquisa por título/notas (o painel e o mini-calendário acompanham os filtros).
- Tema claro/escuro.
- Exportar/importar tudo em JSON (`Exportar` / `Importar` na barra lateral).

Os dados ficam no browser (`localStorage`, chave `gestao-ementas-v1`) e só saem do dispositivo quando usas “Enviar” na sincronização. Limpar os dados do site apaga tudo — usa `Exportar` para guardar cópia.

## Servidor e sincronização com Supabase

O `server.js` faz duas coisas: serve os ficheiros HTML/CSS/JS/PWA e expõe a API de sincronização. Não serve `.env`, `node_modules`, `android/` nem outros ficheiros internos.

**Configuração inicial (uma vez)**

1. No Supabase → SQL Editor, executar o conteúdo de `sql/supabase.sql`. Recria a tabela `estados` com RLS (ler/inserir/atualizar/apagar) e insere uma linha de exemplo para o primeiro utilizador existente. Atenção: apaga dados anteriores da tabela.
2. Criar o utilizador em Supabase → Authentication → Users (email + palavra-passe).
3. Confirmar que o `.env` da pasta contém `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` e `SUPABASE_JWKS_URL`. O ficheiro está no `.gitignore`; **nunca o partilhes**.
4. Arrancar com `npm start` e abrir `http://localhost:3000`. Para aceder por outro dispositivo da rede, usa o endereço `http://<ip-do-pc>:3000` mostrado no terminal.

**Ligações do Supabase**

- Organização: `https://supabase.com/dashboard/org/raorwdnbveczbskushqa`
- Projeto atual: `https://supabase.com/dashboard/project/<ref>` — `<ref>` é o que vem depois de `https://` em `SUPABASE_URL` (neste momento `demczejrndsbjkhlywcp`).
- SQL Editor: `https://supabase.com/dashboard/project/<ref>/sql/new`
- Utilizadores: `https://supabase.com/dashboard/project/<ref>/auth/users`

O slug da organização serve apenas para navegar no dashboard. A API e o `.env` usam o **ref do projeto**, nunca o slug da org.

**Como sincronizar**

Na barra lateral aparece a secção “Sincronização” quando a app corre por HTTP. Introduz o email/palavra-passe do Supabase e carrega em “Entrar”. Depois:

- **Enviar** → envia o estado atual (ementas, eventos, plano, preferências) para a nuvem.
- **Receber** → descarrega o estado da nuvem e recarrega a página.
- **Sair** → termina a sessão.

O servidor verifica o JWT do Supabase (`@supabase/server`, `auth: 'user'`) em cada pedido e usa um cliente com RLS, por isso um utilizador nunca acede aos dados de outro. A chave secreta fica só no servidor; o browser recebe apenas a chave publishable através de `/api/config`. A sessão (tokens) fica em `localStorage` (`gestao-ementas-sessao-v1`) — em produção usa HTTPS.

**API**

| Rota | Autenticação | Descrição |
| --- | --- | --- |
| `GET /api/saude` | nenhuma | Estado do servidor |
| `GET /api/config` | nenhuma | URL do Supabase + chave publishable |
| `GET /api/estado` | `Authorization: Bearer <JWT>` | Lê `{ dados, atualizadoEm }` do utilizador |
| `PUT /api/estado` | `Authorization: Bearer <JWT>` | Grava `{ dados: { ementas, eventos, plano, preferencias, ... } }` |

Em `file://` e dentro do APK a secção de sincronização não aparece (não há API disponível): a app continua a funcionar apenas com `localStorage` e com Exportar/Importar.

## Recompilar o Lancador.exe

Está compilado e pronto. Para gerar de novo:

```powershell
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$p = 'C:\Users\JCPereira\Desktop\Filipe Pereira\app-para-gerir-ementas-com-calendario'
& $csc /nologo /target:winexe /out:"$p\Lancador.exe" /r:System.dll "$p\launcher\Lancador.cs"
```

## Gerar o APK

O projeto Android (`android/`) já está criado pelo Capacitor. **Neste PC não há JDK nem Android SDK**, por isso o APK ainda não foi compilado. Para o gerar:

1. Instalar **JDK 17+** (Capacitor 8 requer JDK 21) e **Android Studio** com o Android SDK Platform 36 e Build Tools.
2. Abrir uma PowerShell nesta pasta:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' install
& 'C:\Program Files\nodejs\npm.cmd' run apk:sync
& 'C:\Program Files\nodejs\npm.cmd' run apk:build
```

3. O APK fica em `android\app\build\outputs\apk\debug\app-debug.apk`.

**Instalação automática por USB (com JDK, SDK e telemóvel em modo Depuração USB):**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\ferramentas\instalar-apk.ps1"
```

O script instala os pacotes do SDK que faltam, compila o APK e corre `adb install -r`. Sem ADB autorizado, copia o APK para a pasta `Download` do telemóvel por MTP.

Alternativa: abrir a pasta `android/` no Android Studio e usar **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

Sempre que alterares HTML/CSS/JS, corre `npm run apk:sync` antes de gerar o APK — isso atualiza `www/` e os assets dentro do projeto Android.

## Instalar no telemóvel sem APK

Publicando a pasta por HTTPS, o `manifest.webmanifest` permite “Adicionar ao ecrã inicial” no Chrome (PWA). Em `file://` isso não funciona; usa o APK.
