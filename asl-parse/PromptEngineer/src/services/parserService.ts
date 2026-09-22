import * as fs from 'fs';
import * as path from 'path';
import { FileAnalysis, CodebaseStats } from '../utils/types';
import { ExtConfig, getConfig } from '../utils/config';

const HIDDEN_DIR_PREFIX = '.';

export function isHiddenDir(part: string): boolean {
  return part.startsWith(HIDDEN_DIR_PREFIX);
}

export function shouldIgnoreDir(dirName: string, cfg: ExtConfig): boolean {
  if (isHiddenDir(dirName)) return true;
  return cfg.ignoreDirs.includes(dirName);
}

export function shouldIgnoreFile(fileName: string, cfg: ExtConfig): boolean {
  if (fileName.startsWith(HIDDEN_DIR_PREFIX) && fileName !== '.env') {
    return fileName === '.gitkeep' ? false : true;
  }
  const lockFiles = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', '.DS_Store', 'Thumbs.db'];
  return lockFiles.includes(fileName);
}

export function isCodeFile(filePath: string, cfg: ExtConfig): boolean {
  const ext = path.extname(filePath).toLowerCase();
  if (!ext) return false;
  return cfg.codeExtensions.map(e => e.toLowerCase()).includes(ext);
}

export function listCodeFiles(root: string, cfg: ExtConfig): string[] {
  const results: string[] = [];

  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (shouldIgnoreDir(entry.name, cfg)) continue;
        walk(full);
      } else if (entry.isFile()) {
        if (shouldIgnoreFile(entry.name, cfg)) continue;
        if (!isCodeFile(full, cfg)) continue;
        try {
          const stat = fs.statSync(full);
          if (stat.size > cfg.maxFileSizeKb * 1024) continue;
        } catch {
          continue;
        }
        results.push(full);
      }
    }
  };

  walk(root);
  return results;
}

function countCodeLine(line: string, ext: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (['.js', '.jsx', '.ts', '.tsx', '.java', '.go', '.rs', '.cpp', '.c', '.h', '.cs', '.swift', '.kt'].includes(ext)) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return false;
  } else if (ext === '.py') {
    if (trimmed.startsWith('#')) return false;
  } else if (['.rb', '.sh'].includes(ext)) {
    if (trimmed.startsWith('#')) return false;
  }
  return true;
}

