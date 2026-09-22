import * as vscode from 'vscode';
import * as path from 'path';

export interface ExtConfig {
  outputFile: string;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
  ignoreDirs: string[];
  codeExtensions: string[];
  autoIndex: boolean;
  watchFiles: boolean;
  maxFileSizeKb: number;
}

export function getConfig(): ExtConfig {
  const cfg = vscode.workspace.getConfiguration('promptengineer');
  return {
    outputFile: cfg.get<string>('outputFile', 'agents.md'),
    chunkSize: cfg.get<number>('chunkSize', 20),
    chunkOverlap: cfg.get<number>('chunkOverlap', 5),
    topK: cfg.get<number>('topK', 10),
    ignoreDirs: cfg.get<string[]>('ignoreDirs', []),
    codeExtensions: cfg.get<string[]>('codeExtensions', []),
    autoIndex: cfg.get<boolean>('autoIndex', true),
    watchFiles: cfg.get<boolean>('watchFiles', true),
    maxFileSizeKb: cfg.get<number>('maxFileSizeKb', 1024),
  };
}

export function onConfigChange(handler: () => void): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration(e => {
    if (e.affectsConfiguration('promptengineer')) {
      handler();
    }
  });
}

export function workspaceRoot(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

export function indexDir(): string | undefined {
  const root = workspaceRoot();
  if (!root) return undefined;
  return path.join(root, '.promptengineer');
}

export function indexFile(): string | undefined {
  const dir = indexDir();
  if (!dir) return undefined;
  return path.join(dir, 'index.json');
}

export function outputFilePath(): string | undefined {
  const root = workspaceRoot();
  if (!root) return undefined;
  return path.join(root, getConfig().outputFile);
}
