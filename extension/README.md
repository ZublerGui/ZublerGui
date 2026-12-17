# Horas no GitHub (extensão do Chrome)

Conta o tempo em que uma aba do `github.com` está **ativa**, a janela do Chrome está **em foco** e você **não está ocioso** (60 s sem mexer no mouse ou no teclado). Guarda o total por dia (fuso de Cuiabá) no próprio navegador e envia para `data/hours.json` deste repositório, sem apagar dias já salvos. O GitHub Actions redesenha o quadro do README a partir desse arquivo.

## Instalar (Carregar sem compactação)

1. Baixe este repositório (ou `git clone`) e guarde a pasta `extension/` num lugar fixo.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `extension/`.
5. Fixe o ícone "Horas no GitHub" na barra: o número no ícone é o tempo de hoje.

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
