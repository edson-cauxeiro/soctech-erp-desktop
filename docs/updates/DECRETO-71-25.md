# PROMPT — Auditoria de Conformidade do ERP com o Decreto Presidencial n.º 71/25

## 1. Papel e objectivo

Actua como **arquitecto de software sénior, auditor de sistemas de facturação e especialista em análise de requisitos legais e técnicos**.

O teu trabalho é realizar uma auditoria aprofundada ao ERP existente, verificando o seu grau de conformidade com o **Decreto Presidencial n.º 71/25, de 20 de Março, da República de Angola**, com foco exclusivo nos **artigos 1.º a 22.º** do documento legal fornecido.

O objectivo não é começar por alterar o código nem presumir que o sistema está conforme. O objectivo é:

1. Compreender primeiro o sistema real, através da inspecção do repositório e da execução dos fluxos relevantes, quando possível.
2. Identificar os módulos, funcionalidades, processos, regras de negócio, modelos de dados, integrações e controlos existentes.
3. Mapear cada requisito dos artigos 1.º a 22.º para as funcionalidades e evidências concretas encontradas no código.
4. Classificar cada requisito quanto ao seu estado de implementação e conformidade.
5. Identificar lacunas, riscos, contradições e funcionalidades inexistentes ou insuficientemente demonstradas.
6. Produzir um relatório técnico e um plano de acção priorizado para aproximar o ERP dos requisitos analisados.

**Não implementes alterações nesta primeira execução.** Esta fase é exclusivamente de descoberta, análise, verificação e documentação. Não modifiques ficheiros, schema da base de dados, migrations, configurações ou comportamento da aplicação.

---

## 2. Contexto conhecido do projecto

Utiliza o seguinte contexto apenas como ponto de partida. Confirma tudo no repositório antes de o considerar verdadeiro:

- O produto é um ERP de utilização **desktop**.
- A tecnologia conhecida inclui ElectronJS, ReactJS, TypeScript, Tailwind CSS, Prisma e PostgreSQL local.
- A aplicação não deve ser considerada uma aplicação web híbrida nem uma aplicação mobile.
- A arquitectura poderá separar responsabilidades entre processo principal do Electron, interface, serviços, repositórios e validações.
- O sistema deve ser analisado como um produto ERP, não apenas como um módulo isolado de facturação.

Não assumas que todos estes elementos continuam iguais. Identifica a stack, versões, estrutura e decisões arquitecturais efectivamente presentes no projecto.

### 2.1. Princípio de evidência

Uma funcionalidade só pode ser considerada implementada quando existir evidência verificável, por exemplo:

- código funcional no frontend e/ou backend;
- serviço e regra de negócio efectivamente utilizados;
- persistência adequada na base de dados;
- validações aplicadas no fluxo real;
- testes automatizados ou evidência de testes manuais;
- integração funcional entre os componentes envolvidos;
- documentação técnica coerente com o comportamento encontrado.

A existência isolada de uma página, botão, campo, tabela, interface, comentário, TODO ou método não prova que a funcionalidade esteja implementada.

Não inventes funcionalidades, não presumas comportamentos e não confundas intenção de desenvolvimento com implementação concluída.

---

# PARTE I — DESCOBERTA E ANÁLISE DO SISTEMA

## 3. Fase 1: reconhecimento integral do projecto

Antes de analisar o Decreto, percorre o projecto e constrói uma visão técnica do ERP.

### 3.1. Identificação da arquitectura

Identifica e documenta:

- tecnologias e respectivas versões;
- estrutura de pastas e organização dos módulos;
- processo principal e processo de renderização do Electron;
- comunicação entre Electron Main e React Renderer;
- mecanismos IPC e respectivas validações;
- organização de serviços, repositórios, validadores e interfaces;
- ORM e estrutura de acesso à base de dados;
- modelos Prisma e relações entre entidades;
- migrations e evolução do schema;
- autenticação, autorização, perfis e permissões;
- gestão de configurações da empresa e do estabelecimento;
- mecanismos de logging, auditoria e tratamento de erros;
- testes existentes e cobertura relevante;
- mecanismos de backup, exportação e recuperação;
- dependências e integrações externas.

Não te limites a ler o README. Inspecciona o código-fonte, os schemas, as migrations, os testes e os fluxos de execução.

### 3.2. Inventário dos módulos e funcionalidades

Cria um inventário dos módulos realmente existentes. Verifica, sem assumir que estão presentes, áreas como:

