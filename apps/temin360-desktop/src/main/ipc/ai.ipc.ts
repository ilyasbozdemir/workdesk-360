import { ipcMain } from 'electron'
import { generateContent, testConnection, AIGenerateOptions } from '../ai/index'
import { validateIpcSender } from './utils/senderGuard'

export function registerAiIpcHandlers(): void {
  ipcMain.handle('ai:generate', async (event, options: AIGenerateOptions) => {
    validateIpcSender(event, 'ai:generate')
    try {
      const result = await generateContent(options)
      return { success: true, text: result }
    } catch (error: any) {
      console.error('AI Generate Error:', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('ai:test', async (event, provider: string, apiKey: string) => {
    validateIpcSender(event, 'ai:test')
    try {
      const result = await testConnection({ provider, apiKey })
      return result
    } catch (error: any) {
      console.error('AI Test Error:', error)
      return { success: false, error: error.message }
    }
  })
}
