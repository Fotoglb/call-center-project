<template>
  <div class="mx-auto max-w-4xl space-y-6" dir="rtl">
    <header>
      <h1 class="text-xl font-bold text-gray-900">الإعدادات</h1>
    </header>

    <section class="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div class="flex items-center gap-4 border-b border-gray-100 px-5 py-5 sm:px-7">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <LockKeyhole :size="20" aria-hidden="true" />
        </div>
        <div>
          <h2 class="text-base font-semibold text-gray-900">الأمان وكلمة المرور</h2>
          <p class="mt-1 text-sm text-gray-500">حدّث كلمة مرور حسابك للحفاظ على أمانه.</p>
        </div>
      </div>

      <form id="password-settings-form" class="space-y-5 px-5 py-6 sm:px-7" :aria-busy="isSaving" @submit.prevent="changePassword">
        <p v-if="error" role="alert" class="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ error }}</p>
        <p v-if="success" role="status" class="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{{ success }}</p>

        <div class="grid gap-5 sm:grid-cols-2">
          <div class="space-y-2 sm:col-span-2">
            <Label for="currentPassword">كلمة المرور الحالية</Label>
            <Input id="currentPassword" v-model="form.currentPassword" type="password" autocomplete="current-password" required :disabled="isSaving" placeholder="أدخل كلمة المرور الحالية" />
          </div>
          <div class="space-y-2">
            <Label for="newPassword">كلمة المرور الجديدة</Label>
            <Input id="newPassword" v-model="form.password" type="password" autocomplete="new-password" required :disabled="isSaving" placeholder="أدخل كلمة المرور الجديدة" />
          </div>
          <div class="space-y-2">
            <Label for="confirmPassword">تأكيد كلمة المرور الجديدة</Label>
            <Input id="confirmPassword" v-model="form.confirmPassword" type="password" autocomplete="new-password" required :disabled="isSaving" placeholder="أعد كتابة كلمة المرور الجديدة" />
          </div>
        </div>

        <div class="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-xs text-gray-400">استخدم كلمة مرور لا تشاركها مع الآخرين.</p>
          <Button type="submit" :disabled="isSaving" class="min-w-40">
            {{ isSaving ? 'جارٍ الحفظ...' : 'تحديث كلمة المرور' }}
          </Button>
        </div>
      </form>
    </section>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { LockKeyhole } from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { authService } from '@/services/auth.service'

const form = reactive({ currentPassword: '', password: '', confirmPassword: '' })
const isSaving = ref(false)
const error = ref('')
const success = ref('')

async function changePassword() {
  if (isSaving.value) return
  error.value = ''
  success.value = ''
  if (!form.currentPassword.trim() || !form.password.trim() || !form.confirmPassword.trim()) {
    error.value = 'أدخل كلمة المرور الحالية والجديدة وتأكيدها.'
    return
  }
  if (form.password !== form.confirmPassword) {
    error.value = 'كلمتا المرور الجديدتان غير متطابقتين.'
    return
  }

  isSaving.value = true
  try {
    await authService.changePassword({ ...form })
    form.currentPassword = ''
    form.password = ''
    form.confirmPassword = ''
    success.value = 'تم تحديث كلمة المرور بنجاح.'
  } catch (err) {
    error.value = err?.message || 'تعذّر تحديث كلمة المرور.'
  } finally {
    isSaving.value = false
  }
}
</script>
