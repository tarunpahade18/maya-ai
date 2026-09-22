import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Drama, VoiceSettings } from '@/constants/types';
import { MOCK_DRAMAS } from '@/constants/data';

interface AppContextType {
  dramas: Drama[];
  favorites: string[];
  watchHistory: string[];
  voiceSettings: VoiceSettings;
  isTTSEnabled: boolean;
  isSTTEnabled: boolean;
  addToFavorites: (dramaId: string) => void;
  removeFromFavorites: (dramaId: string) => void;
  addToWatchHistory: (dramaId: string) => void;
  setVoiceSettings: (settings: VoiceSettings) => void;
  toggleTTS: () => void;
  toggleSTT: () => void;
  getFavoriteDramas: () => Drama[];
  getWatchedDramas: () => Drama[];
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const inMemoryStorage: Record<string, string> = {};

const Storage = {
  getItem: (key: string): string | null => inMemoryStorage[key] || null,
  setItem: (key: string, value: string): void => {
    inMemoryStorage[key] = value;
  },
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [dramas] = useState<Drama[]>(MOCK_DRAMAS);
  const [favorites, setFavorites] = useState<string[]>(() => {
    const stored = Storage.getItem('favorites');
    return stored ? JSON.parse(stored) : [];
  });
  const [watchHistory, setWatchHistory] = useState<string[]>(() => {
    const stored = Storage.getItem('watchHistory');
    return stored ? JSON.parse(stored) : [];
  });
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    const stored = Storage.getItem('voiceSettings');
    return stored ? JSON.parse(stored) : { voiceId: 'emma', language: 'en-US', speed: 1.0, pitch: 1.0 };
  });
  const [isTTSEnabled, setIsTTSEnabled] = useState(() => {
    const stored = Storage.getItem('isTTSEnabled');
    return stored ? JSON.parse(stored) : true;
  });
  const [isSTTEnabled, setIsSTTEnabled] = useState(() => {
    const stored = Storage.getItem('isSTTEnabled');
    return stored ? JSON.parse(stored) : false;
  });

  const addToFavorites = (dramaId: string) => {
    const newFavorites = [...favorites, dramaId];
    setFavorites(newFavorites);
    Storage.setItem('favorites', JSON.stringify(newFavorites));
  };

  const removeFromFavorites = (dramaId: string) => {
    const newFavorites = favorites.filter(id => id !== dramaId);
    setFavorites(newFavorites);
    Storage.setItem('favorites', JSON.stringify(newFavorites));
  };

  const addToWatchHistory = (dramaId: string) => {
    const newHistory = [dramaId, ...watchHistory.filter(id => id !== dramaId)].slice(0, 20);
    setWatchHistory(newHistory);
    Storage.setItem('watchHistory', JSON.stringify(newHistory));
  };

  const setVoiceSettingsHandler = (settings: VoiceSettings) => {
    setVoiceSettings(settings);
    Storage.setItem('voiceSettings', JSON.stringify(settings));
  };

  const toggleTTS = () => {
    const newValue = !isTTSEnabled;
    setIsTTSEnabled(newValue);
    Storage.setItem('isTTSEnabled', JSON.stringify(newValue));
  };

  const toggleSTT = () => {
    const newValue = !isSTTEnabled;
    setIsSTTEnabled(newValue);
    Storage.setItem('isSTTEnabled', JSON.stringify(newValue));
  };

  const getFavoriteDramas = () => {
    return dramas.filter(d => favorites.includes(d.id));
  };

  const getWatchedDramas = () => {
    return dramas.filter(d => watchHistory.includes(d.id));
  };

  return (
    <AppContext.Provider
      value={{
        dramas,
        favorites,
        watchHistory,
        voiceSettings,
        isTTSEnabled,
        isSTTEnabled,
        addToFavorites,
        removeFromFavorites,
        addToWatchHistory,
        setVoiceSettings: setVoiceSettingsHandler,
        toggleTTS,
        toggleSTT,
        getFavoriteDramas,
        getWatchedDramas,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};