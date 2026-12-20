import { microphoneLevel, QUESTION_VOICE_RMS } from "./microphone";
import {
  SESSION_MAX_SECONDS, lessonMessage,
  type LessonScript, type LiveContent, type QuestionRecord, type TextMode,
} from "./types";
import type { ConnectionEvents, LessonConnection } from "./transport";

export type LessonStatus =
  | "idle" | "connecting" | "lecturing" | "listening" | "thinking"
  | "answering" | "paused" | "completed" | "error";

export interface LessonView {
  status: LessonStatus;
  slideIndex: number;
  mic: "off" | "ready" | "sending";
  caption: string;
  note: string;
  canContinue: boolean;
  canAskText: boolean;
}

export const INITIAL_VIEW: LessonView = {
  status: "idle", slideIndex: 0, mic: "off", caption: "", note: "", canContinue: false, canAskText: false,
};

type Mode = TextMode | "voiceQuestion";
type Turn = {
  id: number;
  mode: Mode;
  startedAt: number;
  discarded: boolean;
  complete: boolean;
  generationComplete: boolean;
  audioUntil: number;
  sentAudio: boolean;
  speaking: boolean;
  silenceAt: number;
};
type Question = {
  preRoll: Int16Array[];
  voicedFrames: number;
  lastVoiceAt: number;
  started: boolean;
};

type Timer = ReturnType<typeof setTimeout>;
interface LessonClock {
  now(): number;
  set(handler: () => void, delay: number): Timer;
  clear(timer: Timer | undefined): void;
}

const browserClock: LessonClock = {
  now: () => performance.now(),
  set: (handler, delay) => setTimeout(handler, delay),
  clear: (timer) => clearTimeout(timer),
};

const PLAYBACK_MARGIN_MS = 1200;
const REPLY_TIMEOUT_MS = 32_000;
const QUESTION_SILENCE_MS = 1100;

export class LessonController {
  private view = INITIAL_VIEW;
  private sessionId = 0;
  private sessionDeadline = 0;
  private turnId = 0;
  private connection?: LessonConnection;
  private closing = Promise.resolve();
  private turn?: Turn;
  private question?: Question;
  private voiceRecord?: { record: QuestionRecord; ended: boolean; finished: boolean };
  private queuedText?: string;
  private continueRequested = false;
  private recoveryNeeded = false;
  private questionEndedAt?: number;
  private questionTimer?: Timer;
  private voiceFallbackTimer?: Timer;
  private voiceTranscript = '';
  private sessionTimer?: Timer;
  private turnTimer?: Timer;
  private drainTimer?: Timer;

  constructor(
    private connect: (events: ConnectionEvents) => LessonConnection,
    private publish: (view: LessonView) => void,
    private script: LessonScript,
    private clock: LessonClock = browserClock,
    private saveQuestion?: (record: QuestionRecord) => void,
    private pauseAfterTextQuestion = false,
  ) {}

  private update(patch: Partial<LessonView>) {
    const view = { ...this.view, ...patch };
    view.canAskText = !this.recoveryNeeded && !this.continueRequested &&
      (view.status === "lecturing" || (view.status === "paused" && view.canContinue));
    this.view = view;
    this.publish(this.view);
  }

  private log(event: string, detail: object = {}) {
    if (import.meta.dev) {
      console.info("[Chatra avatar]", event, { sessionId: this.sessionId, slide: this.view.slideIndex + 1, ...detail });
    }
  }

  private guard(action: () => void) {
    try {
      action();
    } catch {
      this.fail("Связь с сервисом прервалась. Проверьте сеть и начните занятие снова.");
    }
  }

  start() {
    if (!["idle", "error", "completed"].includes(this.view.status)) return;
    this.sessionDeadline = this.clock.now() + SESSION_MAX_SECONDS * 1000;
    void this.open(0, "lecture");
  }

  startQuestion(slideIndex: number, value: string) {
    const question = value.trim().slice(0, 500);
    if (!question || !["idle", "error", "completed"].includes(this.view.status)) return false;
    this.sessionDeadline = this.clock.now() + SESSION_MAX_SECONDS * 1000;
    void this.open(Math.max(0, Math.min(slideIndex, this.script.slides.length - 1)), "question", question);
    return true;
  }

  startQuestionSession(slideIndex: number) {
    if (!['idle', 'error', 'completed'].includes(this.view.status)) return false;
    this.voiceTranscript = '';
    this.clock.clear(this.voiceFallbackTimer);
    this.sessionDeadline = this.clock.now() + SESSION_MAX_SECONDS * 1000;
    void this.open(Math.max(0, Math.min(slideIndex, this.script.slides.length - 1)), 'questionSession');
    return true;
  }

