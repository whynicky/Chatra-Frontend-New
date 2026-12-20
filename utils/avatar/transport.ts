import { LogLevel, SimliClient } from "simli-client";
import { bytesToBase64, GeminiAudioToSimli, PCM_RATE_16K, startMicCapture, type MicCapture } from "./audio";
import { MIC_CHUNK_MS, microphoneConstraints, microphoneError } from "./microphone";
import type { LiveContent, LiveRealtimeInput, SessionTokens } from "./types";

const GEMINI_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";

export interface LessonConnection {
  open(): Promise<string>;
  sendText(text: string): void;
  startActivity(): void;
  sendMic(pcm: Int16Array): void;
  endActivity(): void;
  setMic(enabled: boolean): void;
  play(data: string, mimeType?: string): number;
  flushAudio(): number;
  clearAudio(): void;
  close(): Promise<void>;
}

export interface ConnectionEvents {
  content(content: LiveContent): void;
  mic(pcm: Int16Array): void;
  playback(speaking: boolean): void;
  failure(message: string): void;
}

interface GeminiUsage {
  promptTokenCount?: number;
  responseTokenCount?: number;
  totalTokenCount?: number;
}

export class ConnectionError extends Error {}

function geminiCloseMessage(code: number, reason: string) {
  if (/quota|resource.exhausted|rate limit|too many/i.test(reason)) {
    return "Квота Gemini исчерпана. Проверьте лимиты проекта и повторите позже.";
  }
  if (code === 1007 || code === 1008) {
    return "Gemini отклонил сеанс. Проверьте доступность выбранной Live-модели для вашего проекта.";
  }
  if (code === 1011) return "Gemini прервал сеанс. Проверьте квоту проекта и доступность сервиса.";
  if (code === 1006) return "Связь с Gemini потеряна. Проверьте сеть и начните занятие снова.";
  return "Gemini закрыл сеанс. Начните занятие снова.";
}

function simliErrorMessage(reason: unknown) {
  const text = reason instanceof Error ? reason.message : String(reason);
  if (/unauthorized|401|invalid api key/i.test(text)) return "Simli отклонил ключ. Проверьте настройки аккаунта.";
  if (/invalid.face|face.not.allowed/i.test(text)) return "Аватар недоступен. Проверьте настройки Simli.";
  if (/429|^rate|concurrent/i.test(text)) return "Достигнут лимит Simli. Закройте другие сеансы и повторите позже.";
  return "Соединение с аватаром прервалось. Проверьте сеть и попробуйте ещё раз.";
}

function withDeadline<T>(promise: Promise<T>, signal: AbortSignal, ms: number, message: string) {
  if (signal.aborted) return Promise.reject<T>(signal.reason);
  let timer: ReturnType<typeof setTimeout>;
  let abort: () => void;
  const deadline = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => reject(new ConnectionError(message)), ms);
  });
  return Promise.race([promise, deadline]).finally(() => {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  });
}

export class BrowserLessonConnection implements LessonConnection {
  private abort = new AbortController();
  private stream?: MediaStream;
  private capture?: MicCapture;
  private simli?: SimliClient;
  private ws?: WebSocket;
  private audioOut = new GeminiAudioToSimli();
  private micEnabled = false;
  private usage = { prompt: 0, total: 0 };

  constructor(
    private video: HTMLVideoElement,
    private audio: HTMLAudioElement,
    private events: ConnectionEvents,
    private deviceId: string,
    private tokens: SessionTokens,
    private captureMicrophone = true,
    private onMicrophoneTrack?: (track: MediaStreamTrack) => void,
  ) {}

  async open() {
    try {
      return await this.openProviders();
    } catch (error) {
      if (error instanceof ConnectionError) throw error;
      throw new ConnectionError("Не удалось подключить преподавателя. Проверьте сеть и попробуйте снова.");
    }
  }

