#!/usr/bin/env node
// OCR of an image (tesseract.js, WASM). Usage: ocr.js <file.png|jpg> [lang=ita+eng]
// Language data comes from TESSDATA_DIR (bundled in the image): no download at runtime.
const os = require('os');
const { createWorker } = require('tesseract.js');

const [, , imgPath, lang] = process.argv;
if (!imgPath) {
  console.error('Usage: ocr.js <file.png|jpg> [lang=ita+eng]');
  process.exit(2);
}

async function main() {
  const local = process.env.TESSDATA_DIR;
  const options = local ? { langPath: local, gzip: true, cachePath: os.tmpdir() } : {};
  const worker = await createWorker(lang || 'ita+eng', 1, options);
  const { data } = await worker.recognize(imgPath);
  await worker.terminate();
  console.log(data.text);
}

main().catch((exc) => { console.error(exc?.message || exc); process.exit(1); });
