// Status bar in basso a sinistra: un pallino per servizio (AI/Email/...), letta da GET /status/services e aggiornata a polling.

function startStatusBar() {
  const bar = document.getElementById('famulus-status-bar');
  if (!bar) return;

  function render(services) {
    bar.innerHTML = services.map((s) => {
      const dotClass = s.state === 'ok' ? 'status-ok' : s.state === 'error' ? 'status-error' : '';
      const title = s.message ? ` title="${s.message.replace(/"/g, '&quot;')}"` : '';
      return `<span class="status-item"${title}><span class="status-dot ${dotClass}"></span>${s.label}</span>`;
    }).join('');
  }

  async function poll() {
    try {
      const res = await fetch('/status/services', { headers: { Accept: 'application/json' } });
      if (res.ok) render((await res.json()).services || []);
    } catch (e) {
      // Errore transitorio di rete: riprova al prossimo giro.
    }
    setTimeout(poll, 10000);
  }

  poll();
}
