import { Platform } from 'react-native';
import { config } from './config';

/**
 * Interface push + audio cơ bản: chưa cấu hình EAS project / chưa cài
 * expo-notifications & expo-audio thì trả trạng thái "not-configured",
 * KHÔNG crash. Khi cấp EAS project id + cài module native, chỉ thay thân
 * hàm ở đây (đăng ký token gửi backend / ghi-phát audio thật).
 */
export type PushStatus = 'not-configured' | 'unsupported-web' | 'ready';

export function pushStatus(): PushStatus {
  if (Platform.OS === 'web') return 'unsupported-web';
  if (!config.easProjectId) return 'not-configured';
  return 'ready';
}

export async function registerForPushNotifications(): Promise<{
  status: PushStatus;
  token: string | null;
}> {
  const status = pushStatus();
  // Chưa có expo-notifications trong bundle: không xin quyền, không crash.
  return { status, token: null };
}

export interface AudioRecorder {
  start: () => Promise<void>;
  stop: () => Promise<{ uri: string | null; durationMs: number }>;
  isRecording: () => boolean;
}

/** Recorder an toàn: web dùng MediaRecorder nếu có; native chưa cấu hình thì no-op có trạng thái. */
export function createAudioRecorder(): AudioRecorder {
  let startedAt = 0;
  let recording = false;
  let mediaRecorder: { stop: () => void } | null = null;
  let chunks: Blob[] = [];
  return {
    async start() {
      startedAt = Date.now();
      recording = true;
      const nav = globalThis.navigator as
        | { mediaDevices?: { getUserMedia: (c: unknown) => Promise<unknown> } }
        | undefined;
      const MR = (globalThis as { MediaRecorder?: new (s: unknown) => {
        ondataavailable: ((e: { data: Blob }) => void) | null;
        start: () => void;
        stop: () => void;
      } }).MediaRecorder;
      if (Platform.OS === 'web' && nav?.mediaDevices && MR) {
        const stream = await nav.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        const rec = new MR(stream);
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.start();
        mediaRecorder = rec;
      }
    },
    async stop() {
      recording = false;
      mediaRecorder?.stop();
      mediaRecorder = null;
      const uri =
        chunks.length && typeof URL !== 'undefined'
          ? URL.createObjectURL(new Blob(chunks))
          : null;
      chunks = [];
      return { uri, durationMs: startedAt ? Date.now() - startedAt : 0 };
    },
    isRecording: () => recording,
  };
}

export async function playAudioUri(uri: string | null): Promise<boolean> {
  if (!uri) return false;
  try {
    const AudioCtor = (globalThis as { Audio?: new (src: string) => { play: () => Promise<void> } }).Audio;
    if (Platform.OS === 'web' && AudioCtor) {
      await new AudioCtor(uri).play();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Đọc to text (TTS): web dùng speechSynthesis; native chưa có expo-speech
 * trong bundle nên trả false để UI hiện transcript thay thế, không crash.
 */
export function speakText(text: string, rate = 0.92): boolean {
  if (!text.trim()) return false;
  try {
    const synth = (globalThis as { speechSynthesis?: {
      cancel: () => void;
      speak: (u: unknown) => void;
    } }).speechSynthesis;
    const Utterance = (globalThis as { SpeechSynthesisUtterance?: new (t: string) => {
      lang: string; rate: number;
    } }).SpeechSynthesisUtterance;
    if (Platform.OS === 'web' && synth && Utterance) {
      synth.cancel();
      const u = new Utterance(text);
      u.lang = 'en-US';
      u.rate = rate;
      synth.speak(u);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
