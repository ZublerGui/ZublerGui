<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/cabecalho-escuro.svg">
  <img src="assets/cabecalho-claro.svg" width="100%" alt="Guilherme Zubler · Desenvolvedor Júnior Full Stack · Sinop, Mato Grosso">
</picture>

### Minhas horas no GitHub

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/quadro-horas-escuro.svg">
  <img src="assets/quadro-horas-claro.svg" width="100%" alt="Quadro do último ano com as horas de uso do GitHub por dia. Cores: azul até 2 h, verde de 2 a 4 h, amarelo de 4 a 6 h, vermelho de 6 a 8 h e roxo acima de 8 h.">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/grafico-faixas-escuro.svg">
  <img src="assets/grafico-faixas-claro.svg" width="100%" alt="Gráfico de barras com quantos dias do último ano caíram em cada faixa de horas e a média de horas por dia ativo.">
</picture>

<sub>As horas são medidas por uma <a href="extension/">extensão do Chrome</a> que eu fiz: ela conta o tempo com o GitHub aberto (site, app do Chrome e GitHub Desktop) e só pausa com o computador bloqueado ou dormindo. Um robô do GitHub Actions redesenha o quadro todo dia.</sub>

## Sobre mim

Sou desenvolvedor júnior focado em **Full Stack**, de Sinop, Mato Grosso. Transformo estudos em projetos reais e quero levar tecnologia de qualidade às empresas brasileiras.

## Projetos

<table>
  <tr>
    <td width="50%" valign="top">
      <h3><a href="https://github.com/ZublerGui/TechStore">TechStore</a></h3>
      <p>Comparador de preços de peças de PC (KaBuM, Terabyte e Pichau). Cada preço mostra a loja, o link e a data da consulta; sem preço verificado, aparece “preço não encontrado”.</p>
      <p>Astro 7 estático com ilhas em TypeScript puro, scroll story com GSAP e Three.js carregado depois do LCP, design system próprio em CSS e Lighthouse mobile 99–100.</p>
      <p><a href="https://zublergui.github.io/TechStore/">Ver no ar</a> · <a href="https://github.com/ZublerGui/TechStore">Código</a></p>
    </td>
    <td width="50%" valign="top">
      <h3><a href="https://github.com/ZublerGui/ULTRON">ULTRON</a></h3>
      <p>Barra de vidro fixa no topo da tela do Windows com o que eu olho o dia todo: hora, clima da cidade, uso de hardware do computador e um painel com o desempenho das entregas no GitHub.</p>
      <p>Feito em JavaScript com Electron, HTML e CSS puros. Inicia com o Windows, fica na bandeja e abre o campo de comando com <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>J</kbd>.</p>
      <p><a href="https://github.com/ZublerGui/ULTRON">Código</a></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>ICMS-ST MT</h3>
      <p>Programa para Windows que calcula e confere o ICMS-ST de Mato Grosso a partir da planilha do setor fiscal e dos XMLs das NF-e. Liga cada item da nota a uma linha da planilha, compara campo a campo e preenche o cálculo dentro da própria planilha. Segue só a legislação de MT (RICMS/MT Anexo X e Portaria SEFAZ 195/2019): toda MVA, PMPF e alíquota vem de uma tabela de regras com o ato normativo e a vigência. Se faltar um dado, o item fica pendente em vez de receber um valor chutado.</p>
      <p>Feito em C# com .NET 8 e interface em WebView2 sem acesso à rede. O banco é SQLite criptografado (SQLCipher, chave protegida pela DPAPI), com registro de ações encadeado por hash. Tem testes E2E com Playwright e instalador próprio que não pede administrador.</p>
      <p>Repositório privado</p>
    </td>
  </tr>
</table>

## Com o que eu trabalho

- **Front-end:** HTML, CSS, JavaScript, TypeScript, Astro, GSAP, Three.js
- **Back-end e ferramentas:** Node.js, C#, .NET 8, SQLite, Electron, Git, GitHub Actions
- **Qualidade:** Playwright (testes e2e), Lighthouse, acessibilidade

<details>
<summary><strong>Como o quadro de horas funciona</strong></summary>

<br>

O GitHub não registra tempo de uso, então eu medi do meu jeito:

1. A extensão em [`extension/`](extension/) conta o tempo com o GitHub aberto (site, app do Chrome e GitHub Desktop): basta uma aba do `github.com` aberta, mesmo em segundo plano, ou o GitHub Desktop aberto. Várias abas, ou site e Desktop juntos, contam uma vez só, e o tempo com o computador bloqueado ou dormindo não conta.
2. A cada hora (e na virada do dia) ela soma o total do dia em [`data/hours.json`](data/hours.json), no fuso de Cuiabá, sem apagar dias já salvos.
3. O [GitHub Actions](.github/workflows/atualizar-quadro.yml) roda [`scripts/gerar-quadro.mjs`](scripts/gerar-quadro.mjs) e redesenha os SVGs em [`assets/`](assets/).

Cada cor é uma faixa fixa: **azul** até 2 h, **verde** de 2 a 4 h, **amarelo** de 4 a 6 h, **vermelho** de 6 a 8 h e **roxo** acima de 8 h. Quadrado cinza é dia sem uso.

</details>
