import * as vscode from 'vscode';
import * as fs from 'fs';
import { parseCodebase, generateMarkdown } from '../services/parserService';
import { workspaceRoot, getConfig } from '../utils/config';

const TYPE = 'promptengineer.statsPanel';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c] as string));
}

export function showStatsPanel(): vscode.WebviewPanel {
  const panel = vscode.window.createWebviewPanel(TYPE, 'Codebase Stats', vscode.ViewColumn.Beside, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  panel.webview.html = renderLoading();
  setTimeout(() => {
    const root = workspaceRoot();
    if (!root) { panel.webview.html = renderError('No workspace open'); return; }
    const { files, stats } = parseCodebase(root);
    panel.webview.html = render(root, files, stats);
  }, 50);
  return panel;
}

function renderLoading(): string {
  return `<!doctype html><body style="font-family:sans-serif;padding:20px;color:var(--vscode-foreground);background:var(--vscode-editor-background);">Computing…</body>`;
}

function renderError(msg: string): string {
  return `<!doctype html><body style="font-family:sans-serif;padding:20px;color:var(--vscode-foreground);background:var(--vscode-editor-background);">${escapeHtml(msg)}</body>`;
}

function render(root: string, files: ReturnType<typeof parseCodebase>['files'], stats: ReturnType<typeof parseCodebase>['stats']): string {
  const byDir: Record<string, number> = {};
  for (const f of files) {
    if (f.error) continue;
    const dir = f.path.includes('/') || f.path.includes('\\') ? f.path.split(/[\/\\]/).slice(0, -1).join('/') : '(root)';
    byDir[dir] = (byDir[dir] || 0) + 1;
  }
  const topDirs = Object.entries(byDir).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const exts = Object.entries(stats.byExtension).sort((a, b) => b[1].count - a[1].count);
  const topFiles = [...files].filter(f => !f.error).sort((a, b) => b.totalLines - a.totalLines).slice(0, 10);
  const codeRatio = stats.totalLines > 0 ? Math.round((files.reduce((s, f) => s + f.codeLines, 0) / stats.totalLines) * 100) : 0;

  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 18px; color: var(--vscode-foreground); background: var(--vscode-editor-background); }
  h1 { margin: 0 0 12px; font-size: 20px; }
  h2 { font-size: 14px; margin: 18px 0 6px; opacity: .85; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
  .card { padding: 12px; background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-editorWidget-border); border-radius: 6px; }
  .big { font-size: 24px; font-weight: 600; }
  .label { font-size: 11px; opacity: .7; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid var(--vscode-editorWidget-border); }
  th { opacity: .7; font-weight: 500; }
  .bar { background: var(--vscode-progressBar-background); height: 4px; border-radius: 2px; }
  .bar > span { display: block; height: 100%; background: var(--vscode-progressBar-foreground); border-radius: 2px; }
</style></head>
<body>
  <h1>📊 ${escapeHtml(root.split(/[\\/]/).pop() || root)}</h1>
  <div class="grid">
    <div class="card"><div class="big">${stats.totalFiles.toLocaleString()}</div><div class="label">Files</div></div>
    <div class="card"><div class="big">${stats.totalLines.toLocaleString()}</div><div class="label">Lines</div></div>
    <div class="card"><div class="big">${(stats.totalSize / 1024).toFixed(1)} KB</div><div class="label">Size</div></div>
    <div class="card"><div class="big">${codeRatio}%</div><div class="label">Code ratio</div></div>
    <div class="card"><div class="big">${Object.keys(stats.byExtension).length}</div><div class="label">File types</div></div>
    <div class="card"><div class="big">${Object.keys(byDir).length}</div><div class="label">Directories</div></div>
  </div>
  <h2>Files by extension</h2>
  <table>
    <tr><th>Ext</th><th>Count</th><th>Lines</th><th></th></tr>
    ${exts.map(([ext, data]) => {
      const pct = stats.totalFiles > 0 ? (data.count / stats.totalFiles) * 100 : 0;
      return `<tr><td>${escapeHtml(ext)}</td><td>${data.count}</td><td>${data.lines.toLocaleString()}</td><td><div class="bar"><span style="width:${pct.toFixed(1)}%"></span></div></td></tr>`;
    }).join('')}
  </table>
  <h2>Top directories</h2>
  <table>
    <tr><th>Directory</th><th>Files</th></tr>
    ${topDirs.map(([d, n]) => `<tr><td><code>${escapeHtml(d)}</code></td><td>${n}</td></tr>`).join('')}
  </table>
  <h2>Largest files</h2>
  <table>
    <tr><th>File</th><th>Lines</th><th>Size</th></tr>
    ${topFiles.map(f => `<tr><td><code>${escapeHtml(f.path)}</code></td><td>${f.totalLines.toLocaleString()}</td><td>${(f.size / 1024).toFixed(1)} KB</td></tr>`).join('')}
  </table>
</body></html>`;
}
