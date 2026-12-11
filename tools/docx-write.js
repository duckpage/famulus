#!/usr/bin/env node
// Scrive un file Word da markdown ristretto (#/##/### titoli, - elenchi, 1. numerati, **bold**). Usage: docx-write.js <input.md> <output.docx>
const fs = require('node:fs');
const { Document, Packer, Paragraph, TextRun, HeadingLevel } = require('docx');

const [, , mdPath, outPath] = process.argv;
if (!mdPath || !outPath) {
  console.error('Usage: docx-write.js <input.md> <output.docx>');
  process.exit(2);
}

function runsOf(line) {
  return line.split(/(\*\*.+?\*\*)/g).filter(Boolean).map((part) =>
    part.startsWith('**') && part.endsWith('**')
      ? new TextRun({ text: part.slice(2, -2), bold: true })
      : new TextRun(part),
  );
}

const HEADING = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 };
const lines = fs.readFileSync(mdPath, 'utf8').split(/\r?\n/);
const paragraphs = [];

for (const line of lines) {
  if (!line.trim()) continue;
  const mH = line.match(/^(#{1,3})\s+(.*)$/);
  const mBullet = line.match(/^[-•]\s+(.*)$/);
  const mNum = line.match(/^\d+[.)]\s+(.*)$/);
  if (mH) {
    paragraphs.push(new Paragraph({ heading: HEADING[mH[1].length], children: runsOf(mH[2]) }));
  } else if (mBullet) {
    paragraphs.push(new Paragraph({ bullet: { level: 0 }, children: runsOf(mBullet[1]) }));
  } else if (mNum) {
    paragraphs.push(new Paragraph({ numbering: { reference: 'default-numbering', level: 0 }, children: runsOf(mNum[1]) }));
  } else {
    paragraphs.push(new Paragraph({ children: runsOf(line) }));
  }
}

const doc = new Document({
  numbering: { config: [{ reference: 'default-numbering', levels: [{ level: 0, format: 'decimal', text: '%1.' }] }] },
  sections: [{ children: paragraphs }],
});

Packer.toBuffer(doc)
  .then((buf) => { fs.writeFileSync(outPath, buf); console.log(outPath); })
  .catch((exc) => { console.error(exc?.message || exc); process.exit(1); });
