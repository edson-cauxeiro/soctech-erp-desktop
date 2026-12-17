import React, { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, Download, Loader2, ExternalLink } from 'lucide-react';
import { DocumentoPrintModel, DocumentoRhPrintModel } from './documento-print.types';
import { DocumentoA4 } from './DocumentoA4';
import { DocumentoRhA4 } from './DocumentoRhA4';
import { toast } from 'sonner';

// CSS inlined for PDF export - must match src/renderer/src/styles/documentos-print.css
const DOCUMENTOS_PRINT_CSS = `
/**
 * @file documentos-print.css
 * @description Estilos para visualização de documentos A4 e impressão limpa / exportação PDF no DoraERP.
 */

@media print {
  @page {
    size: A4 portrait;
    margin: 10mm;
  }

  body {
    background: transparent !important;
    color: #000 !important;
  }

  .no-print {
    display: none !important;
  }

  /* Isola a folha do documento: o resto do shell ERP não é impresso. */
  body * {
    visibility: hidden;
  }

  [data-document-print-root],
  [data-document-print-root] *,
  [data-document-print],
  [data-document-print] * {
    visibility: visible;
  }

  [data-document-print-root] {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    display: block !important;
  }

  [data-document-print] {
    position: relative;
    box-shadow: none !important;
    border: none !important;
    margin: 0 auto !important;
  }

  .a4-document-batch > [data-document-print]:not(:last-child) {
    break-after: page;
    page-break-after: always;
  }

  .a4-document-container {
    box-shadow: none !important;
    margin: 0 !important;
    padding: 0 !important;
    max-width: 100% !important;
    width: 100% !important;
    overflow: visible !important;
  }
}

.a4-document-page {
  width: 210mm;
  min-height: 297mm;
  padding: 14mm 16mm;
  margin: 0 auto;
  background-color: #ffffff;
  color: #1a1f2c;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
}

.watermark-anulado {
  position: absolute;
  top: 40%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-30deg);
  font-size: 5rem;
  font-weight: 800;
  color: rgba(239, 68, 68, 0.18);
  border: 8px solid rgba(239, 68, 68, 0.25);
  padding: 10px 40px;
  border-radius: 12px;
  text-transform: uppercase;
  pointer-events: none;
  user-select: none;
  z-index: 5;
}
`;

// CSS completo para a janela de impressão (inclui estilos de ecrã + @media print)
const PRINT_WINDOW_CSS = `
${DOCUMENTOS_PRINT_CSS}

/* Estilos de ecrã para a janela de impressão */
.a4-document-page {
  width: 210mm;
  min-height: 297mm;
  padding: 14mm 16mm;
  margin: 0 auto;
  background-color: #ffffff;
  color: #1a1f2c;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
}

.watermark-anulado {
  position: absolute;
  top: 40%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-30deg);
  font-size: 5rem;
  font-weight: 800;
  color: rgba(239, 68, 68, 0.18);
  border: 8px solid rgba(239, 68, 68, 0.25);
  padding: 10px 40px;
  border-radius: 12px;
  text-transform: uppercase;
  pointer-events: none;
  user-select: none;
  z-index: 5;
}

/* Resto dos estilos do documento-print.css para ecrã */
.a4-document-page { width: 210mm; min-height: 297mm; padding: 14mm 16mm; margin: 0 auto; background-color: #ffffff; color: #1a1f2c; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; box-sizing: border-box; position: relative; display: flex; flex-direction: column; }
.watermark-anulado { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg); font-size: 5rem; font-weight: 800; color: rgba(239, 68, 68, 0.18); border: 8px solid rgba(239, 68, 68, 0.25); padding: 10px 40px; border-radius: 12px; text-transform: uppercase; pointer-events: none; user-select: none; z-index: 5; }
.a4-document-batch > [data-document-print]:not(:last-child) { break-after: page; page-break-after: always; }
.a4-document-container { box-shadow: none !important; margin: 0 !important; padding: 0 !important; max-width: 100% !important; width: 100% !important; overflow: visible !important; }
`;

interface DocumentoPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documento?: DocumentoPrintModel | null;
  documentoRh?: DocumentoRhPrintModel | null;
  documentosRh?: DocumentoRhPrintModel[] | null;
  onAfterPrint?: () => void;
}

