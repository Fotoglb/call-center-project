import api from './api'
import { ENDPOINTS } from './endpoints'

export const lookupsService = {
  async get() {
    const response = await api.get(ENDPOINTS.lookups)
    if (response?.success === false) throw new Error(response.message || 'تعذّر تحميل القوائم')
    const data = response?.data ?? response
    const rawProjectTypes = Array.isArray(data?.projectTypes) ? data.projectTypes : Array.isArray(data?.types) ? data.types : []
    const projectTypes = rawProjectTypes
      .map(item => {
        if (typeof item === 'string') return { value: item, label: item }
        const value = item?.value ?? item?.id ?? item?.name ?? item?.label
        const label = item?.label ?? item?.name ?? item?.value ?? item?.id
        return value && label ? { value: String(value), label: String(label) } : null
      })
      .filter(Boolean)
    const callOutcomes = Array.isArray(data?.callOutcomes) ? data.callOutcomes : Array.isArray(data?.outcomes) ? data.outcomes : []
    return {
      types: projectTypes,
      projectTypes,
      outcomes: callOutcomes.length ? callOutcomes : (Array.isArray(data?.statuses) ? data.statuses : []),
      callOutcomes,
      businessTypes: (Array.isArray(data?.businessTypes) ? data.businessTypes : []).map(item => {
        if (typeof item === 'string') return { value: item, label: item }
        const value = item?.value ?? item?.id ?? item?.name ?? item?.label
        const label = item?.label ?? item?.name ?? item?.value ?? item?.id
        return value && label ? { value: String(value), label: String(label) } : null
      }).filter(Boolean),
      priorities: Array.isArray(data?.priorities) ? data.priorities : [],
      callStatuses: Array.isArray(data?.callStatuses) ? data.callStatuses : [],
      callStatusFilters: Array.isArray(data?.callStatusFilters) ? data.callStatusFilters : Array.isArray(data?.callStatuses) ? data.callStatuses : [],
      callDirections: Array.isArray(data?.callDirections) ? data.callDirections : [],
      rejectionReasons: Array.isArray(data?.rejectionReasons) ? data.rejectionReasons : [],
      messageChannels: Array.isArray(data?.messageChannels) ? data.messageChannels : [],
      visitStatuses: Array.isArray(data?.visitStatuses) ? data.visitStatuses : [],
      roles: Array.isArray(data?.roles) ? data.roles : [],
      sources: (Array.isArray(data?.sources) ? data.sources : []).map(item => ({
        ...item,
        value: item.id ?? item._id ?? item.value,
        label: item.name ?? item.label,
      })).filter(item => item.value && item.label),
      raw: data,
    }
  }
}
