import api from './api'
import { ENDPOINTS } from './endpoints'

export const notificationsService = {
  async list({ page = 1, limit = 10 } = {}) {
    const response = await api.get(ENDPOINTS.notifications.list, { params: { page, limit } })
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحميل الإشعارات')
    if (!Array.isArray(response?.data)) throw new Error('تعذّر قراءة الإشعارات')
    return { items: response.data, meta: response?.meta ?? {} }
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
