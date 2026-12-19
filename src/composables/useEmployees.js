import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { usersService } from '@/services/users.service'
import { useAuthStore } from '@/stores/auth.store'

export function useEmployees() {
const auth = useAuthStore()
const filters = reactive({ q: '', role: '', status: '' })
let appliedFilters = { ...filters }
const page = ref(1)
const limit = ref(20)
const employees = ref([])
const totalEmployees = ref(null)
const loading = ref(false)
const error = ref('')
const updatingId = ref(null)
const resettingId = ref(null)
const actionError = ref('')
const actionSuccess = ref('')
let disposed = false
let requestVersion = 0

async function loadEmployees({ keepRows = false } = {}) {
  if (!auth.can('employees.manage')) { employees.value = []; return }
  const version = ++requestVersion
  if (!keepRows) {
    loading.value = true
    error.value = ''
    employees.value = []
    totalEmployees.value = null
  }
  try {
    const response = await usersService.list({ ...appliedFilters, page: page.value, limit: limit.value })
    if (version !== requestVersion) return
    // Accept list and pagination response shapes while preserving the server total when provided.
    const body = response?.data ?? response
    const rows = [response, body, body?.items, body?.users, body?.data, response?.items].find(Array.isArray)
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error('يلزم تأكيد تنسيق استجابة قائمة الموظفين لعرض البيانات. لا تتوفر استجابة نجاح موثّقة بعد.')
    }
    employees.value = rows
    const rawTotal = response?.meta?.total ?? body?.meta?.total ?? body?.total ?? body?.pagination?.total ?? response?.pagination?.total
    const numericTotal = typeof rawTotal === 'string' && /^\d+$/.test(rawTotal) ? Number(rawTotal) : rawTotal
    totalEmployees.value = Number.isSafeInteger(numericTotal) && numericTotal >= 0 ? numericTotal : null
  } catch (err) {
    if (version === requestVersion) {
      if (keepRows) throw err
      error.value = err.status === 403 ? 'ليس لديك صلاحية عرض الموظفين' : err.message || 'تعذّر تحميل الموظفين'
    }
  } finally {
    if (version === requestVersion && !keepRows) loading.value = false
  }
}
function applyFilters() {
  page.value = 1
  appliedFilters = { ...filters }
  loadEmployees()
}
function resetFilters() {
  Object.assign(filters, { q: '', role: '', status: '' })
  applyFilters()
}
function changePage(delta) {
  const nextPage = page.value + delta
  if (!Number.isInteger(nextPage) || nextPage < 1 || (totalEmployees.value !== null && nextPage > Math.max(1, Math.ceil(totalEmployees.value / limit.value)))) return
  if (nextPage === page.value || (nextPage > page.value && employees.value.length < limit.value)) return
  page.value = nextPage
  loadEmployees()
}
function goToPage(nextPage) {
  if (!Number.isInteger(nextPage) || nextPage < 1 || (totalEmployees.value !== null && nextPage > Math.max(1, Math.ceil(totalEmployees.value / limit.value)))) return
  page.value = nextPage
  loadEmployees()
}
async function deactivateEmployee(employee) {
  if (updatingId.value || resettingId.value || employee.status === 'inactive') return
  const userId = employee.id
  updatingId.value = userId
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await usersService.deactivate(userId)
    if (disposed) return
    actionSuccess.value = 'تم تعطيل الموظف بنجاح'
    await loadEmployees()
  } catch (err) {
    if (!disposed) actionError.value = err.status === 403 ? 'ليس لديك صلاحية تعديل الموظفين' : err.message || 'تعذّر تعطيل الموظف'
  } finally {
    updatingId.value = null
  }
}
async function resetEmployeePassword(employee) {
  if (updatingId.value || resettingId.value) return
  resettingId.value = employee.id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await usersService.resetPassword(employee.id)
    if (!disposed) actionSuccess.value = 'تم تنفيذ طلب إعادة تعيين كلمة مرور الموظف بنجاح'
  } catch (err) {
    if (!disposed) actionError.value = err.status === 403
      ? 'ليس لديك صلاحية إعادة تعيين كلمة مرور الموظف'
      : err.message || 'تعذّر إعادة تعيين كلمة المرور'
  } finally {
    resettingId.value = null
  }
}
onMounted(loadEmployees)
onUnmounted(() => { disposed = true; requestVersion++ })

return { filters, page, limit, employees, totalEmployees, loading, error, updatingId, resettingId, actionError, actionSuccess, loadEmployees, applyFilters, resetFilters, changePage, goToPage, deactivateEmployee, resetEmployeePassword }
}
