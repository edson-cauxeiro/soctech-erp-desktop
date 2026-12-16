/**
 * @file rh-update-v4.e2e.mts
 * @description Smoke E2E do Update v4 do RH: dashboard geral, unificação
 * Independentes/Atividades, remoção de menus legados e presença dos novos
 * submódulos.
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
const TIMEOUT = 30_000;

let app: ElectronApplication;
let janela: Page;

test.beforeAll(async () => {
  app = await electron.launch({ args: [MAIN_BUILD] });
  janela = await app.firstWindow();
  await janela.waitForLoadState("domcontentloaded");
  await autenticar(janela);
  await janela.getByRole("link", { name: "Recursos Humanos", exact: true }).click();
  await expect(
    janela.getByRole("heading", { level: 1, name: "Recursos Humanos", exact: true })
  ).toBeVisible({ timeout: TIMEOUT });
});

test.afterAll(async () => {
  await app?.close();
});

test("dashboard geral apresenta KPIs e alertas", async () => {
  await janela.getByTestId("ribbon-tab-geral").click();
  await expect(janela.getByText("Total de funcionários", { exact: false }).first()).toBeVisible({
    timeout: TIMEOUT,
  });
  await expect(janela.getByText("Taxa de absentismo", { exact: false }).first()).toBeVisible({
    timeout: TIMEOUT,
  });
  await expect(janela.getByText(/Formulários por departamentos/i).first()).toBeVisible({
    timeout: TIMEOUT,
  });
});

test("independentes e atividades vivem na mesma página com abas", async () => {
  await janela.getByTestId("ribbon-tab-independentes").click();
  await expect(janela.getByRole("tab", { name: "Independentes", exact: true })).toBeVisible({
    timeout: TIMEOUT,
  });
  await expect(janela.getByRole("tab", { name: "Atividades", exact: true })).toBeVisible({
    timeout: TIMEOUT,
  });
  await expect(janela.getByTestId("ribbon-tab-atividades")).toHaveCount(0);
});

test("menus legados removidos e novos submódulos presentes", async () => {
  await expect(janela.getByTestId("ribbon-tab-capital")).toHaveCount(0);
  await expect(janela.getByTestId("ribbon-tab-declarativas")).toHaveCount(0);

  for (const chave of [
    "saude",
    "tarefas",
    "declaracoes",
    "patrimonio",
    "formacaoMissoes",
    "processos",
    "recrutamento",
  ]) {
    await expect(janela.getByTestId(`ribbon-tab-${chave}`)).toHaveCount(1);
  }
});

test("novos submódulos abrem sem erro", async () => {
  for (const chave of [
    "saude",
    "tarefas",
    "declaracoes",
    "patrimonio",
    "formacaoMissoes",
    "processos",
    "recrutamento",
  ]) {
    await janela.getByTestId(`ribbon-tab-${chave}`).click();
    await expect(janela.getByTestId(`rh-v4-${chave}`)).toBeVisible({ timeout: TIMEOUT });
    await expect(janela.getByText(/não disponível|erro inesperado/i)).toHaveCount(0);
  }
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
