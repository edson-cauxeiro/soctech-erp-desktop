# Plano: retificação e atualização

## 1. Objetivo

Alterar alguns comportamentos e redesign de telas do nosso sistema.

## Outras Correções
- Ao adicionar linha nos lançamentos contabilistico continuamos com o erros, os campos de Debito e Credito não permitem apagar os valores inseridos e o campos acrescenta valores de forma errada (remove o regex). O Campo searchselect de Conta não esta a fazer o scroll de forma correta corrija tudo.
- Os alertas por baixo dos campos debito e creditos continuam a aparecer desnecessariamente mesmo depois de inserirmos os valores corretos.
- Continuamos sem poder validar os lançamentos e nem guardar rascunho.
- O formulario de reabrir periodo não deixa escrever o motivo.
- Na criação de Novas regras o searchselect da chave de conta não permite fazer o scroll.
- Nas chaves de contas deve aparecer o nome em portugues da chave de forma a não criar confusão visual ao utilizador.
- Nos novo lançamentos contabilistico as linhas de exemplo podem ser removidas, para não criar confusão.
- O campo de dias na pagina de ferias (nova marcação e listas) deve ser numero inteiro e positivo, sem virgulas.
- As ferias rejeitadas ou canceladas não devem aparecer na lista de ferias.
- Analisa os erros que estão na sessão-caixa e corrija, coloca também a opção de  visualizar e ocultar caixas.
- Na pagina de pagamentos nos botões de acção não consigo visualizar pagamentos dos funcionarios.
- 

## Teste e Commits
- Realiza os teste Unitarios e E2E.
- Faz os devidos commits das implementações feita.