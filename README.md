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

### [TechStore](https://zublergui.github.io/TechStore/)

<a href="https://zublergui.github.io/TechStore/"><img src="assets/projetos/techstore.webp" width="100%" alt="Página inicial da TechStore: título “Preço pelo desempenho, peça por peça”, campo de busca, botões das 8 categorias de peças e uma placa de vídeo em 3D"></a>

**Loja de peças de PC em que o preço de cada peça sai do índice de desempenho dela:** a mais fraca nunca custa mais que a mais forte. Tem placa de vídeo em 3D, montador de PC com checagem de compatibilidade e conversa com vendedores com alertas de golpe. Ainda não tem checkout.

<sub>Astro, TypeScript, GSAP e Three.js</sub>

[Ver o site](https://zublergui.github.io/TechStore/) · [Código](https://github.com/ZublerGui/TechStore)

### [ULTRON](https://github.com/ZublerGui/ULTRON)

<a href="https://github.com/ZublerGui/ULTRON"><img src="assets/projetos/ultron.webp" width="100%" alt="Central do ULTRON sob a barra no topo da tela: esfera de partículas vermelhas no centro, medidores do Claude e do computador à esquerda e uma conversa sobre Marte à direita"></a>

**Barra de vidro no topo do Windows com assistente de voz ligado ao Claude,** painel do GitHub e do clima, cofre de senhas criptografado e atalhos. Tem quatro temas e uma Central holográfica com animação de abertura.

<sub>Electron, JavaScript, HTML e CSS</sub>

[Código](https://github.com/ZublerGui/ULTRON)

### ICMS-ST MT

<picture><img src="assets/projetos/icms-st-mt.png" width="100%" alt="Tela do ICMS-ST MT com um item de nota fictício retido a menor: ICMS-ST calculado de R$ 168,00, R$ 150,00 na nota, diferença de R$ 18,00 e a conferência entre planilha e XML"></picture>

**Programa para Windows que confere o ICMS-ST de Mato Grosso produto por produto.** Lê os XMLs das notas fiscais e uma planilha Excel, calcula o imposto e aponta retenção errada, diferenças entre planilha e nota e dados que faltam. Roda no próprio computador, com banco criptografado e memória de cálculo com a base legal.

<sub>C#, .NET 8, WebView2 e SQLite</sub>

Repositório privado

## Com o que eu trabalho

- **Front-end:** HTML, CSS, JavaScript, TypeScript, Astro, GSAP, Three.js
- **Back-end e ferramentas:** Node.js, C#, .NET 8, SQLite, Electron, API do Claude, Git, GitHub Actions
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
