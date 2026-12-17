/**
 * @file documento-print.router.ts
 * @description Canal IPC para geração e exportação de PDF de documentos comerciais/fiscais no DoraERP.
 *
 * Usa uma BrowserWindow oculta (como relatorio-pdf.service) para gerar PDF limpo
 * sem dialog chrome, sidebar, etc. O HTML é gerado no renderer e passado via IPC.
 */

import { BrowserWindow, dialog, ipcMain } from 'electron';
import { writeFile, unlink } from 'fs/promises';
import { join, basename } from 'path';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { ok, err } from '../utils/ipc-response';

export function registerDocumentoPrintRouter(): void {
  ipcMain.handle('documentoPrint:exportPdf', async (event, options: { 
    suggestedFilename?: string;
    documentoHtml?: string;
  }) => {
    try {
      const window = BrowserWindow.fromWebContents(event.sender);
      if (!window) {
        return err('WINDOW_NOT_FOUND', 'Janela principal não encontrada.');
      }

      const rawName = options?.suggestedFilename || 'documento.pdf';
      const sanitized = basename(rawName)
        .replace(/[/\\?%*:|"<>]/g, '-')
        .replace(/\s+/g, '_')
        .replace(/^\.+/, '');
      const filename = sanitized.toLowerCase().endsWith('.pdf') ? sanitized : `${sanitized}.pdf`;

      const saveResult = await dialog.showSaveDialog(window, {
        title: 'Guardar Documento PDF',
        defaultPath: filename,
        filters: [{ name: 'Documento PDF (*.pdf)', extensions: ['pdf'] }],
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return ok({ success: false, canceled: true });
      }

      // Gera HTML do documento (vem do renderer via ipcMain.invoke ou passa no options)
      const htmlContent = options.documentoHtml;
      if (!htmlContent) {
        return err('MISSING_HTML', 'HTML do documento não fornecido para exportação.');
      }

      const ficheiro = join(tmpdir(), `doraerp-doc-${randomUUID()}.html`);
      await writeFile(ficheiro, htmlContent, 'utf8');

      const janela = new BrowserWindow({
        show: false,
        width: 794,
        height: 1123,
        webPreferences: {
          sandbox: false,
          nodeIntegration: false,
          contextIsolation: true,
          javascript: false,
        },
      });

      try {
        await janela.loadFile(ficheiro);
        await new Promise<void>((resolve) => setTimeout(resolve, 50));

        const pdfBuffer = await janela.webContents.printToPDF({
          printBackground: true,
          pageSize: 'A4',
          landscape: false,
          margins: { marginType: 'none' },
          displayHeaderFooter: true,
          headerTemplate: '<div></div>',
          footerTemplate:
            '<div style="width:100%;font-size:7pt;color:#666;padding:0 12mm;display:flex;justify-content:space-between;">' +
            '<span>SOC TECHNO · Documento gerado automaticamente. Não tem valor fiscal.</span>' +
            '<span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span>' +
            '</div>',
          preferCSSPageSize: true,
        });

        await writeFile(saveResult.filePath, pdfBuffer);

        return ok({ success: true, filePath: saveResult.filePath });
      } finally {
        janela.destroy();
        await unlink(ficheiro).catch(() => undefined);
      }
    } catch (error) {
      return err('PDF_EXPORT_ERROR', (error as Error)?.message || 'Erro ao exportar PDF do documento.');
    }
  });
}