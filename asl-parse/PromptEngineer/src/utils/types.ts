export interface FileAnalysis {
  path: string;
  fileName: string;
  extension: string;
  totalLines: number;
  codeLines: number;
  commentLines: number;
  functions: string[];
  classes: string[];
  size: number;
  error?: string;
}

export interface CodebaseStats {
  totalFiles: number;
  totalLines: number;
  totalSize: number;
  byExtension: Record<string, { count: number; lines: number }>;
  errors: string[];
}

export interface RagChunk {
  id: string;
  file: string;
  lineStart: number;
  lineEnd: number;
  content: string;
  context: string[];
  keywords: string[];
  mtime: number;
  size: number;
}

export interface RagIndex {
  version: 1;
  builtAt: string;
  rootPath: string;
  chunkSize: number;
  chunkOverlap: number;
  chunks: RagChunk[];
  files: Record<string, { mtime: number; size: number; chunkIds: string[] }>;
}

export interface RagResult {
  chunk: RagChunk;
  score: number;
  relevance: number;
}

export interface PromptKeywords {
  actionWords: string[];
  names: string[];
  extensions: string[];
  quoted: string[];
  paths: string[];
  techTerms: string[];
  allKeywords: string[];
}

export interface ImpactedFunction {
  name: string;
  score: number;
  type: 'function' | 'class';
}

export interface RelevantLine {
  lineNumber: number;
  content: string;
  score: number;
}

export interface ImpactResult {
  file: FileAnalysis;
  score: number;
  relevantFunctions: ImpactedFunction[];
  relevantClasses: ImpactedFunction[];
  relevantLines: RelevantLine[];
}

export interface RecentSearch {
  query: string;
  when: string;
  hits: number;
}
