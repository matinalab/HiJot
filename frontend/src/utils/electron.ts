/**
 * Electron 环境工具
 */

/** IPC 发送通道 */
export type IpcSendChannel =
  | 'showTodo'
  | 'showEssay'
  | 'showConfig'
  | 'openMenu'
  | 'ballWindowMove'
  | 'updateConfig'
  | 'closeConfig'
  | 'stats-updated'
  | 'todo-reminder'
  | 'show-notification'
  | 'todo-updated'

/** IPC 监听通道 */
export type IpcListenChannel =
  | 'config-updated'
  | 'stats-updated'
  | 'todo-reminder'
  | 'show-notification'
  | 'todo-updated'

export const isElectron = () => !!window.electronAPI

export function sendIpc(channel: IpcSendChannel, data?: unknown) {
  window.electronAPI?.send(channel, data)
}

// 保留原回调参数位置，不向页面传递 Electron 事件对象。
type Listener = (event: unknown, ...args: unknown[]) => void

export function onIpc(channel: IpcListenChannel, callback: Listener) {
  return window.electronAPI?.on(channel, (...args) => callback(undefined, ...args)) ?? (() => {})
}

export function onceIpc(channel: IpcListenChannel, callback: Listener) {
  window.electronAPI?.once(channel, (...args) => callback(undefined, ...args))
}

export function removeAllIpcListeners(channel: IpcListenChannel) {
  window.electronAPI?.removeAllListeners(channel)
}

export async function invokeIpc<T = unknown>(channel: string, data?: unknown): Promise<T | null> {
  return window.electronAPI ? await window.electronAPI.invoke(channel, data) as T : null
}
