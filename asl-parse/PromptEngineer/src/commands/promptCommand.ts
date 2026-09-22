import * as vscode from 'vscode';
import { analyzePrompt } from '../services/promptAnalyzer';
import { workspaceRoot } from '../utils/config';
import { showImpactAnalysis } from '../webviews/impactPanel';

export function registerAnalyzePromptCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.analyzePrompt', async () => {
    const root = workspaceRoot();
    if (!root) {
      vscode.window.showErrorMessage('PromptEngineer: open a folder first.');
      return;
    }
    const prompt = await vscode.window.showInputBox({
      prompt: 'Describe the change you want to make',
      placeHolder: 'e.g. Add authentication to the login function',
      ignoreFocusOut: true,
    });
    if (!prompt) return;

    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'PromptEngineer: analyzing prompt' },
      async () => {
        const results = await analyzePrompt(root, prompt);
        showImpactAnalysis(prompt, results);
      },
    );
  });
}