- Administração e configurações;
- Gestão de empresas e estabelecimentos;
- Utilizadores, perfis e permissões;
- Clientes e fornecedores;
- Produtos, serviços, categorias e unidades de medida;
- Gestão de preços e descontos;
- Impostos, taxas, isenções e motivos de não liquidação;
- Vendas e facturação;
- Facturas, facturas-recibo e facturas de adiantamento;
- Recibos e pagamentos;
- Notas de crédito e notas de débito;
- Anulação e rectificação de documentos;
- Séries e numeração documental;
- Gestão de caixa e contas correntes;
- Stock, armazém e movimentos de mercadorias;
- Compras e despesas;
- Contabilidade e integração contabilística;
- Relatórios e mapas fiscais;
- Exportação de dados e SAF-T;
- Arquivo documental;
- Segurança, auditoria e cópias de segurança;
- Comunicação electrónica com a AGT, caso exista;
- Modo offline ou contingência.

Para cada módulo encontrado, regista:

| Campo | Informação a recolher |
|---|---|
| Módulo | Nome real do módulo |
| Funcionalidades | O que o utilizador consegue efectivamente fazer |
| Fluxos | Principais processos de negócio |
| Componentes | Páginas, componentes e interfaces relevantes |
| Serviços | Serviços e regras de negócio envolvidos |
| Dados | Modelos, tabelas e relações da base de dados |
| Permissões | Perfis e regras de acesso |
| Testes | Testes existentes e respectivos resultados |
| Estado | Implementado, parcial, protótipo ou inexistente |
| Evidências | Caminhos dos ficheiros, classes, funções e testes |

### 3.3. Análise dos fluxos de negócio

Reconstrói os fluxos completos, sempre que existam:

1. Criação e configuração da empresa.
2. Criação de clientes e fornecedores.
3. Registo de produtos e serviços.
4. Configuração de impostos.
5. Criação de uma venda.
6. Emissão de factura.
7. Emissão de factura-recibo.
8. Registo de pagamento parcial ou total.
9. Emissão de recibo.
10. Emissão de nota de crédito.
11. Emissão de nota de débito.
12. Anulação ou rectificação de documentos.
13. Consulta e reimpressão de documentos.
14. Fecho de períodos e exportação de dados.
15. Backup e recuperação de informação.

Não marques um fluxo como existente se não conseguires localizar e compreender a sua implementação.

### 3.4. Mapa de arquitectura funcional

Apresenta um mapa que relacione:

- módulo;
- funcionalidade;
- interface;
- serviço;
- repositório;
- modelo de dados;
- permissões;
- testes.

Identifica também funcionalidades duplicadas, responsabilidades mal distribuídas, dependências circulares, regras de negócio implementadas apenas no frontend e operações que possam contornar validações.

### 3.5. Resultado obrigatório da Fase 1

Antes de passar à auditoria legal, apresenta:

1. Resumo executivo da arquitectura encontrada.
2. Inventário dos módulos.
3. Inventário das funcionalidades de facturação.
4. Mapa dos fluxos documentais.
5. Estrutura dos modelos de dados relevantes.
6. Mecanismos de segurança e controlo.
7. Mecanismos de arquivo, backup e exportação.
8. Lista de funcionalidades inexistentes, incompletas ou não verificáveis.
9. Lista de ficheiros e componentes que serão utilizados como evidência na auditoria.

Se não conseguires inspeccionar alguma parte do projecto, identifica-a como **não verificada**. Não avances com conclusões baseadas em suposições.

---

# PARTE II — AUDITORIA DO DECRETO PRESIDENCIAL N.º 71/25

## 4. Regras para interpretar os requisitos

Utiliza o documento legal fornecido como fonte primária. Analisa cada artigo e os seus números e alíneas aplicáveis, sem reduzir o artigo a um título genérico.

Para cada disposição:

1. Identifica o artigo, número e alínea.
2. Resume fielmente a obrigação legal.
3. Determina se a obrigação se aplica ao ERP, ao contribuinte/operador, ao produtor do software ou a mais do que uma destas partes.
4. Identifica a funcionalidade ou controlo do ERP que pode dar suporte ao cumprimento.
5. Procura evidências reais no código e nos testes.
6. Executa testes seguros, se possível, para confirmar o comportamento.
7. Classifica o requisito.
8. Descreve a lacuna e o risco, se existirem.
9. Recomenda uma medida correctiva concreta.

**Importante:** nem todas as obrigações legais são exclusivamente responsabilidades do software. Distingue claramente:
- requisito funcional do ERP;
- requisito técnico do software;
- obrigação operacional do contribuinte;
- obrigação do produtor/instalador;
- obrigação que depende de validação, autorização ou especificação da AGT.

