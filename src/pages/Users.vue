<template>
  <div class="min-w-0 space-y-5" dir="rtl">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-gray-900">الموظفون</h1>
        <p class="mt-1 text-xs text-gray-400">عرض الموظفين وبيانات حساباتهم</p>
      </div>
      <RouterLink v-if="auth.can('employees.register')" :to="{ name: 'Register' }" class="rounded-lg bg-blue px-4 py-2 text-sm text-white">إنشاء حساب</RouterLink>
    </div>

    <div class="grid grid-cols-1 items-end gap-4 rounded-2xl bg-white p-5 sm:grid-cols-2 lg:grid-cols-[24rem_12rem_12rem]">
      <label class="min-w-0 space-y-2 text-xs text-gray-600">
        <span class="block">البحث بالاسم أو البريد الإلكتروني</span>
        <input v-model="filters.q" type="search" placeholder="اكتب الاسم أو البريد الإلكتروني" class="w-full rounded-lg border border-gray-200 p-2.5" />
      </label>
      <label class="min-w-0 space-y-2 text-xs text-gray-600">
        <span class="block">الدور</span>
        <select v-model="filters.role" class="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2">
          <option value="">كل الأدوار</option>
          <option value="data_entry">موظف إدخال بيانات</option>
          <option value="call_center">موظف الكول سنتر</option>
          <option value="admin">مشرف / أدمن</option>
          <option value="super_admin">مدير النظام</option>
        </select>
      </label>
      <label class="min-w-0 space-y-2 text-xs text-gray-600">
        <span class="block">الحالة</span>
        <select v-model="filters.status" class="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2">
          <option value="">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="inactive">غير نشط</option>
        </select>
      </label>
    </div>

    <p v-if="actionError" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-600">{{ actionError }}</p>
    <p v-if="actionSuccess" role="status" class="rounded-lg bg-green-50 p-3 text-sm text-green-700">{{ actionSuccess }}</p>
    <div class="min-w-0 max-w-full overflow-hidden rounded-2xl bg-white">
      <div v-stable-table class="max-w-full overflow-x-auto overscroll-x-contain" tabindex="0" aria-label="جدول الموظفين، مرر أفقيًا لعرض جميع الأعمدة">
        <table class="employees-table w-full min-w-[920px] xl:min-w-0 text-right text-sm">
          <thead class="border-b border-gray-100 text-xs text-gray-500">
            <tr><th v-for="label in ['الاسم', 'البريد الإلكتروني', 'المسمى الوظيفي', 'الحالة', 'آخر دخول', 'آخر نشاط', 'الإجراءات']" :key="label" class="p-4 font-medium" :class="label === 'الإجراءات' ? 'text-center' : 'text-right'">{{ label }}</th></tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-if="loading"><td colspan="7" class="p-10 text-center text-gray-400">جارٍ تحميل الموظفين...</td></tr>
            <tr v-else-if="error"><td colspan="7" class="p-8 text-center"><p role="alert" class="text-red-500">{{ error }}</p><button class="mt-3 text-blue" @click="loadEmployees">إعادة المحاولة</button></td></tr>
            <tr v-else-if="!employees.length"><td colspan="7" class="p-10 text-center text-gray-400">لا توجد بيانات</td></tr>
            <tr v-for="(user, index) in employees" v-else :key="user.id ?? user._id ?? index" class="hover:bg-gray-50">
              <td dir="rtl" class="w-36 max-w-36 p-4 text-right font-medium"><div dir="rtl" class="flex min-w-0 justify-start items-center gap-2"><span aria-hidden="true" class="h-2.5 w-2.5 shrink-0 rounded-full" :class="user.isInactive === false ? 'bg-green-500' : 'bg-gray-400'"></span><span class="block min-w-0 truncate" :title="user.name || '—'">{{ user.name || '—' }}</span></div></td>
              <td class="w-44 max-w-44 p-4 text-right text-gray-500"><bdi class="block truncate" :title="user.email || '—'">{{ user.email || '—' }}</bdi></td>
              <td class="p-4 text-right text-gray-600">{{ roleLabel(user.role) }}</td>
              <td class="p-4 whitespace-nowrap"><span :class="user.status === 'inactive' ? 'bg-gray-100 text-gray-600' : 'bg-green-50 text-green-700'" class="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs">{{ user.status === 'inactive' ? 'غير نشط' : 'نشط' }}</span></td>
              <td class="p-4 text-right text-gray-500 whitespace-nowrap"><bdi>{{ lastLoginLabel(user) }}</bdi></td>
              <td class="p-4 text-right text-gray-500 whitespace-nowrap"><bdi>{{ dateTimeLabel(user.lastActivityAt) }}</bdi></td>
              <td class="p-4 text-right"><div class="flex items-center justify-start gap-3">
                <RouterLink :to="{ name: 'EditUser', params: { id: user.id ?? user._id } }" class="text-blue transition-colors hover:text-blue-dark" title="تعديل" aria-label="تعديل المستخدم"><Pencil :size="14" /></RouterLink>
                <button type="button" :disabled="resettingId !== null || deletingId !== null || statusUpdatingId !== null || !(user.id ?? user._id)" class="text-blue transition-colors hover:text-blue-dark disabled:opacity-50" :aria-label="`إعادة تعيين كلمة مرور ${user.name || 'المستخدم'}`" @mouseenter="showActionTooltip($event, 'إعادة تعيين كلمة المرور')" @mouseleave="hideActionTooltip" @focus="showActionTooltip($event, 'إعادة تعيين كلمة المرور')" @blur="hideActionTooltip" @click="hideActionTooltip(); confirmResetUser = user"><KeyRound :size="14" /></button>
                <button type="button" :disabled="statusUpdatingId !== null || resettingId !== null || deletingId !== null || !(user.id ?? user._id) || String(user.id ?? user._id) === String(auth.user?.id ?? auth.user?._id)" class="inline-flex items-center justify-center rounded-md p-1.5 transition-colors disabled:opacity-40" :class="user.status === 'inactive' ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'" :aria-label="`${user.status === 'inactive' ? 'تفعيل' : 'تعطيل'} حساب ${user.name || 'المستخدم'}`" @mouseenter="showActionTooltip($event, user.status === 'inactive' ? 'تفعيل الحساب' : 'تعطيل الحساب')" @mouseleave="hideActionTooltip" @focus="showActionTooltip($event, user.status === 'inactive' ? 'تفعيل الحساب' : 'تعطيل الحساب')" @blur="hideActionTooltip" @click="hideActionTooltip(); confirmStatusUser = user"><Power :size="14" /></button>
                <button type="button" :disabled="deletingId !== null || resettingId !== null || statusUpdatingId !== null" class="user-delete-button text-red transition-colors hover:text-red-dark disabled:opacity-50" :title="deletingId === (user.id ?? user._id) ? 'جارٍ الحذف...' : 'حذف'" aria-label="حذف المستخدم" @click="confirmUser = user"><Trash2 :size="14" /></button>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div dir="rtl" class="flex items-center justify-between flex-wrap gap-4 px-5 py-5 border-t border-gray-100">
        <p class="text-xs text-gray-400" aria-live="polite">عرض {{ employees.length ? (page - 1) * limit + 1 : 0 }}-{{ (page - 1) * limit + employees.length }}<template v-if="totalEmployees !== null"> من أصل {{ totalEmployees }}</template> سجل</p>
        <div class="flex items-center gap-4">
          <label for="employees-page-size" class="text-sm text-gray-400">عرض</label>
          <select id="employees-page-size" v-model.number="limit" dir="ltr" class="appearance-none w-20 h-11 border border-gray-200 rounded-xl ps-3 pe-8 text-sm text-gray-900 bg-white focus:outline-none focus:border-blue cursor-pointer">
            <option v-for="size in [10, 20, 50, 100]" :key="size" :value="size">{{ size }}</option>
          </select>
        </div>
        <nav aria-label="صفحات الموظفين" class="flex max-w-full flex-wrap items-center gap-1">
          <button type="button" aria-label="الصفحة السابقة" class="w-9 h-9 flex items-center justify-center rounded-lg text-gray-900 hover:bg-gray-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors" :disabled="loading || page === 1" @click="changePage(-1)"><ChevronRight :size="18" /></button>
          <template v-for="p in visiblePages" :key="p">
            <span v-if="typeof p === 'string'" class="w-6 text-center text-gray-400" aria-hidden="true">…</span>
            <button v-else type="button" :aria-label="`الصفحة ${p}`" :aria-current="p === page ? 'page' : undefined" :disabled="loading" class="w-9 h-9 flex items-center justify-center rounded-lg border text-sm cursor-pointer transition-colors disabled:cursor-not-allowed" :class="p === page ? 'border-blue text-blue bg-white font-semibold' : 'border-transparent text-gray-900 hover:bg-gray-50'" @click="goToPage(p)">{{ p }}</button>
          </template>
          <button type="button" aria-label="الصفحة التالية" class="w-9 h-9 flex items-center justify-center rounded-lg text-gray-900 hover:bg-gray-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors" :disabled="loading || !!error || (totalEmployees === null ? employees.length < limit : page >= totalPages)" @click="changePage(1)"><ChevronLeft :size="18" /></button>
        </nav>
      </div>
    </div>
    <ConfirmDialog v-model="showConfirm" title="تأكيد حذف المستخدم" :message="`هل تريد حذف ${confirmUser?.name || 'هذا المستخدم'}؟ لا يمكن التراجع عن هذا الإجراء.`" :loading="deletingId !== null" @confirm="deleteUser" />
    <ConfirmDialog v-model="showResetConfirm" title="إعادة تعيين كلمة المرور" :message="`هل تريد إعادة تعيين كلمة مرور ${confirmResetUser?.name || 'هذا المستخدم'}؟`" confirm-text="إعادة تعيين" :loading="resettingId !== null" @confirm="resetUserPassword" />
    <ConfirmDialog v-model="showStatusConfirm" :title="confirmStatusUser?.status === 'inactive' ? 'تفعيل الحساب' : 'تعطيل الحساب'" :message="`هل تريد ${confirmStatusUser?.status === 'inactive' ? 'تفعيل' : 'تعطيل'} حساب ${confirmStatusUser?.name || 'هذا المستخدم'}؟`" :confirm-text="confirmStatusUser?.status === 'inactive' ? 'تفعيل' : 'تعطيل'" :tone="confirmStatusUser?.status === 'inactive' ? 'success' : 'danger'" :loading="statusUpdatingId !== null" @confirm="toggleUserStatus" />
    <Teleport to="body">
      <div v-if="actionTooltip" role="tooltip" dir="rtl" class="pointer-events-none fixed z-[120] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow-lg" :style="{ left: `${actionTooltip.left}px`, top: `${actionTooltip.top}px` }">{{ actionTooltip.label }}</div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { useEmployees } from '@/composables/useEmployees'
