import api from './api'
import { ENDPOINTS } from './endpoints'

export const dashboardService = {
  async getOverview() {
    const response = await api.get(ENDPOINTS.dashboard.overview)
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحميل لوحة التحكم')
    const data = response?.data ?? response
    const today = data?.today ?? {}
    const queue = data?.queue ?? {}
    const leads = data?.leads ?? {}
    return {
      stats: [
        { label: 'إجمالي العملاء', value: leads.total ?? '', sub: 'العملاء المسجلون' },
        { label: 'إجمالي المكالمات', value: today.totalCalls ?? '', sub: 'اليوم' },
        { label: 'معدل التحويل', value: today.byOutcome?.interested ?? '', sub: 'مهتم' },
        { label: 'العملاء الجدد', value: today.newLeads ?? '', sub: 'اليوم' },
        { label: 'الزيارات', value: today.visits ?? '', sub: 'اليوم' },
        { label: 'قائمة المكالمات', value: queue.total ?? '', sub: `${queue.pending ?? 0} معلقة` },
      ],
      recentActivity: Array.isArray(data?.recentActivity) ? data.recentActivity : [],
      today,
      queue,
      rescheduleDueToday: data?.rescheduleDueToday ?? 0,
      upcomingVisits: Array.isArray(data?.upcomingVisits) ? data.upcomingVisits : [],
    }
  },
  async getStats() {
    const data = await api.get(ENDPOINTS.dashboard.stats)
    return data.stats ?? data
  },

  async getWeeklyPerformance() {
    const data = await api.get(ENDPOINTS.dashboard.weeklyPerformance)
    return {
      labels: data.labels ?? [],
      calls: data.calls ?? [],
      newCustomers: data.newCustomers ?? []
    }
  },

  async getCustomerSources() {
    const data = await api.get(ENDPOINTS.dashboard.customerSources)
    return data.sources ?? data
  },

  async getTeamPerformance() {
    const data = await api.get(ENDPOINTS.dashboard.teamPerformance)
    return {
      labels: data.labels ?? [],
      calls: data.calls ?? [],
      transfers: data.transfers ?? []
    }
  },

  async getActivities() {
    const data = await api.get(ENDPOINTS.dashboard.activities)
    return data.activities ?? data
  },

  async getUpcomingVisits() {
    const data = await api.get(ENDPOINTS.dashboard.upcomingVisits)
    const visits = data?.data?.visits ?? data?.visits ?? data?.data ?? data
    if (!Array.isArray(visits)) return []
    const statusLabels = {
      scheduled: 'مجدولة',
      pending: 'قيد التأكيد',
      confirmed: 'مؤكدة',
      completed: 'مكتملة',
      cancelled: 'ملغاة',
      canceled: 'ملغاة'
    }
    return visits.map(visit => {
      const scheduledAt = new Date(visit.scheduledAt)
      const validDate = Number.isFinite(scheduledAt.getTime())
      const today = new Date()
      const tomorrow = new Date(today)
      today.setHours(0, 0, 0, 0)
      tomorrow.setHours(0, 0, 0, 0)
      tomorrow.setDate(tomorrow.getDate() + 1)
      const visitDay = new Date(scheduledAt)
      visitDay.setHours(0, 0, 0, 0)
      const dayLabel = validDate
        ? visitDay.getTime() === today.getTime()
          ? 'اليوم'
          : visitDay.getTime() === tomorrow.getTime()
            ? 'غدًا'
            : scheduledAt.toLocaleDateString('ar', { weekday: 'long' })
        : ''
      return {
        id: visit.id,
        client: visit.leadId?.fullName ?? visit.client?.name ?? visit.client ?? '—',
        type: visit.visitType === 'field' ? 'زيارة ميدانية' : visit.visitType ?? visit.title ?? 'زيارة',
        time: validDate
          ? `${dayLabel} - ${scheduledAt.toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' })}`
          : '—',
        status: statusLabels[visit.status] ?? visit.status ?? '—',
        agent: visit.userId?.name ?? visit.agent?.name ?? visit.agent ?? '—'
      }
    })
  }
}
