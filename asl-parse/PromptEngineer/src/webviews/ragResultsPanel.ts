import * as vscode from 'vscode';

const RESULTS_VIEW_TYPE = 'promptengineer.ragResults';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c] as string));
}

function fileIcon(file: string): string {
  if (file.includes('test') || file.includes('spec')) return '🧪';
  if (file.includes('auth')) return '🔐';
  if (file.includes('api')) return '🌐';
  if (file.includes('db') || file.includes('database')) return '🗄️';
  if (file.endsWith('.py')) return '🐍';
  if (file.endsWith('.ts') || file.endsWith('.tsx')) return '📘';
  if (file.endsWith('.json')) return '📋';
  return '📄';
}

export function showRagResults(query: string, results: ReturnType<typeof import('../services/ragService').searchIndex>): vscode.WebviewPanel {
  const panel = vscode.window.createWebviewPanel(
    RESULTS_VIEW_TYPE,
    `RAG: ${query}`,
    vscode.ViewColumn.Beside,
    { enableScripts: true, retainContextWhenHidden: true },
  );
  panel.webview.html = render(query, results);
  panel.webview.onDidReceiveMessage(async msg => {
    if (msg?.type === 'open') {
      const file = String(msg.file || '');
      const line = Number(msg.line || 1);
      if (file) {
        const uri = vscode.Uri.file(file);
        await vscode.window.showTextDocument(uri, { preview: false, viewColumn: vscode.ViewColumn.One }).then(editor => {
          const range = new vscode.Range(line - 1, 0, line - 1, 0);
          editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
          editor.selection = new vscode.Selection(line - 1, 0, line - 1, 0);
        });
      }
    } else if (msg?.type === 'copy') {
      await vscode.env.clipboard.writeText(String(msg.text || ''));
      vscode.window.showInformationMessage('Snippet copied to clipboard');
    }
  });
  return panel;
}

function render(query: string, results: ReturnType<typeof import('../services/ragService').searchIndex>): string {
  const header = `
    <header>
      <h1>🔍 RAG Search</h1>
      <div class="query">"${escapeHtml(query)}"</div>
      <div class="meta">${results.length} result${results.length === 1 ? '' : 's'} • local lexical RAG • no API keys</div>
    </header>`;

  const list = results.length === 0
    ? `<div class="empty">No relevant code found. Try building the index first with <code>PromptEngineer: Build Local RAG Index</code>.</div>`
    : results.map((r, i) => {
        const snippet = r.chunk.content.split('\n').slice(0, 6).join('\n');
        const ctx = r.chunk.context.slice(0, 4).join(', ');
        return `
          <article class="result">
            <div class="result-head">
              <span class="num">${i + 1}.</span>
              <span class="icon">${fileIcon(r.chunk.file)}</span>
              <span class="file" title="${escapeHtml(r.chunk.file)}">${escapeHtml(r.chunk.file)}</span>
              <span class="lines">L${r.chunk.lineStart}-${r.chunk.lineEnd}</span>
              <span class="rel">${r.relevance}%</span>
            </div>
            ${ctx ? `<div class="ctx">🎯 ${escapeHtml(ctx)}</div>` : ''}
            <pre class="snippet">${escapeHtml(snippet)}</pre>
            <div class="actions">
              <button data-act="open" data-file="${escapeHtml(r.chunk.file)}" data-line="${r.chunk.lineStart}">Open at L${r.chunk.lineStart}</button>
              <button data-act="copy" data-text="${escapeHtml(r.chunk.content)}">Copy snippet</button>
            </div>
          </article>`;
      }).join('\n');

  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 18px; color: var(--vscode-foreground); background: var(--vscode-editor-background); }
  header h1 { margin: 0 0 4px; font-size: 18px; }
  .query { font-style: italic; opacity: .8; }
  .meta { font-size: 12px; opacity: .6; margin-top: 4px; }
  .empty { opacity: .7; padding: 24px; text-align: center; }
  .result { border: 1px solid var(--vscode-editorWidget-border); border-radius: 6px; padding: 12px; margin: 12px 0; background: var(--vscode-editorWidget-background); }
  .result-head { display: flex; gap: 8px; align-items: center; font-size: 13px; }
  .num { opacity: .6; }
  .file { font-weight: 600; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lines { opacity: .7; }
  .rel { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); padding: 1px 8px; border-radius: 10px; font-size: 11px; }
  .ctx { font-size: 12px; opacity: .75; margin: 6px 0; }
  pre.snippet { background: var(--vscode-textCodeBlock-background); padding: 10px; border-radius: 4px; overflow-x: auto; font-size: 12px; line-height: 1.5; }
  .actions { display: flex; gap: 6px; margin-top: 8px; }
  button { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: none; padding: 4px 10px; border-radius: 3px; cursor: pointer; font-size: 12px; }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
</style>
</head><body>
${header}
<section>${list}</section>
<script>
  const vscodeApi = acquireVsCodeApi();
  document.addEventListener('click', e => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.tagName !== 'BUTTON') return;
    const act = t.getAttribute('data-act');
    if (act === 'open') {
      vscodeApi.postMessage({ type: 'open', file: t.getAttribute('data-file'), line: Number(t.getAttribute('data-line')) });
    } else if (act === 'copy') {
      vscodeApi.postMessage({ type: 'copy', text: t.getAttribute('data-text') });
    }
  });
</script>
</body></html>`;
}
