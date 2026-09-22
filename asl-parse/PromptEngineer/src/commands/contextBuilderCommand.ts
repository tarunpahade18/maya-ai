import * as vscode from 'vscode';
import { showContextBuilder } from '../webviews/contextBuilderPanel';

export function registerContextBuilderCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.contextBuilder', async (preset?: string) => {
    let q = preset;
    if (!q) {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        const sel = editor.document.getText(editor.selection);
        if (sel) q = sel;
      }
    }
    if (!q) {
      q = await vscode.window.showInputBox({
        prompt: 'Build a context for this prompt using the local RAG index',
        placeHolder: 'e.g. explain how middleware works',
        ignoreFocusOut: true,
      });
    }
    if (!q) return;
    showContextBuilder(q);
  });
}
