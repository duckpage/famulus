#!/usr/bin/env node
// Scrive un file Excel da JSON {sheetName: righe[][]}. Usage: excel-write.js <data.json> <output.xlsx>
const fs = require('node:fs');
const XLSX = require('xlsx');

const [, , dataPath, outPath] = process.argv;
if (!dataPath || !outPath) {
  console.error('Usage: excel-write.js <data.json> <output.xlsx>');
  process.exit(2);
}

const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const wb = XLSX.utils.book_new();
for (const [name, rows] of Object.entries(data)) {
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name.slice(0, 31));
}
fs.writeFileSync(outPath, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
console.log(outPath);
