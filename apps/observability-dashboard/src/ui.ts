export function renderDashboardHtml(opts: { hostDisplay: string; port: number; apiKeyHint: string }): string {
  const endpoint = `http://${opts.hostDisplay}:${opts.port}/api/ingest/events`;
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>WorkDesk 360 — Observability & Hata Takibi</title>
  <style>
    :root {
      --bg: #0b0e14;
      --panel: #121722;
      --panel-2: #181f2e;
      --border: #253046;
      --text: #e6edf7;
      --muted: #8b9bb4;
      --accent: #6366f1;
      --err: #ef4444;
      --warn: #f59e0b;
      --ok: #22c55e;
      --info: #38bdf8;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); }
    header { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px; border-bottom: 1px solid var(--border); background: var(--panel); }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 16px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 8px var(--ok); }
    .meta { font-size: 12px; color: var(--muted); display: flex; gap: 12px; align-items: center; }
    main { max-width: 1320px; margin: 0 auto; padding: 20px 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
    .card .label { font-size: 12px; color: var(--muted); margin-bottom: 6px; }
    .card .value { font-size: 26px; font-weight: 700; }
    .tabs { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; align-items: center; }
    button { background: var(--panel-2); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 7px 12px; cursor: pointer; font-size: 13px; }
    button:hover { border-color: var(--accent); }
    button.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    button.sm { padding: 4px 8px; font-size: 12px; }
    select, input { background: var(--panel-2); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 7px 10px; font-size: 13px; }
    .table-wrap { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
    th { background: var(--panel-2); color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
    tr:last-child td { border-bottom: none; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .sev-fatal, .sev-error { background: rgba(239,68,68,.16); color: #fca5a5; }
    .sev-warning { background: rgba(245,158,11,.16); color: #fcd34d; }
    .sev-info { background: rgba(56,189,248,.16); color: #7dd3fc; }
    .st-open { background: rgba(239,68,68,.16); color: #fca5a5; }
    .st-resolved { background: rgba(34,197,94,.16); color: #86efac; }
    .st-ignored { background: rgba(148,163,184,.16); color: #cbd5e1; }
    pre { margin: 8px 0 0; padding: 10px; background: #070a0f; border: 1px solid var(--border); border-radius: 6px; overflow-x: auto; font-size: 12px; color: #cbd5e1; }
    .snippet { margin-top: 18px; }
    .empty { padding: 32px; text-align: center; color: var(--muted); }
    .right { margin-left: auto; display: flex; gap: 8px; }
  </style>
</head>
<body>
  <header>
    <div class="brand"><span class="dot"></span> WorkDesk 360 Observability</div>
    <div class="meta">
      <span>Ingest: <code>${endpoint}</code></span>
      <span id="last-refresh">Canlı</span>
      <button onclick="loadAll()" class="sm">Yenile</button>
    </div>
  </header>
  <main>
    <div class="grid" id="summary-grid">
      <div class="card"><div class="label">Açık Hatalar</div><div class="value" id="k-open">0</div></div>
      <div class="card"><div class="label">Toplam Olay</div><div class="value" id="k-total">0</div></div>
      <div class="card"><div class="label">Hata Olayları</div><div class="value" id="k-errors">0</div></div>
      <div class="card"><div class="label">Performans</div><div class="value" id="k-perf">0</div></div>
      <div class="card"><div class="label">DB Değişimi</div><div class="value" id="k-db">0</div></div>
      <div class="card"><div class="label">Ort. Süre (ms)</div><div class="value" id="k-ms">0</div></div>
      <div class="card"><div class="label">Aktif Uygulama</div><div class="value" id="k-projects">0</div></div>
    </div>

    <div class="tabs">
      <button class="active" data-tab="issues" onclick="setTab('issues')">Hata Grupları (Issues)</button>
      <button data-tab="events" onclick="setTab('events')">Tüm Olaylar</button>
      <button data-tab="performance" onclick="setTab('performance')">Performans</button>
      <button data-tab="database" onclick="setTab('database')">Veritabanı</button>
      <div class="right">
        <select id="project-filter" onchange="loadAll()"><option value="">Tüm Uygulamalar</option></select>
        <input id="search-input" placeholder="Ara..." oninput="loadAll()" />
      </div>
    </div>

    <div class="table-wrap" id="content"></div>

    <div class="card snippet">
      <div class="label">Electron Main Process (Node.js) Bağlantı Örneği — <code>@worksuite-360/telemetry-node</code></div>
      <pre>import { initTelemetry } from '@worksuite-360/telemetry-node';

const telemetry = await initTelemetry({
  projectId: 'temin360-desktop',
  endpoint: '${endpoint}',
  apiKey: '${opts.apiKeyHint}',
  release: app.getVersion(),
});
telemetry.attachElectronHandlers(app);
telemetry.attachElectronIpc(ipcMain);</pre>
    </div>
  </main>

  <script>
    let currentTab = 'issues';

    function esc(v) {
      return String(v ?? '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
    }

    function setTab(tab) {
      currentTab = tab;
      document.querySelectorAll('.tabs button[data-tab]').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === tab);
      });
      loadAll();
    }

    async function setIssueStatus(fp, status) {
      await fetch('/api/issues/' + encodeURIComponent(fp), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      await loadAll();
    }

    async function loadAll() {
      const projectId = document.getElementById('project-filter').value;
      const q = document.getElementById('search-input').value.trim();

      const [sumRes, projRes] = await Promise.all([fetch('/api/summary'), fetch('/api/projects')]);
      const sum = await sumRes.json();
      const projects = await projRes.json();

      document.getElementById('k-open').textContent = sum.openIssues;
      document.getElementById('k-total').textContent = sum.totalEvents;
      document.getElementById('k-errors').textContent = sum.errorEvents;
      document.getElementById('k-perf').textContent = sum.performanceEvents;
      document.getElementById('k-db').textContent = sum.databaseEvents;
      document.getElementById('k-ms').textContent = sum.avgDurationMs;
      document.getElementById('k-projects').textContent = sum.activeProjects;

      const sel = document.getElementById('project-filter');
      const prev = sel.value;
      sel.innerHTML = '<option value="">Tüm Uygulamalar</option>' +
        projects.map(p => '<option value="' + esc(p.projectId) + '">' + esc(p.projectId) + ' (' + p.eventCount + ')</option>').join('');
      sel.value = prev;

      const content = document.getElementById('content');

      if (currentTab === 'issues') {
        const params = new URLSearchParams();
        if (projectId) params.set('projectId', projectId);
        if (q) params.set('q', q);
        const issues = await (await fetch('/api/issues?' + params)).json();
        if (!issues.length) {
          content.innerHTML = '<div class="empty">Henüz hata kaydı yok. Masaüstü uygulamanızdan bir hata gönderildiğinde burada görünecek.</div>';
        } else {
          content.innerHTML = '<table><thead><tr><th>Seviye</th><th>Hata</th><th>Uygulama</th><th>Durum</th><th>Adet</th><th>Son Görülme</th><th>Aksiyon</th></tr></thead><tbody>' +
            issues.map(i => '<tr>' +
              '<td><span class="badge sev-' + esc(i.severity) + '">' + esc(i.severity) + '</span></td>' +
              '<td><strong>' + esc(i.name) + '</strong><div>' + esc(i.message) + '</div>' +
                (i.lastStack ? '<details><summary style="cursor:pointer;color:#8b9bb4;font-size:12px;margin-top:4px">Stack trace</summary><pre>' + esc(i.lastStack) + '</pre></details>' : '') +
              '</td>' +
              '<td>' + esc(i.projectId) + (i.release ? '<div style="color:#8b9bb4;font-size:11px">v' + esc(i.release) + '</div>' : '') + '</td>' +
              '<td><span class="badge st-' + esc(i.status) + '">' + esc(i.status) + '</span></td>' +
              '<td>' + i.count + '</td>' +
              '<td>' + esc(i.lastSeenAt.replace('T',' ').slice(0,19)) + '</td>' +
              '<td>' +
                (i.status !== 'resolved' ? '<button class="sm" onclick="setIssueStatus(\\'' + esc(i.fingerprint) + '\\',\\'resolved\\')">Çöz</button> ' : '<button class="sm" onclick="setIssueStatus(\\'' + esc(i.fingerprint) + '\\',\\'open\\')">Aç</button> ') +
                (i.status !== 'ignored' ? '<button class="sm" onclick="setIssueStatus(\\'' + esc(i.fingerprint) + '\\',\\'ignored\\')">Yoksay</button>' : '') +
              '</td>' +
            '</tr>').join('') + '</tbody></table>';
        }
      } else {
        const params = new URLSearchParams();
        if (currentTab !== 'events') params.set('kind', currentTab);
        if (projectId) params.set('projectId', projectId);
        params.set('limit', '80');
        const events = await (await fetch('/api/events?' + params)).json();
        if (!events.length) {
          content.innerHTML = '<div class="empty">Bu filtrede olay bulunmuyor.</div>';
        } else {
          content.innerHTML = '<table><thead><tr><th>Tür</th><th>Uygulama</th><th>Process</th><th>Detay</th><th>Zaman</th></tr></thead><tbody>' +
            events.map(e => '<tr>' +
              '<td><span class="badge sev-info">' + esc(e.kind) + '</span></td>' +
              '<td>' + esc(e.projectId) + '</td>' +
              '<td>' + esc(e.processType || '-') + '</td>' +
              '<td><pre style="margin:0">' + esc(JSON.stringify(e.payload)) + '</pre></td>' +
              '<td>' + esc(e.timestamp.replace('T',' ').slice(0,19)) + '</td>' +
            '</tr>').join('') + '</tbody></table>';
        }
      }

      document.getElementById('last-refresh').textContent = 'Güncellendi: ' + new Date().toLocaleTimeString('tr-TR');
    }

    loadAll();
    setInterval(loadAll, 5000);
  </script>
</body>
</html>`;
}
