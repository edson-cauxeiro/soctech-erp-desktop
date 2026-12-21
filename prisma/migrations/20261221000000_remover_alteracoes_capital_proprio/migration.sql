-- A versão de PostgreSQL usada não aceita ALTER TYPE ... DROP VALUE: recriamos
-- o tipo com os três valores restantes. As FKs eliminam em cascata as linhas e
-- contas das estruturas apagadas antes da troca de tipo.
BEGIN;

DELETE FROM "estruturas_relatorio" WHERE "tipo" = 'alteracoesCapitalProprio';

CREATE TYPE "TipoEstruturaRelatorio_new" AS ENUM ('balanco', 'demonstracaoResultados', 'fluxosCaixa');

ALTER TABLE "estruturas_relatorio" ALTER COLUMN "tipo" TYPE "TipoEstruturaRelatorio_new" USING ("tipo"::text::"TipoEstruturaRelatorio_new");

ALTER TYPE "TipoEstruturaRelatorio" RENAME TO "TipoEstruturaRelatorio_old";

ALTER TYPE "TipoEstruturaRelatorio_new" RENAME TO "TipoEstruturaRelatorio";

DROP TYPE "public"."TipoEstruturaRelatorio_old";

COMMIT;