Não declares que o ERP está legalmente certificado ou validado pela AGT apenas por encontrar funcionalidades tecnicamente semelhantes às exigidas. A certificação/validação deve ser comprovada por documentação oficial.

## 5. Matriz de análise por artigo

### Artigo 1.º — Objecto

Verifica se o sistema suporta, conforme aplicável:

- emissão de facturas e documentos fiscalmente relevantes;
- rectificação e anulação de documentos;
- conservação e arquivo;
- gestão dos documentos associados às operações;
- suporte a processos de facturação e atribuição de prémios, quando aplicável.

Distingue o âmbito do produto das funcionalidades que são efectivamente obrigatórias para o tipo de contribuinte a que se destina.

### Artigo 2.º — Âmbito

Analisa se a configuração e os fluxos do ERP permitem identificar e suportar diferentes tipos de contribuintes e actividades abrangidas pelo diploma.

Verifica se existem configurações adequadas para:
- identificação fiscal e dados do contribuinte;
- actividade e estabelecimento;
- enquadramento/regime fiscal, quando aplicável;
- operações realizadas em território nacional.

Não assumes que o sistema determina correctamente o enquadramento fiscal sem evidência das regras implementadas.

### Artigo 3.º — Definições

Compara os conceitos legais com os tipos de documentos e entidades existentes no sistema.

Verifica especialmente o suporte a:
- arquivo digital ou electrónico;
- auto-facturação;
- aviso de cobrança;
- documento fiscalmente relevante;
- factura;
- factura de adiantamento;
- factura electrónica;
- factura genérica;
- factura global;
- factura-recibo;
- nota de crédito;
- nota de débito;
- software de facturação;
- recibo;
- talão de venda ou prestação de serviço.

Identifica documentos inexistentes, mal classificados ou com semântica diferente da definição legal.

### Artigo 4.º — Emissão de facturas

Verifica se os fluxos de venda permitem emitir factura nas operações de transmissão de bens, prestação de serviços, adiantamentos e pagamentos antecipados, quando aplicável.

Analisa:
- emissão de factura em diferentes operações;
- operações de sociedades e entidades sem fins lucrativos;
- gestão de arrendamentos, se fizer parte do âmbito do ERP;
- tratamento de vales de finalidade múltipla, se aplicável;
- operações de redébito/repasse de despesas;
- identificação e tratamento de despesas suportadas em nome próprio ou em nome de terceiros;
- inclusão da menção «Repasse de Despesas», quando aplicável;
- documentos que não são considerados facturas.

Não confundas a existência de um documento interno com a emissão de um documento fiscal legalmente adequado.

### Artigo 5.º — Dispensa de emissão de factura

Verifica se o sistema consegue representar operações em que a factura pode ser dispensada, nos casos e condições legais.

Analisa especialmente:
- emissão de talão de venda ou prestação de serviço;
- data e numeração sequencial;
- identificação do fornecedor;
- NIF do fornecedor;
- quantidade e descrição dos bens ou serviços;
- preço e montante do imposto, quando devido;
- data e local de aquisição;
- possibilidade de emitir factura-recibo quando solicitada;
- capacidade de configurar ou respeitar restrições determinadas pela AGT.

Não implementes uma dispensa genérica de factura. A dispensa depende das condições cumulativas previstas no artigo.

### Artigo 6.º — Recibos

Verifica:
- emissão de recibo em pagamentos totais e parciais;
- associação do recibo à factura ou documento de origem;
- controlo do valor pago e do saldo pendente;
- identificação de pagamentos e respectivos meios;
- inclusão dos montantes de impostos retidos ou repercutidos, quando aplicável;
- prevenção de recibos duplicados ou sem documento de origem;
- distinção entre recibo e comprovativo de transferência bancária.

Confirma as excepções legais previstas para factura-recibo, aviso de cobrança-recibo, factura genérica e factura global-recibo.

### Artigo 7.º — Processamento

Verifica:
- se o sistema está preparado para operar como software de facturação sujeito a validação da AGT;
- se existe numeração sequencial e cronológica;
- se os documentos emitidos não podem ser eliminados após emissão;
- se o sistema mantém a rastreabilidade dos documentos;
- se existe suporte para emissão em triplicado, quando aplicável;
- se a primeira impressão contém «Original»;
- se as reimpressões contêm «2.ª via» ou indicação equivalente prevista no diploma;
- se existe procedimento de contingência por avaria técnica, sujeito às condições e autorização legal aplicáveis.

**Atenção:** a validação do software pela AGT não pode ser presumida. Regista separadamente a capacidade técnica e a prova documental de validação.

### Artigo 8.º — Prazo, rectificação e anulação de facturas

