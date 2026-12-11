---
name: tools
description: "Elenco degli strumenti gia' pronti in /app/tools/ per leggere/scrivere PDF, Excel, Word e fare OCR su immagini. Usare SEMPRE questi invece di installare librerie o scrivere script di estrazione da zero."
---
# Skill: strumenti documenti (/app/tools/)

Tutte le librerie sono gia' nell'immagine (nessun `npm install` a runtime).
Ogni comando stampa un risultato su stdout (JSON o testo) da leggere.

## PDF: testo + immagini pagina

    node /app/tools/pdf-extract.js <file.pdf> <output-dir> [scale=2]

Produce `<output-dir>/text.txt` (testo di ogni pagina) e `page-01.png`,
`page-02.png`, ... (una PNG per pagina). Lo stdout riporta anche
`likely_scanned_pages` (numeri di pagina con quasi nessun testo estraibile,
probabilmente scansioni): su quelle usa `ocr.js` sulla PNG corrispondente
invece di fidarti di `text.txt`. Apri le PNG con lo strumento read anche per
le pagine con disegni/planimetrie/tavole grafiche: il testo circostante NON
basta a descriverle.

## Excel: lettura

    node /app/tools/excel-read.js <file.xlsx>

Stampa JSON `{ "NomeFoglio": [[cella,...], ...] }` (una riga = array di celle).

## Excel: scrittura

    node /app/tools/excel-write.js <data.json> <output.xlsx>

`data.json` ha la stessa forma dell'output di excel-read.js.

## Word: lettura

    node /app/tools/docx-read.js <file.docx>

Stampa il testo estratto (senza formattazione).

## Word: scrittura

    node /app/tools/docx-write.js <input.md> <output.docx>

`input.md` e' markdown ristretto: `# ## ###` titoli, `- voce` elenco,
`1. voce` numerato, `**testo**` grassetto.

## OCR immagini

    node /app/tools/ocr.js <file.png|jpg> [lang=ita+eng]

Stampa il testo riconosciuto nell'immagine. Usalo su foto/scansioni dove il
testo non e' selezionabile (es. PDF scansionati gia' convertiti in PNG con
pdf-extract.js, o allegati immagine diretti).
