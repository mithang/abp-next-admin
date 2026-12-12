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

export interface SpeakOptions {
  /** Tốc độ đọc, kẹp 0.5–1.5; mặc định 0.92 cho học viên nghe rõ. */
  rate?: number;
  /** Cao độ giọng theo vai nhân vật (truyện B12), kẹp 0.5–2; mặc định 1. */
  pitch?: number;
  lang?: string;
}

/**
 * Đọc to text (TTS): web dùng speechSynthesis; native chưa có expo-speech
 * trong bundle nên trả false để UI hiện thông báo thân thiện + transcript
 * thay thế, không crash. Tham số thứ hai giữ tương thích ngược: số = rate,
 * hoặc object { rate, pitch, lang } cho giọng theo vai.
 */
export function speakText(text: string, rateOrOptions: number | SpeakOptions = 0.92): boolean {
  if (!text.trim()) return false;
  const options: SpeakOptions =
    typeof rateOrOptions === 'number' ? { rate: rateOrOptions } : rateOrOptions;
  const clamp = (v: number | undefined, fallback: number, min: number, max: number) =>
    v === undefined || !Number.isFinite(v) || v <= 0
      ? fallback
      : Math.min(max, Math.max(min, v));
  try {
    const synth = (globalThis as { speechSynthesis?: {
      cancel: () => void;
      speak: (u: unknown) => void;
    } }).speechSynthesis;
    const Utterance = (globalThis as { SpeechSynthesisUtterance?: new (t: string) => {
      lang: string; rate: number; pitch: number;
    } }).SpeechSynthesisUtterance;
    if (Platform.OS === 'web' && synth && Utterance) {
      synth.cancel();
      const u = new Utterance(text);
      u.lang = options.lang ?? 'en-US';
      u.rate = clamp(options.rate, 0.92, 0.5, 1.5);
      u.pitch = clamp(options.pitch, 1, 0.5, 2);
      synth.speak(u);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