import { usersService } from '@/services/users.service'
import { useNotification } from '@/composables/useNotification'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { ChevronLeft, ChevronRight, KeyRound, Pencil, Power, Trash2 } from '@lucide/vue'

const auth = useAuthStore()
const notification = useNotification()
const { filters, page, limit, employees, totalEmployees, loading, error, applyFilters, resetFilters, loadEmployees, changePage, goToPage } = useEmployees()
const confirmUser = ref(null)
const confirmResetUser = ref(null)
const confirmStatusUser = ref(null)
const deletingId = ref(null)
const resettingId = ref(null)
const statusUpdatingId = ref(null)
const actionError = ref('')
const actionSuccess = ref('')
const actionTooltip = ref(null)
const showConfirm = computed({ get: () => Boolean(confirmUser.value), set: value => { if (!value) confirmUser.value = null } })
const showResetConfirm = computed({ get: () => Boolean(confirmResetUser.value), set: value => { if (!value) confirmResetUser.value = null } })
const showStatusConfirm = computed({ get: () => Boolean(confirmStatusUser.value), set: value => { if (!value) confirmStatusUser.value = null } })
watch(limit, applyFilters)
watch([() => filters.role, () => filters.status], applyFilters)
let searchTimer
watch(() => filters.q, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(applyFilters, 100)
})
onUnmounted(() => { clearTimeout(searchTimer); hideActionTooltip() })
const totalPages = computed(() => totalEmployees.value === null ? page.value : Math.max(1, Math.ceil(totalEmployees.value / limit.value)))
const visiblePages = computed(() => {
  const total = totalPages.value
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const start = Math.max(2, Math.min(page.value - 1, total - 4))
  const end = Math.min(total - 1, Math.max(page.value + 1, 5))
  const pages = [1]
  if (start > 2) pages.push('start-gap')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push('end-gap')
  pages.push(total)
  return pages
})

