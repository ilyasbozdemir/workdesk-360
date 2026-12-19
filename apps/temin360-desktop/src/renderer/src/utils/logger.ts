export type LogType = 'info' | 'success' | 'warning' | 'error'

/**
 * Log a system activity to the database (LOG_SystemLog table).
 * This log will also appear in the Dashboard's Announcements section.
 *
 * @param title Short summary of the event (e.g. "Dosya Eklendi")
 * @param message Detailed message describing the event
 * @param type Severity of the log ('info', 'success', 'warning', 'error')
 */
export async function logActivity(
  title: string,
  message: string,
  type: LogType = 'info'
): Promise<void> {
  try {
    const q = 'INSERT INTO LOG_SystemLog (title, message, type) VALUES (?, ?, ?)'
    const logRes = await window.electron.ipcRenderer.invoke('db:run', q, [title, message, type])
    if (logRes && logRes.success === false) {
      console.error('Failed to write system log:', logRes.error)
    }

    // Trigger HTML5 desktop notification for success, warning, or error severity logs
    if (type === 'success' || type === 'warning' || type === 'error') {
      try {
        const notification = new window.Notification(`TEMİN 360 - ${title}`, {
          body: message,
          icon: '/icon.png'
        })
        notification.onclick = () => {
          window.focus()
        }
      } catch (notifyErr) {
        console.warn('Desktop notification could not be shown:', notifyErr)
      }
    }
  } catch (error) {
    console.error('Failed to write system log:', error)
  }
}
