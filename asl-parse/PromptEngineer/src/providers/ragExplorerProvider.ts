import * as vscode from 'vscode';
import * as path from 'path';
import { readIndex } from '../services/ragService';
import { workspaceRoot } from '../utils/config';

export class RagExplorerProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  private _onDidChange = new vscode.EventEmitter<vscode.TreeItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  refresh(): void {
    this._onDidChange.fire(undefined);
  }

  getTreeItem(el: vscode.TreeItem): vscode.TreeItem { return el; }

  getChildren(el?: vscode.TreeItem): vscode.TreeItem[] {
    const root = workspaceRoot();
    if (!root) {
      return [new vscode.TreeItem('No workspace open')];
    }
    if (el) return [];

    const idx = readIndex();
    if (!idx) {
      const item = new vscode.TreeItem('No index yet — run Build Local RAG Index');
      item.command = { command: 'promptengineer.buildIndex', title: 'Build Index' };
      item.iconPath = new vscode.ThemeIcon('info');
      return [item];
    }
    const files = Object.keys(idx.files).sort();
    const item = new vscode.TreeItem(`Indexed: ${files.length} files / ${idx.chunks.length} chunks`, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('database');
    item.description = idx.builtAt;
    return [item, ...files.slice(0, 200).map(f => {
      const it = new vscode.TreeItem(f, vscode.TreeItemCollapsibleState.None);
      const abs = path.join(root, f);
      it.resourceUri = vscode.Uri.file(abs);
      it.command = { command: 'vscode.open', title: 'Open', arguments: [vscode.Uri.file(abs)] };
      it.iconPath = new vscode.ThemeIcon('file');
      it.tooltip = abs;
      return it;
    })];
  }
}
