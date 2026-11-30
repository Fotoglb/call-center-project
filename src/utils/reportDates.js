export function localDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function monthlyReportRange(today = new Date()) {
  const first = new Date(today)
  first.setDate(1)
  return { dateFrom: localDate(first), dateTo: localDate(today) }
}