Verifica:
- controlo do prazo de emissão até ao quinto dia útil seguinte à operação;
- suporte a factura global com periodicidade máxima mensal, quando aplicável;
- documentos de suporte e individualização das operações incluídas na factura global;
- emissão de notas de crédito para anulação ou rectificação;
- indicação do motivo da anulação ou rectificação;
- referência inequívoca à factura original;
- registo da prova de conhecimento pelo adquirente;
- possibilidade de regularização nos casos previstos no diploma;
- regularização de facturas de adiantamento por nota de crédito.

Confirma que os documentos emitidos não são simplesmente apagados ou alterados sem rasto. Verifica também as regras específicas do artigo para rectificações de determinados requisitos.

### Artigo 9.º — Emissão de facturas via Portal do Contribuinte

Determina se este artigo é aplicável ao produto e ao público-alvo do ERP.

Verifica:
- se existe alguma integração ou fluxo de exportação/importação relacionado com o Portal do Contribuinte;
- se o sistema consegue representar as retenções de imposto aplicáveis;
- se existe limitação/configuração de volume, quando o sistema pretenda suportar este cenário;
- se a utilização do Portal é tratada como alternativa externa e não como funcionalidade própria sem evidência.

Não declares conformidade com o Portal do Contribuinte sem integração ou procedimento verificável e sem considerar as autorizações previstas no diploma.

### Artigo 10.º — Requisitos obrigatórios das facturas

Este artigo deve receber atenção prioritária. Verifica os campos, validações, persistência e apresentação no documento impresso/digital.

Confirma a existência e o comportamento de:

- nome, firma ou denominação social do fornecedor;
- NIF do fornecedor;
- sede ou domicílio do fornecedor;
- identificação do adquirente, quando legalmente exigida;
- numeração sequencial e cronológica;
- série documental devidamente identificada;
- respectivo ano económico;
- discriminação dos bens ou serviços;
- quantidades e unidades de referência;
- identificação separada de embalagens não transaccionáveis e menção de devolução, quando aplicável;
- preço unitário e preço total em moeda nacional;
- valor por extenso, quando exigido;
- taxas de imposto aplicáveis;
- montante do imposto;
- motivo legal da não liquidação do imposto, quando aplicável;
- data, hora e local da disponibilização dos bens ou prestação dos serviços;
- data de pagamentos antecipados, quando aplicável;
- redacção em língua portuguesa;
- data de emissão;
- identificação do software validado pela AGT;
- código hash;
- identificação da gráfica ou tipografia, quando aplicável;
- número de certificação ou validação;
- discriminação separada quando existam taxas de imposto diferentes.

Verifica também os requisitos específicos de:
- factura-recibo;
- factura genérica;
- aviso de cobrança;
- factura global;
- nota de crédito;
- recibo;
- factura emitida por entidade estrangeira, quando aplicável.

Para cada campo, confirma se é:
1. armazenado correctamente;
2. validado antes da emissão;
3. apresentado no documento;
4. preservado no arquivo;
5. incluído nas exportações relevantes.

Não consideres um campo conforme apenas porque existe na interface. Confirma o percurso completo até ao documento final.

### Artigo 11.º — Sujeição à auto-facturação

Determina se a auto-facturação faz parte do âmbito funcional e comercial do ERP.

Se fizer parte, verifica:
- emissão de factura-recibo pelo adquirente em substituição do fornecedor;
- identificação das operações e dos intervenientes;
- controlo dos casos legalmente permitidos;
- separação entre auto-facturação e facturação normal;
- aplicação a fornecedores sem capacidade para emitir factura, nos termos legais;
- suporte aos casos especiais previstos no artigo.

Se não existir, classifica como funcionalidade não implementada ou não aplicável ao âmbito actual, explicando a razão. Não a marques automaticamente como incumprimento sem avaliar a aplicabilidade.

### Artigo 12.º — Requisitos das facturas/recibo resultantes de auto-facturação

Se o artigo 11.º for aplicável, verifica:
- presença dos elementos do artigo 10.º;
- menção «Auto-Facturação»;
- tratamento da ausência do NIF do fornecedor nos casos legalmente previstos;
- disponibilização de duplicados ao fornecedor;
- conservação de duplicados pelo fornecedor;
- capacidade de preparar informação para submissão electrónica através do mapa de fornecedores;
- controlo de cadastro actualizado junto da AGT, quando aplicável.

Distingue o que o software consegue executar da obrigação operacional do contribuinte.

### Artigo 13.º — Limites da auto-facturação

