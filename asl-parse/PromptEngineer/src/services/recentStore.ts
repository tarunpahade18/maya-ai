import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { RecentSearch } from '../utils/types';

const RECENT_LIMIT = 25;

function recentFile(): string {
  // globalStorage isn't accessible here easily; use a project-scoped file
  const root = path.join(os.homedir(), '.promptengineer');
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
  return path.join(root, 'recent.json');
}

export function loadRecent(): RecentSearch[] {
  try {
    const file = recentFile();
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as RecentSearch[];
  } catch {
    return [];
  }
}

export function saveRecent(items: RecentSearch[]): void {
  try {
    fs.writeFileSync(recentFile(), JSON.stringify(items.slice(0, RECENT_LIMIT), null, 2));
  } catch {
    // ignore
  }
}

export function addRecent(query: string, hits: number): RecentSearch[] {
  const list = loadRecent().filter(r => r.query.toLowerCase() !== query.toLowerCase());
  list.unshift({ query, when: new Date().toISOString(), hits });
  const trimmed = list.slice(0, RECENT_LIMIT);
  saveRecent(trimmed);
  return trimmed;
}

export function clearRecent(): void {
  saveRecent([]);
}
