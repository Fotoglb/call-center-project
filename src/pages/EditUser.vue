<template>
  <main class="space-y-5" dir="rtl">
    <div class="flex items-center justify-between flex-wrap gap-2">
      <div>
        <h1 class="text-xl font-bold text-gray-900">تعديل بيانات الموظف</h1>
        <p class="text-xs text-gray-400 mt-0.5">حدّث بيانات الحساب ثم احفظ التغييرات</p>
      </div>
      <RouterLink :to="{ name: 'Users' }" class="text-xs text-white bg-blue rounded-lg px-6 py-2.5 hover:bg-blue-dark transition-colors">العودة للمستخدمين</RouterLink>
    </div>

    <div v-if="loading" class="w-full max-w-3xl rounded-2xl bg-white p-10 text-center text-sm text-gray-400">جارٍ تحميل بيانات المستخدم...</div>
    <div v-else class="w-full max-w-3xl bg-white rounded-2xl p-6">
      <h2 class="text-sm font-semibold text-gray-900">معلومات الموظف</h2>
      <p class="text-xs text-gray-500 mt-1 mb-6">حدّث بيانات الموظف ثم احفظ التغييرات.</p>
      <p v-if="error" role="alert" class="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-600">{{ error }}</p>
      <form class="space-y-4" @submit.prevent="saveUser">
        <label class="block space-y-1.5 text-xs font-medium text-gray-700"><span>الاسم</span><input v-model.trim="form.name" required maxlength="120" class="w-full h-10 rounded-xl border border-gray-200 px-4 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300" /></label>
        <label class="block space-y-1.5 text-xs font-medium text-gray-700"><span>البريد الإلكتروني</span><input v-model.trim="form.email" required type="email" autocomplete="email" class="w-full h-10 rounded-xl border border-gray-200 px-4 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300" /></label>
        <label class="block space-y-1.5 text-xs font-medium text-gray-700"><span>رقم الهاتف</span><input v-model.trim="form.phone" type="tel" autocomplete="tel" dir="ltr" class="w-full h-10 rounded-xl border border-gray-200 px-4 text-right text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300" /></label>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label class="block min-w-0 space-y-1.5 text-xs font-medium text-gray-700"><span>الدور</span><select v-model="form.role" class="w-full h-10 cursor-pointer rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"><option value="">غير محدد</option><option v-for="role in roles" :key="role.value" :value="role.value">{{ role.label }}</option></select></label>
          <label class="block min-w-0 space-y-1.5 text-xs font-medium text-gray-700"><span>الحالة</span><select v-model="form.status" class="w-full h-10 cursor-pointer rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"><option value="active">نشط</option><option value="inactive">غير نشط</option></select></label>
        </div>
        <div class="flex justify-start gap-3 pt-2">
          <button type="submit" :disabled="saving" class="cursor-pointer rounded-lg bg-blue px-6 py-2.5 text-xs font-medium text-white hover:bg-blue-dark transition-colors disabled:cursor-not-allowed disabled:opacity-50">{{ saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات' }}</button>
          <RouterLink :to="{ name: 'Users' }" class="rounded-lg border border-gray-200 px-6 py-2.5 text-xs text-gray-600">إلغاء</RouterLink>
        </div>
      </form>
    </div>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usersService } from '@/services/users.service'
import { useNotification } from '@/composables/useNotification'

const route = useRoute()
const router = useRouter()
const notification = useNotification()
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const form = reactive({ name: '', email: '', phone: '', role: '', status: 'active' })
const roles = [
  { value: 'data_entry', label: 'موظف إدخال بيانات' },
  { value: 'call_center', label: 'موظف الكول سنتر' },
  { value: 'admin', label: 'مشرف / أدمن' },
]

onMounted(loadUser)

async function loadUser() {
  try {
    const response = await usersService.getById(String(route.params.id))
    const user = response?.data?.user || response?.data || response?.user || response
    if (!user || typeof user !== 'object' || Array.isArray(user)) throw new Error('تعذّر العثور على بيانات المستخدم')
    Object.assign(form, {
      name: user.name || user.fullName || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || '',
      status: user.status || 'active',
    })
    if (!form.name && !form.email) throw new Error('استجابة بيانات المستخدم غير مكتملة')
  } catch (err) {
    error.value = err.status === 403 ? 'ليس لديك صلاحية عرض بيانات المستخدم' : err.message || 'تعذّر تحميل بيانات المستخدم'
  } finally {
    loading.value = false
  }
}

async function saveUser() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const response = await usersService.update(String(route.params.id), { ...form })
    notification.success(response?.message || 'تم تعديل بيانات المستخدم بنجاح')
    router.push({ name: 'Users' })
  } catch (err) {
    error.value = err?.message || 'تعذّر حفظ التعديلات'
  } finally {
    saving.value = false
  }
}
</script>
