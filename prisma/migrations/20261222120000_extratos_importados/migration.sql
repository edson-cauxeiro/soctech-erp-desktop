-- Registo de uploads de extratos de caixas e bancos (update-v5).
CREATE TABLE "extratos_importados" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "conta_bancaria_id" TEXT NOT NULL,
    "nome_arquivo" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "total_linhas" INTEGER NOT NULL,
    "importados" INTEGER NOT NULL,
    "duplicados" INTEGER NOT NULL DEFAULT 0,
    "utilizador_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extratos_importados_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "extratos_importados_empresa_id_criado_em_idx" ON "extratos_importados"("empresa_id", "criado_em");
CREATE INDEX "extratos_importados_conta_bancaria_id_criado_em_idx" ON "extratos_importados"("conta_bancaria_id", "criado_em");

ALTER TABLE "extratos_importados" ADD CONSTRAINT "extratos_importados_empresa_id_fkey"
    FOREIGN KEY ("empresa_id") REFERENCES "empresa_config"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extratos_importados" ADD CONSTRAINT "extratos_importados_conta_bancaria_id_fkey"
    FOREIGN KEY ("conta_bancaria_id") REFERENCES "contas_bancarias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extratos_importados" ADD CONSTRAINT "extratos_importados_utilizador_id_fkey"
    FOREIGN KEY ("utilizador_id") REFERENCES "utilizadores"("id") ON DELETE SET NULL ON UPDATE CASCADE;