export const DocumentoPreviewDialog: React.FC<DocumentoPreviewDialogProps> = ({
  open,
  onOpenChange,
  documento,
  documentoRh,
  documentosRh,
  onAfterPrint,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const printWindowRef = useRef<Window | null>(null);

  const listaRh = documentosRh && documentosRh.length > 0 ? documentosRh : documentoRh ? [documentoRh] : [];
  const hasDocument = !!documento || listaRh.length > 0;

  const titulo = hasDocument
    ? (documento
        ? `${documento.tituloDocumento} (${documento.numero})`
        : listaRh.length === 1
          ? `${listaRh[0].tituloDocumento} (${listaRh[0].numero})`
          : `${listaRh[0].tituloDocumento} (${listaRh.length} documentos)`)
      : 'A carregar...';

  const suggestedBase = hasDocument
    ? (documento
        ? `${documento.tipoDocumento}_${documento.numero}`
        : listaRh.length === 1
          ? `${listaRh[0].tipoDocumento}_${listaRh[0].numero}`
          : `${listaRh[0].tipoDocumento}_LOTE_${listaRh.length}`)
      : 'documento';

  // Função para abrir janela de impressão dedicada
  const handlePrint = () => {
    const documentRoot = document.querySelector('[data-document-print-root]');
    if (!documentRoot) {
      toast.error('Conteúdo do documento não encontrado para impressão.');
      return;
    }

    const printHtml = `<!DOCTYPE html>
<html lang="pt-AO">
<head>
  <meta charset="utf-8" />
  <style>
${PRINT_WINDOW_CSS}
  </style>
</head>
<body>
${documentRoot.outerHTML}
</body>
</html>`;

    // Abre janela de impressão
    const printWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
    if (!printWindow) {
      toast.error('Bloqueador de pop-ups impediu a abertura da janela de impressão. Permita pop-ups para este site.');
      return;
    }

    printWindow.document.write(printHtml);
    printWindow.document.close();

    // Aguarda carregar e imprime
    printWindow.onload = () => {
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        onAfterPrint?.();
      }, 300);
    };

    // Limpa referência quando janela fecha
    printWindow.onbeforeunload = () => {
      printWindowRef.current = null;
    };
    printWindowRef.current = printWindow;

    onAfterPrint?.();
  };

  // Fecha janela de impressão se dialog fechar
  useEffect(() => {
    return () => {
      if (printWindowRef.current && !printWindowRef.current.closed) {
        printWindowRef.current.close();
      }
    };
  }, []);

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const filename = `${suggestedBase.replace(/[/\\?%*:|"<>]/g, '_')}.pdf`;

      // Captura o HTML do documento (sem a barra de ações do dialog)
      const documentRoot = document.querySelector('[data-document-print-root]');
      if (!documentRoot) {
        toast.error('Conteúdo do documento não encontrado para exportação.');
        return;
      }

      // Inclui o CSS inline no HTML para exportação correta
      const documentContent = documentRoot.outerHTML;
      const documentoHtml = `<!DOCTYPE html>
<html lang="pt-AO">
<head>
  <meta charset="utf-8" />
  <style>
${DOCUMENTOS_PRINT_CSS}
  </style>
</head>
<body>
${documentContent}
</body>
</html>`;

      const res = await window.api.documentoPrint.exportPdf({ 
        suggestedFilename: filename,
        documentoHtml 
      });

      if (res.success) {
        if (res.data.canceled) return;
        if (res.data.filePath) {
          toast.success(`PDF guardado com sucesso: ${res.data.filePath}`);
          onAfterPrint?.();
        }
      } else {
        toast.error('Erro ao exportar PDF: ' + res.error.message);
      }
    } catch {
      toast.error('Erro ao comunicar com o processo de exportação.');
    } finally {
      setIsExporting(false);
    }
  };

  // Mostra estado de carregamento se não há documento ainda
  if (!hasDocument) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-100">
          <DialogHeader className="p-4 bg-white border-b border-slate-200 flex flex-row items-center justify-between no-print">
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Visualização de Documento
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4 text-slate-600">
              <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
              <span className="text-sm font-medium">A carregar documento...</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-100">
        {/* Barra superior de ações */}
        <DialogHeader className="p-4 bg-white border-b border-slate-200 flex flex-row items-center justify-between no-print">
          <div>
            <DialogTitle className="text-base font-bold text-slate-900">
              Visualização de Documento: {titulo}
            </DialogTitle>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Imprimir</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const documentRoot = document.querySelector('[data-document-print-root]');
                if (documentRoot) {
                  const printHtml = `<!DOCTYPE html>
<html lang="pt-AO">
<head>
  <meta charset="utf-8" />
  <style>
${PRINT_WINDOW_CSS}
  </style>
</head>
<body>
${documentRoot.outerHTML}
</body>
</html>`;
                  const printWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
                  if (printWindow) {
                    printWindow.document.write(printHtml);
                    printWindow.document.close();
                    printWindow.onload = () => { printWindow.focus(); setTimeout(() => printWindow.print(), 300); };
                  } else {
                    toast.error('Bloqueador de pop-ups impediu a abertura da janela de impressão.');
                  }
                }
              }}
              className="flex items-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4 text-slate-600" />
              <span>Janela de Impressão</span>
            </Button>
            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={isExporting}
              className="bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Exportar PDF</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Conteúdo com scroll e visualização A4 */}
        <div className="flex-1 overflow-y-auto p-6 flex justify-center bg-slate-200/70 a4-document-container">
          <div data-document-print-root className="a4-document-batch flex flex-col gap-6">
            {documento && <DocumentoA4 documento={documento} />}
            {listaRh.map((doc, idx) => (
              <DocumentoRhA4 key={`${doc.numero}-${idx}`} documento={doc} />
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};