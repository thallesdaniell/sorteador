# Sorteador

Site de uma página para sortear nomes de uma lista ou números de 1 até um limite (máximo 1000), de 1 a 5 vencedores, sem repetir vencedor. Feito para uso pessoal: sem contas, sem histórico, sem servidor.

- HTML, CSS e JavaScript puro, sem framework e sem build.
- Aleatoriedade com `crypto.getRandomValues`, amostragem sem viés (rejection sampling) e Fisher-Yates parcial, que nunca repete vencedor.
- A lógica de sorteio e validação fica em `sorteio.js`, um script clássico que roda no navegador (`window.Sorteio`) e no Node (`require`). A interface fica em `app.js`.

Na lista, cada linha é um item: linhas em branco são ignoradas e os espaços nas pontas são removidos. Linhas repetidas são removidas antes do sorteio, sem diferenciar maiúsculas de minúsculas ("Ana", "ana" e "ANA" contam como um item só), mantendo a grafia da primeira ocorrência. Assim um mesmo nome nunca sai duas vezes. A página avisa quais linhas foram removidas enquanto você digita e junto do resultado, e a contagem de itens e o limite de vencedores usam o total já sem repetidos. Acentos diferenciam itens ("Fábio" e "Fabio" são dois).

No sorteio de números, o máximo aceita ponto como separador de milhar: `1.000` vale como mil. Valores como `1.5` ou `10,5` são recusados com uma mensagem explicando que o número precisa ser inteiro. Zero seguido de ponto (`0.500`) lê como decimal e é recusado com aviso próprio, em vez de virar 500 calado.

Layout em bento: cartões menta grandes e arredondados (marca, controles, "Como funciona") e o resultado num cartão azul meia-noite, com os vencedores em coral, em linhas com chip de posição (1º, 2º…). No computador, controles à esquerda, marca e regras no meio, resultado à direita. No celular, os cartões empilham na ordem do uso (marca, controles, resultado) e o botão Sortear fica numa barra presa à base da tela, ao alcance do polegar; depois de sortear a página rola até o resultado. O aviso de linhas repetidas fica logo abaixo da lista e nunca atrás da barra: se cair atrás dela (ou do teclado virtual), a página sobe só o necessário. A quantidade tem botões − e + de 48px. Erros de validação aparecem no cartão do resultado e o campo com problema fica marcado em vermelho. A aba de números tem endereço próprio (`#numeros`), e trocar só o `#` na barra com a página aberta troca a aba.

O visual sai de variáveis CSS no topo do `style.css`: paleta 60/30/10 tirada da referência (`--cor-menta` #CFE8E1, `--cor-meia-noite` #002742, `--cor-coral` #FD6E6E) e os papéis derivados (`--cor-cartao`, `--cor-texto`, `--cor-palco`, `--cor-primaria`, `--cor-destaque` e outros, com a razão de contraste ao lado). Texto branco sobre coral não passa AA (2,75:1), então o botão Sortear usa texto meia-noite (5,6:1). Títulos e números em Outfit (SIL OFL 1.1, `fontes/OFL.txt`), uma só fonte, subset latino de 32 KB servido pelo próprio site com `font-display: swap` e fallback do sistema; o corpo usa a fonte do sistema. Escala tipográfica de 12 a 72 px (`--tipo-*`) e espaços em base de 4 px (`--esp-*`). As skills de design usadas no projeto (`frontend-design` e `web-design-guidelines`) estão em `.claude/skills/`, com licença e origem em `.claude/skills/FONTES.md`.

Site publicado: https://thallesdaniell.github.io/sorteador/

## Abrir localmente

Abra o `index.html` direto no navegador (duplo clique). Funciona como arquivo local.

Se preferir um servidor estático:

```sh
python3 -m http.server 8000
# abra http://localhost:8000/
```

## Rodar os testes

Precisa de Node 18 ou mais novo. Não há dependências.

```sh
node --test
```

Os testes de lógica (`tests/sorteio.test.js`) cobrem: sem repetição em muitas rodadas, remoção de linhas repetidas (sem diferenciar maiúsculas) e o aviso correspondente, o máximo com separador de milhar (`1.000`) e a recusa de `0.500`, a aba pedida pelo `#hash`, resultados dentro dos limites, todas as mensagens de erro, limpeza das linhas da lista, o descarte do rejection sampling e testes estatísticos de distribuição (qui-quadrado, com limiar de p < 0,00001). O `tests/pagina.test.js` confere o contrato da página: os ids e classes que `app.js` e o teste ponta a ponta do QA usam, rótulos dos campos, foco visível, `prefers-reduced-motion`, a fonte local (uma, leve, com swap), o `hashchange`, a paleta 60/30/10 e o contraste AA dos pares de cor (calculado a partir do próprio CSS, resolvendo `var()`).

## Atualizar o site

O site é publicado pelo GitHub Pages a partir do branch `main`, pasta raiz, do repositório `thallesdaniell/sorteador`.

1. Edite os arquivos.
2. Rode `node --test` e confira que tudo passa.
3. Abra o `index.html` e faça um sorteio de cada tipo.
4. Faça commit e push no `main`:

   ```sh
   git add -A
   git commit -m "Descreva a mudança"
   git push origin main
   ```

O GitHub Pages republica sozinho em um ou dois minutos.
