#!/usr/bin/env node
// Legge un file Word e stampa il testo estratto (mammoth). Usage: docx-read.js <file.docx>
const mammoth = require('mammoth');

const [, , filePath] = process.argv;
if (!filePath) {
  console.error('Usage: docx-read.js <file.docx>');
  process.exit(2);
}

mammoth.extractRawText({ path: filePath })
  .then(({ value, messages }) => {
    for (const m of messages) console.error(`docx-read: ${m.message}`);
    console.log(value);
  })
  .catch((exc) => { console.error(exc?.message || exc); process.exit(1); });
