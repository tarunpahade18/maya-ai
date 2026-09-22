import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { RagIndex, RagChunk, RagResult } from '../utils/types';
import { listCodeFiles, isCodeFile, shouldIgnoreDir, shouldIgnoreFile } from './parserService';
import { ExtConfig, getConfig, indexFile, workspaceRoot } from '../utils/config';

const SCHEMA_VERSION = 1 as const;

function makeId(file: string, lineStart: number, lineEnd: number): string {
  return crypto.createHash('sha1').update(`${file}:${lineStart}:${lineEnd}`).digest('hex').slice(0, 16);
}

function extractContext(chunk: string, filepath: string): string[] {
  const ctx: string[] = [];
  const funcMatches = chunk.match(/(?:function|const|async|def|class)\s+(\w+)/g);
  if (funcMatches) ctx.push(...funcMatches.map(m => m.split(/\s+/)[1]));
  for (const part of filepath.split(/[\/\\]/)) {
    if (part.length > 2) ctx.push(part);
  }
  return Array.from(new Set(ctx.filter(Boolean)));
}

function extractKeywords(chunk: string, filepath: string): string[] {
  const out: string[] = [];
  const matches = chunk.match(/(?:function|const|async|def|class)\s+(\w+)/g);
  if (matches) out.push(...matches.map(m => m.split(/\s+/)[1]));
  for (const part of filepath.split(/[\/\\]/)) {
    if (part.length > 2) out.push(part);
  }
  return Array.from(new Set(out.map(k => k.toLowerCase()).filter(Boolean)));
}

function chunkFile(content: string, file: string, mtime: number, size: number, cfg: ExtConfig): RagChunk[] {
  const lines = content.split(/\r?\n/);
  const stride = Math.max(1, cfg.chunkSize - cfg.chunkOverlap);
  const out: RagChunk[] = [];
  for (let i = 0; i < lines.length; i += stride) {
    const slice = lines.slice(i, i + cfg.chunkSize);
    if (slice.length === 0) continue;
    const text = slice.join('\n');
    if (text.trim().length === 0) continue;
    const lineStart = i + 1;
    const lineEnd = Math.min(i + cfg.chunkSize, lines.length);
    out.push({
      id: makeId(file, lineStart, lineEnd),
      file,
      lineStart,
      lineEnd,
      content: text,
      context: extractContext(text, file),
      keywords: extractKeywords(text, file),
      mtime,
      size: text.length,
    });
  }
  return out;
}

export function readIndex(): RagIndex | null {
  const file = indexFile();
  if (!file) return null;
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf-8');
    return JSON.parse(raw) as RagIndex;
  } catch {
    return null;
  }
}

function writeIndex(index: RagIndex): void {
  const dir = path.dirname(indexFile()!);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(indexFile()!, JSON.stringify(index), 'utf-8');
}

export async function buildIndex(
  cfg: ExtConfig,
  root: string,
  onProgress?: (done: number, total: number, file: string) => void,
): Promise<RagIndex> {
  const files = listCodeFiles(root, cfg);
  const existing = readIndex();
  const priorFiles = existing?.files ?? {};

  const chunks: RagChunk[] = [];
  const fileMap: RagIndex['files'] = {};
  let done = 0;
  for (const fp of files) {
    const rel = path.relative(root, fp);
    onProgress?.(done, files.length, rel);
    let stat: fs.Stats;
    try { stat = fs.statSync(fp); } catch { done += 1; continue; }
    const prior = priorFiles[rel];
    if (prior && prior.mtime === stat.mtimeMs && prior.size === stat.size) {
      // Reuse prior chunks by mtime+size
      const reused = (existing?.chunks ?? []).filter(c => c.file === rel);
      chunks.push(...reused);
      fileMap[rel] = { mtime: stat.mtimeMs, size: stat.size, chunkIds: reused.map(c => c.id) };
      done += 1;
      continue;
    }
    try {
      const content = fs.readFileSync(fp, 'utf-8');
      const newChunks = chunkFile(content, rel, stat.mtimeMs, stat.size, cfg);
      chunks.push(...newChunks);
      fileMap[rel] = { mtime: stat.mtimeMs, size: stat.size, chunkIds: newChunks.map(c => c.id) };
    } catch {
      // skip
    }
    done += 1;
  }
  onProgress?.(done, files.length, '');

  const index: RagIndex = {
    version: SCHEMA_VERSION,
    builtAt: new Date().toISOString(),
    rootPath: root,
    chunkSize: cfg.chunkSize,
    chunkOverlap: cfg.chunkOverlap,
    chunks,
    files: fileMap,
  };
  writeIndex(index);
  return index;
}

