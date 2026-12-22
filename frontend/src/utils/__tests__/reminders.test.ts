import axios from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { useTodoReminder } from '../../composables/useTodoReminder'
import { sendIpc } from '../electron'

vi.mock('../electron', () => ({ onIpc: () => () => {}, sendIpc: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  localStorage.clear()
})

describe('悬浮球提醒', () => {
  it('读取所有待办页，同一时间到期的每条任务只通知一次', async () => {
    vi.useFakeTimers()
    localStorage.setItem('hijot-config', JSON.stringify({ systemNotification: true }))
    const endTime = Date.now() + 1000
    const get = vi.fn()
    for (const id of [1, 2]) {
      get.mockResolvedValueOnce({
        data: { data: [{ id, endTime, content: String(id) }], attribute: { totalPages: 2 } }
      })
    }
    const patch = vi.fn().mockResolvedValue({ data: { data: {} } })
    let reminder!: ReturnType<typeof useTodoReminder>
    const wrapper = mount({
      setup() {
        reminder = useTodoReminder()
        reminder.init()
        return reminder
      },
      template: '<div />',
    }, { global: { config: { globalProperties: { $api: Object.assign(axios.create(), { get, patch }) } } } })
    await flushPromises()
    expect(get).toHaveBeenLastCalledWith('/todo?status=0&pageSize=100&page=2')
    await vi.advanceTimersByTimeAsync(2000)
    reminder.scheduleNextReminder()
    expect(patch).toHaveBeenCalledTimes(2)
    expect(vi.mocked(sendIpc).mock.calls.filter(([channel]) => channel === 'show-notification')).toHaveLength(2)
    reminder.cleanup()
    wrapper.unmount()
  })
})
