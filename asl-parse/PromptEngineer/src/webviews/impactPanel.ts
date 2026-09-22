import * as vscode from 'vscode';
import { ImpactResult } from '../utils/types';

const TYPE = 'promptengineer.impact';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c] as string));
}

export function showImpactAnalysis(prompt: string, results: ImpactResult[]): vscode.WebviewPanel {
  const panel = vscode.window.createWebviewPanel(TYPE, `Impact: ${prompt.slice(0, 40)}`, vscode.ViewColumn.Beside, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  panel.webview.html = render(prompt, results);
  panel.webview.onDidReceiveMessage(async msg => {
    if (msg?.type === 'open') {
      const file = String(msg.file || '');
      const line = Number(msg.line || 1);
      if (file) {
        const uri = vscode.Uri.file(file);
        await vscode.window.showTextDocument(uri).then(editor => {
          const range = new vscode.Range(line - 1, 0, line - 1, 0);
          editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
          editor.selection = new vscode.Selection(line - 1, 0, line - 1, 0);
        });
      }
    }
  });
  return panel;
}

function render(prompt: string, results: ImpactResult[]): string {
  const totalFuncs = results.reduce((s, r) => s + r.relevantFunctions.length, 0);
  const totalClasses = results.reduce((s, r) => s + r.relevantClasses.length, 0);
  const summary = `
    <div class="summary">
      <div class="card"><div class="big">${results.length}</div><div class="label">Files affected</div></div>
      <div class="card"><div class="big">${totalFuncs}</div><div class="label">Functions impacted</div></div>
      <div class="card"><div class="big">${totalClasses}</div><div class="label">Classes impacted</div></div>
    </div>`;

  const empty = results.length === 0
    ? `<div class="empty">No matches. Try mentioning function names, file paths, or technical terms.</div>`
    : results.map((r, i) => `
        <article>
          <h3>${i + 1}. <code>${escapeHtml(r.file.path)}</code> <span class="score">score ${r.score}</span></h3>
          <div class="meta">${escapeHtml(r.file.extension || '')} · ${r.file.totalLines} lines · ${(r.file.size / 1024).toFixed(2)} KB</div>
          ${r.relevantFunctions.length ? `<div class="grp"><b>Functions:</b> ${r.relevantFunctions.slice(0, 8).map(f => `<code>${escapeHtml(f.name)}</code>`).join(', ')}</div>` : ''}
          ${r.relevantClasses.length ? `<div class="grp"><b>Classes:</b> ${r.relevantClasses.slice(0, 8).map(c => `<code>${escapeHtml(c.name)}</code>`).join(', ')}</div>` : ''}
          ${r.relevantLines.length ? `<details open><summary>Relevant lines</summary><ul class="lines">${r.relevantLines.slice(0, 8).map(l => `
            <li>
              <button class="line-btn" data-file="${escapeHtml(r.file.path)}" data-line="${l.lineNumber}">L${l.lineNumber}</button>
              <code>${escapeHtml(l.content)}</code>
            </li>`).join('')}</ul></details>` : ''}
        </article>
      `).join('');

  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 18px; color: var(--vscode-foreground); background: var(--vscode-editor-background); }
  h1 { margin: 0 0 8px; font-size: 18px; }
  .prompt { font-style: italic; opacity: .8; }
  .summary { display: flex; gap: 12px; margin: 12px 0 18px; }
  .card { flex: 1; padding: 10px; background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-editorWidget-border); border-radius: 6px; text-align: center; }
  .big { font-size: 22px; font-weight: 600; }
  .label { font-size: 11px; opacity: .7; }
  article { border: 1px solid var(--vscode-editorWidget-border); border-radius: 6px; padding: 12px; margin: 10px 0; background: var(--vscode-editorWidget-background); }
  article h3 { margin: 0 0 4px; font-size: 14px; }
  .score { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); padding: 1px 6px; border-radius: 8px; font-size: 11px; margin-left: 6px; }
  .meta { font-size: 12px; opacity: .6; }
  .grp { margin-top: 6px; font-size: 12px; }
  code { background: var(--vscode-textCodeBlock-background); padding: 1px 5px; border-radius: 3px; font-size: 12px; }
  ul.lines { list-style: none; padding-left: 0; margin: 6px 0 0; }
  ul.lines li { display: flex; gap: 8px; padding: 2px 0; font-size: 12px; }
  .line-btn { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: none; padding: 1px 6px; border-radius: 3px; cursor: pointer; font-size: 11px; }
  details summary { cursor: pointer; font-size: 12px; margin-top: 4px; }
  .empty { opacity: .7; padding: 24px; text-align: center; }
</style></head>
<body>
  <h1>📊 Impact Analysis</h1>
  <div class="prompt">"${escapeHtml(prompt)}"</div>
  ${summary}
  <section>${empty}</section>
</body>
<script>
  const vscodeApi = acquireVsCodeApi();
  document.addEventListener('click', e => {
    const t = e.target;
    if (t instanceof HTMLElement && t.classList.contains('line-btn')) {
      vscodeApi.postMessage({ type: 'open', file: t.getAttribute('data-file'), line: Number(t.getAttribute('data-line')) });
    }
  });
</script>
</html>`;
}
