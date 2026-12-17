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

// CSS base completo (sem @media print) - usado tanto para ecrã quanto para PDF export
// Deve corresponder a src/renderer/src/styles/documentos-print.css
const DOCUMENTOS_BASE_CSS = `
/**
 * @file documentos-print.css
 * @description Estilos base para documentos A4 (ecrã + impressão + exportação PDF)
 */

@page {
  size: A4 portrait;
  margin: 10mm;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  background: #ffffff;
  color: #000;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 12px;
  line-height: 1.4;
}

.no-print {
  display: none !important;
}

/* Página A4 */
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

/* Layout do batch de documentos */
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

/* Estilos específicos do documento */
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

/* Tabelas */
table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  padding: 4px 6px;
  text-align: left;
  vertical-align: top;
}

th {
  background: #1a1f2c;
  color: white;
  font-weight: 600;
  font-size: 10px;
  text-transform: uppercase;
}

td {
  font-size: 11px;
  color: #1a1f2c;
  border-bottom: 1px solid #e2e8f0;
}

tr:nth-child(even) td {
  background: #f8fafc;
}

/* Utilitários */
.text-right { text-align: right; }
.text-center { text-align: center; }
.font-bold { font-weight: 700; }
.font-semibold { font-weight: 600; }
.font-medium { font-weight: 500; }
.font-mono { font-family: 'SF Mono', 'Fira Code', monospace; }
.tabular-nums { font-variant-numeric: tabular-nums; }
.text-slate-900 { color: #1a1f2c; }
.text-slate-800 { color: #1e293b; }
.text-slate-700 { color: #334155; }
.text-slate-600 { color: #475569; }
.text-slate-500 { color: #64748b; }
.text-slate-400 { color: #94a3b8; }
.text-rose-700 { color: #be123c; }
.text-emerald-700 { color: #047857; }
.text-amber-700 { color: #b45309; }
.text-amber-900 { color: #78350f; }
.bg-slate-50 { background: #f8fafc; }
.bg-slate-100 { background: #f1f5f9; }
.bg-amber-50 { background: #fffbeb; }
.border-slate-200 { border-color: #e2e8f0; }
.border-slate-300 { border-color: #cbd5e1; }
.border-amber-300 { border-color: #fcd34d; }
.border-rose-500 { border-color: #f43f5e; }
.rounded { border-radius: 0.375rem; }
.shadow-lg { box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1); }
.flex { display: flex; }
.flex-col { flex-direction: column; }
.items-center { align-items: center; }
.justify-between { justify-content: space-between; }
.justify-end { justify-content: flex-end; }
.gap-1 { gap: 0.25rem; }
.gap-2 { gap: 0.5rem; }
.gap-3 { gap: 0.75rem; }
.gap-4 { gap: 1rem; }
.gap-6 { gap: 1.5rem; }
.p-1 { padding: 0.25rem; }
.p-2 { padding: 0.5rem; }
.p-3 { padding: 0.75rem; }
.py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
.py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
.py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
.px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
.px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
.px-4 { padding-left: 1rem; padding-right: 1rem; }
.pb-4 { padding-bottom: 1rem; }
.pt-6 { padding-top: 1.5rem; }
.mb-4 { margin-bottom: 1rem; }
.mt-1 { margin-top: 0.25rem; }
.mt-2 { margin-top: 0.5rem; }
.mt-4 { margin-top: 1rem; }
.mt-auto { margin-top: auto; }
.space-y-1 > * + * { margin-top: 0.25rem; }
.space-y-2 > * + * { margin-top: 0.5rem; }
.space-y-3 > * + * { margin-top: 0.75rem; }
.space-y-4 > * + * { margin-top: 1rem; }
.space-y-6 > * + * { margin-top: 1.5rem; }
.overflow-hidden { overflow: hidden; }
.overflow-y-auto { overflow-y: auto; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.max-w-5xl { max-width: 64rem; }
.max-h-\[92vh\] { max-height: 92vh; }
.h-full { height: 100%; }
.w-full { width: 100%; }
.max-w-\[55\%\] { max-width: 55%; }
.max-w-\[42\%\] { max-width: 42%; }
.max-w-\[40\%\] { max-width: 40%; }
.w-20 { width: 5rem; }
.h-20 { height: 5rem; }
.w-16 { width: 4rem; }
.h-16 { height: 4rem; }
.max-h-20 { max-height: 5rem; }
.object-contain { object-fit: contain; }
.rounded { border-radius: 0.25rem; }
.rounded-sm { border-radius: 0.125rem; }
.border { border-width: 1px; }
.border-2 { border-width: 2px; }
.border-b { border-bottom-width: 1px; }
.border-b-2 { border-bottom-width: 2px; }
.border-t { border-top-width: 1px; }
.border-t-2 { border-top-width: 2px; }
.border-b-3 { border-bottom-width: 3px; }
.border-slate-200 { border-color: #e2e8f0; }
.border-slate-300 { border-color: #cbd5e1; }
.border-amber-500 { border-color: #f59e0b; }
.border-rose-500 { border-color: #f43f5e; }
.border-amber-200 { border-color: #fde68a; }
.border-dashed { border-style: dashed; }
.bg-white { background: white; }
.bg-slate-50 { background: #f8fafc; }
.bg-slate-100 { background: #f1f5f9; }
.bg-slate-900 { background: #1a1f2c; }
.bg-amber-50 { background: #fffbeb; }
.bg-rose-50 { background: #fff1f2; }
.text-slate-950 { color: #1a1f2c; }
.text-slate-900 { color: #1a1f2c; }
.text-slate-800 { color: #1e293b; }
.text-slate-700 { color: #334155; }
.text-slate-600 { color: #475569; }
.text-slate-500 { color: #64748b; }
.text-slate-400 { color: #94a3b8; }
.text-slate-300 { color: #cbd5e1; }
.text-slate-100 { color: #f1f5f9; }
.text-white { color: white; }
.text-amber-700 { color: #b45309; }
.text-amber-900 { color: #783509; }
.text-rose-700 { color: #be123c; }
.text-emerald-700 { color: #047857; }
.text-amber-500 { color: #f59e0b; }
.text-amber-500 { color: #f59e0b; }
.font-bold { font-weight: 700; }
.font-semibold { font-weight: 600; }
.font-medium { font-weight: 500; }
.font-mono { font-family: 'SF Mono', 'Fira Code', monospace; }
.tabular-nums { font-variant-numeric: tabular-nums; }
.uppercase { text-transform: uppercase; }
.tracking-wider { letter-spacing: 0.05em; }
.tracking-wide { letter-spacing: 0.025em; }
.text-xs { font-size: 0.75rem; line-height: 1rem; }
.text-sm { font-size: 0.875rem; line-height: 1.25rem; }
.text-base { font-size: 1rem; line-height: 1.5rem; }
.text-lg { font-size: 1.125rem; line-height: 1.75rem; }
.text-\[10px\] { font-size: 10px; }
.text-\[11px\] { font-size: 11px; }
.text-\[9px\] { font-size: 9px; }
.text-\[8px\] { font-size: 8px; }
.leading-tight { line-height: 1.25; }
.leading-relaxed { line-height: 1.625; }
.italic { font-style: italic; }
.flex-1 { flex: 1 1 0%; }
.shrink-0 { flex-shrink: 0; }
.flex-wrap { flex-wrap: wrap; }
.gap-1 { gap: 0.25rem; }
.gap-2 { gap: 0.5rem; }
.gap-3 { gap: 0.75rem; }
.gap-4 { gap: 1rem; }
.grid { display: grid; }
.grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
.col-span-2 { grid-column: span 2; }
.col-span-5 { grid-column: span 5; }
.col-span-7 { grid-column: span 7; }
.col-span-12 { grid-column: span 12; }
.items-start { align-items: flex-start; }
.justify-between { justify-content: space-between; }
.justify-end { justify-content: flex-end; }
.items-baseline { align-items: baseline; }
.overflow-x-auto { overflow-x: auto; }
.border { border-width: 1px; }
.border-b { border-bottom-width: 1px; }
.border-t { border-top-width: 1px; }
.border-l { border-left-width: 1px; }
.border-r { border-right-width: 1px; }
.border-2 { border-width: 2px; }
.border-t-2 { border-top-width: 2px; }
.border-b-2 { border-bottom-width: 2px; }
.border-b-3 { border-bottom-width: 3px; }
.border-dashed { border-style: dashed; }
.border-amber-300 { border-color: #fcd34d; }
.border-amber-500 { border-color: #f59e0b; }
.border-rose-500 { border-color: #f43f5e; }
.border-amber-200 { border-color: #fde68a; }
.bg-amber-50 { background: #fffbeb; }
.bg-amber-50\/40 { background: rgba(255, 251, 235, 0.4); }
.bg-amber-50\/70 { background: rgba(255, 251, 235, 0.7); }
.bg-slate-50 { background: #f8fafc; }
.bg-slate-100 { background: #f1f5f9; }
.bg-slate-200 { background: #e2e8f0; }
.bg-slate-300 { background: #d1d5db; }
.bg-slate-900 { background: #1a1f2c; }
.bg-slate-950 { background: #020617; }
.bg-white { background: white; }
.bg-red-50 { background: #fef2f2; }
.text-red-600 { color: #dc2626; }
.text-red-700 { color: #b91c1c; }
.text-amber-600 { color: #d97706; }
.text-emerald-600 { color: #059669; }
.text-amber-700 { color: #b45309; }
.text-rose-700 { color: #be123c; }
.text-emerald-700 { color: #047857; }
.text-slate-400 { color: #94a3b8; }
.text-slate-500 { color: #64748b; }
.text-slate-600 { color: #475569; }
.text-slate-700 { color: #334155; }
.text-slate-800 { color: #1e293b; }
.text-slate-900 { color: #1e293b; }
.text-slate-950 { color: #020617; }
.font-bold { font-weight: 700; }
.font-semibold { font-weight: 600; }
.font-medium { font-weight: 500; }
.font-mono { font-family: 'SF Mono', 'Fira Code', monospace; }
.tabular-nums { font-variant-numeric: tabular-nums; }
.text-center { text-align: center; }
.text-right { text-align: right; }
.text-left { text-align: left; }
.text-ellipsis { text-overflow: ellipsis; }
.whitespace-nowrap { white-space: nowrap; }
.p-1 { padding: 0.25rem; }
.p-2 { padding: 0.5rem; }
.p-3 { padding: 0.75rem; }
.p-4 { padding: 1rem; }
.p-6 { padding: 1.5rem; }
.px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
.px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
.px-4 { padding-left: 1rem; padding-right: 1rem; }
.px-6 { padding-left: 1.5rem; padding-right: 1.5rem; }
.py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
.py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
.py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
.py-4 { padding-top: 1rem; padding-bottom: 1rem; }
.pt-1 { padding-top: 0.25rem; }
.pt-2 { padding-top: 0.5rem; }
.pt-4 { padding-top: 1rem; }
.pb-4 { padding-bottom: 1rem; }
.pb-6 { padding-bottom: 1.5rem; }
.mt-1 { margin-top: 0.25rem; }
.mt-2 { margin-top: 0.5rem; }
.mt-4 { margin-top: 1rem; }
.mt-auto { margin-top: auto; }
.mb-1 { margin-bottom: 0.25rem; }
.mb-2 { margin-bottom: 0.5rem; }
.mb-4 { margin-bottom: 1rem; }
.mr-1 { margin-right: 0.25rem; }
.mr-2 { margin-right: 0.5rem; }
.mr-3 { margin-right: 0.75rem; }
.mr-4 { margin-right: 1rem; }
.ml-2 { margin-left: 0.5rem; }
.ml-4 { margin-left: 1rem; }
.mx-auto { margin-left: auto; margin-right: auto; }
.mx-3 { margin-left: 0.75rem; margin-right: 0.75rem; }
.my-1 { margin-top: 0.25rem; margin-bottom: 0.25rem; }
.my-2 { margin-top: 0.5rem; margin-bottom: 0.5rem; }
.-mb-px { margin-bottom: -1px; }
.rounded { border-radius: 0.25rem; }
.rounded-md { border-radius: 0.375rem; }
.rounded-lg { border-radius: 0.5rem; }
.rounded-sm { border-radius: 0.125rem; }
.shadow { box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.shadow-lg { box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1); }
.shadow-sm { box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05); }
.shadow-xs { box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05); }
.transition-colors { transition-property: color, background-color, border-color, text-decoration-color, fill, stroke; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
.transition-all { transition-property: all; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
.hover\:bg-slate-50:hover { background: #f8fafc; }
.hover\:bg-slate-100:hover { background: #f1f5f9; }
.hover\:bg-slate-200:hover { background: #e2e8f0; }
.hover\:bg-slate-700:hover { background: #334155; }
.hover\:bg-slate-800:hover { background: #1e293b; }
.hover\:bg-red-50:hover { background: #fef2f2; }
.hover\:bg-emerald-50:hover { background: #ecfdf5; }
.hover\:text-slate-600:hover { color: #475569; }
.hover\:text-slate-700:hover { color: #334155; }
.hover\:text-slate-800:hover { color: #1e293b; }
.hover\:text-primary:hover { color: #3b82f6; }
.hover\:text-foreground:hover { color: #1a1f2c; }
.focus\:outline-none:focus { outline: none; }
.focus\:ring-2:focus { box-shadow: 0 0 0 2px; }
.focus\:border-primary:focus { border-color: #3b82f6; }
.disabled\:opacity-50:disabled { opacity: 0.5; }
.disabled\:cursor-not-allowed:disabled { cursor: not-allowed; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0; }
.absolute { position: absolute; }
.relative { position: relative; }
.fixed { position: fixed; }
.sticky { position: sticky; }
.inset-0 { top: 0; right: 0; bottom: 0; left: 0; }
.top-0 { top: 0; }
.right-0 { right: 0; }
.bottom-0 { bottom: 0; }
.left-0 { left: 0; }
.top-4 { top: 1rem; }
.right-4 { right: 1rem; }
.z-5 { z-index: 5; }
.z-10 { z-index: 10; }
.z-50 { z-index: 50; }
.flex { display: flex; }
.inline-flex { display: inline-flex; }
.grid { display: grid; }
.hidden { display: none; }
.block { display: block; }
.inline-block { display: inline-block; }
.inline { display: inline; }
.flex-row { flex-direction: row; }
.flex-col { flex-direction: column; }
.flex-wrap { flex-wrap: wrap; }
.items-start { align-items: flex-start; }
.items-center { align-items: center; }
.items-end { align-items: flex-end; }
.items-baseline { align-items: baseline; }
.justify-start { justify-content: flex-start; }
.justify-center { justify-content: center; }
.justify-end { justify-content: flex-end; }
.justify-between { justify-content: space-between; }
.gap-0 { gap: 0; }
.gap-1 { gap: 0.25rem; }
.gap-2 { gap: 0.5rem; }
.gap-3 { gap: 0.75rem; }
.gap-4 { gap: 1rem; }
.gap-5 { gap: 1.25rem; }
.gap-6 { gap: 1.5rem; }
.gap-8 { gap: 2rem; }
.space-x-1 > * + * { margin-left: 0.25rem; }
.space-x-2 > * + * { margin-left: 0.5rem; }
.space-x-3 > * + * { margin-left: 0.75rem; }
.space-x-4 > * + * { margin-left: 1rem; }
.space-y-1 > * + * { margin-top: 0.25rem; }
.space-y-2 > * + * { margin-top: 0.5rem; }
.space-y-3 > * + * { margin-top: 0.75rem; }
.space-y-4 > * + * { margin-top: 1rem; }
.space-y-6 > * + * { margin-top: 1.5rem; }
.overflow-hidden { overflow: hidden; }
.overflow-x-auto { overflow-x: auto; }
.overflow-y-auto { overflow-y: auto; }
.whitespace-nowrap { white-space: nowrap; }
.text-ellipsis { text-overflow: ellipsis; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.min-w-0 { min-width: 0; }
.min-w-\[200px\] { min-width: 200px; }
.min-w-\[260px\] { min-width: 260px; }
.max-w-\[70\%\] { max-width: 70%; }
.max-w-\[260px\] { max-width: 260px; }
.w-4 { width: 1rem; }
.w-5 { width: 1.25rem; }
.w-6 { width: 1.5rem; }
.w-7 { width: 1.75rem; }
.w-8 { width: 2rem; }
.w-9 { width: 2.25rem; }
.w-10 { width: 2.5rem; }
.h-4 { height: 1rem; }
.h-5 { height: 1.25rem; }
.h-6 { height: 1.5rem; }
.h-7 { height: 1.75rem; }
.h-8 { height: 2rem; }
.h-9 { height: 2.25rem; }
.h-10 { height: 2.5rem; }
.h-12 { height: 3rem; }
.h-16 { height: 4rem; }
.h-20 { height: 5rem; }
.h-24 { height: 6rem; }
.h-full { height: 100%; }
.h-\[calc\(100\%-48px\)\] { height: calc(100% - 48px); }
.h-\[calc\(100\%-200px\)\] { height: calc(100% - 200px); }
.w-1\/2 { width: 50%; }
.w-2\/3 { width: 66.6667%; }
.w-3\/4 { width: 75%; }
.w-\[36px\] { width: 36px; }
.w-\[72px\] { width: 72px; }
.w-\[120px\] { width: 120px; }
.max-w-xs { max-width: 20rem; }
.max-w-sm { max-width: 24rem; }
.max-w-md { max-width: 28rem; }
.max-w-lg { max-width: 32rem; }
.max-w-xl { max-width: 36rem; }
.max-w-2xl { max-width: 42rem; }
.max-w-3xl { max-width: 48rem; }
.max-w-4xl { max-width: 56rem; }
.max-w-5xl { max-width: 64rem; }
.max-w-full { max-width: 100%; }
.max-h-\[92vh\] { max-height: 92vh; }
.overflow-hidden { overflow: hidden; }
.overflow-y-auto { overflow-y: auto; }
.overflow-x-auto { overflow-x: auto; }
.rounded { border-radius: 0.25rem; }
.rounded-md { border-radius: 0.375rem; }
.rounded-lg { border-radius: 0.5rem; }
.rounded-full { border-radius: 9999px; }
.border { border-width: 1px; }
.border-2 { border-width: 2px; }
.border-t { border-top-width: 1px; }
.border-b { border-bottom-width: 1px; }
.border-l { border-left-width: 1px; }
.border-r { border-right-width: 1px; }
.border-t-2 { border-top-width: 2px; }
.border-b-2 { border-bottom-width: 2px; }
.border-dashed { border-style: dashed; }
.border-slate-200 { border-color: #e2e8f0; }
.border-slate-300 { border-color: #cbd5e1; }
.border-slate-400 { border-color: #94a3b8; }
.border-slate-500 { border-color: #64748b; }
.border-slate-600 { border-color: #475569; }
.border-slate-700 { border-color: #334155; }
.border-slate-800 { border-color: #1e293b; }
.border-slate-900 { border-color: #1a1f2c; }
.border-amber-200 { border-color: #fde68a; }
.border-amber-300 { border-color: #fcd34d; }
.border-amber-500 { border-color: #f59e0b; }
.border-rose-500 { border-color: #f43f5e; }
.border-red-500 { border-color: #ef4444; }
.bg-transparent { background: transparent; }
.bg-white { background: white; }
.bg-slate-50 { background: #f8fafc; }
.bg-slate-100 { background: #f1f5f9; }
.bg-slate-200 { background: #e2e8f0; }
.bg-slate-300 { background: #d1d5db; }
.bg-slate-400 { background: #94a3b8; }
.bg-slate-500 { background: #64748b; }
.bg-slate-600 { background: #475569; }
.bg-slate-700 { background: #334155; }
.bg-slate-800 { background: #1e293b; }
.bg-slate-900 { background: #1a1f2c; }
.bg-slate-950 { background: #020617; }
.bg-red-50 { background: #fef2f2; }
.bg-red-100 { background: #fee2e2; }
.bg-red-500 { background: #ef4444; }
.bg-red-600 { background: #dc2626; }
.bg-emerald-50 { background: #ecfdf5; }
.bg-emerald-100 { background: #d1fae5; }
.bg-emerald-500 { background: #10b981; }
.bg-emerald-600 { background: #059669; }
.bg-amber-50 { background: #fffbeb; }
.bg-amber-100 { background: #fef3c7; }
.bg-amber-500 { background: #f59e0b; }
.bg-emerald-50 { background: #ecfdf5; }
.bg-emerald-100 { background: #d1fae5; }
.bg-emerald-500 { background: #10b981; }
.bg-rose-50 { background: #fff1f2; }
.bg-rose-100 { background: #ffe4e6; }
.bg-rose-500 { background: #f43f5e; }
.text-transparent { color: transparent; }
.text-current { color: currentColor; }
.text-inherit { color: inherit; }
.placeholder-text-slate-400::placeholder { color: #94a3b8; }
.placeholder-text-slate-500::placeholder { color: #64748b; }
`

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

  // Função para abrir janela de impressão dedicada - DEVE ser síncrona no click handler
  const openPrintWindow = () => {
    const documentRoot = document.querySelector('[data-document-print-root]');
    if (!documentRoot) {
      toast.error('Conteúdo do documento não encontrado para impressão.');
      return null;
    }

    

    // Abre janela de impressão IMEDIATAMENTE (síncrono no click handler)
    const printWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
    if (!printWindow) {
      toast.error('Bloqueador de pop-ups impediu a abertura da janela de impressão. Permita pop-ups para este site.');
      return null;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html lang="pt-AO">
<head>
  <meta charset="utf-8" />
  <style>
${DOCUMENTOS_BASE_CSS}
  </style>
</head>
<body>
${documentRoot.outerHTML}
</body>
</html>`);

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
    return printWindow;
  };

  // Função para abrir janela de impressão sem imprimir automaticamente
  const openPrintPreviewWindow = () => {
    const documentRoot = document.querySelector('[data-document-print-root]');
    if (!documentRoot) {
      toast.error('Conteúdo do documento não encontrado para impressão.');
      return;
    }

    

    const printWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
    if (!printWindow) {
      toast.error('Bloqueador de pop-ups impediu a abertura da janela de impressão. Permita pop-ups para este site.');
      return;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html lang="pt-AO">
<head>
  <meta charset="utf-8" />
  <style>
${DOCUMENTOS_BASE_CSS}
  </style>
</head>
<body>
${documentRoot.outerHTML}
</body>
</html>`);

    printWindow.onload = () => {
      printWindow.focus();
    };

    printWindow.onbeforeunload = () => {
      printWindowRef.current = null;
    };
    printWindowRef.current = printWindow;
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
${DOCUMENTOS_BASE_CSS}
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
              onClick={openPrintWindow}
              className="flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Imprimir</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={openPrintPreviewWindow}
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