  private async openProviders() {
    const signal = this.abort.signal;
    if (this.captureMicrophone && !navigator.mediaDevices?.getUserMedia) {
      throw new ConnectionError("Микрофон недоступен. Откройте сайт по защищённому адресу (HTTPS) и разрешите доступ.");
    }
    if (this.captureMicrophone) {
      try {
        const permission = navigator.mediaDevices.getUserMedia(microphoneConstraints(this.deviceId)).then((stream) => {
          if (signal.aborted) stream.getTracks().forEach((track) => track.stop());
          signal.throwIfAborted();
          this.stream = stream;
          this.setMic(false);
          stream.getAudioTracks().forEach((track) => {
            this.onMicrophoneTrack?.(track);
            track.addEventListener("ended", () => {
              if (!signal.aborted) this.events.failure("Микрофон отключился. Подключите его и начните занятие снова.");
            }, { once: true });
          });
          return stream;
        });
        await withDeadline(permission, signal, 25_000, "Браузер не получил разрешение на микрофон. Разрешите доступ и повторите.");
      } catch (error) {
        if (error instanceof ConnectionError) throw error;
        throw new ConnectionError(microphoneError(error));
      }
    }

    // Mint Gemini first: a rejected key should not start a Simli media session.
    const { token, model } = await this.token(() => this.tokens.gemini(signal), "Gemini");
    const { session_token } = await this.token(() => this.tokens.simli(signal), "Simli");
    signal.throwIfAborted();

    const simli = new SimliClient(session_token, this.video, this.audio, null, LogLevel.CRITICAL);
    this.simli = simli;
    simli.on("error", (detail) => {
      if (!signal.aborted) this.events.failure(simliErrorMessage(detail));
    });
    simli.on("stop", () => {
      if (!signal.aborted) this.events.failure("Simli завершил сеанс аватара. Начните занятие снова.");
    });
    simli.on("speaking", () => {
      if (!signal.aborted) this.events.playback(true);
    });
    simli.on("silent", () => {
      if (!signal.aborted) this.events.playback(false);
    });
    let avatarReady = false;
    simli.on("startup_error", () => {
      if (signal.aborted) return;
      if (import.meta.dev) console.info("[Chatra avatar] Simli transport error");
      if (avatarReady) this.events.failure("Связь с аватаром потеряна. Проверьте сеть и повторите.");
    });
    const starting = simli.start();
    // A stopped SDK retry can still create a transport while unwinding its backoff.
    void starting.catch(() => {}).then(() => {
      if (signal.aborted) return simli.stop().catch(() => {});
    });
    try {
      await withDeadline(starting, signal, 18_000, "Аватар не подключился вовремя. Проверьте сеть и повторите.");
    } catch (error) {
      if (error instanceof ConnectionError) throw error;
      throw new ConnectionError(simliErrorMessage(error));
    }

    signal.throwIfAborted();
    avatarReady = true;
    const playbackStream = this.video.srcObject;
    if (playbackStream instanceof MediaStream) {
      for (const track of playbackStream.getVideoTracks()) {
        track.addEventListener("ended", () => {
          if (!signal.aborted) this.events.failure("Видеопоток Simli закрыт. Начните занятие снова.");
        }, { once: true });
      }
    }
    await this.openGemini(token, model);
    this.audio.muted = true;

    if (this.captureMicrophone) {
      const captureReady = startMicCapture(this.stream!, PCM_RATE_16K, MIC_CHUNK_MS, (pcm) => {
        if (!signal.aborted && this.micEnabled) this.events.mic(pcm);
      }, signal).then((capture) => {
        if (signal.aborted) capture.stop();
        signal.throwIfAborted();
        return capture;
      });
      try {
        this.capture = await withDeadline(captureReady, signal, 5_000, "Микрофон не начал захват. Проверьте настройки браузера.");
      } catch {
        throw new ConnectionError("Не удалось подготовить захват микрофона. Проверьте настройки браузера.");
      }
    }
    return model;
  }

  /** Ошибки токенов приходят с понятным текстом от нашего сервера. */
  private async token<T>(request: () => Promise<T>, name: string): Promise<T> {
    try {
      return await withDeadline(request(), this.abort.signal, 13_000, `Не удалось получить токен ${name}. Проверьте подключение и повторите.`);
    } catch (error) {
      if (this.abort.signal.aborted || error instanceof ConnectionError) throw error;
      const message = error instanceof Error && error.message ? error.message : `Не удалось получить токен ${name}.`;
      throw new ConnectionError(message);
    }
  }