export function analyzeFile(filePath: string, root: string): FileAnalysis {
  const fileName = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const relativePath = path.relative(root, filePath);

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/);
    const totalLines = lines.length;
    let codeLines = 0;
    for (const line of lines) {
      if (countCodeLine(line, ext)) codeLines += 1;
    }
    const commentLines = totalLines - codeLines;

    const functions: string[] = [];
    const classes: string[] = [];

    if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
      for (const m of content.matchAll(/function\s+(\w+)\s*\(/g)) functions.push(m[1]);
      for (const m of content.matchAll(/const\s+(\w+)\s*=\s*(?:async\s+)?\(/g)) functions.push(m[1]);
      for (const m of content.matchAll(/(\w+)\s*:\s*(?:async\s+)?\(/g)) functions.push(m[1]);
      for (const m of content.matchAll(/class\s+(\w+)/g)) classes.push(m[1]);
    } else if (ext === '.py') {
      for (const m of content.matchAll(/def\s+(\w+)/g)) functions.push(m[1]);
      for (const m of content.matchAll(/class\s+(\w+)/g)) classes.push(m[1]);
    } else if (ext === '.java' || ext === '.kt') {
      for (const m of content.matchAll(/(?:public|private|protected)?\s*(?:static)?\s*\w+\s+(\w+)\s*\(/g)) functions.push(m[1]);
      for (const m of content.matchAll(/class\s+(\w+)/g)) classes.push(m[1]);
    } else if (ext === '.go') {
      for (const m of content.matchAll(/func\s+(?:\(\w+\s*\*?\w+\)\s*)?(\w+)/g)) functions.push(m[1]);
      for (const m of content.matchAll(/type\s+(\w+)\s+struct/g)) classes.push(m[1]);
    } else if (ext === '.rs') {
      for (const m of content.matchAll(/fn\s+(\w+)/g)) functions.push(m[1]);
      for (const m of content.matchAll(/struct\s+(\w+)/g)) classes.push(m[1]);
      for (const m of content.matchAll(/impl\s+(\w+)/g)) classes.push(m[1]);
    } else if (ext === '.rb') {
      for (const m of content.matchAll(/def\s+(\w+)/g)) functions.push(m[1]);
      for (const m of content.matchAll(/class\s+(\w+)/g)) classes.push(m[1]);
    } else if (ext === '.php') {
      for (const m of content.matchAll(/function\s+(\w+)/g)) functions.push(m[1]);
      for (const m of content.matchAll(/class\s+(\w+)/g)) classes.push(m[1]);
    }

    return {
      path: relativePath,
      fileName,
      extension: ext,
      totalLines,
      codeLines,
      commentLines,
      functions: Array.from(new Set(functions)),
      classes: Array.from(new Set(classes)),
      size: Buffer.byteLength(content, 'utf-8'),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      path: relativePath,
      fileName,
      extension: ext,
      totalLines: 0,
      codeLines: 0,
      commentLines: 0,
      functions: [],
      classes: [],
      size: 0,
      error: message,
    };
  }
}

export function parseCodebase(root: string): { files: FileAnalysis[]; stats: CodebaseStats } {
  const cfg = getConfig();
  const codeFiles = listCodeFiles(root, cfg);
  const stats: CodebaseStats = {
    totalFiles: 0,
    totalLines: 0,
    totalSize: 0,
    byExtension: {},
    errors: [],
  };

  const files: FileAnalysis[] = [];
  for (const fp of codeFiles) {
    const analysis = analyzeFile(fp, root);
    stats.totalFiles += 1;
    if (!analysis.error) {
      stats.totalLines += analysis.totalLines;
      stats.totalSize += analysis.size;
      const ext = analysis.extension || '(none)';
      if (!stats.byExtension[ext]) stats.byExtension[ext] = { count: 0, lines: 0 };
      stats.byExtension[ext].count += 1;
      stats.byExtension[ext].lines += analysis.totalLines;
    } else {
      stats.errors.push(`${analysis.path}: ${analysis.error}`);
    }
    files.push(analysis);
  }

  return { files, stats };
}

export function generateMarkdown(root: string, files: FileAnalysis[], stats: CodebaseStats): string {
  const timestamp = new Date().toISOString();
  const projectName = path.basename(root);

  let md = `# ASL Parser Report: ${projectName}\n\n`;
  md += `**Generated:** ${timestamp}\n\n---\n\n`;
  md += `## Summary Statistics\n\n`;
  md += `- **Total Files Analyzed:** ${stats.totalFiles}\n`;
  md += `- **Total Lines of Code:** ${stats.totalLines.toLocaleString()}\n`;
  md += `- **Total Size:** ${(stats.totalSize / 1024).toFixed(2)} KB\n\n`;

  md += `### Files by Extension\n\n`;
  md += `| Extension | Count | Lines |\n|---|---|---|\n`;
  const sortedExts = Object.entries(stats.byExtension).sort((a, b) => b[1].count - a[1].count);
  for (const [ext, data] of sortedExts) {
    md += `| ${ext} | ${data.count} | ${data.lines.toLocaleString()} |\n`;
  }
  md += `\n## File Analysis\n\n`;

  const byDir: Record<string, FileAnalysis[]> = {};
  for (const f of files) {
    if (f.error) continue;
    const dir = path.dirname(f.path);
    if (!byDir[dir]) byDir[dir] = [];
    byDir[dir].push(f);
  }
  const sortedDirs = Object.keys(byDir).sort();
  for (const dir of sortedDirs) {
    md += `### ${dir || '(root)'}\n\n`;
    for (const f of byDir[dir]) {
      md += `#### \`${f.fileName}\`\n\n`;
      md += `- **Path:** \`${f.path}\`\n`;
      md += `- **Extension:** ${f.extension || '(none)'}\n`;
      md += `- **Lines:** ${f.totalLines} (${f.codeLines} code, ${f.commentLines} comments)\n`;
      md += `- **Size:** ${(f.size / 1024).toFixed(2)} KB\n`;
      if (f.classes.length) md += `- **Classes:** ${f.classes.join(', ')}\n`;
      if (f.functions.length) {
        const shown = f.functions.slice(0, 10).join(', ');
        md += `- **Functions:** ${shown}${f.functions.length > 10 ? ` (and ${f.functions.length - 10} more)` : ''}\n`;
      }
      md += `\n`;
    }
  }

  if (stats.errors.length) {
    md += `## Errors\n\n`;
    for (const e of stats.errors) md += `- ${e}\n`;
    md += `\n`;
  }

  md += `---\n\n## Agent Specifications\n\n`;
  md += '```json\n';
  md += JSON.stringify({
    projectName,
    totalFiles: stats.totalFiles,
    totalLines: stats.totalLines,
    extensions: stats.byExtension,
    structure: sortedDirs.map(dir => ({
      directory: dir,
      files: byDir[dir].map(f => ({
        name: f.fileName,
        path: f.path,
        extension: f.extension,
        lines: f.totalLines,
        classes: f.classes,
        functions: f.functions,
      })),
    })),
  }, null, 2);
  md += `\n\`\`\n`;
  return md;
}
