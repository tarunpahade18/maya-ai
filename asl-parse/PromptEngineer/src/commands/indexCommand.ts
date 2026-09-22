import * as vscode from 'vscode';
import { buildIndex, clearIndex, readIndex } from '../services/ragService';
import { getConfig, workspaceRoot } from '../utils/config';

export function registerIndexCommands(_watcher: import('../services/ragService').FileWatcher): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('promptengineer.buildIndex', async () => {
      const root = workspaceRoot();
      if (!root) {
        vscode.window.showErrorMessage('PromptEngineer: open a folder first.');
        return;
      }
      const cfg = getConfig();
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'PromptEngineer: building local RAG index',
          cancellable: false,
        },
        async progress => {
          progress.report({ message: 'Scanning workspace…' });
          const idx = await buildIndex(cfg, root, (done, total) => {
            if (total > 0) {
              progress.report({ message: `Indexing ${done}/${total}…`, increment: (done / total) * 100 });
            }
          });
          vscode.window.showInformationMessage(
            `PromptEngineer: indexed ${Object.keys(idx.files).length} files (${idx.chunks.length} chunks).`,
          );
          vscode.commands.executeCommand('promptengineer.refreshExplorer');
        },
      );
    }),

    vscode.commands.registerCommand('promptengineer.clearIndex', async () => {
      const ok = await vscode.window.showWarningMessage(
        'Clear the local RAG index? You can rebuild it any time.',
        { modal: true },
        'Clear',
      );
      if (ok !== 'Clear') return;
      clearIndex();
      vscode.window.showInformationMessage('PromptEngineer: index cleared.');
      vscode.commands.executeCommand('promptengineer.refreshExplorer');
    }),

    vscode.commands.registerCommand('promptengineer.refreshExplorer', () => {
      vscode.commands.executeCommand('promptengineer._refreshInternal');
    }),

    vscode.commands.registerCommand('promptengineer.refreshRecent', () => {
      vscode.commands.executeCommand('promptengineer._refreshInternal');
    }),

    vscode.commands.registerCommand('promptengineer.reindexFile', async (uri?: vscode.Uri) => {
      const root = workspaceRoot();
      if (!root) return;
      const target = uri ?? vscode.window.activeTextEditor?.document.uri;
      if (!target) return;
      // Defer to file-watcher's incremental reindex by re-saving the file.
      await vscode.workspace.saveAll();
      vscode.window.showInformationMessage('PromptEngineer: reindex triggered.');
    }),

    vscode.commands.registerCommand('promptengineer._internalStatus', () => {
      const idx = readIndex();
      if (!idx) return 'No index';
      return `${Object.keys(idx.files).length} files / ${idx.chunks.length} chunks`;
    }),
  ];
}
