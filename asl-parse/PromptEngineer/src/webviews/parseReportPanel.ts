import * as vscode from 'vscode';

const TYPE = 'promptengineer.parseReport';

export function showParseReport(markdown: string, outFile: string): vscode.WebviewPanel {
  const panel = vscode.window.createWebviewPanel(TYPE, `Parse Report`, vscode.ViewColumn.Beside, {
    enableScripts: false,
    retainContextWhenHidden: true,
  });
  panel.webview.html = render(markdown, outFile);
  return panel;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c] as string));
}

function md(s: string): string {
  // very small markdown -> HTML for our reports (headings, lists, tables, code fences)
  const lines = s.split('\n');
  let html = '';
  let inCode = false;
  let inTable = false;
  let tableRows: string[][] = [];
  function flushTable() {
    if (tableRows.length === 0) return;
    if (tableRows.length >= 2) {
      html += '<table><thead><tr>' + tableRows[0].map(c => `<th>${escapeHtml(c.trim())}</th>`).join('') + '</tr></thead><tbody>';
      for (let i = 2; i < tableRows.length; i++) {
        html += '<tr>' + tableRows[i].map(c => `<td>${escapeHtml(c.trim())}</td>`).join('') + '</tr>';
      }
      html += '</tbody></table>';
    }
    tableRows = [];
    inTable = false;
  }
  for (const raw of lines) {
    const line = raw.replace(/\r$/, '');
    if (line.startsWith('```')) {
      if (inCode) { html += '</code></pre>'; inCode = false; }
      else { html += '<pre><code>'; inCode = true; }
      continue;
    }
    if (inCode) { html += escapeHtml(line) + '\n'; continue; }
    if (line.startsWith('|')) {
      inTable = true;
      tableRows.push(line.split('|').slice(1, -1));
      continue;
    } else if (inTable) {
      flushTable();
    }
    if (/^#{1,6}\s/.test(line)) {
      const lvl = line.match(/^#+/)?.[0].length ?? 1;
      html += `<h${lvl}>${escapeHtml(line.replace(/^#+\s*/, ''))}</h${lvl}>`;
      continue;
    }
    if (/^[-*]\s/.test(line)) {
      html += `<li>${escapeHtml(line.replace(/^[-*]\s*/, ''))}</li>`;
      continue;
    }
    if (line.trim() === '---') { html += '<hr>'; continue; }
    if (line.trim() === '') { html += ''; continue; }
    html += `<p>${escapeHtml(line)}</p>`;
  }
  flushTable();
  if (inCode) html += '</code></pre>';
  return html;
}

function render(markdown: string, outFile: string): string {
  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 18px; color: var(--vscode-foreground); background: var(--vscode-editor-background); max-width: 920px; }
  h1, h2, h3 { color: var(--vscode-foreground); }
  pre, code { background: var(--vscode-textCodeBlock-background); }
  pre { padding: 12px; border-radius: 4px; overflow-x: auto; }
  table { border-collapse: collapse; margin: 10px 0; }
  th, td { border: 1px solid var(--vscode-editorWidget-border); padding: 4px 8px; }
  hr { border: none; border-top: 1px solid var(--vscode-editorWidget-border); margin: 16px 0; }
  .banner { background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-editorWidget-border); padding: 8px 12px; border-radius: 4px; margin-bottom: 16px; font-size: 12px; }
</style></head>
<body>
<div class="banner">Saved to <code>${escapeHtml(outFile)}</code></div>
${md(markdown)}
</body></html>`;
}