  private async open(slideIndex: number, mode: "lecture" | "resume" | "question" | "questionSession", question?: string) {
    const sessionId = ++this.sessionId;
    const current = () => this.sessionId === sessionId;
    this.update({ ...INITIAL_VIEW, status: "connecting", slideIndex });
    this.sessionTimer = this.clock.set(
      () => this.fail("Достигнут лимит времени занятия. Начните новый сеанс."),
      Math.max(0, this.sessionDeadline - this.clock.now()),
    );
    try {
      await this.closing;
      if (!current()) return;
      const connection = this.connect({
        content: (content) => { if (current()) this.guard(() => this.receive(content)); },
        mic: (pcm) => { if (current()) this.guard(() => this.mic(pcm)); },
        playback: (speaking) => { if (current()) this.playback(speaking); },
        failure: (message) => { if (current()) this.fail(message); },
      });
      this.connection = connection;
      const model = await connection.open();
      if (!current()) return;
      this.log("connected", { model });
      if (mode === "questionSession") {
        this.connection.sendText(lessonMessage(this.script, this.view.slideIndex, 'questionReady'));
        this.update({ status: 'lecturing', note: '', caption: '', canContinue: false });
        this.askVoice();
      }
      else if (mode === "question") this.sendText("textQuestion", question);
      else this.sendText(mode);
    } catch (error) {
      if (current()) this.fail(error instanceof Error ? error.message : "Не удалось подключить преподавателя.");
    }
  }

  stop() {
    this.cleanup();
    this.update(INITIAL_VIEW);
  }

  private fail(note: string) {
    this.log("connection error");
    this.cleanup();
    this.update({ status: "error", mic: "off", caption: "", note, canContinue: false });
  }

  private cleanup() {
    this.sessionId++;
    this.clock.clear(this.sessionTimer);
    this.clock.clear(this.turnTimer);
    this.clock.clear(this.drainTimer);
    this.clock.clear(this.questionTimer);
    this.clock.clear(this.voiceFallbackTimer);
    this.turn = this.question = undefined;
    this.voiceRecord = undefined;
    this.queuedText = undefined;
    this.continueRequested = this.recoveryNeeded = false;
    this.questionEndedAt = undefined;
    const connection = this.connection;
    this.connection = undefined;
    if (connection) this.closing = connection.close().catch(() => {});
  }

  private beginTurn(mode: Mode) {
    const turn: Turn = {
      id: ++this.turnId, mode, startedAt: this.clock.now(), discarded: false,
      complete: false, generationComplete: false, audioUntil: 0, sentAudio: false,
      speaking: false, silenceAt: 0,
    };
    this.turn = turn;
    this.log("turn started", { mode, turnId: turn.id });
    return turn;
  }

  private sendText(mode: TextMode, question?: string) {
    const turn = this.beginTurn(mode);
    this.update({
      status: mode === "textQuestion" ? "thinking" : "lecturing",
      caption: "", note: "", canContinue: false,
    });
    this.armTurnTimeout(turn);
    this.connection!.sendText(lessonMessage(this.script, this.view.slideIndex, mode, question));
    if (mode === "textQuestion" && question) {
      this.saveQuestion?.({ slideIndex: this.view.slideIndex, source: "text", text: question });
    }
  }

  private armTurnTimeout(turn: Turn, delay = REPLY_TIMEOUT_MS) {
    this.clock.clear(this.turnTimer);
    this.turnTimer = this.clock.set(() => {
      if (this.turn === turn) this.guard(() => this.stall());
    }, delay);
  }

  private stall() {
    this.log("turn timeout", { turnId: this.turn?.id });
    this.stopMic();
    this.question = this.turn = undefined;
    this.queuedText = undefined;
    this.continueRequested = false;
    this.connection!.clearAudio();
    this.recoveryNeeded = true;
    this.update({
      status: "paused", canContinue: true, caption: "",
      note: "Gemini не завершил реплику. «Продолжить» переподключит преподавателя на этом слайде.",
    });
  }

  private discardTurn() {
    this.clock.clear(this.drainTimer);
    this.connection!.clearAudio();
    if (this.turn?.complete) this.turn = undefined;
    if (this.turn) this.turn.discarded = true;
  }

  askVoice() {
    if (!['lecturing', 'paused'].includes(this.view.status)) return;
    this.guard(() => {
      this.discardTurn();
      this.question = { preRoll: [], voicedFrames: 0, lastVoiceAt: 0, started: false };
      this.connection!.setMic(true);
      this.update({ status: "listening", mic: "ready", caption: "", note: "", canContinue: false });
      this.questionTimer = this.clock.set(() => this.guard(() => this.finishVoice()), 15_000);
    });
  }

