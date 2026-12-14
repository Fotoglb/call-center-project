// Both the table and every exported page use the same backend field mapping.
export function mapCallTableRow(call) {
  return {
    ...call,
    type: call.projectType || '—',
    status: call.lastResult || call.status,
    date: call.nextCallAt && Number.isFinite(Date.parse(call.nextCallAt))
      ? new Date(call.nextCallAt).toLocaleString('ar', { calendar: 'gregory', dateStyle: 'short', timeStyle: 'short' })
      : '—',
    note: call.notes ?? call.note,
    rejectionReason: call.rejectionReasonLabel ?? call.rejectionReason ?? '',
  }
}
