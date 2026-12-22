const { contextBridge, ipcRenderer } = require('electron')

// 安全暴露的 API
const electronAPI = {
  connection: ipcRenderer.sendSync('backend-connection'),
  // 发送 IPC 消息
  send: (channel, data) => {
    // 白名单通道
    const validChannels = [
      'showTodo',
      'showEssay',
      'showConfig',
      'openMenu',
      'ballWindowMove',
      'updateConfig',
      'closeConfig',
      'stats-updated',
      'todo-reminder',
      'todo-updated',
      'show-notification',
    ]
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data)
    }
  },

  // 监听 IPC 消息
  on: (channel, callback) => {
    const validChannels = [
      'config-updated',
      'stats-updated',
      'todo-reminder',
      'show-notification',
      'todo-updated',
    ]
    if (validChannels.includes(channel)) {
      // 包装回调以移除 event 对象（安全考虑）
      const subscription = (_event, ...args) => callback(...args)
      ipcRenderer.on(channel, subscription)
      
      // 返回取消订阅函数
      return () => {
        ipcRenderer.removeListener(channel, subscription)
      }
    }
    return () => {}
  },

  // 一次性监听
  once: (channel, callback) => {
    const validChannels = [
      'config-updated',
      'stats-updated',
      'todo-reminder',
      'show-notification',
    ]
    if (validChannels.includes(channel)) {
      ipcRenderer.once(channel, (_event, ...args) => callback(...args))
    }
  },

  // 移除所有监听器
  removeAllListeners: (channel) => {
    const validChannels = [
      'config-updated',
      'stats-updated',
      'todo-reminder',
      'show-notification',
      'todo-updated',
    ]
    if (validChannels.includes(channel)) {
      ipcRenderer.removeAllListeners(channel)
    }
  },

  // 调用并等待响应
  invoke: async (channel, data) => {
    const validChannels = [
      'get-config',
      'save-config',
    ]
    if (validChannels.includes(channel)) {
      return await ipcRenderer.invoke(channel, data)
    }
    return null
  }
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