  finishVoice() {
    if (!this.question) return;
    this.guard(() => {
      const question = this.question!;
      this.question = undefined;
      this.stopMic();
      if (!question.started) {
        this.update({ status: "paused", canContinue: true, note: "Не удалось уловить речь. Проверьте выбранный микрофон и уровень входа или отправьте вопрос текстом." });
        return;
      }
      this.questionEndedAt = question.lastVoiceAt;
      this.update({ status: "thinking" });
      const turn = this.turn ?? this.beginTurn("voiceQuestion");
      this.armTurnTimeout(turn);
      this.connection!.endActivity();
      if (this.voiceRecord) {
        this.voiceRecord.ended = true;
        this.saveVoiceRecord();
      }
      this.armVoiceFallback();
    });
  }

  private stopMic() {
    this.clock.clear(this.questionTimer);
    this.connection?.setMic(false);
    this.update({ mic: "off" });
  }

  private mic(pcm: Int16Array) {
    const q = this.question;
    if (!q) return;
    const voiced = microphoneLevel(pcm) >= QUESTION_VOICE_RMS;
    if (voiced) q.lastVoiceAt = this.clock.now();

    if (!q.started) {
      q.preRoll.push(pcm);
      if (q.preRoll.length > 6) q.preRoll.shift();
      q.voicedFrames = voiced ? q.voicedFrames + 1 : 0;
      if (q.voicedFrames < 2) return;
      this.connection!.startActivity();
      if (this.saveQuestion) {
        this.voiceRecord = {
          record: { slideIndex: this.view.slideIndex, source: "voice", text: "" },
          ended: false,
          finished: false,
        };
      }
      q.started = true;
      this.update({ mic: "sending" });
      for (const chunk of q.preRoll) this.connection!.sendMic(chunk);
      q.preRoll = [];
    } else {
      this.connection!.sendMic(pcm);
      if (this.clock.now() - q.lastVoiceAt >= QUESTION_SILENCE_MS) this.finishVoice();
    }
  }

  askText(value: string) {
    const text = value.trim().slice(0, 500);
    if (!text || !this.view.canAskText) return false;
    this.guard(() => {
      this.discardTurn();
      if (!this.turn) this.sendText("textQuestion", text);
      else {
        this.queuedText = text;
        this.update({ status: "thinking", caption: "", note: "", canContinue: false });
      }
    });
    return true;
  }

  pause() {
    if (!["lecturing", "answering", "thinking"].includes(this.view.status)) return;
    this.guard(() => {
      this.queuedText = undefined;
      this.discardTurn();
      this.update({ status: "paused", caption: "", note: "", canContinue: true });
    });
  }

  continue() {
    if (!this.view.canContinue) return;
    this.guard(() => {
      if (this.recoveryNeeded) {
        this.cleanup();
        void this.open(this.view.slideIndex, "resume");
      } else if (this.view.status === "paused") {
        if (this.turn) {
          this.continueRequested = true;
          this.update({ canContinue: false, note: "Ожидаем завершения текущей реплики." });
        } else this.sendText("resume");
      } else if (this.turn?.complete) {
        this.checkDrain(this.turn);
      }
    });
  }

  private receive(content: LiveContent) {
    // Gemini sends input transcription independently of answer audio and turn boundaries.
    const input = content.inputTranscription;
    const voice = this.voiceRecord;
    if (input && voice && !voice.finished) {
      voice.record.text = (voice.record.text + (input.text ?? "")).slice(0, 4000);
      voice.finished = input.finished === true;
      this.voiceTranscript = voice.record.text.trim();
      this.saveVoiceRecord();
      if (voice.ended && voice.finished) this.armVoiceFallback();
    }
    const turn = this.turn;
    if (!turn || turn.complete) return;
    const boundary = content.turnComplete && content.interactionStatus !== "IN_PROGRESS";
    if (content.interrupted) {
      this.log("interrupted", { turnId: turn.id, mode: turn.mode });
      if (!turn.discarded) {
        turn.discarded = true;
        this.update({ status: "paused", caption: "", canContinue: true });
      }
      this.connection!.clearAudio();
    }
    if (turn.discarded) {
      if (boundary) this.afterDiscard(turn);
      return;
    }

    if (content.outputTranscription?.text) {
      this.update({ caption: (this.view.caption + content.outputTranscription.text).slice(-360) });
    }
    for (const part of content.modelTurn?.parts ?? []) {
      const audio = part.inlineData;
      if (audio?.data && (!audio.mimeType || audio.mimeType.startsWith("audio/pcm"))) {
        this.recordAudio(turn, this.connection!.play(audio.data, audio.mimeType));
      }
    }
    if (content.generationComplete) {
      turn.generationComplete = true;
      const playbackRemaining = Math.max(0, turn.audioUntil - this.clock.now());
      this.armTurnTimeout(turn, playbackRemaining + REPLY_TIMEOUT_MS);
      this.log("generationComplete", { turnId: turn.id, mode: turn.mode });
    }
    // An isolated duplicate boundary must not consume the newly opened turn.
    if (!boundary || (!turn.sentAudio && !turn.generationComplete)) return;
    this.recordAudio(turn, this.connection!.flushAudio());
    turn.complete = true;
    this.clock.clear(this.turnTimer);
    this.logBoundary(turn);
    if (!turn.sentAudio) {
      this.turn = undefined;
      this.update({ status: "paused", canContinue: true, note: "Gemini не прислал звук. Продолжите на этом слайде." });
      return;
    }
    this.update({ canContinue: true });
    this.checkDrain(turn);
  }

