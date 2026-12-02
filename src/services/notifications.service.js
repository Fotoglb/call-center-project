import api from './api'
import { ENDPOINTS } from './endpoints'

export const notificationsService = {
  async list({ page = 1, limit = 10 } = {}) {
    const response = await api.get(ENDPOINTS.notifications.list, { params: { page, limit } })
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحميل الإشعارات')
    if (!Array.isArray(response?.data)) throw new Error('تعذّر قراءة الإشعارات')
    return { items: response.data, meta: response?.meta ?? {} }
  },
  async unreadCount() {
    const response = await api.get(ENDPOINTS.notifications.unreadCount)
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحميل عداد الإشعارات')
    const count = response?.data?.unreadCount
    if (count == null || count === '' || typeof count === 'boolean' || !Number.isSafeInteger(Number(count)) || Number(count) < 0) {
      throw new Error('عدد الإشعارات غير متاح')
    }
    return count
  },
  async markRead(id) {
    if (typeof id !== 'string' || !id.trim()) throw new Error('معرّف الإشعار مطلوب')
    const response = await api.patch(ENDPOINTS.notifications.read(id.trim()))
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحديث الإشعار')
    return response
  },
  async markAllRead() {
    const response = await api.patch(ENDPOINTS.notifications.readAll)
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحديث الإشعارات')
    return response
  }
}
