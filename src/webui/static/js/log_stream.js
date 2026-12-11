// Apre una EventSource su /logs/stream: rigioca lo storico alla connessione,
// poi accoda ogni nuova riga live. Autoscroll solo se l'utente e' gia' in
// fondo (non gli si strappa via la lettura se ha scrollato indietro).

function startLogStream(outputId) {
  const output = document.getElementById(outputId);
  if (!output) return;

  const evtSource = new EventSource('/logs/stream');

  evtSource.onmessage = (e) => {
    const entry = JSON.parse(e.data);
    const atBottom = output.scrollHeight - output.scrollTop - output.clientHeight < 40;

    const line = document.createElement('div');
    line.className = `log-line-${entry.level}`;
    line.textContent = `${entry.ts}  ${entry.message}`;
    output.appendChild(line);

    if (atBottom) {
      output.scrollTop = output.scrollHeight;
    }
  };

  evtSource.addEventListener('end', () => evtSource.close());
  evtSource.onerror = () => {
    // EventSource riprova la connessione da solo: non serve gestirlo qui.
  };
}
