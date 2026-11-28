[README.md](https://github.com/user-attachments/files/35551077/README.md)
# Gestor de Ementas (HTML puro)

Aplicação para gerir ementas e um calendário no estilo Google Calendar. Não tem servidor nem dependências para funcionar no PC: basta abrir os ficheiros HTML.

## Arranque rápido (Windows)

- Duplo clique em `index.html` → menu inicial.
- Ou duplo clique em `Lancador.exe` → abre `index.html` no browser predefinido.
- `Lancador.exe ementas` abre diretamente `ementas.html`; `Lancador.exe calendario` abre `calendario.html`.
- Atalhos diretos: `ementas.html` e `calendario.html`.

Também se pode servir por HTTP (útil para testar como PWA):

```powershell
npx --yes serve .
```

## Ficheiros

| Ficheiro | Função |
| --- | --- |
| `index.html` | Entrada da aplicação |
| `ementas.html` | Receitas + plano semanal |
| `calendario.html` | Calendário mês / semana / agenda |
| `css/estilo.css` | Estilo comum (claro/escuro, responsivo) |
| `js/armazenamento.js` | Dados partilhados em `localStorage` |
| `js/comum.js` | Utilitários, tema, pesquisa, importar/exportar |
| `js/ementas.js` | Lógica das ementas |
| `js/calendario.js` | Lógica do calendário |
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

Os dados ficam no browser (`localStorage`, chave `gestao-ementas-v1`). Não saem do dispositivo. Limpar os dados do site apaga tudo — usa `Exportar` para guardar cópia.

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