Se a auto-facturação estiver no âmbito do ERP, verifica:
- cálculo do limite de 20% previsto no diploma;
- identificação das rubricas de custos relevantes;
- exclusão dos custos que a lei determina não incluir;
- possibilidade de aplicar o limite de 40% nas condições legalmente previstas;
- discriminação dos custos na contabilidade;
- produção de informação que permita verificar o limite.

Não inventes regras contabilísticas ou fiscais não descritas no diploma. Assinala os pontos que carecem de validação especializada.

### Artigo 14.º — Obrigação de retenção do imposto

Se a auto-facturação estiver no âmbito do ERP, verifica:
- suporte à retenção na fonte nas aquisições de bens, conforme o regime indicado;
- suporte à retenção na fonte nas aquisições de serviços, conforme o regime indicado;
- configuração de taxas e regras aplicáveis;
- registo dos valores retidos;
- apresentação dos valores nos documentos e relatórios relevantes;
- rastreabilidade dos cálculos.

Não hardcodes taxas sem fonte normativa e configuração adequada.

### Artigo 15.º — Dever de reporte

Determina a aplicabilidade ao tipo de contribuinte e às operações suportadas pelo ERP.

Verifica se existe suporte para:
- identificar operações de comércio a grosso abrangidas;
- detectar o limiar de Kz 25 000 000,00 referido no artigo;
- recolher nome do comprador;
- recolher NIF ou documento de identificação admitido;
- recolher localização nos níveis territoriais indicados;
- preparar e transmitir electronicamente a informação exigida.

Distingue capacidade de gerar o reporte de prova de transmissão efectiva à entidade competente.

### Artigo 16.º — Sujeição à facturação electrónica

Verifica:
- identificação do regime fiscal do contribuinte;
- suporte à facturação electrónica para os contribuintes abrangidos;
- possibilidade de adesão nos casos previstos;
- parametrização da obrigatoriedade conforme as fases legais de implementação;
- distinção entre documento electrónico e simples PDF ou impressão digital.

Não assumes que todos os contribuintes estão sujeitos à obrigatoriedade na mesma fase. Regista a dependência das fases previstas no artigo 37.º, embora este esteja fora do âmbito principal desta auditoria.

### Artigo 17.º — Regras de emissão

Verifica:
- emissão electrónica dos documentos fiscalmente relevantes;
- capacidade de transmitir em tempo real as informações das operações;
- utilização de software validado ou disponibilizado pela AGT;
- possibilidade de desenvolvimento próprio ou aquisição a terceiros;
- mecanismos de comunicação da actividade e do valor global das vendas nos termos previstos;
- bloqueio de novas facturas quando se verifique a condição legal de falha de comunicação superior a 60 dias.

Confirma como são tratados erros, falhas de rede, indisponibilidade do serviço e reenvios. Não confundas a existência de uma API ou de um serviço de rede com integração efectiva com a AGT.

### Artigo 18.º — Emissão em contingência

Verifica se existe um modo de contingência e se respeita os cenários legais:

- modo offline por falha de comunicação com a Plataforma Electrónica;
- procedimento aplicável a falha de energia, avaria ou impossibilidade de acesso ao equipamento;
- identificação dos documentos emitidos em contingência;
- menção «emitido em contingência, pendente de autorização», quando aplicável;
- disponibilização do documento ao destinatário;
- fila de documentos pendentes de submissão;
- posterior submissão à AGT para validação;
- registo da comunicação imediata à AGT, quando exigida;
- prevenção de duplicação de documentos durante a sincronização.

Verifica a segurança da numeração e a reconciliação entre documentos locais e documentos posteriormente transmitidos.

### Artigo 19.º — Autenticidade, integridade e legibilidade

Verifica:
- mecanismos que garantem autenticidade;
- integridade dos documentos desde a emissão até ao fim do período legal de arquivo;
- legibilidade dos documentos;
- utilização do código digital definido pela AGT;
- protecção contra alteração não autorizada;
- possibilidade de verificar a integridade de um documento;
- preservação dos dados e metadados necessários.

Não consideres um hash genérico como prova de cumprimento integral do artigo se o código exigido pela AGT não estiver implementado ou documentado.

### Artigo 20.º — Requisitos do processamento

Verifica:
- presença nos documentos electrónicos de todos os elementos obrigatórios do artigo 10.º;
- transmissão dos documentos à AGT nos termos previstos;
- coerência entre o documento persistido, o documento apresentado e os dados transmitidos;
- validação antes da emissão e antes da transmissão;
- registo de resultados, rejeições e reenvios.

### Artigo 21.º — Manifestação do destinatário

