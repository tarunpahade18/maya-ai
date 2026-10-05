const WS_URL = process.env.EXPO_PUBLIC_WS_URL || 'wss://silent-dew-6a5c.tarunpahade55.workers.dev/ws';

type EmotionType = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'thinking' | 'excited' | 'flirty';
type AnimationType = 'idle' | 'wave' | 'nod' | 'shake_head' | 'laugh' | 'think' | 'dance' | 'blow_kiss';

interface WSMessage {
  type: string;
  [key: string]: any;
}

interface AvatarWSCallbacks {
  onConnected?: (sessionId: string) => void;
  onToken?: (text: string, conversationId: string) => void;
  onEmotion?: (emotion: EmotionType, intensity?: number) => void;
  onAnimation?: (animation: AnimationType) => void;
  onAudioChunk?: (base64Data: string, format: string) => void;
  onTranscript?: (text: string) => void;
  onListening?: (status: string) => void;
  onDone?: (conversationId: string) => void;
  onError?: (code: string, message: string) => void;
  onDisconnected?: () => void;
}

export class AvatarWebSocket {
  private ws: WebSocket | null = null;
  private token: string;
  private callbacks: AvatarWSCallbacks;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  constructor(token: string, callbacks: AvatarWSCallbacks = {}) {
    this.token = token;
    this.callbacks = callbacks;
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    const url = `${WS_URL}?token=${this.token}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.startHeartbeat();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        this.handleMessage(msg);
      } catch {}
    };

    this.ws.onclose = () => {
      this.stopHeartbeat();
      this.callbacks.onDisconnected?.();
      this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  disconnect() {
    this.reconnectAttempts = this.maxReconnectAttempts;
    this.stopHeartbeat();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  sendChat(text: string, conversationId?: string, model?: string, tts = true) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'chat',
      text,
      conversationId,
      tts,
      ...(model ? { model } : {}),
    }));
  }

  sendAudio(base64Data: string, conversationId?: string, model?: string, tts = true) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'audio',
      data: base64Data,
      format: 'm4a',
      conversationId,
      tts,
      ...(model ? { model } : {}),
    }));
  }

  private handleMessage(msg: WSMessage) {
    switch (msg.type) {
      case 'connected':
        this.callbacks.onConnected?.(msg.sessionId);
        break;
      case 'token':
        this.callbacks.onToken?.(msg.text, msg.conversationId);
        break;
      case 'emotion':
        this.callbacks.onEmotion?.(msg.value, msg.intensity);
        break;
      case 'animation':
        this.callbacks.onAnimation?.(msg.value);
        break;
      case 'tts_chunk':
        this.callbacks.onAudioChunk?.(msg.data, msg.format);
        break;
      case 'transcript':
        this.callbacks.onTranscript?.(msg.text);
        break;
      case 'listening':
        this.callbacks.onListening?.(msg.status);
        break;
      case 'done':
        this.callbacks.onDone?.(msg.conversationId);
        break;
      case 'error':
        this.callbacks.onError?.(msg.code, msg.message);
        break;
      case 'pong':
        break;
    }
  }

  private startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'heartbeat' }));
      }
    }, 30000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
