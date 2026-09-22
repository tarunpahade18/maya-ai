import { useState, useEffect, useCallback } from 'react';
import { Platform, PermissionsAndroid, Alert } from 'react-native';

interface STTResult {
  transcript: string;
  isListening: boolean;
  error: string | null;
}

export const useSpeechToText = () => {
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      try {
        const grants = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        return grants[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true;
  };

  const startListening = useCallback(async () => {
    const hasPermission = await requestPermission();
    if (!hasPermission) {
      setError('Microphone permission not granted');
      Alert.alert('Permission Required', 'Please enable microphone access for voice commands.');
      return;
    }

    setError(null);
    setIsListening(true);
    setTranscript('');

    // Simulated STT - In production, connect to actual STT API
    // This simulates the experience of voice input
    setTimeout(() => {
      setIsListening(false);
      setTranscript('Voice recognition ready. Connect to a real STT API for production use.');
    }, 3000);
  }, []);

  const stopListening = useCallback(() => {
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setError(null);
  }, []);

  return {
    transcript,
    isListening,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
};

export const mockSTTResponse = (audioData: string): Promise<string> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve('This is a simulated STT response. In production, this would be the actual transcription from audio input.');
    }, 1500);
  });
};

export const analyzeVoiceCommand = (transcript: string): string | null => {
  const commands: Record<string, string> = {
    'play': 'play',
    'pause': 'pause',
    'stop': 'stop',
    'next': 'next',
    'previous': 'previous',
    'like': 'like',
    'share': 'share',
    'genre': 'show_genres',
    'home': 'go_home',
    'search': 'open_search',
  };

  const lower = transcript.toLowerCase();
  for (const [key, action] of Object.entries(commands)) {
    if (lower.includes(key)) {
      return action;
    }
  }
  return null;
};