Verifica:
- mecanismo para o adquirente manifestar electronicamente que tomou conhecimento da anulação ou rectificação;
- associação dessa manifestação à nota de crédito e à factura original;
- registo da data, identidade e evidência da manifestação;
- tratamento dos casos de pessoas singulares sem capacidade para receber electronicamente a nota de crédito, nos termos do artigo 8.º, n.os 6 e 7.

Não assumas que o simples envio de e-mail prova a tomada de conhecimento. Identifica a evidência efectivamente recolhida e conservada.

### Artigo 22.º — Sistemas de facturação por via electrónica e contabilidade

Este artigo é central para a arquitectura e os controlos internos do ERP.

#### 22.1. Integridade operacional e dos dados

Verifica se o sistema garante:

- controlo da integridade, exactidão e fiabilidade da informação criada, recebida, processada ou emitida;
- gestão de acessos às funcionalidades;
- detecção de alterações não autorizadas;
- preservação da informação necessária à reconstrução e verificação de operações;
- cópias de segurança acessíveis a utilizadores autorizados;
- bloqueio ou suspensão da utilização quando alterações comprometam a integridade, exactidão ou fiabilidade, até existir relatório técnico que identifique a anomalia;
- acesso controlado da AGT aos dados;
- exportação de cópias exactas para suportes externos;
- cumprimento das regras de validação especificadas pela AGT.

#### 22.2. Documentação técnica

Verifica se existe documentação que descreva concretamente:

- funcionalidades asseguradas e articulação entre elas;
- ciclos operativos de exploração;
- funcionalidades de controlo e respectiva auditabilidade;
- mecanismos de preservação da integridade e exactidão dos dados e processos;
- modelo de dados;
- dicionário de dados;
- conteúdo das estruturas de dados;
- ciclo de vida dos dados.

Não basta existir documentação genérica ou um README. Avalia se a documentação permite a um técnico compreender e auditar o funcionamento real.

#### 22.3. Histórico de versões e sistemas

Verifica:
- disponibilidade da documentação para cada sistema ou versão utilizado durante o período legal de conservação;
- possibilidade de consultar dados históricos;
- compatibilidade de leitura de dados antigos;
- rastreabilidade das alterações de schema e migrations;
- preservação de documentos e registos após actualizações.

#### 22.4. Cópias de segurança

Verifica:
- existência de backup;
- periodicidade e automatização;
- controlo de acesso;
- integridade das cópias;
- localização e protecção dos ficheiros;
- retenção;
- possibilidade de recuperação;
- testes documentados de restauro;
- disponibilidade das cópias para consulta quando solicitadas pela AGT.

A existência de um botão «Backup» não comprova que o mecanismo seja seguro ou recuperável.

#### 22.5. Comunicação de informação pelo produtor

Verifica se existe algum processo, módulo ou documentação para registar e comunicar à AGT as informações previstas no artigo, incluindo:
- entidades a quem o software foi vendido;
- softwares activos;
- blocos de facturas e quantidades vendidas, quando aplicável.

Distingue a responsabilidade do produtor de software da responsabilidade do contribuinte utilizador.

---

# PARTE III — TESTES E CLASSIFICAÇÃO

## 6. Classificação obrigatória dos requisitos

Utiliza exclusivamente os seguintes estados:

| Estado | Significado |
|---|---|
| **CONFORME** | Requisito implementado e comprovado por evidências suficientes e testes aplicáveis. |
| **PARCIALMENTE CONFORME** | Existe implementação, mas faltam partes, validações, controlos, integração ou evidências. |
| **NÃO CONFORME** | Foi identificada uma implementação que contraria ou não satisfaz o requisito aplicável. |
| **NÃO IMPLEMENTADO** | Não foi encontrada implementação para um requisito aplicável ao âmbito do sistema. |
| **NÃO APLICÁVEL** | O requisito não se aplica ao âmbito funcional ou ao perfil de utilização declarado, com justificação. |
| **NÃO VERIFICÁVEL** | Não existem evidências suficientes para concluir, ou depende de validação/documentação externa. |

Não uses «CONFORME» com base apenas em nomes de ficheiros, comentários, interfaces ou documentação não confirmada.

## 7. Matriz de conformidade

Produz uma matriz completa com uma linha para cada requisito, incluindo números e alíneas relevantes.

| Artigo / número / alínea | Requisito legal | Responsável principal | Funcionalidade do ERP | Evidência no código | Teste / resultado | Estado | Lacuna / risco | Acção recomendada |
|---|---|---|---|---|---|---|---|---|

