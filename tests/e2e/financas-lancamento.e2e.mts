/**
 * @file financas-lancamento.e2e.mts
 * @description Regressão do formulário de lançamento: abre sem linhas, guarda
 * só com duas linhas e o SearchSelect em portal permite escolher conta.
 *
 * O teste é read-only: o formulário é fechado sem gravar.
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

test("novo lançamento abre vazio e permite escolher conta em linha adicionada", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  await janela.getByTestId("ribbon-tab-contabilistico").click();
  await janela.getByRole("button", { name: "Novo", exact: true }).click();
  await expect(janela.getByText("Novo lançamento contabilístico")).toBeVisible({
    timeout: TIMEOUT,
  });

  await expect(janela.getByText("Adicione pelo menos uma linha.")).toBeVisible();
  await expect(janela.getByRole("button", { name: "Guardar rascunho" })).toBeDisabled();

  const adicionar = janela.getByRole("button", { name: "Adicionar linha" });
  await adicionar.click();
  await adicionar.click();

  const dialog = janela.getByRole("dialog");
  const primeiraLinha = dialog.locator("tbody tr").first();
  const campoConta = primeiraLinha.locator("input").first();
  await campoConta.click();
  const opcao = janela.locator("[data-option-index]").first();
  const textoConta = (await opcao.textContent())?.trim() ?? "";
  await opcao.click();

  expect(textoConta.length).toBeGreaterThan(0);
  await expect(campoConta).toHaveValue(textoConta);

  await janela.getByRole("button", { name: "Fechar" }).click();
});

test("débito/crédito permitem apagar e escrever sem multiplicar zeros", async () => {
  await janela.getByTestId("ribbon-tab-contabilistico").click();
  await janela.getByRole("button", { name: "Novo", exact: true }).click();
  const dialog = janela.getByRole("dialog");
  await expect(dialog.getByText("Novo lançamento contabilístico")).toBeVisible({
    timeout: TIMEOUT,
  });

  const adicionar = dialog.getByRole("button", { name: "Adicionar linha" });
  await adicionar.click();
  await adicionar.click();

  const primeira = dialog.locator("tbody tr").nth(0);
  const segunda = dialog.locator("tbody tr").nth(1);
  // input 0 = conta, 1 = descrição, 2 = débito, 3 = crédito
  const debito = primeira.locator("input").nth(2);
  const credito = segunda.locator("input").nth(3);

  // O campo a zero mostra `0,00`; escrever não deve inserir no meio do zero
  // («500» tem de ficar «500», não «5000,00»).
  await debito.click();
  await debito.pressSequentially("500");
  await debito.press("Tab");
  await expect(debito).toHaveValue("500,00");

  await credito.click();
  await credito.pressSequentially("500");
  await credito.press("Tab");
  await expect(credito).toHaveValue("500,00");

  // Apagar tudo e reescrever no mesmo campo continua a funcionar.
  await debito.click();
  await debito.press("Control+a");
  await debito.press("Backspace");
  await expect(debito).toHaveValue("");
  await debito.pressSequentially("250");
  await credito.click();
  await expect(debito).toHaveValue("250,00");

  // Valores válidos não devem deixar alertas por baixo dos campos.
  await expect(
    dialog.getByText(/Débito e crédito são mutuamente exclusivos/i)
  ).toHaveCount(0);
  await expect(dialog.getByText(/Informe débito ou crédito/i)).toHaveCount(0);

  // Com débito (250) != crédito (500), Guardar rascunho mantém-se activo mas Validar fica desactivado.
  await expect(dialog.getByRole("button", { name: "Guardar rascunho" })).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Validar" })).toBeDisabled();

  // Igualando crédito para 250, o botão Validar passa a activo e não há alerta de desequilíbrio.
  await credito.click();
  await credito.press("Control+a");
  await credito.pressSequentially("250");
  await credito.press("Tab");
  await expect(credito).toHaveValue("250,00");
  await expect(dialog.getByRole("button", { name: "Validar" })).toBeEnabled();

  await janela.getByRole("button", { name: "Fechar" }).click();
});

async function autenticar(pagina: Page): Promise<void> {
  const campoLogin = pagina.locator("#utilizador");
  await expect(campoLogin).toBeVisible({ timeout: TIMEOUT });
  await campoLogin.fill(ADMIN.login);
  await pagina.locator("#senha").fill(ADMIN.senha);
  await pagina.getByRole("button", { name: /entrar no sistema/i }).click();
  await expect(pagina.getByRole("link", { name: /inicio|início/i }).first()).toBeVisible({
    timeout: TIMEOUT,
  });
}
