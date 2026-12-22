/**
 * @file financas-caixas-bancos.e2e.mts
 * @description Update-v5: página "Caixas e Bancos" e upload de extratos em
 * Excel (.xlsx) e PDF, com pré-visualização dos movimentos reconhecidos.
 *
 * Read-only: os ficheiros são analisados e pré-visualizados, mas o botão de
 * importação não é carregado (gravaria movimentos na base de desenvolvimento).
 */
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const MAIN_BUILD = resolve(RAIZ, "../../out/main/index.js");

const ADMIN = { login: "admin", senha: "senha123" };
const TIMEOUT = 20_000;

let app: ElectronApplication;
let janela: Page;

test.beforeAll(async () => {
  app = await electron.launch({ args: [MAIN_BUILD] });
  janela = await app.firstWindow();
  await janela.waitForLoadState("domcontentloaded");
  await autenticar(janela);
});

test.afterAll(async () => {
  await app?.close();
});

async function criarExtratoXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Extrato");
  ws.addRow(["Data", "Descrição", "Débito", "Crédito", "Saldo"]);
  ws.addRow(["12/03/2026", "Transferência recebida", "", "150.000,00", "250.000,00"]);
  ws.addRow(["13/03/2026", "Pagamento fornecedor", "32.500,50", "", "217.499,50"]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function criarExtratoPdf(): Promise<Buffer> {
  return new Promise((resolveBuffer, reject) => {
    const doc = new PDFDocument();
    const pedacos: Buffer[] = [];
    doc.on("data", (p: Buffer) => pedacos.push(p));
    doc.on("end", () => resolveBuffer(Buffer.concat(pedacos)));
    doc.on("error", reject);
    doc.fontSize(10).text(
      [
        "EXTRATO DE CONTA CORRENTE",
        "Data Descricao Valor Saldo",
        "15/03/2026 DEPOSITO EM NUMERARIO 8.500,00 225.999,50",
        "16/03/2026 LEVANTAMENTO MULTICAIXA -1.200,00 224.799,50",
      ].join("\n")
    );
    doc.end();
  });
}

test("a aba Caixas e Bancos apresenta saldos e permite carregar um extrato Excel", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  const aba = janela.getByTestId("ribbon-tab-caixas-bancos");
  await aba.click();
  await expect(aba).toContainText("Caixas e Bancos", { timeout: TIMEOUT });
  await expect(janela.getByText("Tesouraria total", { exact: true })).toBeVisible();
  await expect(janela.getByTestId("caixas-bancos-novo-upload")).toBeVisible();

  // O botão "Extrato" de uma linha abre o diálogo com a conta pré-seleccionada.
  await janela.locator('button[title="Importar extrato desta conta"]').first().click();
  const dialogo = janela.getByRole("dialog");
  await expect(dialogo).toBeVisible({ timeout: TIMEOUT });
  await expect(dialogo.getByText("Importar extrato de caixa ou banco")).toBeVisible();

  await dialogo.getByTestId("extrato-file-input").setInputFiles({
    name: "extrato-teste.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await criarExtratoXlsx(),
  });

  const previsualizacao = dialogo.getByTestId("extrato-preview");
  await expect(previsualizacao).toBeVisible({ timeout: TIMEOUT });
  await expect(previsualizacao.getByText("Transferência recebida")).toBeVisible();
  await expect(previsualizacao.getByText("Pagamento fornecedor")).toBeVisible();
  await expect(dialogo.getByTestId("extrato-confirmar")).toBeEnabled();

  await dialogo.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(dialogo).toHaveCount(0);
});

test("o upload aceita extratos em PDF e mostra os movimentos reconhecidos", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  await janela.getByTestId("ribbon-tab-caixas-bancos").click();
  await janela.getByTestId("caixas-bancos-novo-upload").click();

  const dialogo = janela.getByRole("dialog");
  await expect(dialogo).toBeVisible({ timeout: TIMEOUT });

  // Sem conta seleccionada, o ficheiro não é analisado: escolher a conta primeiro.
  const conta = dialogo.locator('[role="combobox"]').first();
  await conta.click();
  // O dropdown usa portal, pelo que as opções não são filhas do diálogo.
  await janela.getByRole("option").first().click();

  await dialogo.getByTestId("extrato-file-input").setInputFiles({
    name: "extrato-teste.pdf",
    mimeType: "application/pdf",
    buffer: await criarExtratoPdf(),
  });

  const previsualizacao = dialogo.getByTestId("extrato-preview");
  await expect(previsualizacao).toBeVisible({ timeout: TIMEOUT });
  await expect(previsualizacao.getByText("DEPOSITO EM NUMERARIO")).toBeVisible();
  await expect(previsualizacao.getByText("LEVANTAMENTO MULTICAIXA")).toBeVisible();

  await dialogo.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(dialogo).toHaveCount(0);
});

async function autenticar(pagina: Page): Promise<void> {
  await expect(pagina.locator("#utilizador")).toBeVisible({ timeout: TIMEOUT });
  await pagina.locator("#utilizador").fill(ADMIN.login);
  await pagina.locator("#senha").fill(ADMIN.senha);
  await pagina.getByRole("button", { name: /entrar no sistema/i }).click();
  await expect(pagina.getByRole("link", { name: /inicio|início/i }).first()).toBeVisible({
    timeout: TIMEOUT,
  });
}