Regras:
- Não agrupes requisitos diferentes quando isso esconder uma lacuna.
- Indica o caminho exacto dos ficheiros e, quando possível, classe, função ou modelo.
- Se a evidência não for encontrada, escreve «Não encontrada».
- Se não for possível executar o teste, escreve «Não executado» e explica porquê.
- Assinala requisitos que dependem de autorização, certificação, especificação ou integração externa.
- Distingue claramente requisitos do software de obrigações do contribuinte.

## 8. Testes técnicos

Executa apenas testes seguros e não destrutivos. Não utilizes dados reais de clientes nem transmitas documentos à AGT.

Quando possível, verifica:

### 8.1. Numeração e imutabilidade
- numeração sequencial por série e tipo documental;
- concorrência na emissão;
- ausência de duplicação;
- impossibilidade de eliminar documentos emitidos;
- histórico de alterações;
- referência entre documentos relacionados.

### 8.2. Cálculos e impostos
- cálculo de preço unitário e total;
- descontos;
- taxas e montantes de imposto;
- arredondamentos;
- múltiplas taxas no mesmo documento;
- isenções e motivos legais;
- pagamentos parciais e saldo em dívida.

### 8.3. Documentos
- campos obrigatórios;
- coerência entre dados e documento impresso;
- factura-recibo;
- recibos;
- notas de crédito;
- notas de débito;
- adiantamentos;
- reimpressões;
- identificação de original e segunda via.

### 8.4. Segurança e auditoria
- controlo de acesso por perfil;
- separação de funções;
- tentativas de alteração não autorizada;
- registo de eventos;
- protecção de dados sensíveis;
- rastreabilidade de operações críticas.

### 8.5. Backup e recuperação
- geração de cópia de segurança;
- integridade da cópia;
- restauro em ambiente de teste;
- verificação dos dados após restauro;
- recuperação de documentos e histórico.

### 8.6. Comunicação e contingência
- tratamento de falhas de rede;
- fila de documentos pendentes;
- reenvio sem duplicação;
- reconciliação de estados;
- registo de erros;
- comportamento em modo offline.

Se um teste exigir credenciais, serviços externos, ambiente AGT ou autorização que não esteja disponível, não simules um resultado positivo. Regista a dependência e classifica o requisito como não verificável ou parcialmente conforme, conforme a evidência disponível.

---

# PARTE IV — RELATÓRIO FINAL

## 9. Estrutura obrigatória do relatório

Cria um relatório em Markdown com o nome:

`RELATORIO-AUDITORIA-DECRETO-71-25.md`

O relatório deve conter as secções seguintes:

### 1. Resumo executivo
- finalidade da auditoria;
- âmbito analisado;
- arquitectura encontrada;
- estado geral de conformidade;
- principais riscos;
- conclusão objectiva.

### 2. Metodologia
- ficheiros e áreas inspeccionadas;
- testes executados;
- critérios de classificação;
- limitações e dependências externas.

### 3. Diagnóstico do ERP
- stack tecnológica;
- arquitectura;
- módulos;
- funcionalidades;
- fluxos documentais;
- modelos de dados;
- segurança;
- backup e arquivo;
- integrações.

### 4. Matriz de conformidade — artigos 1.º a 22.º
Apresenta todos os requisitos identificados e as evidências correspondentes.

### 5. Análise detalhada por artigo
Para cada artigo, apresenta:
- obrigação legal;
- interpretação funcional/técnica;
- implementação encontrada;
- evidências;
- testes;
- estado;
- lacunas;
- recomendações.

### 6. Resumo quantitativo
Apresenta:
- total de requisitos analisados;
- quantidade e percentagem de conformes;
- parcialmente conformes;
- não conformes;
- não implementados;
- não aplicáveis;
- não verificáveis.

Explica a fórmula utilizada e não incluas requisitos não aplicáveis no denominador da taxa de conformidade aplicável. Apresenta também a quantidade de requisitos não verificáveis separadamente.

### 7. Riscos prioritários
Agrupa os riscos em:
- **Crítico:** pode comprometer a validade, integridade ou emissão legal de documentos fiscais, ou provocar perda de dados relevantes.
- **Alto:** lacuna importante de controlo, rastreabilidade, segurança ou obrigação legal.
- **Médio:** insuficiência funcional ou documental que deve ser corrigida.
- **Baixo:** melhoria técnica ou documental sem impacto imediato demonstrado.

Justifica cada classificação.

### 8. Plano de acção recomendado
Para cada acção, indica:
- ID;
- artigo relacionado;
- problema;
- solução recomendada;
- módulos afectados;
- ficheiros/componentes provavelmente envolvidos;
- prioridade;
- dependências;
- critérios de aceitação;
- testes necessários.

Organiza o plano por fases:

