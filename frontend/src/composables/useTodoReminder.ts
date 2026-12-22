import { onIpc, sendIpc } from '../utils/electron'
import { useApi } from './useApi'
import type { AppConfig, Todo } from '../types/api'

export interface UseTodoReminderReturn {
  init: () => void
  cleanup: () => void
  scheduleNextReminder: () => void
}

export function useTodoReminder(): UseTodoReminderReturn {
  const api = useApi()
  let todos: Todo[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let notifications = false
  let revision = 0
  const unsubscribe: Array<() => void> = []

  const scheduleNextReminder = () => {
    clearTimeout(timer)
    const now = Date.now()
    let next = Infinity
    const due: Todo[] = []
    for (const todo of todos) {
      if (todo.isReminded) continue
      if (todo.endTime <= now) due.push(todo)
      else next = Math.min(next, todo.endTime)
    }

    for (const todo of due) {
      todo.isReminded = true
      void api.patch('/todo/' + todo.id, { isReminded: true }, {
        showLoading: false, showError: false,
      }).catch(error => console.warn('保存提醒状态失败', error))
      if (notifications) {
        sendIpc('show-notification', { title: '⏰ 待办提醒', content: todo.content })
      }
    }
    if (due.length) {
      sendIpc('todo-reminder')
      sendIpc('stats-updated')
    }

    // 长期任务分段等待，避免超过 setTimeout 上限；唤醒后重新核对当前时间。
    if (Number.isFinite(next)) {
      timer = setTimeout(scheduleNextReminder, Math.min(next - now, 60_000))
    }
  }

  const fetchTodos = async () => {
    const request = ++revision
    try {
      const pending = await api.getAll<Todo>('/todo?status=0', { showLoading: false, showError: false })
      if (request !== revision) return
      todos = pending
      scheduleNextReminder()
    } catch (error) {
      if (request !== revision) return
      console.error('获取待办提醒失败', error)
      clearTimeout(timer)
      timer = setTimeout(fetchTodos, 5000)
    }
  }

  const init = () => {
    try {
      notifications = !!JSON.parse(localStorage.getItem('hijot-config') || '{}').systemNotification
    } catch (error) {
      console.warn('读取提醒设置失败', error)
    }
    unsubscribe.push(
      onIpc('config-updated', (_, config) => {
        notifications = !!(config as AppConfig)?.systemNotification
      }),
      onIpc('todo-updated', fetchTodos),
    )
    void fetchTodos()
  }

  const cleanup = () => {
    revision++
    clearTimeout(timer)
    unsubscribe.forEach(remove => remove())
  }

  return { init, cleanup, scheduleNextReminder }
}
