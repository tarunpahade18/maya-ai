import * as fs from 'fs';
import * as path from 'path';
import { analyzeFile, listCodeFiles } from './parserService';
import {
  ImpactResult,
  PromptKeywords,
  RelevantLine,
  ImpactedFunction,
} from '../utils/types';
import { getConfig } from '../utils/config';

const TECH_TERMS = [
  'api', 'endpoint', 'route', 'component', 'function', 'class', 'method',
  'variable', 'constant', 'config', 'configuration', 'database', 'db',
  'model', 'view', 'controller', 'service', 'util', 'utility', 'helper',
  'handler', 'middleware', 'auth', 'authentication', 'authorization',
  'session', 'token', 'cache', 'queue', 'worker', 'job', 'task',
  'test', 'spec', 'mock', 'stub', 'fixture',
];

const ACTION_WORDS = [
  'add', 'create', 'update', 'modify', 'change', 'fix', 'remove', 'delete',
  'implement', 'refactor', 'rename', 'move', 'extract', 'inline', 'optimize',
  'document', 'validate', 'migrate', 'upgrade', 'downgrade', 'parse',
  'generate', 'build', 'deploy', 'publish', 'install', 'uninstall',
];

const CODE_EXT_REGEX = /\.(js|ts|jsx|tsx|py|java|cpp|c|h|go|rs|rb|php|swift|kt|vue|svelte|html|css|scss|less|json|yaml|yml|toml|xml)\b/gi;

export function extractKeywords(prompt: string): PromptKeywords {
  const lower = prompt.toLowerCase();
  const nameMatches = prompt.match(/\b([A-Z][a-zA-Z0-9]+|[a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*)\b/g) || [];
  const extMatches = prompt.match(CODE_EXT_REGEX) || [];
  const quotedMatches = prompt.match(/["']([^"']+)["']/g) || [];
  const pathMatches = prompt.match(/[\/\\][\w\-\.\/\\]+/g) || [];
  const techTerms = TECH_TERMS.filter(t => lower.includes(t));
  return {
    actionWords: ACTION_WORDS.filter(w => lower.includes(w)),
    names: nameMatches,
    extensions: extMatches.map(e => e.toLowerCase()),
    quoted: quotedMatches.map(q => q.replace(/["']/g, '')),
    paths: pathMatches,
    techTerms,
    allKeywords: lower.split(/\s+/).filter(w => w.length > 2),
  };
}

function scoreFile(analysis: ReturnType<typeof analyzeFile>, keywords: PromptKeywords, prompt: string): number {
  let score = 0;
  const lower = prompt.toLowerCase();
  const fileName = analysis.fileName.toLowerCase();
  const filePath = analysis.path.toLowerCase();

  for (const name of keywords.names) {
    if (fileName.includes(name.toLowerCase()) || filePath.includes(name.toLowerCase())) score += 10;
  }
  for (const p of keywords.paths) {
    if (filePath.includes(p.toLowerCase())) score += 15;
  }
  for (const q of keywords.quoted) {
    if (fileName.includes(q.toLowerCase()) || filePath.includes(q.toLowerCase())) score += 20;
  }
  if (keywords.extensions.length && keywords.extensions.includes(analysis.extension)) score += 5;

  const allNames = [...analysis.functions, ...analysis.classes];
  for (const keyword of keywords.names) {
    for (const name of allNames) {
      if (name.toLowerCase().includes(keyword.toLowerCase()) || keyword.toLowerCase().includes(name.toLowerCase())) {
        score += 8;
      }
    }
  }
  for (const term of keywords.techTerms) {
    if (filePath.includes(term) || fileName.includes(term)) score += 5;
  }
  for (const kw of keywords.allKeywords) {
    if (filePath.includes(kw) || fileName.includes(kw)) score += 2;
  }
  return score;
}

function scoreCode(name: string, keywords: PromptKeywords, prompt: string): number {
  let score = 0;
  const lower = name.toLowerCase();
  for (const n of keywords.names) {
    if (lower.includes(n.toLowerCase()) || n.toLowerCase().includes(lower)) score += 15;
  }
  for (const action of keywords.actionWords) {
    if (lower.includes(action)) score += 5;
  }
  if (prompt.toLowerCase().includes(lower) || lower.includes(prompt.toLowerCase().split(/\s+/)[0])) score += 20;
  return score;
}

function findRelevantLines(filePath: string, keywords: PromptKeywords): RelevantLine[] {
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }
  const lines = content.split(/\r?\n/);
  const out: RelevantLine[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lower = line.toLowerCase();
    let lineScore = 0;
    for (const name of keywords.names) if (lower.includes(name.toLowerCase())) lineScore += 5;
    for (const action of keywords.actionWords) if (lower.includes(action)) lineScore += 3;
    for (const term of keywords.techTerms) if (lower.includes(term)) lineScore += 2;
    if (/(\bfunction\b|\bclass\b|\bconst\b|\blet\b|\bvar\b|\bdef\b)\s+\w+/i.test(line)) lineScore += 10;
    if (lineScore > 0) {
      out.push({ lineNumber: i + 1, content: line.trim(), score: lineScore });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 20);
}

export async function analyzePrompt(root: string, prompt: string): Promise<ImpactResult[]> {
  const cfg = getConfig();
  const keywords = extractKeywords(prompt);
  const codeFiles = listCodeFiles(root, cfg);

  const results: ImpactResult[] = [];
  for (const fp of codeFiles) {
    const analysis = analyzeFile(fp, root);
    if (analysis.error) continue;
    const fileScore = scoreFile(analysis, keywords, prompt);
    if (fileScore === 0) continue;

    const relevantFunctions: ImpactedFunction[] = analysis.functions
      .map(name => ({ name, score: scoreCode(name, keywords, prompt), type: 'function' as const }))
      .filter(f => f.score > 0)
      .sort((a, b) => b.score - a.score);

    const relevantClasses: ImpactedFunction[] = analysis.classes
      .map(name => ({ name, score: scoreCode(name, keywords, prompt), type: 'class' as const }))
      .filter(c => c.score > 0)
      .sort((a, b) => b.score - a.score);

    const relevantLines = findRelevantLines(fp, keywords).slice(0, 10);

    results.push({
      file: analysis,
      score: fileScore,
      relevantFunctions,
      relevantClasses,
      relevantLines,
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 20);
}
