/**
 * @file financas-lote1.e2e.mts
 * @description Regressão do update-v5 lote 1: aba "Balancetes" e ausência da
 * demonstração "Alterações no capital próprio". Não grava nada — abre o
 * diálogo e cancela.
 */
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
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

test("a página de relatórios chama-se Balancetes", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  const aba = janela.getByTestId("ribbon-tab-relatorios");
  await aba.click();
  await expect(aba).toContainText("Balancetes", { timeout: TIMEOUT });
  await expect(janela.getByText("Relatórios e Contas", { exact: true })).toHaveCount(0);
});

test("o editor não oferece Alterações no capital próprio", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  await janela.getByTestId("ribbon-tab-demonstracoes").click();
  await janela.getByRole("button", { name: "Nova estrutura", exact: true }).click();

  const tipo = janela
    .locator("label")
    .filter({ hasText: /^Tipo$/ })
    .first()
    .locator("..")
    .locator('[role="combobox"]');
  await tipo.click();

  // O SearchSelect não define role="listbox"; as opções vivem no mesmo
  // contentor do combobox, por isso o scoped locator evita outro dropdown aberto.
  const opcoes = tipo.locator("..").getByRole("option");
  await expect(opcoes).toHaveCount(3, { timeout: TIMEOUT });
  await expect(opcoes.filter({ hasText: /Alterações no capital próprio/ })).toHaveCount(0);
  await janela.getByRole("button", { name: "Voltar", exact: true }).click();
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
