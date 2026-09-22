import * as vscode from 'vscode';
import { getConfig, onConfigChange, workspaceRoot } from './utils/config';
import { buildIndex, FileWatcher, readIndex } from './services/ragService';
import { RagExplorerProvider } from './providers/ragExplorerProvider';
import { RecentSearchesProvider, registerClearRecentCommand } from './providers/recentSearchesProvider';
import { registerParseCommand, registerOpenAgentsCommand } from './commands/parseCommand';
import { registerAnalyzePromptCommand } from './commands/promptCommand';
import { registerRagCommands } from './commands/ragCommand';
import { registerIndexCommands } from './commands/indexCommand';
import { registerContextBuilderCommand } from './commands/contextBuilderCommand';
import { registerStatsCommand } from './commands/statsCommand';

let statusBarItem: vscode.StatusBarItem;
let watcher: FileWatcher | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const explorer = new RagExplorerProvider();
  const recent = new RecentSearchesProvider();

  const explorerView = vscode.window.createTreeView('promptengineer.ragExplorer', {
    treeDataProvider: explorer,
    showCollapseAll: false,
  });
  const recentView = vscode.window.createTreeView('promptengineer.recentSearches', {
    treeDataProvider: recent,
    showCollapseAll: false,
  });

  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'promptengineer.buildIndex';
  statusBarItem.tooltip = 'PromptEngineer: click to (re)build the local RAG index';
  context.subscriptions.push(statusBarItem);

  context.subscriptions.push(
    explorerView,
    recentView,
    vscode.commands.registerCommand('promptengineer._refreshInternal', () => {
      explorer.refresh();
      recent.refresh();
      updateStatusBar();
    }),
    registerParseCommand(),
    registerOpenAgentsCommand(),
    registerAnalyzePromptCommand(),
    ...registerRagCommands(),
    registerClearRecentCommand(),
    registerContextBuilderCommand(),
    registerStatsCommand(),
  );

  // Index commands depend on the watcher existing
  watcher = new FileWatcher();
  context.subscriptions.push(watcher, ...registerIndexCommands(watcher));

  context.subscriptions.push(
    onConfigChange(() => {
      // Rebuild watcher if watchFiles toggled
      const cfg = getConfig();
      if (watcher) {
        watcher.dispose();
        watcher = cfg.watchFiles ? new FileWatcher() : undefined;
        if (watcher) context.subscriptions.push(watcher);
      }
      updateStatusBar();
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      updateStatusBar();
      vscode.commands.executeCommand('promptengineer._refreshInternal');
    }),
  );

  updateStatusBar();

  const cfg = getConfig();
  if (cfg.autoIndex && workspaceRoot()) {
    void autoBuildOnStartup();
  }
}

async function autoBuildOnStartup(): Promise<void> {
  const cfg = getConfig();
  const root = workspaceRoot();
  if (!root) return;
  const existing = readIndex();
  if (existing) {
    updateStatusBar();
    return;
  }
  try {
    await buildIndex(cfg, root);
    vscode.window.showInformationMessage('PromptEngineer: built local RAG index.');
    vscode.commands.executeCommand('promptengineer._refreshInternal');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    vscode.window.showErrorMessage(`PromptEngineer: index build failed: ${msg}`);
  }
}

function updateStatusBar(): void {
  const idx = readIndex();
  if (!idx) {
    statusBarItem.text = '$(database) PromptEngineer: no index';
    statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    statusBarItem.show();
    return;
  }
  const files = Object.keys(idx.files).length;
  const chunks = idx.chunks.length;
  statusBarItem.text = `$(database) PE · ${files}f / ${chunks}c`;
  statusBarItem.backgroundColor = undefined;
  statusBarItem.show();
}

export function deactivate(): void {
  if (watcher) watcher.dispose();
  statusBarItem?.dispose();
}
