export interface Drama {
  id: string;
  title: string;
  description: string;
  genre: Genre;
  duration: number;
  thumbnail: string;
  videoUrl: string;
  views?: number;
  likes?: number;
  narrator?: string;
  script?: string;
  characters: Character[];
  scenes: Scene[];
}

export interface Character {
  id: string;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting' | 'narrator';
  voiceId: string;
  description: string;
}

export interface Scene {
  id: number;
  title: string;
  dialogue: DialogueLine[];
  background: string;
}

export interface DialogueLine {
  characterId: string;
  text: string;
  emotion?: 'happy' | 'sad' | 'angry' | 'excited' | 'scared' | 'neutral';
}

export type Genre = 
  | 'romance'
  | 'thriller'
  | 'scifi'
  | 'horror'
  | 'comedy'
  | 'drama'
  | 'fantasy'
  | 'action';

export interface GenreInfo {
  id: Genre;
  name: string;
  icon: string;
  color: string;
}

export interface VoiceSettings {
  voiceId: string;
  language: string;
  speed: number;
  pitch: number;
}

export interface CharacterVoice {
  id: string;
  name: string;
  language: string;
  gender: 'male' | 'female';
  age: string;
  personality: string;
  pitch: number;
  speed: number;
}

export const CHARACTER_VOICES: CharacterVoice[] = [
  { id: 'emma', name: 'Emma', language: 'en-US', gender: 'female', age: 'young', personality: 'warm & friendly', pitch: 1.2, speed: 1.0 },
  { id: 'james', name: 'James', language: 'en-US', gender: 'male', age: 'adult', personality: 'deep & authoritative', pitch: 0.8, speed: 0.9 },
  { id: 'sophia', name: 'Sophia', language: 'en-GB', gender: 'female', age: 'young', personality: 'elegant & sophisticated', pitch: 1.1, speed: 1.0 },
  { id: 'daniel', name: 'Daniel', language: 'en-GB', gender: 'male', age: 'adult', personality: 'calm & wise', pitch: 0.9, speed: 0.85 },
  { id: 'lily', name: 'Lily', language: 'en-US', gender: 'female', age: 'teen', personality: 'energetic & cheerful', pitch: 1.3, speed: 1.1 },
  { id: 'marcus', name: 'Marcus', language: 'en-US', gender: 'male', age: 'adult', personality: 'rugged & tough', pitch: 0.75, speed: 0.95 },
  { id: 'olivia', name: 'Olivia', language: 'en-GB', gender: 'female', age: 'adult', personality: 'mysterious & intrigue', pitch: 1.0, speed: 0.9 },
  { id: 'alex', name: 'Alex', language: 'en-US', gender: 'male', age: 'young', personality: 'playful & witty', pitch: 1.0, speed: 1.05 },
];

export const GENRES: GenreInfo[] = [
  { id: 'romance', name: 'Romance', icon: 'heart', color: '#FF6B6B' },
  { id: 'thriller', name: 'Thriller', icon: 'flash', color: '#4ECDC4' },
  { id: 'scifi', name: 'Sci-Fi', icon: 'planet', color: '#45B7D1' },
  { id: 'horror', name: 'Horror', icon: 'skull', color: '#9B59B6' },
  { id: 'comedy', name: 'Comedy', icon: 'happy', color: '#F39C12' },
  { id: 'drama', name: 'Drama', icon: 'theater', color: '#E74C3C' },
  { id: 'fantasy', name: 'Fantasy', icon: 'magic', color: '#1ABC9C' },
  { id: 'action', name: 'Action', icon: 'flash', color: '#E67E22' },
];