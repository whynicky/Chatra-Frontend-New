import { describe, expect, it, vi } from 'vitest'
import { LessonController } from '~/utils/avatar/controller'
import type { ConnectionEvents, LessonConnection } from '~/utils/avatar/transport'

describe('LessonController conference voice questions', () => {
  it('opens with the selected slide context and starts microphone capture without reading the lecture first', async () => {
    const connection: LessonConnection = {
      open: vi.fn().mockResolvedValue('test-model'),
      sendText: vi.fn(),
      startActivity: vi.fn(),
      sendMic: vi.fn(),
      endActivity: vi.fn(),
      setMic: vi.fn(),
      play: vi.fn().mockReturnValue(0),
      flushAudio: vi.fn().mockReturnValue(0),
      clearAudio: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    }
    const publish = vi.fn()
    const controller = new LessonController(
      () => connection,
      publish,
      { title: 'Physics', slides: [{ title: 'Light', points: ['Refraction'], notes: 'Light changes direction in a medium.' }] },
    )

    expect(controller.startQuestionSession(0)).toBe(true)
    await vi.waitFor(() => expect(connection.setMic).toHaveBeenCalledWith(true))

    const prompt = JSON.parse(vi.mocked(connection.sendText).mock.calls[0][0])
    expect(prompt).toMatchObject({ mode: 'questionReady', slide: { title: 'Light', facts: ['Light changes direction in a medium.'] } })
    expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'listening', mic: 'ready' }))
    controller.stop()
  })

  it('streams a spoken question to Gemini and closes the manual speech turn when the student finishes', async () => {
    const connection: LessonConnection = {
      open: vi.fn().mockResolvedValue('test-model'),
      sendText: vi.fn(),
      startActivity: vi.fn(),
      sendMic: vi.fn(),
      endActivity: vi.fn(),
      setMic: vi.fn(),
      play: vi.fn().mockReturnValue(100),
      flushAudio: vi.fn().mockReturnValue(0),
      clearAudio: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    }
    let events: ConnectionEvents | undefined
    const saved = vi.fn()
    const controller = new LessonController(
      eventHandlers => { events = eventHandlers; return connection },
      vi.fn(),
      { title: 'Physics', slides: [{ title: 'Light', points: ['Refraction'], notes: '' }] },
      undefined,
      saved,
      true,
    )

    controller.startQuestionSession(0)
    await vi.waitFor(() => expect(connection.setMic).toHaveBeenCalledWith(true))
    const speech = new Int16Array(640).fill(1200)
    events!.mic(speech)
    events!.mic(speech)
    expect(connection.startActivity).toHaveBeenCalledOnce()
    expect(connection.sendMic).toHaveBeenCalledTimes(2)

    controller.finishVoice()
    expect(connection.setMic).toHaveBeenLastCalledWith(false)
    expect(connection.endActivity).toHaveBeenCalledOnce()
    events!.content({ inputTranscription: { text: 'Why does light refract?', finished: true } })
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ source: 'voice', text: 'Why does light refract?' }))
    events!.content({ modelTurn: { parts: [{ inlineData: { data: 'AAAA', mimeType: 'audio/pcm;rate=24000' } }] } })
    expect(connection.play).toHaveBeenCalledOnce()
    controller.stop()
  })
})
