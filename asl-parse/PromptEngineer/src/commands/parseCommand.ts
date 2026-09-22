import * as vscode from 'vscode';
import * as fs from 'fs';
import { parseCodebase, generateMarkdown } from '../services/parserService';
import { outputFilePath, workspaceRoot, getConfig } from '../utils/config';
import { showParseReport } from '../webviews/parseReportPanel';

export function registerParseCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.parseWorkspace', async () => {
    const root = workspaceRoot();
    if (!root) {
      vscode.window.showErrorMessage('PromptEngineer: open a folder first.');
      return;
    }
    const out = outputFilePath();
    if (!out) return;

    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'PromptEngineer: parsing workspace' },
      async () => {
        const { files, stats } = parseCodebase(root);
        const md = generateMarkdown(root, files, stats);
        fs.writeFileSync(out, md, 'utf-8');
        showParseReport(md, out);
        vscode.window.showInformationMessage(
          `PromptEngineer: wrote ${getConfig().outputFile} (${stats.totalFiles} files, ${stats.totalLines.toLocaleString()} LOC).`,
        );
      },
    );
  });
}

export function registerOpenAgentsCommand(): vscode.Disposable {
  return vscode.commands.registerCommand('promptengineer.openAgentsFile', async () => {
    const out = outputFilePath();
    if (!out) return;
    if (!fs.existsSync(out)) {
      const choice = await vscode.window.showInformationMessage(
        `${getConfig().outputFile} not found. Generate it now?`,
        'Generate',
      );
      if (choice === 'Generate') {
        await vscode.commands.executeCommand('promptengineer.parseWorkspace');
      }
      return;
    }
    await vscode.window.showTextDocument(vscode.Uri.file(out));
  });
}
