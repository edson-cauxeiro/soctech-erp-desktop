/**
 * @file financas-periodos.e2e.mts
 * @description Regressão dos formulários de reabertura de período: o motivo
 * tem de ser editável. Não grava nada — abre o diálogo e cancela.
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

test("reabrir período deixa escrever o motivo", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  await janela.getByTestId("ribbon-tab-periodos").click();

  const reabrir = janela.getByRole("button", { name: "Reabrir", exact: true }).first();
  await expect(reabrir).toBeVisible({ timeout: TIMEOUT });
  await reabrir.click();

  const dialogo = janela.getByRole("dialog");
  const motivo = dialogo.locator("textarea");
  await motivo.fill("Lançamento em falta na integração");
  await expect(motivo).toHaveValue("Lançamento em falta na integração");

  await dialogo.getByRole("button", { name: "Cancelar", exact: true }).click();
});

test("fecho de período deixa escrever o motivo da reabertura", async () => {
  await janela.getByTestId("ribbon-tab-periodos").click();
  await janela.getByRole("tab", { name: "Fecho de Período", exact: true }).click();

  const reabrir = janela.getByRole("button", { name: "Reabrir período", exact: true });
  await expect(reabrir).toBeEnabled({ timeout: TIMEOUT });
  await reabrir.click();

  const dialogo = janela.getByRole("dialog");
  const motivo = dialogo.locator("textarea");
  await motivo.fill("Regularização de fecho");
  await expect(motivo).toHaveValue("Regularização de fecho");

  await dialogo.getByRole("button", { name: "Cancelar", exact: true }).click();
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
