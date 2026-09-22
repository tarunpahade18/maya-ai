import * as Speech from 'expo-speech';
import { CHARACTER_VOICES, CharacterVoice } from '@/constants/types';

export interface TTSOptions {
  voiceId?: string;
  speed?: number;
  pitch?: number;
  language?: string;
}

class AudioQueue {
  private queue: Array<{ text: string; options: TTSOptions }> = [];
  private isPlaying = false;
  private currentUtterance = '';

  async speak(text: string, options: TTSOptions = {}): Promise<void> {
    return new Promise((resolve, reject) => {
      const voice = CHARACTER_VOICES.find(v => v.id === options.voiceId);
      
      Speech.speak(text, {
        language: options.language || voice?.language || 'en-US',
        pitch: options.pitch || voice?.pitch || 1.0,
        rate: options.speed || voice?.speed || 1.0,
        voice: options.voiceId,
        onDone: () => {
          this.isPlaying = false;
          this.processNext();
          resolve();
        },
        onError: (error) => {
          console.error('TTS Error:', error);
          this.isPlaying = false;
          this.processNext();
          reject(error);
        },
        onStopped: () => {
          this.isPlaying = false;
          this.processNext();
        },
      });
    });
  }

  private async processNext() {
    if (this.queue.length === 0) return;
    this.isPlaying = true;
    const next = this.queue.shift();
    if (next) {
      await this.speak(next.text, next.options);
    }
  }

  addToQueue(text: string, options: TTSOptions = {}) {
    this.queue.push({ text, options });
    if (!this.isPlaying) {
      this.processNext();
    }
  }

  clearQueue() {
    this.queue = [];
    this.stop();
  }

  stop() {
    Speech.stop();
    this.isPlaying = false;
  }

  getIsPlaying() {
    return this.isPlaying;
  }
}

class TTSServiceClass {
  private static audioQueue = new AudioQueue();
  private static isSpeaking = false;
  private static currentCharacter: string | null = null;

  static async speak(text: string, options: TTSOptions = {}): Promise<void> {
    this.isSpeaking = true;
    try {
      await this.audioQueue.speak(text, options);
    } finally {
      this.isSpeaking = false;
    }
  }

  static async speakCharacterDialogue(
    characterName: string,
    text: string,
    voiceId: string,
    emotion?: string
  ): Promise<void> {
    const voice = CHARACTER_VOICES.find(v => v.id === voiceId);
    
    let pitch = voice?.pitch || 1.0;
    let speed = voice?.speed || 1.0;

    switch (emotion) {
      case 'happy':
      case 'excited':
        speed = Math.min(speed * 1.1, 1.3);
        pitch = Math.min(pitch * 1.1, 1.4);
        break;
      case 'sad':
        speed = Math.max(speed * 0.85, 0.6);
        pitch = Math.max(pitch * 0.85, 0.7);
        break;
      case 'angry':
        speed = Math.min(speed * 1.15, 1.2);
        pitch = Math.max(pitch * 1.2, 1.3);
        break;
      case 'scared':
        speed = Math.max(speed * 1.1, 1.1);
        pitch = Math.min(pitch * 1.15, 1.3);
        break;
      case 'neutral':
      default:
        break;
    }

    const prefix = `${characterName}: `;
    await this.speak(prefix + text, {
      voiceId,
      speed,
      pitch,
      language: voice?.language,
    });
  }

  static async speakScene(
    characterName: string,
    text: string,
    voiceId: string,
    emotion?: string
  ): Promise<void> {
    await this.speakCharacterDialogue(characterName, text, voiceId, emotion);
  }

  static async speakNarration(text: string): Promise<void> {
    await this.speak(text, {
      voiceId: 'emma',
      speed: 0.9,
      pitch: 1.0,
    });
  }

  static async speakFullScene(
    dialogues: Array<{ characterId: string; characterName: string; text: string; voiceId: string; emotion?: string }>
  ): Promise<void> {
    for (const dialogue of dialogues) {
      if (dialogue.characterId === 'narrator') {
        await this.speakNarration(dialogue.text);
      } else {
        await this.speakCharacterDialogue(
          dialogue.characterName,
          dialogue.text,
          dialogue.voiceId,
          dialogue.emotion
        );
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  static stop(): void {
    this.audioQueue.stop();
    this.isSpeaking = false;
    this.currentCharacter = null;
  }

  static pause(): void {
    Speech.pause();
  }

  static resume(): void {
    Speech.resume();
  }

  static getIsSpeaking(): boolean {
    return this.isSpeaking || this.audioQueue.getIsPlaying();
  }

  static async getAvailableVoices(): Promise<Speech.Voice[]> {
    return await Speech.getAvailableVoicesAsync();
  }

  static getVoiceById(id: string): CharacterVoice | undefined {
    return CHARACTER_VOICES.find(v => v.id === id);
  }
}

export const TTSService = TTSServiceClass;

export const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatViews = (views: number | undefined | null): string => {
  if (views == null) return '0';
  if (views >= 1000000) {
    return `${(views / 1000000).toFixed(1)}M`;
  } else if (views >= 1000) {
    return `${(views / 1000).toFixed(1)}K`;
  }
  return views.toString();
};