export function clearIndex(): void {
  const file = indexFile();
  if (file && fs.existsSync(file)) fs.unlinkSync(file);
}

export function reindexFile(absPath: string): void {
  const cfg = getConfig();
  const root = workspaceRoot();
  if (!root) return;
  if (!isCodeFile(absPath, cfg)) return;
  const rel = path.relative(root, absPath);
  const idx = readIndex();
  if (!idx) return;
  let stat: fs.Stats;
  try { stat = fs.statSync(absPath); } catch { return; }
  const content = fs.readFileSync(absPath, 'utf-8');
  const newChunks = chunkFile(content, rel, stat.mtimeMs, stat.size, cfg);
  const others = idx.chunks.filter(c => c.file !== rel);
  idx.chunks = [...others, ...newChunks];
  idx.files[rel] = { mtime: stat.mtimeMs, size: stat.size, chunkIds: newChunks.map(c => c.id) };
  idx.builtAt = new Date().toISOString();
  writeIndex(idx);
}

export function removeFromIndex(absPath: string): void {
  const root = workspaceRoot();
  if (!root) return;
  const rel = path.relative(root, absPath);
  const idx = readIndex();
  if (!idx) return;
  idx.chunks = idx.chunks.filter(c => c.file !== rel);
  delete idx.files[rel];
  idx.builtAt = new Date().toISOString();
  writeIndex(idx);
}

function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9_]+/).filter(t => t.length > 1);
}

export function searchIndex(query: string, topK?: number): RagResult[] {
  const cfg = getConfig();
  const idx = readIndex();
  if (!idx) return [];
  const k = topK ?? cfg.topK;
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const results: RagResult[] = [];
  for (const chunk of idx.chunks) {
    const lowerContent = chunk.content.toLowerCase();
    const lowerContext = chunk.context.map(c => c.toLowerCase());
    const lowerFile = chunk.file.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      const contentHits = (lowerContent.match(new RegExp(`\\b${escapeRegex(t)}\\w*`, 'g')) || []).length;
      score += contentHits * 2;
      const contextHits = lowerContext.filter(c => c.includes(t)).length;
      score += contextHits * 1.5;
      if (lowerFile.includes(t)) score += 3;
    }
    if (score > 0) {
      const maxScore = tokens.length * 10;
      const relevance = Math.min(100, Math.round((score / maxScore) * 100));
      results.push({ chunk, score, relevance });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, k);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class FileWatcher implements vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  private pending: Set<string> = new Set();
  private timer: NodeJS.Timeout | undefined;

  constructor() {
    const cfg = getConfig();
    if (!cfg.watchFiles) return;
    const root = workspaceRoot();
    if (!root) return;
    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(vscode.workspace.workspaceFolders![0], '**/*'),
      false,
      true,
      false,
    );
    this.disposables.push(watcher);
    this.disposables.push(watcher.onDidChange(uri => this.schedule(uri.fsPath)));
    this.disposables.push(watcher.onDidCreate(uri => this.schedule(uri.fsPath)));
    this.disposables.push(watcher.onDidDelete(uri => this.remove(uri.fsPath)));
  }

  private schedule(p: string) {
    this.pending.add(p);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 500);
  }

  private flush() {
    const cfg = getConfig();
    const root = workspaceRoot();
    if (!root) return;
    for (const p of this.pending) {
      try {
        if (!fs.existsSync(p)) { removeFromIndex(p); continue; }
        const rel = path.relative(root, p);
        const parts = rel.split(path.sep);
        if (parts.some(part => shouldIgnoreDir(part, cfg) || shouldIgnoreFile(part, cfg))) {
          removeFromIndex(p);
          continue;
        }
        if (!isCodeFile(p, cfg)) { removeFromIndex(p); continue; }
        reindexFile(p);
      } catch {
        // ignore
      }
    }
    this.pending.clear();
    this.timer = undefined;
    vscode.commands.executeCommand('promptengineer.refreshExplorer');
  }

  private remove(p: string) {
    removeFromIndex(p);
    vscode.commands.executeCommand('promptengineer.refreshExplorer');
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    if (this.timer) clearTimeout(this.timer);
  }
}
