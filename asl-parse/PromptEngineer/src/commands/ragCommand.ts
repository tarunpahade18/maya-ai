import * as vscode from 'vscode';
import { searchIndex, readIndex } from '../services/ragService';
import { addRecent } from '../services/recentStore';
import { workspaceRoot, getConfig } from '../utils/config';
import { showRagResults } from '../webviews/ragResultsPanel';

export function registerRagCommands(): vscode.Disposable[] {
  const cmds: vscode.Disposable[] = [];

  const runSearch = async (preset?: string) => {
    const root = workspaceRoot();
    if (!root) {
      vscode.window.showErrorMessage('PromptEngineer: open a folder first.');
      return;
    }
    const idx = readIndex();
    if (!idx) {
      const choice = await vscode.window.showInformationMessage(
        'No local RAG index found. Build one now?',
        'Build Index',
      );
      if (choice === 'Build Index') {
        await vscode.commands.executeCommand('promptengineer.buildIndex');
      }
      return;
    }
    const query = preset ?? await vscode.window.showInputBox({
      prompt: 'Search your local RAG index',
      placeHolder: 'e.g. how does authentication work',
      ignoreFocusOut: true,
    });
    if (!query) return;

    const cfg = getConfig();
    const results = searchIndex(query, cfg.topK);
    addRecent(query, results.length);
    vscode.commands.executeCommand('promptengineer.refreshRecent');
    if (results.length === 0) {
      vscode.window.showInformationMessage(`No relevant code for: ${query}`);
      return;
    }
    showRagResults(query, results);
  };

  cmds.push(vscode.commands.registerCommand('promptengineer.ragSearch', () => runSearch()));
  cmds.push(vscode.commands.registerCommand('promptengineer.ragSearchWith', (q: string) => runSearch(q)));

  cmds.push(vscode.commands.registerCommand('promptengineer.copySnippet', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    const text = editor.document.getText(editor.selection);
    await vscode.env.clipboard.writeText(text);
    vscode.window.showInformationMessage('Copied selection');
  }));

  cmds.push(vscode.commands.registerCommand('promptengineer.openSnippet', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    const pos = editor.selection.active;
    const line = pos.line + 1;
    const col = pos.character + 1;
    vscode.window.showInformationMessage(`Line ${line}, Col ${col}`);
  }));

  return cmds;
}
