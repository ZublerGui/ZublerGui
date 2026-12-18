# Horas no GitHub (extensão do Chrome)

Conta o tempo com o GitHub aberto: **site, app do Chrome e GitHub Desktop**. Guarda o total por dia (fuso de Cuiabá) no próprio navegador e envia para `data/hours.json` deste repositório, sem apagar dias já salvos. O GitHub Actions redesenha o quadro do README a partir desse arquivo.

## O que conta

- **Site:** basta existir pelo menos uma aba do `github.com` aberta em qualquer janela do Chrome, inclusive a janela do app "GitHub" instalado pelo Chrome (PWA). Vale com a aba em segundo plano, a janela sem foco e sem mexer no mouse ou no teclado.
- **GitHub Desktop:** o tempo em que o `GitHubDesktop.exe` está aberto, mesmo com o Chrome fechado (precisa do passo [Contar o GitHub Desktop](#contar-o-github-desktop)).
- **Conta uma vez só:** várias abas, ou site e Desktop ao mesmo tempo, somam o tempo do relógio, não por aba. O tempo do dia é a união dos trechos.
- **Pausa só** com o computador bloqueado ou dormindo, ou com tudo fechado. O tempo em que o PC dormiu não conta.
- **Meia-noite:** um trecho que passa da meia-noite de Cuiabá é dividido entre os dois dias.

Como o service worker do Chrome pode ser suspenso a qualquer momento, a extensão não depende de nada em memória: um alarme a cada minuto fecha o trecho em andamento e grava os trechos do dia (com horário de início e fim) em `chrome.storage.local`. Se passaram mais de 3 minutos desde o último registro, o computador dormiu e esse buraco não conta.

## Instalar (Carregar sem compactação)

1. Baixe este repositório (ou `git clone`) e guarde a pasta `extension/` num lugar fixo.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `extension/`.
5. Fixe o ícone "Horas no GitHub" na barra: o número no ícone é o tempo de hoje.

## Atualizar a extensão (sem colar o token de novo)

1. Atualize a pasta que você carregou no Chrome (`git pull` no repositório, ou substitua os arquivos da mesma pasta `extension/`).
2. Abra `chrome://extensions` e clique no botão de **recarregar** (seta circular) no cartão "Horas no GitHub".

O token, as horas já contadas e o repositório configurado continuam salvos: recarregar não apaga o `chrome.storage.local`. Só remover a extensão (ou carregar de outra pasta, o que muda o ID) apaga.

## Contar o GitHub Desktop

O Chrome não enxerga outros programas, então há duas pecinhas no Windows, instaladas por um script **sem administrador** (tudo no seu usuário):

- **Gravador** (`desktop/gravador.ps1`): abre escondido junto com o Windows e, a cada 30 s, anota se o GitHub Desktop está aberto com a tela desbloqueada. Grava só trechos de horário em `%LOCALAPPDATA%\HorasGithub\`. Assim o Desktop conta mesmo com o Chrome fechado.
- **Host de Native Messaging** (`desktop/host.ps1`): a extensão pergunta a ele a cada minuto se o Desktop está aberto e quais trechos o gravador anotou. Quem soma e envia para o `data/hours.json` continua sendo só a extensão (um único escritor, sem conflito).

Passo a passo:

1. Abra as **Opções** da extensão. Na seção **GitHub Desktop** aparece o comando pronto, com o ID da sua extensão.
2. Abra o PowerShell **na pasta do repositório** (a que contém `extension/` e `desktop/`) e cole o comando. Ele tem esta forma:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\desktop\instalar.ps1 -IdExtensao <ID da extensão>
   ```
3. Volte às Opções e recarregue a página: deve aparecer **Conectado**.

O script copia os arquivos para `%LOCALAPPDATA%\HorasGithub\programa`, registra o host em `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.zublergui.horas_github` (liberado só para o ID da sua extensão) e põe o gravador em `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, já iniciando ele. O tempo do Desktop com o Chrome fechado entra na conta quando o Chrome abrir de novo.

Para desfazer: `powershell -ExecutionPolicy Bypass -File .\desktop\desinstalar.ps1` (acrescente `-ApagarDados` para apagar também os trechos gravados).

## Criar o token fine-grained

1. Abra https://github.com/settings/personal-access-tokens/new.
2. **Token name:** `horas-no-github`. **Expiration:** o prazo que preferir (ao vencer, gere outro e cole de novo).
3. **Repository access:** *Only select repositories* → `ZublerGui/ZublerGui`.
4. **Permissions → Repository permissions → Contents:** *Read and write*. Não marque mais nada.
5. Clique em **Generate token** e copie o valor (`github_pat_...`).
6. Clique com o botão direito no ícone da extensão → **Opções**, cole o token, confira repositório `ZublerGui/ZublerGui` e branch `main`, clique em **Salvar** e depois em **Sincronizar agora**.

O token fica só em `chrome.storage.local` deste navegador. Ele nunca é gravado no repositório.

## Quando sincroniza

- A cada hora, na virada do dia (00:02 em Cuiabá) e quando o Chrome abre.
- Em cada dia, vale o maior valor entre o arquivo e o navegador, então sincronizar de novo não duplica horas.
