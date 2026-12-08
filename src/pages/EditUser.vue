<template>
  <main class="mx-auto max-w-3xl space-y-5" dir="rtl">
    <div class="flex items-center justify-between gap-3">
      <div><h1 class="text-xl font-bold text-gray-900">تعديل المستخدم</h1><p class="mt-1 text-xs text-gray-400">حدّث بيانات الحساب ثم احفظ التغييرات</p></div>
      <RouterLink :to="{ name: 'Users' }" class="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600">العودة للمستخدمين</RouterLink>
    </div>

    <div v-if="loading" class="rounded-2xl bg-white p-10 text-center text-sm text-gray-400">جارٍ تحميل بيانات المستخدم...</div>
    <div v-else class="rounded-2xl bg-white p-6 sm:p-8">
      <p v-if="error" role="alert" class="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-600">{{ error }}</p>
      <form class="space-y-5" @submit.prevent="saveUser">
        <label class="block space-y-2 text-sm text-gray-600"><span>الاسم</span><input v-model.trim="form.name" required maxlength="120" class="w-full rounded-lg border border-gray-200 p-3" /></label>
        <label class="block space-y-2 text-sm text-gray-600"><span>البريد الإلكتروني</span><input v-model.trim="form.email" required type="email" autocomplete="email" class="w-full rounded-lg border border-gray-200 p-3" /></label>
        <label class="block space-y-2 text-sm text-gray-600"><span>رقم الهاتف</span><input v-model.trim="form.phone" type="tel" autocomplete="tel" class="w-full rounded-lg border border-gray-200 p-3" /></label>
        <label class="block space-y-2 text-sm text-gray-600"><span>الدور</span><select v-model="form.role" class="w-full rounded-lg border border-gray-200 bg-white p-3"><option value="">غير محدد</option><option v-for="role in roles" :key="role.value" :value="role.value">{{ role.label }}</option></select></label>
        <label class="block space-y-2 text-sm text-gray-600"><span>الحالة</span><select v-model="form.status" class="w-full rounded-lg border border-gray-200 bg-white p-3"><option value="active">نشط</option><option value="inactive">غير نشط</option></select></label>
        <div class="flex justify-start gap-3 pt-2">
          <button type="submit" :disabled="saving" class="rounded-lg bg-blue px-6 py-3 text-sm font-medium text-white disabled:opacity-50">{{ saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات' }}</button>
          <RouterLink :to="{ name: 'Users' }" class="rounded-lg border border-gray-200 px-6 py-3 text-sm text-gray-600">إلغاء</RouterLink>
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
    error.value = err.status === 403 ? 'ليس لديك صلاحية تعديل بيانات المستخدم' : err.message || 'تعذّر حفظ التعديلات'
  } finally {
    saving.value = false
  }
}
</script>
