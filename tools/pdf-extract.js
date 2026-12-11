#!/usr/bin/env node
// Estrae testo e pagine come PNG da un PDF (pdfjs-dist + @napi-rs/canvas). Usage: pdf-extract.js <file.pdf> <output-dir> [scale=2]
const fs = require('node:fs');
const path = require('node:path');
const { createCanvas } = require('@napi-rs/canvas');

const [, , pdfPath, outDir, scaleArg] = process.argv;
if (!pdfPath || !outDir) {
  console.error('Usage: pdf-extract.js <file.pdf> <output-dir> [scale=2]');
  process.exit(2);
}
const scale = Number(scaleArg) || 2;
fs.mkdirSync(outDir, { recursive: true });

// Ricostruisce righe/spazi da textContent.items: un semplice join(' ') produce testo illeggibile (pdfjs non separa le righe da solo).
function layoutText(items) {
  let out = '';
  let lastY = null;
  let lastEndX = null;
  for (const it of items) {
    const [, , , , x, y] = it.transform;
    const newLine = lastY !== null && Math.abs(y - lastY) > 2;
    if (newLine) out += '\n';
    else if (lastEndX !== null && x - lastEndX > it.width * 0.15) out += ' ';
    out += it.str;
    lastY = y;
    lastEndX = x + it.width;
    if (it.hasEOL) { out += '\n'; lastY = null; lastEndX = null; }
  }
  return out;
}

// pdfjs-dist si aspetta un canvas DOM-like: adattatore minimo su @napi-rs/canvas.
class NodeCanvasFactory {
  create(width, height) {
    const canvas = createCanvas(width, height);
    return { canvas, context: canvas.getContext('2d') };
  }
  reset(canvasAndContext, width, height) {
    canvasAndContext.canvas.width = width;
    canvasAndContext.canvas.height = height;
  }
  destroy(canvasAndContext) {
    canvasAndContext.canvas = null;
    canvasAndContext.context = null;
  }
}

async function main() {
  // pdfjs-dist >=4 è ESM-only (niente più legacy/build/pdf.js CJS): import dinamico da questo file CommonJS.
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

  const doc = await pdfjsLib.getDocument({
    data: new Uint8Array(fs.readFileSync(pdfPath)),
    isEvalSupported: false,
  }).promise;

  const textParts = [];
  const pages = [];
  const likelyScannedPages = [];
  const canvasFactory = new NodeCanvasFactory();

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);

    const textContent = await page.getTextContent();
    const pageText = layoutText(textContent.items);
    textParts.push(`--- Pagina ${i} ---\n${pageText}`);
    // Poco testo estraibile su una pagina intera: quasi certamente scansionata (immagine senza layer di testo).
    if (pageText.replace(/\s/g, '').length < 20) likelyScannedPages.push(i);

    const viewport = page.getViewport({ scale });
    const { canvas, context } = canvasFactory.create(viewport.width, viewport.height);
    await page.render({ canvasContext: context, viewport, canvasFactory }).promise;

    const pagePath = path.join(outDir, `page-${String(i).padStart(2, '0')}.png`);
    fs.writeFileSync(pagePath, canvas.toBuffer('image/png'));
    pages.push(pagePath);
  }

  const textFile = path.join(outDir, 'text.txt');
  fs.writeFileSync(textFile, textParts.join('\n\n'));

  console.log(JSON.stringify({ text_file: textFile, pages, likely_scanned_pages: likelyScannedPages }, null, 2));
}

main().catch((exc) => { console.error(exc?.message || exc); process.exit(1); });