function roleLabel(role) {
  return ({
    admin: 'مشرف / أدمن',
    super_admin: 'مدير النظام',
    call_center: 'موظف الكول سنتر',
    data_entry: 'موظف إدخال بيانات',
  })[role] || role || '—'
}

function lastLoginLabel(user) {
  const value = user.lastLoginAt ?? user.lastLogin
  return dateTimeLabel(value)
}

function dateTimeLabel(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('ar', { calendar: 'gregory', dateStyle: 'short', timeStyle: 'short' })
    : '—'
}

function showActionTooltip(event, label) {
  const rect = event.currentTarget.getBoundingClientRect()
  actionTooltip.value = { label, left: Math.max(100, Math.min(window.innerWidth - 100, rect.left + rect.width / 2)), top: rect.top - 8 }
}

function hideActionTooltip() {
  actionTooltip.value = null
}

async function resetUserPassword() {
  if (!confirmResetUser.value || resettingId.value !== null) return
  const user = confirmResetUser.value
  const id = String(user.id ?? user._id ?? '')
  if (!id) return
  resettingId.value = id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    const response = await usersService.resetPassword(id)
    const temporaryPassword = response?.data?.temporaryPassword
    notification.success(response?.message || 'تمت إعادة تعيين كلمة المرور بنجاح', {
      duration: 0,
      details: temporaryPassword ? [{ label: 'كلمة المرور المؤقتة الجديدة', value: temporaryPassword, emphasis: true }] : []
    })
  } catch (err) {
    actionError.value = err?.message || 'تعذّرت إعادة تعيين كلمة المرور'
  } finally {
    resettingId.value = null
    confirmResetUser.value = null
  }
}

