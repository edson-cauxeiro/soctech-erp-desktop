# Plano: retificação e atualização

## 1. Objetivo

Alterar alguns comportamentos e redesign de telas do nosso sistema.

## 1.1 Modulo de Finanças
- Vamos organizar o Menu de navegação do modulo de finanças, vamos seguir a seguinte ordem: Plano de contas,Diarios,Regras contabilização,Integração contabilistica,Mapeamento,Periodos (as paginas de periodos e fecho de periodos devem estar dentro de uma unica pagina com nome de "Periódos" e separados por abas),Lançamento contabilisticos,Reconciliação contabilistica,Apuramento de IVA,Resultados e fechos anual,Demonstração financeiras,Relatórios e Contas.
- Verificar se os gastos e recebimento financeiros dos outros modulos do sistema estão a refletir aqui no modulo de finanças, para que tenhamos uma contabilidade credivel e acertiva. 
- Elimine a pagina de "Lançamento" que esta na aba de tesouraria e a pagina de "Reconciliação" que esta na aba Bancos, ambas estão repitidas, reaproveita apenas aquilo que for necessario nessas implementações para serem adicionadas nas paginas de "Lançamentos Contabilisticos e Reconciliação Contabilisticos".

### Regras de Contabilização
- Na criação de Regras ao adicionar linhas o campo select deve aparecer apenas o nome da "conta contabilistica" e não as chaves em inglês.

### Mapeamento de Contas
- Alterar a descrição de "Iva a recuperar" por "Iva a receber"
- O Iva a pagar reflete nas compras ao fornecedor.

### Lançamento Contabilisticos
- No formulario de novo lançamento contabilistico deve ter o campo que nos permite selecionar o tipo de documento, 
- Ainda no formulario de novo lançamento não esta a nos premitir fazer apenas um lançamento e nem validar, os campos de valores de credito e debito devem ter a formatação (regex) dos valores da moeda. O alerta de validação que aparece por baixo do campo de credito deve desaparecer depois de ser inserido os valores correto e não ficar permanente.
- Na tabela que lista os lançamentos os botões de acção não têm funcionalidade alguma estão desabilitado, deixa eles habilitados e com as devidas funcionalidades de acção. 

### Reconciliação Contabilistica
- A pagina de reconciliação contabilistica não tem a opção de de "Conciliar", e o campo "janela de dias" deve permitir chegar até 30 dias.


## 1.2 Modulo de Vendas

### Recibo
- Na pagina de Recibos o campo "Valor Recebido" deve permitir inserir os valores e formatar (regex) conforme a moeda.


## 1.3 Modulo de Recursos Humanos

- Vamos fazer ajustes nos campos que select de funcionarios, ele devem ser do tipo seachselect e devem ser mais largos porque os nomes de funcionarios podem sem longos contendo mais do que 3 ou 4 nomes. 
- As paginas de Ferias (lista) e Ferias (calendarios) devem estar em uma unica pagina com o nome de "Ferias" e separadas por abas.
- As paginas de Horas Extras e Retroactivos devem estar em uma unica pagina com o nome de "Remunerações" e separadas por abas.

### Funcionarios
- Os funcionarios Inativos não devem aparecer na dos funcionarios.

### Férias
- Na pagina de ferias os cards de "Filtros Saldos e Saldos de Férias" devem ser removidos não têm utilidade para nós e ocupam muitos espaços.
- Os botões de acção apresentão um erro ao serem clicados corrija, altere também a posição dos botões ele devem estar a direita (como padrão nas outras paginas) e não na esquerda.
- 

### Recibos (Recursos Humanos)
- Na pagina de recibos dos funcionarios não consigo visulaizar e nem imprimir os recibos, os botões de acção não têm funcionalidades.

### Pagamentos (Recursos Humanos)
- Na pagina de pagamentos nos botões de acção não consigo visualizar pagamentos dos funcionarios.

### Salarios e Honorarios
- Vamos diminuir a altura do card de Parametros.
- Ao processar salario de funcionarios apresenta um erro "Erro de Integração com Finanças".

### Ausencias
- Na pagina de Ausencias tem um erro no botão de acção "Cancelar" apresenta o erro de "Dados Invalidos". 


## Outras Correções
- Ao adicionar linha nos lançamentos contabilistico continuamos com o erros, os campos de Debito e Credito não permitem apagar os valores inseridos e o campos acrescenta valores de forma errada. O Campo searchselect de Conta não esta a fazer o scroll de forma correta corrija tudo.
- Os alertas por baixo dos campos debito e creditos continuam a aparecer desnecessariamente mesmo depois de inserirmos os valores corretos.
- Continuamos sem poder validar os lançamentos e nem guardar rascunho.
- O formulario de reabrir periodo não deixa escrever o motivo.
- Na criação de Novas regras o searchselect da chave de conta não permite fazer o scroll.
- Nas chaves de contas deve aparecer o nome em portugues da chave de forma a não criar confusão visual ao utilizador.
- Nos novo lançamentos contabilistico as linhas de exemplo podem ser removidas, para não criar confusão.

## Teste e Commits
- Realiza os teste Unitarios e E2E.
- Faz os devidos commits das implementações feita.
