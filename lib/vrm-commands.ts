export type VRMCommand =
  | { type: 'loadModel'; url: string }
  | { type: 'setExpression'; name: string; value?: number }
  | { type: 'setEmotion'; name: string; value?: number }
  | { type: 'clearExpressions' }
  | { type: 'speak'; text: string; rate?: number; pitch?: number }
  | { type: 'stopSpeaking' }
  | { type: 'playAnimation'; name: string }
  | { type: 'setPosition'; x?: number; y?: number; z?: number }
  | { type: 'setRotation'; y?: number }
  | { type: 'setCamera'; x?: number; y?: number; z?: number }
  | { type: 'blink' };

export type VRMEvent =
  | { type: 'viewerReady' }
  | { type: 'modelLoaded'; vrmVersion: string }
  | { type: 'animationStarted'; name: string }
  | { type: 'ttsStart' }
  | { type: 'ttsDone' }
  | { type: 'error'; message: string };

export const VRMExpressions = {
  face: {
    happy: 'happy',
    angry: 'angry',
    sad: 'sad',
    relaxed: 'relaxed',
    surprised: 'surprised',
  },
  viseme: {
    aa: 'aa',
    ih: 'ih',
    ou: 'ou',
    ee: 'ee',
    oh: 'oh',
  },
  eye: {
    blink: 'blink',
    blinkLeft: 'blinkLeft',
    blinkRight: 'blinkRight',
  },
  lookAt: {
    lookUp: 'lookUp',
    lookDown: 'lookDown',
    lookLeft: 'lookLeft',
    lookRight: 'lookRight',
  },
} as const;

export const EMOTION_MAP: Record<string, string> = {
  happy: 'happy',
  excited: 'happy',
  joy: 'happy',
  love: 'happy',
  angry: 'angry',
  mad: 'angry',
  furious: 'angry',
  sad: 'sad',
  depressed: 'sad',
  crying: 'sad',
  relaxed: 'relaxed',
  calm: 'relaxed',
  peaceful: 'relaxed',
  surprised: 'surprised',
  shocked: 'surprised',
  amazed: 'surprised',
  embarrassed: 'happy',
  shy: 'relaxed',
  blush: 'happy',
  neutral: 'neutral',
};

export function parseExpressionFromMessage(content: string): { text: string; expression: string | null } {
  const expressionMatch = content.match(/^\[(\w+)\]\s*/);
  if (expressionMatch) {
    const expr = expressionMatch[1].toLowerCase();
    const text = content.slice(expressionMatch[0].length);
    return { text, expression: EMOTION_MAP[expr] || expr };
  }
  return { text: content, expression: null };
}

export function parseActionsFromMessage(content: string): string[] {
  const actions: string[] = [];
  const actionRegex = /\*([^*]+)\*/g;
  let match;
  while ((match = actionRegex.exec(content)) !== null) {
    actions.push(match[1].toLowerCase());
  }
  return actions;
}

export function actionToExpression(action: string): { type: 'emotion' | 'viseme' | 'blink'; name: string; value: number } | null {
  if (action.includes('blush') || action.includes('smile') || action.includes('giggle') || action.includes('laugh')) {
    return { type: 'emotion', name: 'happy', value: 0.7 };
  }
  if (action.includes('wink')) {
    return { type: 'blink', name: 'blink', value: 1 };
  }
  if (action.includes('frown') || action.includes('pout') || action.includes('glare')) {
    return { type: 'emotion', name: 'angry', value: 0.5 };
  }
  if (action.includes('tear') || action.includes('cry') || action.includes('sob')) {
    return { type: 'emotion', name: 'sad', value: 0.8 };
  }
  if (action.includes('gasp') || action.includes('eyes widen') || action.includes('shock')) {
    return { type: 'emotion', name: 'surprised', value: 0.8 };
  }
  if (action.includes('sigh') || action.includes('relax') || action.includes('yawn')) {
    return { type: 'emotion', name: 'relaxed', value: 0.6 };
  }
  if (action.includes('look away') || action.includes('shy')) {
    return { type: 'emotion', name: 'relaxed', value: 0.4 };
  }
  if (action.includes('dance') || action.includes('spin') || action.includes('jump')) {
    return { type: 'emotion', name: 'happy', value: 0.9 };
  }
  return null;
}
