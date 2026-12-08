export function localDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function monthlyReportRange(today = new Date()) {
  const first = new Date(today)
  first.setDate(1)
  return { dateFrom: localDate(first), dateTo: localDate(today) }
}

export function dashboardReportRanges(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now)
  const part = type => parts.find(item => item.type === type).value
  const to = `${part('year')}-${part('month')}-${part('day')}`
  const start = new Date(`${to}T00:00:00Z`)
  start.setUTCDate(start.getUTCDate() - 6)
  return {
    week: { dateFrom: start.toISOString().slice(0, 10), dateTo: to, period: 'week' },
    month: { dateFrom: `${to.slice(0, 7)}-01`, dateTo: to, period: 'month' }
  }
}
