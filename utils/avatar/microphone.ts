export const MIC_CHUNK_MS = 40;
export const QUESTION_VOICE_RMS = 96;

export function microphoneConstraints(deviceId: string): MediaStreamConstraints {
  return {
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  };
}

export function microphoneError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return "Доступ к микрофону запрещён. Разрешите его в браузере и повторите.";
    if (["NotFoundError", "OverconstrainedError"].includes(error.name)) {
      return "Микрофон недоступен. Подключите устройство или выберите другой микрофон.";
    }
    if (error.name === "NotReadableError") return "Не удалось открыть микрофон. Проверьте, не занят ли он другим приложением.";
  }
  return "Не удалось получить звук. Проверьте устройство и настройки браузера.";
}

export function microphoneLevel(pcm: Int16Array) {
  let power = 0;
  for (const sample of pcm) power += sample * sample;
  return Math.sqrt(power / Math.max(pcm.length, 1));
}
