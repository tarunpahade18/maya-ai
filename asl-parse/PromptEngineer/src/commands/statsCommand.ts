import * as vscode from 'vscode';
import { showStatsPanel } from '../webviews/statsPanel';

export function registerStatsCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.stats', () => {
    showStatsPanel();
  });
}
