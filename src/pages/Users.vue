<template>
  <div class="space-y-5" dir="rtl">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-gray-900">الموظفون</h1>
        <p class="mt-1 text-xs text-gray-400">عرض الموظفين وبيانات حساباتهم</p>
      </div>
      <RouterLink v-if="auth.can('employees.register')" :to="{ name: 'Register' }" class="rounded-lg bg-blue px-4 py-2 text-sm text-white">إنشاء حساب</RouterLink>
    </div>

    <form class="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5" @submit.prevent="applyFilters">
      <label class="w-full min-w-0 sm:min-w-52 flex-1 space-y-2 text-xs text-gray-600">
        <span class="block">البحث بالاسم أو البريد الإلكتروني</span>
        <input v-model="filters.q" type="search" placeholder="اكتب الاسم أو البريد الإلكتروني" class="w-full rounded-lg border border-gray-200 p-2.5" />
      </label>
      <label class="space-y-2 text-xs text-gray-600">
        <span class="block">عدد الموظفين في الصفحة</span>
        <select v-model="limit" class="rounded-lg border border-gray-200 p-2.5">
          <option v-for="size in [10, 20, 50, 100]" :key="size" :value="size">{{ size }}</option>
        </select>
      </label>
      <button type="submit" :disabled="loading" class="rounded-lg bg-blue px-5 py-2.5 text-xs text-white disabled:opacity-50">بحث</button>
      <button type="button" :disabled="loading" class="rounded-lg border border-gray-200 px-4 py-2.5 text-xs" @click="resetFilters">مسح البحث</button>
    </form>

    <p v-if="actionError" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-600">{{ actionError }}</p>
    <p v-if="actionSuccess" role="status" class="rounded-lg bg-green-50 p-3 text-sm text-green-700">{{ actionSuccess }}</p>
    <div class="overflow-hidden rounded-2xl bg-white">
      <div v-stable-table class="overflow-x-auto">
        <table class="w-full text-start text-sm">
          <thead class="border-b border-gray-100 text-xs text-gray-500">
            <tr><th v-for="label in ['الاسم', 'البريد الإلكتروني', 'رقم الجوال', 'المسمى الوظيفي', 'الإجراءات']" :key="label" class="p-4 text-start font-medium">{{ label }}</th></tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-if="loading"><td colspan="5" class="p-10 text-center text-gray-400">جارٍ تحميل الموظفين...</td></tr>
            <tr v-else-if="error"><td colspan="5" class="p-8 text-center"><p role="alert" class="text-red-500">{{ error }}</p><button class="mt-3 text-blue" @click="loadEmployees">إعادة المحاولة</button></td></tr>
            <tr v-else-if="!employees.length"><td colspan="5" class="p-10 text-center text-gray-400">لا توجد بيانات</td></tr>
            <tr v-for="(user, index) in employees" v-else :key="user.id ?? user._id ?? index" class="hover:bg-gray-50">
              <td class="p-4 font-medium">{{ user.name || '—' }}</td>
              <td class="p-4 text-gray-500"><bdi>{{ user.email || '—' }}</bdi></td>
              <td class="p-4 text-gray-500"><bdi dir="ltr">{{ user.phone || '—' }}</bdi></td>
              <td class="p-4 text-gray-600">{{ roleLabel(user.role) }}</td>
              <td class="p-4"><div class="flex items-center gap-3">
                <RouterLink :to="{ name: 'EditUser', params: { id: user.id ?? user._id } }" class="text-blue transition-colors hover:text-blue-dark" title="تعديل" aria-label="تعديل المستخدم"><Pencil :size="14" /></RouterLink>
                <button type="button" :disabled="deletingId !== null" class="user-delete-button text-red transition-colors hover:text-red-dark disabled:opacity-50" :title="deletingId === (user.id ?? user._id) ? 'جارٍ الحذف...' : 'حذف'" aria-label="حذف المستخدم" @click="confirmUser = user"><Trash2 :size="14" /></button>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap gap-3 items-center justify-between border-t border-gray-100 p-4 text-xs">
        <span>الصفحة {{ page }}</span>
        <div class="flex gap-3">
          <button :disabled="loading || page <= 1" class="rounded-lg border px-4 py-2 disabled:opacity-40" @click="changePage(-1)">السابق</button>
          <button :disabled="loading || employees.length < limit" class="rounded-lg border px-4 py-2 disabled:opacity-40" @click="changePage(1)">التالي</button>
        </div>
      </div>
    </div>
    <ConfirmDialog v-model="showConfirm" title="تأكيد حذف المستخدم" :message="`هل تريد حذف ${confirmUser?.name || 'هذا المستخدم'}؟ لا يمكن التراجع عن هذا الإجراء.`" :loading="deletingId !== null" @confirm="deleteUser" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { useEmployees } from '@/composables/useEmployees'
import { usersService } from '@/services/users.service'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { Pencil, Trash2 } from '@lucide/vue'

const auth = useAuthStore()
const { filters, page, limit, employees, loading, error, applyFilters, resetFilters, loadEmployees, changePage } = useEmployees()
const confirmUser = ref(null)
const deletingId = ref(null)
const actionError = ref('')
const actionSuccess = ref('')
const showConfirm = computed({ get: () => Boolean(confirmUser.value), set: value => { if (!value) confirmUser.value = null } })
watch(limit, applyFilters)

function roleLabel(role) {
  return ({
    admin: 'مشرف / أدمن',
    super_admin: 'مدير النظام',
    call_center: 'موظف الكول سنتر',
    data_entry: 'موظف إدخال بيانات',
  })[role] || role || '—'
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
.space-y-5 button:not(:disabled),
.space-y-5 a {
  cursor: pointer !important;
}

.space-y-5 button:disabled {
  cursor: not-allowed !important;
}
</style>
