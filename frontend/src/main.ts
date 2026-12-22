import { createApp } from 'vue'
import type { App } from 'vue'
import type { AxiosInstance, AxiosResponse, AxiosError } from 'axios'
import App_ from './App.vue'
import axios from 'axios'

const connection = window.electronAPI?.connection
const base = connection?.url || import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000'
const api: AxiosInstance = axios.create({
  baseURL: base + '/api',
  headers: connection ? { Authorization: 'Bearer ' + connection.token } : {},
  timeout: 10000,
})

// 响应拦截器 - 统一处理响应
api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response
  },
  (error: AxiosError) => {
    // 统一错误处理
    if (error.response) {
      // 服务器返回了错误状态码
      console.error('API 错误:', error.response.status, error.response.data)
    } else if (error.request) {
      // 请求已发出但没有收到响应
      console.error('网络错误:', error.request)
    } else {
      // 其他错误
      console.error('请求错误:', error.message)
    }
    return Promise.reject(error)
  }
)

const app: App = createApp(App_)

// 使用 provide 提供 API 实例
app.provide('api', api)

// 保留 globalProperties 以兼容现有代码
app.config.globalProperties.$api = api

app.mount('#app')
