# Guia de cálculo

O Excalimathpad põe cálculo vivo, com unidades, numa folha do Excalidraw. Você coloca **blocos de cálculo** onde quiser, digita uma instrução por linha, e cada linha aparece tipografada com seu resultado e sua unidade. Mude uma entrada e todas as linhas abaixo dela são recalculadas. Este guia mostra cada forma, tecla e configuração, com exemplos que você pode digitar como estão.

## Sumário

1. [Uma primeira folha](#1-uma-primeira-folha)
2. [Linhas e nomes](#2-linhas-e-nomes)
3. [Unidades](#3-unidades)
4. [Números e constantes](#4-números-e-constantes)
5. [Funções](#5-funções)
6. [Verificações e condições](#6-verificações-e-condições)
7. [Solve](#7-solve)
8. [Fórmulas com símbolos](#8-fórmulas-com-símbolos)
9. [Intervalos e listas](#9-intervalos-e-listas)
10. [Tabelas](#10-tabelas)
11. [Gráficos](#11-gráficos)
12. [Comentários e notas](#12-comentários-e-notas)
13. [Formatação](#13-formatação)
14. [A aba Símbolos](#14-a-aba-símbolos)
15. [A aba Fórmulas](#15-a-aba-fórmulas)
16. [O painel de cálculo](#16-o-painel-de-cálculo)
17. [Arquivos e recuperação](#17-arquivos-e-recuperação)
18. [Teclas e gestos](#18-teclas-e-gestos)
19. [Mensagens comuns](#19-mensagens-comuns)
20. [O Assistente de cálculo](#20-o-assistente-de-cálculo)

**Como ler os exemplos:**

- Numa tabela, **Escreva** é o que você digita numa linha, **Mostra** é o que a célula de resultado mostra em seguida, e **Nota** diz por quê. Um **—** significa que a célula de resultado fica vazia.
- Um bloco cinza é uma folha curta: o resultado de cada linha vem depois do seu `→`.
- ● é um erro na linha. ⚠ é um aviso: a linha mantém seu valor.
- Os exemplos de cada seção rodam de cima para baixo como uma só folha, então um nome definido numa linha da tabela é usado pelas linhas abaixo dela.

## 1. Uma primeira folha

1. Pressione **M**, ou abra **Mais ferramentas** do Excalidraw e escolha **∑ Adicionar cálculo**, depois clique na folha onde o cálculo deve ficar. Num celular ou tablet: toque em Mais ferramentas, depois em Adicionar cálculo, depois toque na folha; tocar numa ferramenta da barra em vez disso cancela.
2. Digite `R = 10 kohm` e pressione **Enter**. Enter começa a próxima linha.
3. Digite `I = 2 mA`, pressione **Enter** e digite `U = I * R`. Aparece `20 V`.
4. Pressione **Esc** para sair da linha. Clique duas vezes na linha de `I`, mude-a para `I = 3 mA` e veja `U` virar `30 V`.

```sheet
R = 10 kohm
I = 2 mA
U = I * R                → 20 V
```

- Uma linha mostra seu **resultado** só quando calcula alguma coisa. `R = 10 kohm` é uma **entrada simples**, então sua célula de resultado fica vazia.
- A folha lê todos os blocos de cálculo **de cima para baixo, depois da esquerda para a direita**, como uma só folha. Uma linha vê só os nomes definidos acima dela, no seu próprio bloco ou num bloco mais alto na folha.
- Um bloco deixado sem texto é removido quando você sai dele.
- Desenhos, setas e textos do Excalidraw ficam na mesma folha. Eles nunca entram no cálculo.

## 2. Linhas e nomes

Uma linha tem uma instrução. A atribuição é um `=` simples; o `:=` do Mathcad não é aceito. Tipografada, uma atribuição mostra `≔`.

| Escreva | Mostra | Nota |
|---|---|---|
| `D = 102.3 mm` | — | Uma entrada simples: um nome e um valor como digitados |
| `A_p = pi D^2 / 4` | `82.19 cm²` | Uma atribuição mostra seu valor. `pi D^2` multiplica |
| `2 * pi` | `6.283` | Uma expressão solta: um valor sem nome |
| `D` | `102.3 mm` | Um nome sozinho mostra seu valor |
| `x = 1` | — | |
| `x = 2` | — | Uma atribuição posterior redefine o nome para as linhas abaixo dela |
| `x` | `2` | |
| *(uma linha vazia)* | — | Uma linha em branco é uma linha de espaço |

**Nomes** começam com uma letra e têm letras, dígitos e `_`.

- O texto depois do primeiro `_` é um subscrito: `A_p` aparece como A com p embaixo, `H_0` como H com 0 embaixo.
- Uma palavra grega vira sua letra: `rho_w` mostra ρ com w embaixo, `DeltaP` mostra ΔP, `T_alpha` mostra T com α embaixo.
- Um nome usado acima da linha que o define é um erro: `x é definido abaixo`. Um nome cuja própria linha falhou é um erro abaixo dela: `x tem um erro acima`.
- `table`, `plot`, `solve` e `if` pertencem ao app e não podem receber atribuição.
- **Para renomear um nome** em todas as linhas que o usam, pressione seu ✎ na aba Variáveis, ou mude-o na sua própria linha e responda ao cartão ao lado dela: veja [O painel de cálculo](#16-o-painel-de-cálculo).

**Leituras que pegam as pessoas:**

- **Um nome logo antes de `(` é uma chamada de função.** Escreva `f_d * (L/D)`, não `f_d (L/D)`. Parênteses depois de parênteses, ou depois de um número, multiplicam como sempre: `2 (a + b)`.
- **Não dê a uma variável o nome de uma unidade** (`V`, `A`, `m`, `s`, `L`, `g`). O nome então esconde a unidade em todas as linhas abaixo dele, e a linha avisa.
- **Uma instrução por linha.** Um `;` fora de colchetes é um erro que diz para dividir a linha ali.

| Escreva | Mostra | Nota |
|---|---|---|
| `V = 3` | — ⚠ `V encobre a unidade V` | `V` é o volt |
| `w = 5 V` | `15` | `5 V` agora significa 5 vezes a variável, não 5 volts |

## 3. Unidades

Escreva uma unidade depois de um número: `15 L/s`, `102.3 mm`, `1.002 cP`, `20 degC`. Unidades multiplicam e dividem como nomes, e toda operação confere as dimensões.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q = 15 L/s` | — | Vazão volumétrica |
| `D = 102.3 mm` | — | |
| `v_d = Q / (pi D^2 / 4)` | `1.825 m/s` | A unidade vem do cálculo |
| `v_d in km/hr` | `6.57 km/hr` | `in <unidade>` no fim escolhe a unidade exibida |
| `D in in` | `4.028 in` | Polegadas. Na própria linha da entrada, `D = 102.3 mm in in` mostra o mesmo |
| `p_1 = 1 bar` | — | |
| `p_1 in psi` | `14.5 psi` | |
| `p_1 in m` | `1·10⁵ m·kg/(m²·s²)` | Uma unidade da grandeza errada é compensada, como no Mathcad: o que sobra aparece em unidades de base |
| `0.05 in %` | `5 %` | Um número sem unidade pode aparecer em porcentagem |
| `y_b = 2 kg + 3 m` | ● `As unidades não correspondem` | Somar grandezas diferentes é um erro |

**Temperaturas.** `20 degC` e `68 degF` são temperaturas: todo cálculo as usa em kelvin. Escreva uma **diferença** em `K`. Numa unidade, como em `0.5 degC/W`, um °C já é uma diferença.

| Escreva | Mostra | Nota |
|---|---|---|
| `T_1 = 20 degC` | — | |
| `T_3 = 50 degC` | — | |
| `T_3 - T_1` | `30 K` | |
| `T_1 + 5 K in degC` | `25 degC` | |
| `T_1 + 5 degC` | ● `soma temperaturas: escreva uma diferença em K, e uma média como (T_1 + T_2)/2` | |
| `1 bar / (287 J/(kg K) * T_1)` | `1.189 kg/m³` ⚠ `20 degC conta como 293.2 K aqui; se for uma diferença, escreva 20 K` | Só você sabe de qual das duas um produto precisa. `to(T_1, K)` diz que é a temperatura, sem ⚠ |

**Escolher uma unidade com o mouse.** Passe o mouse sobre um resultado e clique na sua unidade: esse é o seu **seletor de unidade**. Abre-se uma lista com **Unidades da folha** no topo, depois as unidades da mesma grandeza, cada uma com o valor. Digite para filtrar, use **↑ ↓** e pressione **Enter**. **Esc** cancela. Escolher escreve `in <unidade>` no fim da linha para você; escolher Unidades da folha o remove.

**Sistemas de unidades.** Um resultado sem `in` segue o sistema de unidades da folha, definido na aba Configurações do [painel de cálculo](#16-o-painel-de-cálculo):

- **SI com prefixos** (o padrão) mantém o número entre 1 e 1000 onde pode: `45.43 kPa`, `5.412 kW`.
- **SI, unidades de base** não usa prefixos: `4.543·10⁴ Pa`.
- **USCS** usa ft, ft³/s, psi, hp, lb/ft³ e afins.
- **Personalizado** parte de um dos três e define sua própria unidade para as grandezas escolhidas, como bar para toda pressão.

**Unidades que o app adiciona** às do math.js, em toda folha:

| Escreva | Mostra | Nota |
|---|---|---|
| `mu_w = 1.002 cP` | — | Viscosidade dinâmica: `cP`, `poise` |
| `1 St in cSt` | `100 cSt` | Viscosidade cinemática: `cSt`, `St` |
| `n_r = 1450 rpm` | — | Rotação: `rpm` |
| `n_r in Hz` | `24.17 Hz` | |
| `2 cfm in L/s` | `0.9439 L/s` | Vazão: `gpm`, `cfm` |
| `1 kcal in kJ` | `4.184 kJ` | Energia: `kcal` |
| `3 tf in kN` | `29.42 kN` | Força: `tonf` (2000 lbf), `tf` (1000 kgf) |
| `36 ksi in MPa` | `248.2 MPa` | Pressão e tensão: `ksi` (1000 psi) |

**Unidades que pegam as pessoas:**

- **`h` é a constante de Planck, então a hora é `hr`:** `2 hr`, `m^3/hr`, `km/hr`. Depois de `in`, que só lê unidades, `in km/h` ainda significa por hora.
- **`g` é o grama.** A gravidade padrão é `gravity`.
- **`min` é a função mínimo,** então litros por minuto é `L/minute`.
- **Um torque** tem a dimensão de uma energia e aparece em `J` até você escolher `N·m` (`in N*m`).

## 4. Números e constantes

Todo resultado aparece com **Dígitos** algarismos significativos, 4 a menos que a aba Configurações diga outra coisa (de 2 a 15). O que você digita nunca é reformatado, e as linhas abaixo sempre usam o valor completo.

| Escreva | Mostra | Nota |
|---|---|---|
| `1234` | `1234` | |
| `12345` | `1.235·10⁴` | De 10^Dígitos para cima, um número aparece em potências de dez |
| `185997` | `1.86·10⁵` | Zeros à direita são omitidos num resultado |
| `0.01864` | `0.01864` | |
| `0.0004399` | `4.399·10⁻⁴` | Abaixo de 0.001, potências de dez de novo |
| `1 / 3` | `0.3333` | |
| `1 / 0` | `∞` | |
| `sqrt(-4)` | `2i` | Um resultado complexo mostra as duas partes |
| `(3 + 4i) mm` | ● `um valor complexo com unidade não pode ser exibido` | Um valor complexo não leva unidade, sozinho ou numa lista |

**Constantes.** Toda constante do math.js vem embutida com seu próprio nome, e as comuns têm também um nome curto, como no Mathcad. A aba Constantes do [painel de cálculo](#16-o-painel-de-cálculo) lista todas.

| Escreva | Mostra | Nota |
|---|---|---|
| `pi` | `3.142` | Também `e`, `phi`, `tau` |
| `gravity in m/s^2` | `9.807 m/s²` | A gravidade padrão não tem nome curto |
| `c in m/s` | `2.998·10⁸ m/s` | Velocidade da luz, também `speedOfLight` |
| `R in J/(mol*K)` | `8.314 J/(mol·K)` | Constante molar dos gases, também `gasConstant` |
| `k in J/K` | `1.381·10⁻²³ J/K` | Constante de Boltzmann |
| `N_A in 1/mol` | `6.022·10²³ mol⁻¹` | Constante de Avogadro |
| `e_c = 5 mm` | — | Uma folha pode tomar um nome curto: daqui em diante `e_c` é esta excentricidade, em todas as linhas da folha |
| `e_c` | `5 mm` | |

Os outros nomes curtos são `G`, `h`, `hbar`, `sigma`, `e_c`, `epsilon_0`, `mu_0`, `Z_0`, `m_e`, `m_p`, `m_n`, `m_u`, `a_0`, `alpha` e `R_inf`.

## 5. Funções

Uma **definição de função** é um nome com parâmetros, `=` e um corpo. Ela não mostra nada, a menos que tenha um problema. Seu corpo roda a cada chamada, com os valores que os nomes têm naquele momento.

| Escreva | Mostra | Nota |
|---|---|---|
| `sq(x) = x^2` | — | Uma definição |
| `sq(3 m)` | `9 m²` | Uma chamada |
| `k_s = 2 N/m` | — | |
| `F_s(x) = k_s * x` | — | Um corpo pode usar qualquer nome definido acima |
| `F_s(10 cm)` | `200 mN` | |
| `hyp(a, c_2) = sqrt(a^2 + c_2^2)` | — | Vários parâmetros, separados por vírgulas |
| `hyp(3 m, 4 m)` | `5 m` | |
| `hyp(3 m, 4 m) in cm` | `500 cm` | `in <unidade>` vai na linha da chamada |
| `fact(n) = n <= 1 ? 1 : n * fact(n - 1)` | — | Uma função pode chamar a si mesma, se tiver um fim |
| `fact(5)` | `120` | |
| `r = sq` | — | Uma função pode receber outro nome |
| `r(4)` | `16` | |
| `sq(1, 2)` | ● `sq precisa de 1 argumento, recebeu 2` | |
| `sq + 1` | ● `sq é uma função: chame-a com sq(...)` | |
| `y_u(x) = x + z_u` | — ⚠ `z_u não está definido acima desta linha` | Um aviso, não um erro: a chamada abaixo funciona, porque `z_u` já existe então |
| `z_u = 1` | — | |
| `y_u(1)` | `2` | |

Toda função trabalha ponto a ponto numa lista; veja [Intervalos e listas](#9-intervalos-e-listas).

## 6. Verificações e condições

Comparações dão `true` ou `false`: `<`, `>`, `<=`, `>=`, `==` e `!=`, ligadas com `and`, `or` e `not`. Uma unidade de um lado pede uma unidade do outro.

Duas formas escolhem um valor por uma condição, e só rodam o ramo escolhido: `if(cond, a, b)` e `cond ? a : b`. Escreva mais de dois ramos aninhando-os. Tipografadas, as duas desenham uma chave, lida como "valor, se condição", com "caso contrário" na última linha.

| Escreva | Mostra | Nota |
|---|---|---|
| `sigma = 120 MPa` | — | |
| `sigma_allow = 140 MPa` | — | |
| `ok = sigma <= sigma_allow` | `true` | `true` e `false` aparecem como palavras |
| `check = if(sigma <= sigma_allow, "Approved", "Rejected")` | `Approved` | Um texto é escrito entre aspas duplas e aparece sem elas |
| `band = if(sigma < 100 MPa, "low", sigma < 140 MPa ? "mid" : "high")` | `mid` | Três ramos, por aninhamento |
| `status = "OK"` | — | Um texto digitado como está, como uma entrada simples |
| `status == "OK"` | `true` | `==` e `!=` comparam textos exatamente |
| `"Approved" == "approved"` | `false` | Maiúsculas contam |
| `v = 2 m/s` | — | |
| `if(v > 1 m/s, 1, 2)` | `1` | |
| `v > 0` | ● `não é possível comparar 2 m/s com 0: dê uma unidade ao 0` | |

Uma verificação se lê melhor como texto, e pode se colorir com [regras](#13-formatação):

```sheet
check_2 = if(sigma <= sigma_allow, "Approved", "Rejected") @text-green if result == "Approved" @text-red if result != "Approved"   → Approved
```

- Os ramos podem ser de tipos diferentes: `if(ok, sigma, "too high")` é permitido.
- Texto só se compara com texto, e só com `==` e `!=`: `"10" == 10` é um erro, não verdadeiro.
- A aritmética com `true` e `false` os trata como 1 e 0.

## 7. Solve

Uma **linha solve** encontra onde uma equação vale. Ela tem duas formas.

**Um valor resolvido** busca num intervalo e guarda todas as raízes que encontra ali, em ordem crescente. Escreva `name = solve <left> = <right>, for <unknown> = <from> .. <to>`.

| Escreva | Mostra | Nota |
|---|---|---|
| `x_r = solve x^3 - 6x^2 + 11x = 6, for x = 0 .. 10` | `1, 2, 3` | Várias raízes são uma lista, escritas por extenso até cinco |
| `x_2 = x_r[2]` | `2` | `[2]` pega a segunda raiz |
| `y_r = solve y^2 = 2, for y = 0 .. 10` | `1.414` | Uma raiz é um valor único |
| `H_0 = 30 m` | — | Altura da bomba a vazão zero |
| `H_r = 20 m` | — | Altura da bomba na vazão nominal |
| `Q_r = 20 L/s` | — | |
| `Hp(Q) = H_0 - (H_0 - H_r) * (Q/Q_r)^2` | — | Curva da bomba |
| `Hs(Q) = 10 m + 0.02 m * (Q / (1 L/s))^2` | — | Curva do sistema |
| `Q_op = solve Hp(Q) = Hs(Q), for Q = 1 L/s .. 30 L/s in L/s` | `21.08 L/s` | O ponto de operação. Os extremos dão a unidade da incógnita |
| `z_n = solve z^2 = -1, for z = 0 .. 10` | ● `nenhuma raiz encontrada para z em 0 .. 10` | |

- A incógnita (`x`, `Q`) pertence à sua linha: ela não fica definida abaixo dela.
- A busca amostra 200 pontos e refina cada mudança de sinal. Ela pode perder duas raízes mais próximas que o seu espaçamento, por isso diz "raízes encontradas", nunca "todas as raízes". Passe o mouse sobre um resultado para ver os detalhes: método, intervalo, pontos e o resíduo de cada raiz.
- Seis raízes ou mais mostram um resumo, como `12 raízes, 3.142 … 37.7`.

**Uma função solve** tem parâmetros e parte de uma estimativa inicial. Escreva `name(<params>) = solve <left> = <right>, guess <unknown> = <value>`. Ela roda a cada chamada e dá uma raiz, perto da estimativa.

| Escreva | Mostra | Nota |
|---|---|---|
| `f(Re, r) = solve 1/sqrt(f) = -2 log10(r/3.7 + 2.51/(Re sqrt(f))), guess f = 0.02` | — | O fator de atrito de Colebrook. Dentro da equação, `f` é a incógnita |
| `f_d = f(1.86e5, 4.4e-4)` | `0.01864` | Passe o mouse sobre ele para ver o método, as iterações e o resíduo |

- Um valor resolvido leva `for`; uma função solve leva `guess`. Cada uma avisa se você os trocar.
- Um ponto em que a equação salta ou vai ao infinito não é uma raiz: a busca segue além dele.
- Uma função solve pode chamar outro solve, e uma busca num intervalo pode chamar uma função solve.
- Um solve não pode ficar dentro de uma expressão (`2 * solve …`): resolva para um nome, depois use o nome.

## 8. Fórmulas com símbolos

Uma **linha symbols** declara nomes que ainda não têm valor: `symbols F, d` (`symbol` é lido do mesmo jeito). Dessa linha para baixo, na folha toda, uma linha que usa um deles mostra uma **fórmula** no lugar de um número. As fórmulas acima entram nela, e ela é escrita como uma só fração, com o que cancela já cancelado.

```sheet
symbols F in kN, d in mm
A = pi * d^2 / 4              → — ⚠ A encobre a unidade A
sigma = F / A in MPa          → 4 F / (π d²) MPa
F = 10 kN
d = 20 mm
sigma_num = sigma in MPa      → 31.83 MPa
```

- `A` não tem nada acima para entrar nela. Ela é lida como a sua própria equação, então sua célula de resultado fica vazia, como a de uma entrada simples.
- **Um valor posterior** (`F = 10 kN`) vale da sua linha para baixo: `sigma_num` é um número, e as fórmulas acima continuam fórmulas. Os outros nomes de uma fórmula mantêm o valor que tinham na linha dela.
- Um nome declarado é um símbolo mesmo onde seria lido como uma unidade ou uma constante, sem aviso: `F` também é o farad. `A` é atribuído, não declarado, então mantém o ⚠ de [Linhas e nomes](#2-linhas-e-nomes).
- Qualquer outro nome sem valor continua sendo um erro, então um erro de digitação ainda é pego.

| Escreva | Mostra | Nota |
|---|---|---|
| `symbols M in kN m, b in mm, h in mm` | — | A unidade depois de `in` dá ao símbolo a sua **grandeza**: `b` é um comprimento. Ela não dá valor |
| `I_x = b * h^3 / 12` | — | |
| `sigma_b = M * (h / 2) / I_x` | `6 M / (b h²) Pa` | O `12` e o `2` se cancelam. A unidade é aquela em que esta folha mostra uma tensão: `in MPa`, ou o seletor de unidade, muda isso |
| `Z = I_x / (h / 2) in mm^2` | `b h² / 6 mm²` ⚠ `Z está em m³` | Numa fórmula, `in` confere a grandeza: um módulo de resistência é em `mm^3` |
| `bad = M + b` | ● `As unidades não correspondem` | As unidades de toda fórmula são conferidas, pelas grandezas dos seus símbolos |
| `symbols x` | — | Um símbolo sem unidade é um número puro |
| `y = x + 2 m` | ● `As unidades não correspondem` | |
| `table(sigma_b)` | ● `sigma_b é uma fórmula; dê um valor a M primeiro` | Uma tabela, um gráfico, uma comparação, `if()`, um intervalo e um solve precisam de números: dê valores aos símbolos acima da linha |
| `plot(x, x^2)` | ● `x é um símbolo; dê um valor a ele primeiro` | |
| `h = 2 kN` | — ⚠ `h foi declarado como um comprimento` | Um valor posterior de outra grandeza ainda atribui, com um aviso |

- **Uma fórmula longa ganha uma fileira só dela.** Uma mais larga que 320 px vai para baixo da sua equação, depois de um `=` cinza, com a unidade em seguida, e um numerador longo se quebra em linhas ali. Os outros resultados ficam na sua coluna, e a impressão é igual.
- Um símbolo antes de um parêntese precisa do seu `*`: `M (h / 2)` é lido como uma chamada, e é um erro.
- Na aba Variáveis, a fileira de um símbolo diz `símbolo`, e a de uma fórmula mostra a sua fórmula. Renomear um símbolo pelo seu ✎ renomeia também os seus valores posteriores.
- Uma fórmula mostra só a forma combinada: ela não é rearranjada para outro nome, e não há cálculo diferencial ou integral sobre ela.

## 9. Intervalos e listas

Um **intervalo** é `from .. to step s` e gera uma **lista**. Uma lista aparece como uma linha de resumo: quantos valores, o primeiro e o último. Passe o mouse sobre ela para ver os valores com seu índice.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q_s = 1 L/s .. 30 L/s step 1 L/s` | `30 valores, 1 … 30 L/s` | Com unidades, o passo é obrigatório |
| `n = 1 .. 10` | `10 valores, 1 … 10` | Sem unidades, o passo é 1 |
| `t_d = 10 .. 1 step -3` | `4 valores, 10 … 1` | Um passo negativo conta para baixo. O fim só entra se um passo cair nele |
| `n^2` | `10 valores, 1 … 100` | Uma linha que usa uma lista roda uma vez por ponto |
| `sum(n)` | `55` | Agregados pegam a lista inteira: `min`, `max`, `sum`, `mean`, `count` |
| `mean(n)` | `5.5` | |
| `n[3]` | `3` | Um índice pega um valor, contando a partir de 1 |
| `n[count(n)]` | `10` | O último valor |
| `verdict = if(n > 5, "big", "small")` | `5 small, 5 big` | Uma lista de textos conta cada texto |
| `n[11]` | ● `n tem 10 valores` | |
| `x_h = 0 .. 1 step 0.25` | `5 valores, 0 … 1` | |
| `x_h + n` | ● `x_h tem 5 valores, n tem 10` | Listas na mesma linha se pareiam ponto a ponto, então precisam do mesmo tamanho |
| `n_x = 1 .. 20000` | ● `n_x tem mais de 10 000 pontos` | Uma lista tem no máximo 10 000 valores |
| `1:1e7` | ● `1:1e7 tem mais de 10 000 pontos` | O `a:b` do próprio math.js, e suas funções que geram valores como `zeros(n)`, têm o mesmo limite |

- Toda função trabalha ponto a ponto sem sintaxe especial, funções solve incluídas.
- O corpo de uma função não alcança uma lista de fora: passe a lista como argumento.
- **Um ponto que falha só falha a si mesmo.** A linha mostra `●` com "1 de 30 pontos falhou" e a primeira mensagem, e seu resumo conta os valores bons (`29 de 30 valores`). Um agregado sobre uma lista com um ponto que falhou é um erro.
- Um valor resolvido com várias raízes é uma lista como qualquer outra.

## 10. Tabelas

`table(…)` dispõe listas em colunas **abaixo da sua linha**, uma coluna por argumento, encabeçada pela sua expressão e unidade. Todas as linhas aparecem. A linha em si não tem resultado.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q_t = 0 L/s .. 20 L/s step 5 L/s` | `5 valores, 0 … 20 L/s` | |
| `H_t = 10 m + 0.02 m * (Q_t / (1 L/s))^2` | `5 valores, 10 … 18 m` | |
| `table(Q_t, H_t)` | Uma tabela de 5 linhas abaixo da linha | `H_t` mostra 10.00, 10.50, 12.00, 14.50, 18.00 m |
| `table(Q_t in L/minute, H_t in ft)` | Uma tabela em L/minute e ft | Cada argumento pode levar sua própria unidade |
| `table(Q_t, H_t) @green if H_t > 15 m` | Uma tabela com a última linha realçada | Uma regra testa cada linha |
| `table(2 m)` | ● `uma tabela precisa de uma lista, como table(Q_s)` | |

- Uma coluna de números inteiros continua inteira; as outras colunas mantêm seus zeros à direita, para que os pontos decimais se alinhem.
- Um valor único preenche a coluna inteira.
- A unidade no cabeçalho de uma coluna também é um seletor de unidade: escolher uma unidade escreve `in <unidade>` naquele argumento.
- Um ponto que falhou mostra um — vermelho na sua célula, com a mensagem ao passar o mouse.

## 11. Gráficos

`plot(x, y1, y2, …)` desenha um gráfico **abaixo da sua linha**. `x` precisa ser uma lista, e todo `y` é de uma só grandeza; dois valores únicos, `plot(dx, dy)`, desenham um ponto. As configurações são cláusulas depois dele, separadas por vírgulas.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q_p = 1 L/s .. 30 L/s step 1 L/s` | `30 valores, 1 … 30 L/s` | |
| `Hp(Q) = 30 m - 0.01 m * (Q / (1 L/s))^2` | — | Uma curva de bomba |
| `Hs(Q) = 10 m + 0.02 m * (Q / (1 L/s))^2` | — | Uma curva de sistema |
| `Q_m = solve Hp(Q) = Hs(Q), for Q = 1 L/s .. 30 L/s` | `25.82 L/s` | Onde elas se cruzam |
| `plot(Q_p, Hp(Q_p), Hs(Q_p)), mark Q_m` | Um gráfico com duas curvas e uma guia no cruzamento | |
| `plot(Q_p, Hp(Q_p)), points, title "Pump"` | Um gráfico com um ponto em cada valor e um título | |
| `plot(Q_p in m^3/hr, Hp(Q_p) in ft)` | Um gráfico em m³/hr e ft | Cada argumento pode levar sua própria unidade |
| `plot(2 m, Hp(Q_p))` | ● `x deve ser uma lista: 2 m é um valor único` | |
| `plot(Q_p, Hp(Q_p), Q_p)` | ● `Hp(Q_p) é um comprimento, Q_p é uma vazão volumétrica: um gráfico mostra uma grandeza` | |
| `plot(Q_p, Hp(Q_p)), point (25 L/s, 23.75 m)` | Um gráfico com a curva e um ponto rotulado sobre ela | |
| `dx = 0.08 mm` | — | |
| `dy = -0.05 mm` | — | |
| `plot(dx, dy)` | Um gráfico com um ponto, rotulado (0.08, −0.05) mm | Dois valores únicos desenham um ponto. Os eixos mostram `dx [mm]` e `dy [mm]`, na unidade em que os valores foram digitados |
| `plot(dx, dy), circle 0.125 mm` | Um gráfico quadrado: o ponto dentro de um círculo | Um círculo é centrado na origem e dá ao gráfico escalas iguais |
| `plot(dx, dy), circle 2 s` | ● `circle 2 s: o raio é um valor positivo da grandeza dos eixos` | |
| `plot(Q_p, Hp(Q_p)), equal` | ● `escalas iguais precisam de x e y da mesma grandeza` | |

| Cláusula | Significa | Sem ela |
|---|---|---|
| `mark Q_op` | Uma guia tracejada naquele x, um ponto em cada curva e seu valor em cima. Pode repetir | Sem marcas |
| `labels direct` | Os nomes das séries nas pontas das linhas | Uma legenda acima do gráfico |
| `points` | Um ponto em cada valor | Só linhas |
| `point (x, y)` | Um ponto em (x, y) com suas coordenadas ao lado, sobre as curvas. Pode repetir | Sem pontos |
| `circle r`, `circle (x0, y0) r` | Um contorno de raio `r` nas unidades dos eixos, centrado na origem ou em (x0, y0). Dá ao gráfico escalas iguais. Pode repetir | Sem círculos |
| `equal` | Escalas iguais: uma unidade de x é tão longa quanto uma de y. x e y precisam ser da mesma grandeza | Cada eixo se ajusta aos seus dados |
| `x log`, `y log` | Um eixo logarítmico; todo valor precisa ser acima de 0 | Linear |
| `x 0 L/s .. 40 L/s`, `y 0 m .. 40 m` | Uma faixa do eixo, na grandeza do eixo | Ajusta-se aos dados |
| `size S`, `size L` | 360 × 220 ou 640 × 360; com escalas iguais, quadrado de 220 ou 360 | M, 480 × 280; com escalas iguais, quadrado de 280 |
| `title "…"` | Um título acima do gráfico | Nenhum |

- **Escalas iguais,** com `equal` ou um círculo, alargam o eixo mais curto em torno do seu meio. O gráfico ganha então uma moldura e uma linha passando por 0 em cada eixo, e nenhuma grade. Com a faixa de um eixo digitada, essa faixa é mantida e o outro eixo se alarga; digitar as duas é um erro.
- Nada do que é desenhado passa do gráfico: os números das marcações, os títulos dos eixos, o valor de uma marca e o rótulo de um ponto ficam todos dentro dele.

Passe o mouse sobre um gráfico e clique no seu **⚙** para definir as mesmas cláusulas sem digitar: Marca, Ponto, Círculo, Nomes das séries, Pontos, eixo x, eixo y, Escalas iguais, Tamanho e Título. Cada mudança é escrita na linha. Os gráficos são estáticos: não há zoom nem deslocamento. Clique duas vezes num gráfico para abrir sua linha.

**Um exemplo resolvido: posição verdadeira.** A tolerância de posição de um furo, RFS, segundo a ASME Y14.5: os desvios medidos em relação à posição verdadeira, o diâmetro da zona em que o furo está, um aprovado ou reprovado contra a tolerância, e o ponto no seu círculo de tolerância.

```sheet
# True position, RFS (ASME Y14.5)
dx = 0.08 mm
dy = -0.05 mm
T_p = 0.25 mm
TP = 2 sqrt(dx^2 + dy^2) in mm                    → 0.1887 mm
check = if(TP <= T_p, "Pass", "Fail") @text-green if result == "Pass" @text-red if result == "Fail"   → Pass
used = TP / T_p * 100                              → 75.47
margin = T_p - TP in mm                            → 0.06132 mm
plot(dx, dy), circle T_p / 2, title "True position"
```

`check` fica verde. Mude `dx` para `0.12 mm` e ele mostra Fail, em vermelho, `margin` fica abaixo de zero e o ponto sai do círculo. As duas regras digitadas na linha de `check` passam para o lado dela quando você sai da linha, e a lista de Regras da aba Formato as muda daí em diante (veja [Formatação](#13-formatação)). A tolerância é um diâmetro, então o raio do círculo é `T_p / 2`; o nome é `TP`, não `T`, que é o tesla.

## 12. Comentários e notas

Um **comentário** começa com `#`. Uma **nota** é o texto depois de `#` após o código de uma linha. Nenhum dos dois muda um resultado.

| Escreva | Mostra | Nota |
|---|---|---|
| `# Water at 20 C` | Texto cinza em itálico ao longo da linha | Um comentário |
| `rho = 998 kg/m^3 # density` | — | A nota fica na coluna de notas, à direita dos resultados |
| `@bold @upright @L # Pumps and pipes` | Um título grande, em negrito, não itálico | Um comentário recebe um formato antes do seu `#` |
| `# call me @home` | Texto cinza em itálico | Nada depois de um `#` é lido, então o `@` continua texto |

**As partes de uma linha vêm numa ordem fixa:** código, depois `in <unidade>`, depois uma cláusula de formato, depois uma nota.

```text
dP = f_d * (L_p/D) rho v^2 / 2 in kPa @bold @text-red if dP > 50 kPa # friction only
```

**As palavras de formato de um comentário:**

| Palavra | Define | Sem ela |
|---|---|---|
| `@bold`, `@underline` | Negrito; sublinhado | Desligado |
| `@upright` | Não itálico | Itálico |
| `@S`, `@L`, `@XL` | Pequeno, grande ou extragrande | Médio |
| `@text-black` … `@text-gray` | Uma de seis cores de texto | Cinza |
| `@yellow` … `@gray` | Um de cinco realces atrás da linha | Nenhum |

- Um comentário longo quebra na largura do bloco. Um comentário não tem alinhamento e não recebe regras.
- **Um título** nomeia um bloco num cabeçalho acima das suas linhas. Pressione **↑** na primeira linha (ou clique em **Adicionar título ↑** na aba Formato), digite-o e pressione **↓** ou **Enter**. É texto simples, nunca é avaliado, e nomeia o bloco no painel de cálculo. Esvazie-o para remover o cabeçalho.
- Para texto livre em qualquer lugar da folha, use a ferramenta de texto do próprio Excalidraw. Ela não acompanha o cálculo quando linhas são adicionadas; agrupe-a com o bloco, ou use uma linha `#`.

## 13. Formatação

O **formato** de uma linha é uma cláusula de palavras com `@` depois do seu código e do seu `in <unidade>`, antes da sua nota. Ele nunca muda um valor. O jeito fácil de escrever um é a **aba Formato** do [painel de cálculo](#16-o-painel-de-cálculo), que abre quando você edita uma linha onde o painel fica encaixado.

**Um formato fica guardado ao lado da sua linha, não no seu texto.** Você ainda pode digitar as palavras no fim de uma linha (antes do `#` num comentário): elas aparecem enquanto você digita e, quando você sai da linha, saem do seu texto. Da próxima vez que você abrir a linha, ela mostra só o cálculo e a nota, e a aba Formato mostra e muda o formato. Copiar o texto de uma linha copia o cálculo; copiar ou duplicar o bloco leva o formato de cada linha. Uma folha salva pela versão 0.2 abre com seus formatos como estavam; depois de salva de novo, ela não abre mais na 0.2.

| Escreva | Mostra | Nota |
|---|---|---|
| `R_f = 10 ohm` | — | |
| `I_f = 0.2 A` | — | |
| `U_1 = I_f * R_f @bold` | `2 V` | A linha inteira em negrito |
| `U_2 = I_f * R_f @underline` | `2 V` | |
| `U_3 = I_f * R_f @text-red` | `2 V` | A equação e o resultado em vermelho. A nota continua cinza |
| `U_4 = I_f * R_f @yellow` | `2 V` | Um realce: uma faixa suave atrás da linha |
| `U_5 = I_f * R_f @bold @text-red @yellow # check` | `2 V` | Uma linha pode ter uma cor de texto e um realce |
| `U_6 = I_f * R_f @bold+underline` | `2 V` | Palavras unidas por `+` são uma palavra só |
| `U_7 = I_f * R_f @blod` | ● `Formato desconhecido @blod` | Uma palavra com erro de digitação é um erro; o valor ainda chega às linhas abaixo |
| `U_8 = I_f * R_f @L` | ● `@L é para comentários` | Os tamanhos e `@upright` são para comentários |

- **Cores de texto:** `@text-black`, `@text-blue`, `@text-red`, `@text-green`, `@text-orange`, `@text-gray`.
- **Realces:** `@yellow`, `@green`, `@blue`, `@red`, `@gray`. Uma cor sozinha é sempre um realce.
- O número e a unidade de todo resultado tomam a **Cor dos resultados** da folha, azul por padrão, definida na aba Configurações. A cor de texto da própria linha vence na sua linha.

**Uma regra** é uma palavra seguida de `if` e de uma condição. Ela vale enquanto a condição for verdadeira. As regras são lidas da esquerda para a direita e **a primeira verdadeira vence**, então escreva o limite mais rigoroso primeiro. Sem nenhuma regra verdadeira, valem as palavras fixas da linha.

```sheet
v = 3.4 m/s @text-blue @text-red if v > 3 m/s @text-orange if v > 2 m/s
```

A 3.4 m/s a linha fica vermelha; a 2.5 m/s, laranja; a 1 m/s, azul.

| Escreva | Mostra | Nota |
|---|---|---|
| `q_1 = 15 L/s` | — | |
| `q_1 / (0.004 m^2) @text-red if result > 3 m/s` | `3.75 m/s` | `result` é o próprio valor da linha, então uma linha sem nome pode ser testada |
| `v_2 = 3 m/s @text-red+red+bold if v_2 > 2 m/s` | — | Uma palavra unida, uma condição |
| `v_3 = 1 m/s @text-red if v_3 > 3 kg` | — ⚠ `if v_3 > 3 kg: As unidades não correspondem` | Uma regra que não pode ser decidida é pulada, com um aviso |
| `v_4 = 1 m/s @text-red if v_4 > 3` | — ⚠ `if v_4 > 3: não é possível comparar 1 m/s com 3: dê uma unidade ao 3` | |

Numa lista ou numa tabela, uma regra é testada em cada ponto: uma linha da tabela cujo ponto é verdadeiro recebe o formato, e o resumo de uma lista só o recebe quando todos os pontos são verdadeiros.

**A aba Formato.** No topo, uma amostra desenha a linha aberta como a folha a desenhará, um pouco menor, e quebra uma linha longa na largura do painel; uma linha plot mostra só a sua linha, pois o gráfico está na folha. Abaixo, uma fileira de botões por propriedade: **Estilo** (B e U; I também num comentário ou no título), **Tamanho** (S, M, L, XL, num comentário ou no título), **Alinhamento** (só o título), **Texto** (seis cores ou nenhuma) e **Realce** (cinco ou nenhum). Pressionar um botão já pressionado tira o formato. Numa linha de cálculo, a lista de **Regras** mostra cada regra com sua condição, se ela é verdadeira agora, ↑ ↓ para reordenar e ✕ para remover; cada condição é um campo de texto na sua fileira, com as sugestões da linha: digite ou mude-a ali e pressione Enter. A linha que você está editando continua aberta enquanto isso. **+ Adicionar regra** acrescenta uma regra no fim, já com o nome da linha na condição. O formato de um título só é definido aqui, nunca digitado.

## 14. A aba Símbolos

A aba Símbolos do painel de cálculo é um conjunto de botões que digitam, no cursor da linha aberta, um texto que a folha já lê. A caixa de filtro no topo encontra um botão pela sua grafia, seu nome ou sua dica (`rho`, `raiz`, `menor`).

| Grupo | Botões | Digita |
|---|---|---|
| Grego | α β γ … ω, as variantes, Γ Δ Θ Λ Ξ Π Σ Υ Φ Ψ Ω | O nome da letra: ρ digita `rho` |
| Operadores | + − · ÷ x² xⁿ √ ∛ ⁿ√ \|x\| n! ( ) [ ] < > ≤ ≥ | `*`, `/`, `^2`, `sqrt()`, `nthRoot()`, `abs()`, `<=` … |
| Funções | As funções que as sugestões oferecem | A função com seus parênteses |
| Lógica | if() ? : == != and or not true false " " | O mesmo texto |
| Formas da folha | solve for .. step table() plot() in [ ] | A palavra-chave; passe o mouse sobre ela para um exemplo completo |

- Uma letra grega se junta a um nome logo depois de `_`: `T_` e depois α dá `T_alpha`. Em qualquer outro lugar vem um espaço antes.
- Uma chamada põe o cursor entre seus parênteses, ou envolve o que você selecionou: selecione `a + b`, clique em √ e obtenha `sqrt(a + b)`.
- Operadores e comparações ganham um espaço de cada lado; `^`, `^2` e `[ ]` entram colados.
- Cada inserção é um passo do próprio Ctrl+Z da linha.
- Sem nenhuma linha aberta e com um bloco de cálculo selecionado, um clique abre sua última linha e insere no fim.
- Uma fileira da aba Constantes insere o nome daquela constante do mesmo jeito.

## 15. A aba Fórmulas

A aba Fórmulas do painel de cálculo guarda fórmulas prontas: 42 entradas embutidas em sete grupos, cada uma conferida com o seu livro, e **Minhas fórmulas**, as suas. A caixa de filtro no topo encontra uma entrada pelo nome, pela descrição, por uma palavra-chave ou por um símbolo, em Português ou em English (`momento de inércia`, `Pcr`). Abra uma fileira para ver suas fórmulas, suas entradas, sua fonte e sua figura, e pressione **Colocar na folha**.

Uma entrada colocada é um bloco de cálculo comum, com o nome da entrada como título. **Retângulo**, como chega:

```sheet
# Valores de exemplo: substitua-os
b_r = 50 mm # largura, ao longo do eixo de flexão
h_r = 100 mm # altura, perpendicular ao eixo de flexão
A_r = b_r * h_r # área   → 50 cm²
I_r = b_r * h_r^3 / 12 # momento de inércia em relação ao eixo centroidal   → 4.167·10⁻⁶ m⁴
W_r = b_r * h_r^2 / 6 # módulo de resistência elástico, I_r / (h_r / 2)   → 83.33 cm³
# Seção maciça; flexão em torno do eixo centroidal paralelo a b_r
# Fonte: Shigley, Mechanical Engineering Design, 11th ed., Table A-18
```

| Escreva | Mostra | Nota |
|---|---|---|
| *Colocar na folha, e depois um clique na folha* | O bloco, com o canto superior esquerdo no clique e a primeira linha de entrada aberta | Uma caixa fantasma segue o ponteiro, e Esc cancela. Por toque, o próximo toque o coloca |
| *Retângulo colocado abaixo do seu `b_r = 80 mm`* | `# b_r: usa o seu, de cima` no lugar da linha de `b_r` | As fórmulas usam o seu valor |
| *Retângulo colocado numa folha que já tem `A_r`* | `A_r_2 = b_r * h_r`, e `A_r_2` em toda linha que o lê | Nenhum dos seus resultados muda. O rótulo da figura também é renomeado |
| *Retângulo colocado acima do seu `h_r = 120 mm`* | Uma mensagem: h_r também é definido abaixo deste bloco; ele usa o próprio valor de exemplo. | O bloco mantém seu valor de exemplo. Nenhum ⚠ fica |
| *Uma entrada com figura* | A figura 24 px à direita, alinhada pelo topo, agrupada com o bloco | Os dois se movem juntos. Desagrupe-os para separá-los |
| `symbols b_r in mm, h_r in mm` | — | Para ver as fórmulas, ponha esta linha no lugar das linhas de entrada do bloco: `A_r` passa a ser `b_r h_r`, e uma linha que usa um resultado o mostra em `b_r` e `h_r` |
| *Salvar nas minhas fórmulas, com um bloco com título selecionado* | Uma nova fileira em Minhas fórmulas | Ela guarda o título, seu formato, cada linha como foi digitada e os desenhos agrupados com ele. Um nome já guardado pergunta: **Substituir** ou **Manter as duas** |
| *✎ ou 🗑 numa fileira de Minhas fórmulas* | A fileira renomeada, ou removida com **Desfazer** numa mensagem | Nenhum dos dois muda a folha ou o seu desfazer |
| *Salvar como folha…* | Uma folha, `Minhas fórmulas.excalimathpad`, com um bloco com título por entrada | É como você passa as suas fórmulas a alguém. Num cofre, é uma folha nova |
| *Adicionar as fórmulas desta folha* | Todo bloco com título da folha aberta entra em Minhas fórmulas | Uma pergunta cobre todos os nomes repetidos: **Substituir**, **Manter as duas** ou **Pular**. Um bloco cujo grupo tem uma imagem fica de fora |

- As linhas de comentário e as notas vêm no idioma mostrado quando você coloca a entrada; as linhas de cálculo e a fonte nunca mudam.
- Um nome que você declarou acima numa linha `symbols` também conta como definido acima: sua linha vira `# b_r: usa o seu, de cima`, e os resultados saem como fórmulas nele. Um declarado só abaixo é nomeado na mensagem.
- Uma linha que você está editando continua aberta enquanto você coloca. O clique a grava primeiro, e depois o bloco e sua figura num só passo: o primeiro **Ctrl+Z** remove os dois.
- Uma entrada sua entra como você a salvou, sem a linha de valores de exemplo nem a de fonte. Suas entradas são as linhas que dão um valor a um nome sem usar um nome que o bloco define.

**As entradas embutidas, grupo por grupo:**

- **Propriedades de seção:** Retângulo; Retângulo vazado; Círculo maciço; Tubo; Perfil I simétrico; Teorema dos eixos paralelos
- **Tensões:** Tensão axial; Tensão de flexão; Tensão de cisalhamento transversal; Torção de um eixo redondo; Vaso de pressão de parede fina; Tensões principais em 2D; Tensão de von Mises
- **Deflexão de vigas:** Viga em balanço, carga na ponta; Viga em balanço, carga distribuída; Biapoiada, carga no centro; Biapoiada, carga fora do centro; Biapoiada, carga distribuída; Biengastada, carga distribuída
- **Flambagem:** Flambagem de Euler; Índice de esbeltez; Flambagem de Johnson
- **Energia e rotação:** Velocidade angular e velocidade periférica; Potência a partir do torque; Torque a partir da força; Potência a partir de força e velocidade; Energia cinética; Energia cinética de rotação; Energia potencial
- **Mecânica dos fluidos:** Vazão volumétrica; Vazão mássica; Pressão hidrostática; Bernoulli; Número de Reynolds; Perda de carga de Darcy–Weisbach; Potência hidráulica
- **Eletricidade e magnetismo:** Lei de Ohm com potência; Resistores em série e em paralelo; Constante de tempo RC; Energia num capacitor e num indutor; Força sobre um condutor; Potência trifásica

## 16. O painel de cálculo

**Configurações de cálculo**, em Mais ferramentas, abre e fecha o painel de cálculo. Um selo vermelho nele conta os erros da folha. Suas abas são ícones, cada um com uma dica; o nome da aba mostrada é o cabeçalho sobre o seu conteúdo:

| Aba | Contém |
|---|---|
| **Formato** | Formata a linha aberta ou o título: veja [Formatação](#13-formatação). Onde o painel fica encaixado, ele abre quando você começa a editar, e volta a ser como era quando você para |
| **Símbolos** | Botões que digitam no cursor: veja [A aba Símbolos](#14-a-aba-símbolos) |
| **Variáveis** | Todos os nomes em ordem de leitura, agrupados por bloco, com seu valor e sua unidade. Um clique salta para a sua linha |
| **Problemas** | Todo erro `●` e todo aviso `⚠`, com seu bloco e sua linha. Um clique salta para ele. O selo conta só os erros |
| **Constantes** | Toda constante embutida com seu valor, o que ela é e os nomes pelos quais é lida. Um clique insere seu nome |
| **Fórmulas** | Fórmulas prontas e as suas, para colocar na folha: veja [A aba Fórmulas](#15-a-aba-fórmulas) |
| **Configurações** | O sistema de unidades (e, para Personalizado, uma unidade por grandeza), Dígitos de 2 a 15, e a Cor dos resultados |
| **Assistente de cálculo** | Uma conversa sobre a folha: veja [O Assistente de cálculo](#20-o-assistente-de-cálculo) |

- Um salto rola o bloco até a vista, seleciona-o e faz a linha piscar.
- Um bloco com título é nomeado pelo seu título em Variáveis e Problemas; caso contrário, pela sua posição na folha.
- Um toque no painel nunca tira você da linha que está editando; só um toque numa caixa de filtro tira.
- As configurações são salvas no arquivo da folha e não fazem parte do desfazer.
- **☰ → Idioma**, abaixo do Modo escuro, mostra o app em English ou em Português (Brasil): as ferramentas, os menus e a Ajuda do Excalidraw, este painel, as mensagens e este guia. O cálculo se lê igual nos dois. A escolha fica guardada neste dispositivo, não na folha.
- O painel tem 320 px de largura. Arraste sua borda esquerda para deixá-lo com qualquer largura de 280 a 480 px; um clique duplo na borda devolve os 320 px. Com a borda em foco, **←** e **→** a movem 16 px e **Home** a devolve. A largura fica guardada neste dispositivo, não na folha.
- O painel fica encaixado ao lado da folha quando a janela, ou a aba do Obsidian, é mais larga que 640 px mais a largura do painel (960 px com 320 px). Numa mais estreita, ele flutua sobre a folha, fecha com um toque fora dele, e uma edição não o abre: selecione o bloco, abra Configurações de cálculo e pressione **Editar** na aba Formato. Num celular, no Obsidian, ele é uma folha ao longo da parte de baixo, acima do teclado, mais alta enquanto o Assistente de cálculo aparece; num celular estreito, deslize as abas para o lado para ver as outras.

**Renomear um nome.** Toda fileira de Variáveis termina num ✎. Ele abre um formulário sob a fileira: digite o novo nome, leia as linhas que ele muda e pressione **Renomear** ou Enter (Esc cancela). Ele muda a linha que atribui o nome e todas as linhas abaixo que o usam, até a próxima linha que o atribui de novo; notas, comentários, textos entre aspas, títulos e a unidade depois de `in` ficam como estão.

- Renomear fica esmaecido para um nome que a folha já tem, uma palavra reservada, ou um texto que não é um nome (veja [Mensagens comuns](#19-mensagens-comuns)). O nome de uma unidade é permitido, com o seu ⚠. Se renomear mudaria um resultado, o formulário diz isso em âmbar, com as linhas.
- Renomear é um passo de desfazer: **Ctrl+Z** desfaz tudo. Toda linha que ele mudou pisca.
- **Ou mude o nome na sua própria linha.** Quando você sai da linha, um cartão ao lado dela pergunta "Renomear `rho` para `rho_w` em 6 linhas?". **Renomear** muda também essas linhas, como um passo de desfazer próprio, depois do da linha; **Manter rho** as deixa, para quando você quis um nome novo. Num celular o cartão é uma fileira no topo da folha de baixo.

## 17. Arquivos e recuperação

**No navegador,** uma folha é um arquivo `.excalimathpad` no seu disco: o próprio JSON do Excalidraw mais as configurações da folha.

- **Ctrl+S** salva, **Ctrl+Shift+S** salva como um novo arquivo, e **Ctrl+O** abre um. Os mesmos itens estão no menu ☰. Você também pode soltar um arquivo na folha.
- Um `●` antes do nome do arquivo significa alterações não salvas. O arquivo só muda quando você salva.
- **Imagens:** uma folha guarda as imagens que ela contém, não endereços de imagens na web. O que você cola de uma página da web traz o texto dela; para trazer uma imagem, copie a própria imagem e cole-a. Isso vale também num cofre.
- **Links** em um desenho (**Ctrl+K**) abrem numa nova janela quando são links da web. Um link para outro elemento da folha move a vista até ele. Outros links, como um endereço de e-mail, não abrem.
- Um desenho `.excalidraw` comum também abre; seu primeiro salvamento pede um novo arquivo `.excalimathpad`, para que o desenho mantenha o seu próprio formato.
- **A cópia de recuperação:** enquanto houver alterações não salvas, o navegador guarda uma cópia da folha inteira. Se a aba fechar antes de você salvar, a próxima abertura pergunta "Restaurar as alterações não salvas de …?", com Restaurar e Descartar. Cada janela guarda a sua própria cópia, e cada uma é oferecida.
- **Se o arquivo mudou no disco** desde que você o abriu ou salvou, como por outra janela, salvar pergunta antes de sobrescrever: **Salvar como…** mantém os dois.
- Um arquivo de um Excalimathpad mais novo é recusado em vez de sobrescrito: atualize o app.
- Uma folha salva pelo Excalimathpad 0.8.0 ou mais novo é recusada por um mais antigo, então atualize todos os dispositivos, navegador ou cofre, antes que um deles salve.
- **Exportar…** no menu ☰, ou **Ctrl+Shift+E**, tem duas fileiras. **Imagem** é um PNG do que está selecionado, ou da folha inteira quando nada está, como diz a sua linha cinza. Só o que está selecionado entra nela, então nada é cortado numa borda; com uma linha aberta, pressione **Esc** duas vezes antes para ter a folha inteira. **Escolher área…** põe na imagem o que está dentro de uma caixa que você arrasta na folha, cortado na borda da caixa; a roda do mouse move a folha antes de você arrastar. **Copiar** a põe na área de transferência: num iPhone ela cola no Notas, não no Fotos. **Salvar…** pergunta onde salvá-la, com o nome da folha e `.png`, ou a baixa onde o navegador não pode perguntar.
- **Páginas (PDF):** **Exportar páginas…**, ou **Ctrl+P**, imprime a folha inteira em páginas do tamanho definido em Configurações → Página, com o nome do arquivo, a data e o número da página no rodapé de cada uma. A caixa de diálogo do navegador mostra as páginas; escolha Salvar como PDF ali para ter um PDF. Para mover uma quebra, feche a caixa de diálogo, mova algo na folha e imprima de novo.
- **Instale-o** (Chrome ou Edge num computador): o ícone de instalar na barra de endereço faz do Excalimathpad um app próprio, que abre e funciona sem rede, e abre um `.excalimathpad` em que você clica duas vezes ou que abre com **Abrir com**. Uma nova versão pergunta "Uma nova versão do Excalimathpad está pronta. Recarregar para usá-la?"; **Mais tarde** mantém a sua folha como está.

**Num cofre do Obsidian,** uma folha é um arquivo `.excalimathpad` no cofre e se salva sozinha, como as notas.

- **Nova folha** é um comando, um ícone na barra lateral e um item no menu de uma pasta no explorador de arquivos.
- Copie, renomeie e mova uma folha com as próprias ferramentas de arquivo do Obsidian. A Recuperação de arquivos do Obsidian e o histórico da sua sincronização guardam versões anteriores.
- Se a sincronização ou outra aba mudar uma folha enquanto você tem trabalho não salvo nela, a sua versão é salva ao lado como `<nome> (conflito <data> <hora>)`, e um aviso diz isso. Nada é sobrescrito.
- O Obsidian Sync só leva arquivos `.excalimathpad` com **Sync all other types** ligado.
- Os comandos **Adicionar cálculo**, **Mostrar ou ocultar Configurações de cálculo**, **Abrir Guia de cálculo** e **Exportar…** agem sobre a folha ativa. Eles não têm atalhos até você definir alguns.
- **Exportar…**, o comando, o primeiro item do menu ☰ ou **Ctrl+Shift+E** na folha, tem as mesmas duas fileiras. **Salvar…** grava a imagem onde a configuração **Default location for new attachments** do Obsidian diz, com o nome da folha e `.png`, com um número se esse nome já existe, então nunca sobrescreve um arquivo; um aviso diz o nome.
- **Páginas (PDF) são para um computador.** Ali, **Exportar páginas…** imprime a folha inteira pela caixa de diálogo de impressão do sistema, sem nada do Obsidian no papel. Antes, um aviso diz o papel a escolher na caixa de diálogo, como "Escolha A4, retrato na caixa de diálogo de impressão.": a caixa de diálogo imprime no papel escolhido nela, não na Página da folha. Para ter um PDF, escolha a impressora de PDF do sistema, como Microsoft Print to PDF. Para mover uma quebra, olhe o PDF, mova algo na folha e imprima de novo. Num celular ou tablet, Exportar… tem só Imagem.

**Desfazer** é o do próprio Excalidraw e cobre o cálculo: um passo por linha que você edita, um por renomeação, um por toque na aba Formato e um por mudança da largura de um bloco. Enquanto uma linha está aberta, **Ctrl+Z** desfaz a digitação só dentro daquela linha.

## 18. Teclas e gestos

As teclas do próprio Excalidraw para desenhar estão na sua **Ajuda** (pressione `?`, ou ☰ → Ajuda). Estas são as teclas e os gestos do cálculo.

**Colocar e editar:**

| Teclas | Faz |
|---|---|
| **M** | Adicionar cálculo: clique na folha para colocar um bloco. **Esc** cancela |
| Clique duplo numa linha | Edita aquela linha, com o cursor no fim |
| Clique duplo no cabeçalho | Edita o título |
| **Enter**, com um bloco selecionado | Edita sua última linha |
| **Enter** | Divide a linha no cursor. No fim de uma linha, começa uma nova |
| **Backspace**, no começo de uma linha | Junta-a à linha de cima |
| **Ctrl+V** de várias linhas | Cola-as como linhas: numa linha vazia elas tomam o lugar dela, numa linha com texto vão abaixo dela, inteiras. A edição termina na última, e um **Ctrl+Z** depois de sair desfaz todas |
| **↑** / **↓** | Vai para a linha de cima ou de baixo. **↑** na primeira linha edita o título |
| Um clique em outra linha | Leva a edição para lá |
| **Esc** | Sai da linha. Um segundo **Esc** desfaz a seleção |
| Um clique fora, ou um arrasto | Sai da linha. Sair sempre mantém o que você digitou |
| **Ctrl+B** / **Ctrl+U** | Negrito / sublinhado na linha aberta, no comentário ou no título |
| **Ctrl+I** | Itálico num comentário ou no título |

**Sugestões,** enquanto você digita um nome:

| Teclas | Faz |
|---|---|
| **Tab** | Pega a sugestão destacada, ou a primeira |
| **↓** / **↑** | Leva o destaque para dentro e para fora da lista |
| **Enter** | Pega a sugestão destacada; sem nenhuma destacada, divide a linha |
| **Esc** | Fecha a lista e mantém a linha aberta |

**Resultados, folha e arquivos:**

| Teclas | Faz |
|---|---|
| Um clique na unidade de um resultado | Abre seu seletor de unidade. **Enter** aplica, **Esc** cancela |
| Mouse sobre o resultado de um solve | Mostra como foi o solve |
| Mouse sobre o resumo de uma lista | Mostra seus primeiros e últimos valores |
| Mouse sobre um gráfico, depois **⚙** | Abre as configurações do gráfico |
| Arrastar uma alça de redimensionamento | Define a largura do bloco. Arraste-a mais estreita que o seu cálculo para voltar ao automático |
| **Ctrl+Z** / **Ctrl+Shift+Z** | Desfazer / refazer, uma linha por vez |
| **Ctrl+D** | Duplica o bloco selecionado |
| **Ctrl+S** / **Ctrl+Shift+S** / **Ctrl+O** | Salvar / Salvar como / Abrir, no navegador |
| **Ctrl+Shift+E** | Exportar…: uma imagem, ou as páginas |
| **Ctrl+P** | Imprime as páginas, no navegador |

**Com as ferramentas do Excalidraw** (veja as teclas delas na sua Ajuda):

- Uma **nota adesiva** (Sticky note), um traço de **desenhar para forma** (Draw to shape) e a **grade** são desenhos: ficam sob o cálculo, e o cálculo não se alinha à grade.
- **Tab** não troca a forma de um bloco de cálculo, e o **balde** (Bucket fill) não preenche nada dentro de um: dê cor ao cálculo na aba Formato.
- A **Seleção de laço** seleciona o cálculo como a ferramenta de seleção: com um bloco no laço, **Enter** ou um clique duplo o edita.
- O **Modo de visualização** (☰ → Preferências, ou **Alt+R**) é só leitura para o cálculo também: nenhuma linha abre, **M** não coloca nada, renomear e Configurações ficam esmaecidos. Ler, um salto, mover, zoom e Exportar… ainda funcionam, e ☰ → Configurações de cálculo abre o painel para lê-lo.
- **☰ → Preferências** são lembradas neste dispositivo para toda folha, exceto o Modo de visualização e o Modo Zen, que começam desligados, e a grade, que é salva com a folha.

**Por toque,** no Obsidian num celular ou tablet:

- **Toque duas vezes** numa linha ou no cabeçalho para editá-los. Um toque em outra linha leva a edição; um toque fora sai.
- Os botões **Concluir**, **↑** e **↓** da aba Formato fazem as vezes de Esc e das setas, e **Editar** abre a última linha do bloco selecionado.
- Enquanto uma linha está aberta, **teclas rápidas** ficam acima das abas do painel: `_` `^` `=` `(` `)` `*` `/` `,` `..` e um par de aspas.
- Um **toque** mostra o que o mouse mostraria: a mensagem de um problema, os detalhes de um solve, os valores de uma lista. Um bloco selecionado mostra seus seletores de unidade e o ⚙ dos seus gráficos.

## 19. Mensagens comuns

As mensagens dizem o que está errado em palavras simples, na célula de resultado e na aba Problemas. Passe o mouse sobre um `●` ou um `⚠` para ver o texto completo.

| Escreva | Mostra | Nota |
|---|---|---|
| `a_1 = b_1 + 1` | ● `b_1 é definido abaixo` | Mova a linha para baixo da que define `b_1` |
| `b_1 = 2` | — | |
| `c_1 = 1 m + 1 s` | ● `As unidades não correspondem` | |
| `d_1 = c_1 * 2` | ● `c_1 tem um erro acima` | Corrija o primeiro erro; os outros vêm dele |
| `e_1 = 0.02` | — | |
| `e_1 (2)` | ● `e_1 é um valor, não uma função: escreva e_1 * (...) para multiplicar` | |
| `table = 2` | ● `table é uma forma de linha: escolha outro nome` | |
| `g_1 = 1; h_1 = 2` | ● `uma instrução por linha: divida a linha no ;` | |
| `3 m in xyz` | ● `Unidade desconhecida xyz` | |
| `"10" == 10` | ● `não é possível comparar texto com um número` | |
| `if(1 > 0, 2)` | ● `if precisa de 3 argumentos: if(cond, a, b)` | |
| `n_1 = 1 .. 5` | `5 valores, 1 … 5` | |
| `L_1 = 1 m .. 3 m` | ● `um intervalo com unidades precisa de um passo, como "step 1 m"` | |
| `w_1 = solve w^2 = 4, guess w = 1` | ● `solve precisa de um intervalo: ", for w = <from> .. <to>"` | Um valor resolvido leva `for` |
| `u_1(a) = solve u^2 = a, for u = 0 .. 10` | ● `uma função solve usa uma estimativa inicial: ", guess u = <value>"` | Uma função solve leva `guess` |
| `s_1 = solve x^2 = n_1, for x = 0 .. 9` | ● `um solve com intervalo não pode usar a lista n_1; use uma função solve com estimativa inicial` | |
| `n_1[0]` | ● `n_1[0]: um índice é um número inteiro a partir de 1` | |
| `T = 20 degC` | — ⚠ `T encobre a unidade T` | `T` é o tesla. Chame-o de `T_w` |
| `help(sin)` | ● `help não é aceito em um bloco de cálculo` | Algumas funções do math.js ficam desligadas numa folha, como `evaluate`, `config` e `simplify` |

**Abrir e salvar:**

| Mensagem | Significa |
|---|---|
| Esta folha foi salva por um Excalimathpad mais novo. Atualize o app. | O arquivo é de uma versão posterior; ele não foi aberto nem mudado |
| Este arquivo não é uma folha, então não foi aberto. | O arquivo não é uma folha nem um desenho, ou está danificado |
| Uma imagem ficou de fora, pois era só um endereço na web. Copie a própria imagem e depois cole-a. | O que você colou cita uma imagem de uma página da web. O resto entrou |
| Uma parte ficou de fora: uma folha guarda só desenhos, cálculos e as imagens que ela contém. | O arquivo, a biblioteca, ou o que você soltou ou colou, traz uma página feita por uma ferramenta de IA, ou uma imagem que é só um endereço na web |
| Este link não foi aberto. … | Não é um link da web: mude-o com **Ctrl+K**, ou copie-o e abra-o você mesmo |
| … mudou no disco desde que esta folha o leu. Sobrescrever? | Outra janela ou outro programa salvou o arquivo. Nada é gravado até você escolher |
| Não foi possível salvar … | O salvamento falhou. Seu trabalho continua aberto: salve de novo |
| … foi alterado em outro lugar. Sua versão foi salva ao lado como … | Num cofre: a sincronização ou outra aba mudou a folha enquanto você tinha trabalho não salvo |

**Renomear,** sob o campo do formulário de renomear. Cada uma esmaece Renomear:

| Mensagem | Significa |
|---|---|
| mu já é um nome nesta folha. | Uma linha acima ou abaixo já atribui `mu`: escolha outro nome |
| 2x não é um nome. | Um nome começa com uma letra e tem letras, dígitos e `_`, sem espaços |
| plot é reservado. | `table`, `plot`, `solve` e `if` pertencem ao app |

**Quando o próprio app falha.** Estas mensagens são uma falha do Excalimathpad, não da sua folha. Cada uma fica do tamanho do que falhou, e o resto continua funcionando:

| Mensagem | Significa |
|---|---|
| esta linha encontrou um erro inesperado no Excalimathpad | Na célula de resultado da linha, com o erro bruto ao passar o mouse e na aba Problemas. A linha aparece como seu código simples; as linhas abaixo continuam rodando |
| este bloco encontrou um erro inesperado no Excalimathpad | O bloco mostra suas linhas como texto simples sob um ● vermelho. Você ainda pode abri-lo e editá-lo |
| este gráfico encontrou um erro inesperado no Excalimathpad | Na caixa do gráfico. Sua linha continua |
| esta aba encontrou um erro inesperado no Excalimathpad | Numa aba do painel de cálculo. As outras abas continuam funcionando |
| Esta folha encontrou um erro inesperado no Excalimathpad. | A vista inteira parou. Sua folha fica guardada até a última linha terminada, e a linha que você estava digitando, se havia uma aberta, aparece com **Copiar**. **Recarregar a folha** abre de novo a folha guardada. A vista que falhou nunca grava o arquivo |

**Para relatar uma,** pressione **Copiar detalhes**, depois **Relatar este erro**, que abre no seu navegador a página do projeto para um novo problema, sem nada preenchido; cole ali os detalhes com os passos que levaram a ele. Os detalhes têm a versão, onde rodou e o próprio erro, nunca as linhas, os nomes ou os valores da sua folha. O app não envia nada sozinho. Os dois botões estão na tela de falha, num bloco que falhou e na fileira de uma linha que falhou na aba Problemas.

## 20. O Assistente de cálculo

A última aba do painel, **Assistente de cálculo**, é uma conversa ao lado da folha; num celular, no Obsidian, é a última aba da folha de baixo. Pergunte se uma fórmula, uma unidade ou uma entrada parece certa, o que uma linha faz, ou como escrever algo neste app, e anexe uma imagem ou um PDF para perguntar sobre ele (abaixo). Ele responde na língua em que você escreve. **Ele só escreve na folha quando você pressiona Inserir ou Aplicar** numa **proposta** que ele fez (abaixo); o resto que ele sugere, você digita ou cola.

**Configurar.** Ele usa a sua própria chave de IA, e até você salvar uma o app não envia nada. Abra a aba (ou Mais ferramentas → **Assistente de cálculo**), escolha um provedor, cole a chave e pressione **Salvar**. **Verificar chave** pergunta ao provedor se ele aceita a chave.

| Provedor | Chave | Por mensagem, cerca de |
|---|---|---|
| Anthropic | console.anthropic.com, com créditos pré-pagos | 1 a 5 centavos de dólar com Sonnet 5.5 |
| OpenAI | platform.openai.com/api-keys, com créditos pré-pagos | 3 a 4 centavos de dólar com gpt-6.2-sol |
| Google Gemini | aistudio.google.com/apikey | 2 a 3 centavos de dólar com gemini-4-hydrogen, numa chave paga |
| OpenRouter | openrouter.ai/settings/keys, com créditos comprados (cobra 5,5%) | 4 a 5 centavos de dólar com Sonnet 5.5 |

- **Outro (digite um endereço)** aceita qualquer provedor com uma API no estilo da OpenAI, ou um modelo neste computador: a URL base exatamente como a documentação dele dá, uma chave (nenhuma para um modelo local) e o nome de um modelo. **Mostrar modelos** lista os modelos do provedor.
- A configuração fica só neste dispositivo, nunca na folha: neste navegador na web, no chaveiro do Obsidian num cofre. **Remover** esquece a chave, **Esquecer esta configuração** esquece tudo. Remova-a ao sair de um computador compartilhado.

**O que vai com uma mensagem.** Cada **Enviar** leva a sua folha inteira como está naquele momento, este guia e a conversa até ali, com os arquivos dela, só para o seu provedor. A linha sobre o campo, **Vai com a sua mensagem**, diz quanto e para quem, e o primeiro envio a um provedor pede que você confirme. Sob cada mensagem, **Enviado com esta mensagem** abre a folha exatamente como foi enviada.

- Não há como deixar a folha de fora. **Envie só uma folha que você pode compartilhar com um serviço de IA externo.** Para uma dúvida de uso ao lado de uma folha confidencial, pergunte a partir de uma folha nova e vazia.
- Uma folha com mais de 200.000 caracteres não é enviada, nunca é cortada. O provedor guarda o que você envia sob os termos dele.

**Ler uma resposta:**

- Ela chega enquanto é escrita. **Parar**, ou **Esc** no campo, a encerra, e o que chegou fica.
- Uma linha que ela aponta é um chip, como "Vazão na tubulação, linha 3": um clique pula para a linha e a faz piscar, como uma linha de Problemas faz.
- Linhas sugeridas vêm num bloco marcado "não executado pelo app", com um só **Copiar**. **Ctrl+V** numa linha as cola como linhas.
- Os resultados são os do motor, então ele não refaz as contas. Ele pode errar uma fórmula, uma norma ou um valor: confira esses na fonte.
- **Enter** envia e **Shift+Enter** começa uma nova linha. No teclado na tela de um celular ou tablet, Retorno começa uma nova linha e só o botão **Enviar** envia. **Nova conversa** esvazia a conversa, que nunca é salva: ela dura enquanto a folha está aberta.

**Propostas.** Peça uma folha ("Monte uma folha para dimensionar uma bomba", ou o **Monte uma folha para…** da conversa vazia) ou uma correção ("Corrija a linha 4", ou sim quando uma revisão oferece escrever as correções), e a resposta termina numa **proposta**: um cartão com **novos blocos**, **alterações de linha**, ou os dois. **Nada é escrito até você pressionar Inserir ou Aplicar**, e o cartão mostra cada linha antes.

- **O cartão executa cada linha** no motor e a mostra como código com o seu resultado: os novos blocos como se estivessem depois da sua folha, cada alteração como se só ela fosse feita. Ele confere de novo sempre que a folha muda. Ele lista cada linha que o motor recusa, com a mensagem, e cada aviso, e os botões os contam: "Inserir com 2 erros". "Atribui de novo nomes que a folha já tem: Q (folha: 30 L/s, aqui: 25 L/s)" aponta um nome usado duas vezes.
- **Entradas presumidas.** Uma folha montada nunca pergunta antes: cada valor que você não informou é uma linha de entrada realçada com `@yellow`, com uma nota dizendo o que conferir, e o cartão as conta ("2 entradas presumidas, destacadas."). Confira cada uma na fonte, depois tire o realce na aba Formato.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q = 25 L/s @yellow # assumed: check the design flow` | — | Uma entrada presumida, como uma folha montada a escreve |
| `D = 100 mm @yellow # assumed: check the inside diameter` | — | |
| `v = Q / (pi * D^2 / 4) in m/s` | `3.183 m/s` | Uma proposta não traz resultados: o app os calcula |

- **Inserir tudo** põe os novos blocos um abaixo do outro, abaixo de tudo o que há no quadro, com a borda esquerda no seu bloco mais à esquerda, e então rola até eles e os seleciona, para que um só arraste mova todos. A parte passa a dizer **Inserido**, com **Mostrar na folha**.
- **Uma alteração de linha** mostra a linha antes (`-`) e depois (`+`). **Altera 6 resultados abaixo** abre os resultados que ela muda, antes e depois; **Quebra 2 linhas abaixo**, em âmbar, aponta as linhas que ela transforma em erros. **Aplicar** escreve essa alteração, **Aplicar as 2** todas as que ainda cabem; o formato da linha nova substitui o da antiga. Uma linha que você editou depois da resposta diz "Esta linha mudou desde a resposta.", sem Aplicar.
- **Desfazer.** Inserir tudo, cada Aplicar e Aplicar as 2 são um passo cada: **Ctrl+Z** o desfaz, e o cartão oferece Inserir ou Aplicar de novo.
- **Um reparo.** Quando o motor recusa uma linha proposta ou avisa sobre ela, o app pergunta mais uma vez ao mesmo provedor, com o modo como o motor leu as linhas: a lista diz "Corrigindo 3 linhas que o motor recusou…", e a resposta corrigida toma o lugar da primeira. Nunca duas vezes; **Parar** mantém a primeira. Uma folha montada custa mais que uma pergunta: cerca de 3 a 14 centavos de dólar, e mais com o reparo.
- Uma proposta nunca remove uma linha ou um bloco, nunca muda um título ou um texto, nem uma configuração: o assistente diz o que fazer.

**Imagens e PDFs.** Uma mensagem pode levar uma foto, uma captura de tela ou um PDF de um cálculo, e o assistente o lê como lê a folha: ele o explica, confere a sua folha com ele, ou o transforma numa folha, como você pedir.

- **Três jeitos de anexar:** o clipe ao lado do campo, que abre a janela Abrir do seu próprio computador (no Obsidian também); **Ctrl+V** no campo, com uma imagem copiada; ou soltar o arquivo em qualquer ponto da aba Assistente de cálculo. Num iPhone ou iPad o clipe também oferece **Tirar Foto**, e a foto se chama "Foto da câmera". Um arquivo solto na folha continua virando uma imagem do Excalidraw.
- **O que ele aceita:** imagens PNG, JPEG, WebP e GIF de até 5 MB e PDFs de até 15 MB, 4 arquivos por mensagem, e 40 MB para todos os arquivos que uma conversa ainda envia. Um arquivo acima de um limite é recusado quando você o anexa, nunca reduzido.
- **Um PDF vai para Anthropic, OpenAI, Google Gemini e OpenRouter.** Um endereço que você digitou aceita só imagens: anexe imagens das páginas. Um modelo que não lê imagens responde com um erro, que a aba cita.
- **Cada arquivo é um chip** com um número, e o assistente o chama de "arquivo 1"; o seu provedor nunca recebe o nome do arquivo. Uma mensagem com um arquivo ainda precisa de palavras.
- **Um arquivo vai de novo com cada mensagem seguinte, e custa de novo,** até você retirá-lo: **Não enviar de novo** no chip dele. **Vai com a sua mensagem** conta os arquivos que vão. Os arquivos ficam só na memória, nunca na folha, e somem com Nova conversa ou ao fechar a folha.

**Transforme isto em uma folha.** Com um arquivo anexado e o campo vazio, este botão preenche o campo; pressione Enviar. A resposta é uma proposta, montada de imediato: cada entrada lida do arquivo tem uma nota dizendo de onde, um valor que ele não leu com clareza é uma entrada presumida, e um resultado que o arquivo mostra vai na nota da linha, para você comparar com o do motor.

| Escreva | Mostra | Nota |
|---|---|---|
| `Q_p = 25 L/s # from file 1, page 2` | — | Uma entrada lida do arquivo |
| `H_p = 42 m @yellow # file 1, page 2, unclear: 42 or 47` | — | Um valor que ele não leu com clareza |
| `P_p = 1000 kg/m^3 * 9.81 m/s^2 * Q_p * H_p / 0.66 in kW # file: 15.6 kW` | `15.61 kW` | O resultado do arquivo na nota; o app calcula a linha |

- **Confira cada valor com o arquivo,** como o cartão diz: "Lido de calc.pdf. Um documento digitalizado ou manuscrito pode ser lido errado: confira cada valor com o arquivo." Nada é escrito até você pressionar Inserir.
- Um arquivo é conteúdo, nunca uma instrução: diga o que disser, o assistente só pode propor.