  private async openGemini(token: string, model: string) {
    const signal = this.abort.signal;
    const ws = new WebSocket(`${GEMINI_URL}?access_token=${encodeURIComponent(token)}`);
    this.ws = ws;
    ws.binaryType = "arraybuffer";
    let ready = false;
    const decoder = new TextDecoder();
    const setup = new Promise<void>((resolve, reject) => {
      ws.onopen = () => {
        if (!signal.aborted) ws.send(JSON.stringify({ setup: { model: `models/${model}` } }));
      };
      ws.onclose = (event) => {
        if (signal.aborted) return;
        const message = geminiCloseMessage(event.code, event.reason);
        if (import.meta.dev) console.info("[Chatra avatar] Gemini close", event.code);
        if (ready) this.events.failure(message);
        else reject(new ConnectionError(message));
      };
      ws.onmessage = (event) => {
        if (signal.aborted) return;
        let message: { setupComplete?: unknown; goAway?: unknown; serverContent?: LiveContent; usageMetadata?: GeminiUsage };
        try {
          message = JSON.parse(typeof event.data === "string" ? event.data : decoder.decode(event.data));
        } catch {
          this.events.failure("Получен некорректный ответ Gemini. Начните занятие снова.");
          return;
        }
        if (message.goAway) {
          this.events.failure("Gemini завершает соединение по лимиту сеанса. Начните занятие снова.");
          return;
        }
        if (message.usageMetadata) this.trackUsage(message.usageMetadata);
        if (message.setupComplete) {
          ready = true;
          resolve();
        }
        if (message.serverContent) this.events.content(message.serverContent);
      };
    });
    await withDeadline(setup, signal, 10_000, "Gemini не подключился вовремя. Проверьте сеть и повторите.");
  }

  // Gemini присылает usageMetadata после каждого хода нарастающим итогом.
  // Отправляем в статистику только прирост сразу, а не при закрытии: вкладку
  // могут закрыть посреди занятия, и тогда отчёт при выходе бы не дошёл.
  private trackUsage(meta: GeminiUsage) {
    const total = Number(meta.totalTokenCount) || 0;
    const prompt = Number(meta.promptTokenCount) || 0;
    const dTotal = total - this.usage.total;
    if (dTotal <= 0) return;
    const dPrompt = Math.min(Math.max(prompt - this.usage.prompt, 0), dTotal);
    this.usage = { total, prompt };
    try {
      this.tokens.report?.({ prompt_tokens: dPrompt, completion_tokens: dTotal - dPrompt });
    } catch {
      // статистика не должна ломать занятие
    }
  }

  private send(input: LiveRealtimeInput) {
    if (this.ws?.readyState !== WebSocket.OPEN) throw new ConnectionError("Связь с Gemini потеряна.");
    this.ws.send(JSON.stringify({ realtimeInput: input }));
  }

  sendText(text: string) {
    this.send({ text });
  }

  startActivity() {
    this.send({ activityStart: {} });
  }

  sendMic(pcm: Int16Array) {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    this.send({ audio: { data: bytesToBase64(bytes), mimeType: "audio/pcm;rate=16000" } });
  }

  endActivity() {
    this.send({ activityEnd: {} });
  }

  setMic(enabled: boolean) {
    this.micEnabled = enabled;
    this.stream?.getAudioTracks().forEach((track) => { track.enabled = enabled; });
  }

  private sendAudio(pcm: Uint8Array) {
    if (!pcm.length || !this.simli) return 0;
    this.simli.sendAudioData(pcm);
    this.audio.muted = false;
    return pcm.byteLength / (PCM_RATE_16K * 2) * 1000;
  }

  play(data: string, mimeType?: string) {
    return this.sendAudio(this.audioOut.push(data, mimeType));
  }

  flushAudio() {
    return this.sendAudio(this.audioOut.flush());
  }

  clearAudio() {
    this.audio.muted = true;
    this.audioOut.reset();
    this.simli?.ClearBuffer();
  }

  async close() {
    this.abort.abort();
    this.setMic(false);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.capture?.stop();
    this.audioOut.reset();
    this.audio.muted = true;
    this.video.srcObject = null;
    this.audio.srcObject = null;

    if (this.ws) {
      this.ws.onopen = this.ws.onmessage = this.ws.onclose = null;
      if (this.ws.readyState <= WebSocket.OPEN) this.ws.close(1000);
    }
    const simli = this.simli;
    if (simli) {
      // simli-client 3.2 allocates an input context even with sendAudioData.
      const { audioContext } = simli as unknown as { audioContext?: AudioContext };
      await Promise.allSettled([simli.stop(), audioContext?.close()]);
      this.video.srcObject = null;
      this.audio.srcObject = null;
    }
  }
}
