import * as vscode from 'vscode';
import { loadRecent, clearRecent } from '../services/recentStore';
import { RecentSearch } from '../utils/types';

export class RecentSearchesProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  private _onDidChange = new vscode.EventEmitter<vscode.TreeItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  refresh(): void { this._onDidChange.fire(undefined); }

  getTreeItem(el: vscode.TreeItem): vscode.TreeItem { return el; }

  getChildren(): vscode.TreeItem[] {
    const items = loadRecent();
    if (items.length === 0) {
      const it = new vscode.TreeItem('No recent searches', vscode.TreeItemCollapsibleState.None);
      it.iconPath = new vscode.ThemeIcon('history');
      return [it];
    }
    const clear = new vscode.TreeItem('Clear recent', vscode.TreeItemCollapsibleState.None);
    clear.iconPath = new vscode.ThemeIcon('trash');
    clear.command = { command: 'promptengineer.clearRecent', title: 'Clear recent' };

    const list = items.map((r, i) => this.toTreeItem(r, i));
    return [clear, ...list];
  }

  private toTreeItem(r: RecentSearch, _idx: number): vscode.TreeItem {
    const it = new vscode.TreeItem(r.query, vscode.TreeItemCollapsibleState.None);
    it.iconPath = new vscode.ThemeIcon('search');
    it.description = `${r.hits} hits`;
    it.tooltip = `${r.query}\n${r.hits} hits • ${new Date(r.when).toLocaleString()}`;
    it.command = { command: 'promptengineer.ragSearchWith', title: 'Re-run', arguments: [r.query] };
    return it;
  }
}

export function registerClearRecentCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.clearRecent', () => {
    clearRecent();
    vscode.commands.executeCommand('promptengineer.refreshRecent');
  });
}
