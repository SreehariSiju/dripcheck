// Loads pdf.js only when someone opens a PDF, so the first page stays small.
// The worker ships with the app (and is precached), so nothing is fetched from elsewhere.
import { extractPages, pagesToCSV } from './pdf';

export async function pdfToCSV(data: ArrayBuffer, password?: string): Promise<string | null> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // pdf.js may detach the buffer, so hand it a copy and keep ours for a password retry.
  const pages = await extractPages(pdfjs, new Uint8Array(data.slice(0)), password);
  return pagesToCSV(pages);
}
