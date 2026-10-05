const API_BASE = 'https://animeverse-backend-six.vercel.app';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `API Error: ${response.status}`);
  }

  return data as T;
}

export interface User {
  id: string;
  email: string;
  username: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Avatar {
  id: string;
  user_id: string;
  name: string;
  r2_key: string;
  file_url: string;
  file_type: 'vrm' | 'vroid';
  file_size: number;
  expression_presets: string[];
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  character_id: string;
  character_name: string;
  message_count: number;
  last_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  expression: string | null;
  created_at: string;
}

export const api = {
  auth: {
    register: (email: string, username: string, password: string) =>
      apiRequest<{ user: User; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, username, password }),
      }),

    login: (email: string, password: string) =>
      apiRequest<{ user: User; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),

    apple: (identityToken: string, fullName?: { givenName?: string; familyName?: string }) =>
      apiRequest<{ user: User; token: string }>('/api/auth/apple', {
        method: 'POST',
        body: JSON.stringify({ identityToken, fullName }),
      }),

    me: () => apiRequest<{ user: User }>('/api/auth/me'),

    deleteAccount: () =>
      apiRequest<{ deleted: boolean; id: string }>('/api/auth/me', {
        method: 'DELETE',
      }),
  },

  avatars: {
    list: () => apiRequest<{ avatars: Avatar[] }>('/api/avatars'),
    get: (id: string) => apiRequest<{ avatar: Avatar }>(`/api/avatars/${id}`),
    create: (data: { name: string; r2Key: string; fileType: string; fileSize?: number }) =>
      apiRequest<{ avatar: Avatar }>('/api/avatars', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { name?: string }) =>
      apiRequest<{ avatar: Avatar }>(`/api/avatars/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      apiRequest<{ deleted: boolean; id: string }>(`/api/avatars/${id}`, {
        method: 'DELETE',
      }),
  },

  chat: {
    conversations: () =>
      apiRequest<{ conversations: Conversation[] }>('/api/chat/conversations'),
    createConversation: (characterId: string, characterName: string) =>
      apiRequest<{ conversation: Conversation }>('/api/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ characterId, characterName }),
      }),
    getConversation: (id: string) =>
      apiRequest<{ conversation: Conversation; messages: Message[] }>(`/api/chat/conversations/${id}`),
    sendMessage: (conversationId: string, content: string, role: string = 'user') =>
      apiRequest<{ message: Message }>(`/api/chat/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content, role }),
      }),
    deleteConversation: (id: string) =>
      apiRequest<{ deleted: boolean; id: string }>(`/api/chat/conversations/${id}`, {
        method: 'DELETE',
      }),
  },
};
