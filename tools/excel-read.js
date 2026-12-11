#!/usr/bin/env node
// Legge un file Excel e stampa in JSON {sheetName: righe[][]}. Usage: excel-read.js <file.xlsx>
const fs = require('node:fs');
const XLSX = require('xlsx');

const [, , filePath] = process.argv;
if (!filePath) {
  console.error('Usage: excel-read.js <file.xlsx>');
  process.exit(2);
}

const wb = XLSX.read(fs.readFileSync(filePath));
const out = {};
for (const name of wb.SheetNames) {
  out[name] = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null });
}
console.log(JSON.stringify(out, null, 2));
