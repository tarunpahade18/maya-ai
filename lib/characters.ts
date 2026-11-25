import type { Avatar } from './api';

export interface CharacterMeta {
  id: string;
  name: string;
  emoji: string;
  color: string;
  desc: string;
  r2Key: string;
  motion: string;
}

export const CHARACTERS: CharacterMeta[] = [
  {
    id: 'sakura',
    name: 'Sakura',
    emoji: '\u{1F338}',
    color: '#FF6B9D',
    desc: 'Cheerful & energetic anime girl who loves singing and dancing',
    r2Key: 'Avatar1.vrm',
    motion: 'Lively dance · expressive gestures',
  },
  {
    id: 'kaito',
    name: 'Kaito',
    emoji: '\u{1F3B6}',
    color: '#4ECDC4',
    desc: 'Cool mysterious musician with a hidden soft side',
    r2Key: '6013824852418843077.vrm',
    motion: 'Laid-back rhythm · subtle gestures',
  },
  {
    id: 'luna',
    name: 'Luna',
    emoji: '\u{1F431}',
    color: '#9B59B6',
    desc: 'Magical cat girl from another dimension, playful & wise',
    r2Key: '8329890252317737768.vrm',
    motion: 'Playful sway · light gestures',
  },
  {
    id: 'ryu',
    name: 'Ryu',
    emoji: '\u{1F525}',
    color: '#E74C3C',
    desc: 'Dragon warrior, brave and honorable protector',
    r2Key: '5018128617262021736.vrm',
    motion: 'Steady rhythm · restrained gestures',
  },
];

export const R2_BASE = 'https://silent-dew-6a5c.tarunpahade55.workers.dev/vrm';

export function getCharacter(id?: string): CharacterMeta {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

export function hasExportedVRM(char: CharacterMeta, avatars: Avatar[]): boolean {
  const baseName = char.r2Key.replace(/\.(vrm|vroid)$/i, '').toLowerCase();
  return avatars.some(
    (a) =>
      a.file_type === 'vrm' &&
      (a.name.toLowerCase() === char.name.toLowerCase() ||
        a.r2_key.replace(/\.vrm$/i, '').toLowerCase() === baseName)
  );
}

export function resolveAvatarUrl(char: CharacterMeta, avatars: Avatar[]): string {
  const baseName = char.r2Key.replace(/\.(vrm|vroid)$/i, '').toLowerCase();
  const exported = avatars.find(
    (a) =>
      a.file_type === 'vrm' &&
      (a.name.toLowerCase() === char.name.toLowerCase() ||
        a.r2_key.replace(/\.vrm$/i, '').toLowerCase() === baseName)
  );
  if (exported?.file_url?.startsWith('http')) return exported.file_url;
  return `${R2_BASE}/${exported?.r2_key || char.r2Key}`;
}