  private saveVoiceRecord() {
    const voice = this.voiceRecord;
    if (!voice?.ended) return;
    const text = voice.record.text.trim();
    if (text) this.saveQuestion?.({ ...voice.record, text });
    if (voice.finished) this.voiceRecord = undefined;
  }

  private logBoundary(turn: Turn) {
    this.log("turnComplete", {
      turnId: turn.id, mode: turn.mode, discarded: turn.discarded,
      durationMs: Math.round(this.clock.now() - turn.startedAt),
    });
  }

  private afterDiscard(turn: Turn) {
    this.logBoundary(turn);
    this.clock.clear(this.turnTimer);
    this.turn = undefined;
    if (this.queuedText) {
      const text = this.queuedText;
      this.queuedText = undefined;
      this.sendText("textQuestion", text);
    } else if (this.continueRequested) {
      this.continueRequested = false;
      this.sendText("resume");
    } else if (this.view.status === "thinking") {
      const answer = this.beginTurn("voiceQuestion");
      this.armTurnTimeout(answer);
    }
  }

  private recordAudio(turn: Turn, duration: number) {
    if (!duration) return;
    if (turn.mode === "voiceQuestion") this.clock.clear(this.voiceFallbackTimer);
    turn.audioUntil = Math.max(this.clock.now(), turn.audioUntil) + duration;
    if (turn.sentAudio) return;
    turn.sentAudio = true;
    if (turn.mode === "voiceQuestion" || turn.mode === "textQuestion") {
      this.update({ status: "answering" });
      if (turn.mode === "voiceQuestion" && this.questionEndedAt !== undefined) {
        this.log("voice answer first PCM", { latencyMs: Math.round(this.clock.now() - this.questionEndedAt) });
      }
    }
  }

  private armVoiceFallback() {
    this.clock.clear(this.voiceFallbackTimer);
    if (!this.voiceTranscript) return;
    this.voiceFallbackTimer = this.clock.set(() => {
      const text = this.voiceTranscript.trim();
      const unansweredVoiceTurn = this.turn?.mode === "voiceQuestion" && !this.turn.sentAudio;
      const endedWithoutAnswer = !this.turn && this.view.status === "paused";
      if (!text || (!unansweredVoiceTurn && !endedWithoutAnswer)) return;
      const slideIndex = this.view.slideIndex;
      this.log("voice answer fallback to recognized question text");
      this.voiceTranscript = "";
      this.cleanup();
      void this.open(slideIndex, "question", text);
    }, 6_000);
  }

  private playback(speaking: boolean) {
    const turn = this.turn;
    if (!turn?.sentAudio || turn.discarded) return;
    turn.speaking = speaking;
    if (!speaking) turn.silenceAt = this.clock.now();
    if (speaking && turn.mode === "voiceQuestion" && this.questionEndedAt !== undefined) {
      this.log("Simli speaking", { latencyMs: Math.round(this.clock.now() - this.questionEndedAt) });
      this.questionEndedAt = undefined;
    }
    if (turn.complete) this.guard(() => this.checkDrain(turn));
  }

  private checkDrain(turn: Turn) {
    if (this.turn !== turn || !turn.complete || turn.discarded) return;
    this.clock.clear(this.drainTimer);
    const estimate = turn.audioUntil + PLAYBACK_MARGIN_MS;
    const remaining = Math.max(estimate, turn.silenceAt + 250) - this.clock.now();
    if (remaining > 0 || (turn.speaking && remaining > -4000)) {
      this.drainTimer = this.clock.set(() => this.guard(() => this.checkDrain(turn)), Math.max(150, remaining));
      return;
    }
    this.turn = undefined;
    if (turn.mode === "voiceQuestion" || turn.mode === "textQuestion") {
      if (this.pauseAfterTextQuestion) {
        this.update({ status: "paused", canContinue: true, note: "Ответ готов. Можно задать ещё вопрос или вернуться к записи." });
      } else this.sendText("resume");
    } else if (this.view.slideIndex < this.script.slides.length - 1) {
      this.update({ slideIndex: this.view.slideIndex + 1 });
      this.sendText("lecture");
    } else {
      this.cleanup();
      this.update({ status: "completed", mic: "off", note: "", canContinue: false });
    }
  }
}