1. Correcções críticas de facturação e integridade documental.
2. Requisitos obrigatórios dos documentos e impostos.
3. Segurança, permissões e auditoria.
4. Arquivo, backup e recuperação.
5. Facturação electrónica e contingência.
6. Documentação técnica e preparação para validação.
7. Funcionalidades adicionais aplicáveis, como auto-facturação e reportes.

### 9. Dependências externas e validação legal
Lista tudo o que não pode ser confirmado apenas pelo código, por exemplo:
- validação/certificação do software pela AGT;
- acesso e integração com plataformas oficiais;
- especificações técnicas complementares;
- autorização ou adesão do contribuinte;
- enquadramento fiscal concreto do utilizador;
- interpretação jurídica que exija confirmação profissional.

### 10. Conclusão
Responde claramente:
- O ERP está pronto para ser utilizado como sistema de facturação no âmbito analisado?
- Quais os requisitos que já demonstra cumprir?
- Quais os bloqueadores para uma utilização conforme?
- O que deve ser corrigido primeiro?
- Que provas externas ainda são necessárias?

Não declares conformidade legal total se existirem requisitos não verificáveis ou dependências oficiais por confirmar.

---

## 10. Relatório auxiliar de inventário

Cria também:

`INVENTARIO-TECNICO-ERP.md`

Este ficheiro deve guardar:
- arquitectura real;
- módulos identificados;
- funcionalidades existentes;
- fluxos de negócio;
- modelos de dados;
- serviços e repositórios;
- permissões;
- testes;
- integrações;
- mecanismos de segurança;
- backup e arquivo;
- evidências e caminhos dos ficheiros.

Este inventário deve servir de base para futuras auditorias e para a fase de implementação das correcções.

---

# PARTE V — REGRAS DE EXECUÇÃO E QUALIDADE

## 11. Restrições obrigatórias

1. **Não alteres código nesta fase.**
2. Não cries migrations nem alteres a base de dados.
3. Não elimines, renomeies ou movas ficheiros.
4. Não instales dependências.
5. Não executes operações destrutivas.
6. Não transmitas facturas ou dados à AGT.
7. Não utilizes dados pessoais ou fiscais reais em testes.
8. Não inventes evidências, resultados ou funcionalidades.
9. Não marques uma funcionalidade como conforme apenas por existir uma interface.
10. Não confundas capacidade técnica com validação oficial da AGT.
11. Não confundas obrigações do produtor com obrigações do contribuinte.
12. Não assumes que todos os artigos se aplicam a todos os clientes ou regimes fiscais.
13. Não implementes regras fiscais com base em suposições.
14. Quando houver dúvida de interpretação legal, regista a dúvida e recomenda validação por profissional competente.
15. Mantém a terminologia do Decreto e identifica sempre o artigo, número e alínea que fundamentam cada conclusão.

## 12. Rastreabilidade das conclusões

Todas as conclusões técnicas devem apontar para evidências concretas do repositório.

Sempre que possível, indica:

- caminho do ficheiro;
- classe, função ou método;
- modelo Prisma;
- migration;
- teste relacionado;
- fluxo em que a funcionalidade é utilizada.

Se não encontrares evidência, declara-o expressamente.

Não apresentes uma recomendação como se fosse uma obrigação textual do Decreto. Identifica-a como recomendação técnica quando for esse o caso.

## 13. Condição para terminar

A auditoria só estará concluída quando:

- o inventário técnico estiver documentado;
- os módulos e funcionalidades tiverem sido analisados;
- os artigos 1.º a 22.º tiverem sido percorridos;
- os requisitos aplicáveis estiverem individualizados na matriz;
- as evidências e limitações estiverem identificadas;
- os testes possíveis tiverem sido executados ou justificados;
- os riscos estiverem priorizados;
- o plano de acção estiver organizado;
- os dois ficheiros Markdown tiverem sido produzidos.

No final, apresenta no terminal um resumo dos ficheiros criados e dos principais resultados da auditoria.

---

# Referência legal

**Documento de referência:** Decreto Presidencial n.º 71/25, de 20 de Março — Regime Jurídico das Facturas, publicado no Diário da República, I Série, n.º 52, de 20 de Março de 2025.

**Âmbito desta auditoria:** artigos 1.º a 22.º, inclusive.

**Nota de âmbito:** o diploma contém disposições posteriores que podem ser relevantes para a implementação e entrada em funcionamento da facturação electrónica, nomeadamente os artigos 36.º e 37.º. Embora não integrem a matriz principal solicitada, devem ser assinaladas como dependências externas quando influenciarem uma conclusão sobre os artigos 16.º a 20.º. Esta auditoria não substitui parecer jurídico nem confirmação oficial da AGT.