async function toggleUserStatus() {
  if (!confirmStatusUser.value || statusUpdatingId.value !== null) return
  const user = confirmStatusUser.value
  const id = String(user.id ?? user._id ?? '')
  if (!id || id === String(auth.user?.id ?? auth.user?._id)) return
  const status = user.status === 'inactive' ? 'active' : 'inactive'
  statusUpdatingId.value = id
  actionError.value = ''
  actionSuccess.value = ''
  let statusSaved = false
  try {
    const response = await usersService.update(id, { status })
    statusSaved = true
    notification.success(response?.message || 'تم تحديث بيانات المستخدم')
    await loadEmployees({ keepRows: true })
  } catch (err) {
    actionError.value = statusSaved
      ? `تم تغيير الحالة، لكن تعذّر تحديث الجدول: ${err?.message || 'يرجى المحاولة مرة أخرى'}`
      : err?.message || 'تعذّر تحديث حالة الحساب'
  } finally {
    statusUpdatingId.value = null
    confirmStatusUser.value = null
  }
}

async function deleteUser() {
  if (!confirmUser.value || deletingId.value !== null) return
  const user = confirmUser.value
  const id = String(user.id ?? user._id ?? '')
  deletingId.value = id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await usersService.remove(id)
    confirmUser.value = null
    actionSuccess.value = 'تم حذف المستخدم بنجاح'
    await loadEmployees()
  } catch (err) {
    actionError.value = err.status === 403 ? 'ليس لديك صلاحية حذف المستخدمين' : err.message || 'تعذّر حذف المستخدم'
  } finally {
    deletingId.value = null
  }
}
</script>

<style scoped>
.employees-table th,
.employees-table td {
  text-align: right !important;
  padding-inline: clamp(10px, 1.5vw, 24px);
}

.employees-table thead th:last-child {
  text-align: center !important;
}

.employees-table td[colspan] {
  text-align: center !important;
}

.employees-table td > .flex {
  justify-content: flex-start;
}

.space-y-5 button:not(:disabled),
.space-y-5 a {
  cursor: pointer !important;
}

.space-y-5 select:not(:disabled),
.space-y-5 input[type='checkbox']:not(:disabled),
.space-y-5 input[type='radio']:not(:disabled),
.space-y-5 [role='button']:not([aria-disabled='true']) {
  cursor: pointer !important;
}

.space-y-5 button:disabled {
  cursor: not-allowed !important;
}
</style>
