// Pagina /kb (Knowledge Base): upload documenti multi-file con progress bar,
// tabella riassuntiva con stato di indicizzazione ed eliminazione.
// L'upload usa XMLHttpRequest (espone il progress dell'upload, a differenza di
// fetch); i file sono inviati uno alla volta cosi' ogni barra e' leggibile.
// La tabella e' aggiornata via /kb/list con polling finche' ci sono documenti
// in indicizzazione (stato pending/indexing).

let kbPollTimer = null;

function initKb() {
  const input = document.getElementById('kb-file-input');
  const dz = document.getElementById('kb-dropzone');
  if (!input || !dz) return;

  input.addEventListener('change', () => { uploadFiles(input.files); input.value = ''; });

  ['dragenter', 'dragover'].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('kb-dropzone-active'); }));
  ['dragleave', 'drop'].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('kb-dropzone-active'); }));
  dz.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files); });

  refresh();
}

// --- Upload ---

async function uploadFiles(fileList) {
  const files = Array.from(fileList || []);
  for (const file of files) {
    await uploadOne(file);
  }
}

function uploadOne(file) {
  return new Promise((resolve) => {
    const item = createUploadItem(file.name);
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append('file', file);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) setUploadProgress(item, Math.round((e.loaded / e.total) * 100));
    });
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadDone(item, 'Caricato — indicizzazione in corso…');
        removeUploadItemLater(item, 3500);
        refresh();
      } else {
        let detail = 'Upload fallito';
        try { detail = JSON.parse(xhr.responseText).detail || detail; } catch (e) {}
        setUploadError(item, detail);
      }
      resolve();
    });
    xhr.addEventListener('error', () => { setUploadError(item, 'Errore di rete'); resolve(); });

    xhr.open('POST', '/kb/upload');
    xhr.send(fd);
  });
}

function createUploadItem(name) {
  const wrap = document.getElementById('kb-uploads');
  const item = document.createElement('div');
  item.className = 'kb-upload-item mb-2';
  item.innerHTML =
    '<div class="d-flex justify-content-between small mb-1">' +
      '<span class="kb-upload-name text-truncate me-2"></span>' +
      '<span class="kb-upload-pct text-muted">0%</span>' +
    '</div>' +
    '<div class="progress" style="height:6px;">' +
      '<div class="progress-bar" style="width:0%"></div>' +
    '</div>';
  item.querySelector('.kb-upload-name').textContent = name;
  wrap.appendChild(item);
  return item;
}

function setUploadProgress(item, pct) {
  item.querySelector('.progress-bar').style.width = pct + '%';
  item.querySelector('.kb-upload-pct').textContent = pct + '%';
}

function setUploadDone(item, msg) {
  const bar = item.querySelector('.progress-bar');
  bar.style.width = '100%';
  bar.classList.add('bg-success');
  const pct = item.querySelector('.kb-upload-pct');
  pct.textContent = msg;
  pct.classList.remove('text-muted');
}

function setUploadError(item, msg) {
  const bar = item.querySelector('.progress-bar');
  bar.style.width = '100%';
  bar.classList.add('bg-danger');
  const pct = item.querySelector('.kb-upload-pct');
  pct.textContent = msg;
  pct.classList.add('text-danger');
  pct.classList.remove('text-muted');
}

function removeUploadItemLater(item, ms) {
  setTimeout(() => item.remove(), ms);
}

// --- Tabella ---

function refresh() {
  if (kbPollTimer) { clearTimeout(kbPollTimer); kbPollTimer = null; }
  fetch('/kb/list', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : { documents: [] }))
    .then((data) => {
      const docs = data.documents || [];
      renderTable(docs);
      const busy = docs.some((d) => d.status === 'pending' || d.status === 'indexing');
      if (busy) kbPollTimer = setTimeout(refresh, 2000);
    })
    .catch(() => {});
}

function renderTable(docs) {
  const tbody = document.getElementById('kb-table-body');
  if (!docs.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-muted text-center py-4">Nessun documento caricato.</td></tr>';
    return;
  }
  tbody.innerHTML = docs.map(rowHtml).join('');
  tbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => deleteDoc(btn.getAttribute('data-delete')));
  });
  tbody.querySelectorAll('[data-retry]').forEach((btn) => {
    btn.addEventListener('click', () => retryDoc(btn.getAttribute('data-retry')));
  });
}

function rowHtml(d) {
  return '<tr>' +
    '<td><i class="bi ' + typeIcon(d.content_type) + ' me-2 text-muted"></i>' + escapeHtml(d.filename) + '</td>' +
    '<td class="text-muted">' + escapeHtml(d.content_type || '') + '</td>' +
    '<td class="text-muted">' + humanSize(d.size) + '</td>' +
    '<td class="text-muted">' + (d.chunk_count != null ? d.chunk_count : '—') + '</td>' +
    '<td>' + statusBadge(d) + '</td>' +
    '<td class="text-muted small">' + sourceLabel(d.source) + '</td>' +
    '<td class="text-muted small">' + formatDate(d.created_at) + '</td>' +
    '<td class="text-end">' +
      (d.status === 'error'
        ? '<button class="btn btn-sm btn-outline-warning me-1" data-retry="' + d.id + '" title="Riprova indicizzazione">' +
            '<i class="bi bi-arrow-clockwise"></i>' +
          '</button>'
        : '') +
      '<button class="btn btn-sm btn-outline-danger" data-delete="' + d.id + '" title="Elimina">' +
        '<i class="bi bi-trash"></i>' +
      '</button>' +
    '</td>' +
  '</tr>';
}

function deleteDoc(id) {
  if (!confirm('Eliminare questo documento dalla Knowledge Base?')) return;
  fetch('/kb/' + encodeURIComponent(id) + '/delete', { method: 'POST' }).then(() => refresh());
}

function retryDoc(id) {
  fetch('/kb/' + encodeURIComponent(id) + '/retry', { method: 'POST' }).then(() => refresh());
}

// --- Helper ---

function statusBadge(d) {
  if (d.status === 'ready') return '<span class="badge bg-success">Pronto</span>';
  if (d.status === 'error') {
    return '<span class="badge bg-danger" title="' + escapeHtml(d.error || '') + '">Errore</span>';
  }
  return '<span class="badge bg-warning text-dark">' +
    '<span class="spinner-border spinner-border-sm me-1"></span>In indicizzazione</span>';
}

function sourceLabel(s) {
  if (!s || s === 'manual') return 'Manuale';
  if (s.indexOf('email:') === 0) return 'Email ' + s.substring(6);
  return escapeHtml(s);
}

function typeIcon(t) {
  t = (t || '').toLowerCase();
  if (t === 'pdf') return 'bi-file-earmark-pdf';
  if (['xlsx', 'xls', 'xlsm'].includes(t)) return 'bi-file-earmark-excel';
  if (t === 'docx') return 'bi-file-earmark-word';
  if (t === 'csv') return 'bi-file-earmark-spreadsheet';
  return 'bi-file-earmark-text';
}

function humanSize(b) {
  if (b == null) return '—';
  if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
  if (b >= 1024) return (b / 1024).toFixed(1) + ' KB';
  return b + ' B';
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() +
    ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
