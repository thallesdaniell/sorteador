# Sorteador

Site de uma página para sortear nomes de uma lista ou números de 1 até um limite (máximo 1000), de 1 a 5 vencedores, sem repetir vencedor. Feito para uso pessoal: sem contas, sem histórico, sem servidor.

- HTML, CSS e JavaScript puro, sem framework e sem build.
- Aleatoriedade com `crypto.getRandomValues`, amostragem sem viés (rejection sampling) e Fisher-Yates parcial, que nunca repete vencedor.
- A lógica de sorteio e validação fica em `sorteio.js`, um script clássico que roda no navegador (`window.Sorteio`) e no Node (`require`). A interface fica em `app.js`.

Na lista, cada linha é um item: linhas em branco são ignoradas e os espaços nas pontas são removidos. Linhas iguais contam como itens separados (como duas cartelas da mesma pessoa).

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

Os testes (`tests/sorteio.test.js`) cobrem: sem repetição em muitas rodadas, resultados dentro dos limites, todas as mensagens de erro, limpeza das linhas da lista, o descarte do rejection sampling e testes estatísticos de distribuição (qui-quadrado, com limiar de p < 0,00001).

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
