interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface VoiceRecognitionCallbacks {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

export function startVietnameseVoiceRecognition(
  callbacks: VoiceRecognitionCallbacks,
): { stop: () => void } {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    throw new Error('Trình duyệt không hỗ trợ nhận diện giọng nói (Web Speech API).');
  }

  const recognition = new Ctor();
  recognition.lang = 'vi-VN';
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let combined = '';
    let hasFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      const res = event.results[i];
      combined += res[0]?.transcript ?? '';
      if (res.isFinal) hasFinal = true;
    }
    const clean = combined.trim();
    if (clean) {
      callbacks.onTranscript(clean, hasFinal);
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error ?? '';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError?.('Vui lòng cấp quyền Micro cho trình duyệt để dùng giọng nói.');
    } else if (code !== 'aborted' && code !== 'no-speech') {
      callbacks.onError?.(`Lỗi nhận diện giọng nói (${code}).`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd?.();
  };

  recognition.start();
  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    },
  };
}
