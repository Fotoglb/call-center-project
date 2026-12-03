<template>
  <div class="min-h-screen bg-gray-50 flex items-center justify-center p-4">
    <div class="w-full max-w-lg bg-white rounded-2xl shadow-md border border-gray-200 p-8">

      <!-- Header -->
      <div class="mb-8">
        <p class="text-xs text-gray-400 mb-1">{{ auth.isAuthenticated ? 'إكمال تسجيل الدخول' : 'استعادة الحساب' }}</p>
        <h1 class="text-2xl font-bold text-gray-900 mb-2">{{ auth.isAuthenticated ? 'تغيير كلمة المرور' : 'إعادة تعيين كلمة المرور' }}</h1>
        <p class="text-sm text-gray-400 leading-relaxed">
          أدخل كلمة المرور الجديدة وأعد كتابتها للتأكيد.
        </p>
      </div>

      <!-- Form -->
      <form class="space-y-5" :aria-busy="isSubmitting" @submit.prevent="handleSubmit">
        <p v-if="error" role="alert" class="rounded-lg bg-red-light p-3 text-sm text-red-dark">{{ error }}</p>
        <p v-if="auth.user?.mustChangePassword" class="text-sm text-gray-600">يجب تغيير كلمة المرور للمتابعة.</p>
        <div v-if="auth.isAuthenticated" class="space-y-1.5">
          <Label for="currentPassword">كلمة المرور الحالية *</Label>
          <Input id="currentPassword" v-model="form.currentPassword" type="password" inputmode="text"
            autocomplete="current-password" required :disabled="isSubmitting" />
        </div>

        <!-- Password -->
        <div class="space-y-1.5">
          <Label for="password">كلمة المرور *</Label>
          <div class="relative">
            <Input
              id="password"
              v-model="form.password"
              required
              autocomplete="new-password"
              :disabled="isSubmitting"
              :type="showPassword ? 'text' : 'password'"
              placeholder="••••••••••"
              class="px-10"
            />
            <span class="absolute inset-y-0 inset-s-3 flex items-center text-gray-400 pointer-events-none">
              <Lock :size="16" />
            </span>
            <button
              type="button"
              class="absolute inset-y-0 inset-e-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              @click="showPassword = !showPassword"
              :aria-label="showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
              :aria-pressed="showPassword"
            >
              <EyeOff v-if="showPassword" :size="16" />
              <Eye v-else :size="16" />
            </button>
          </div>
        </div>

        <!-- Confirm Password -->
        <div class="space-y-1.5">
          <Label for="confirmPassword">تأكيد كلمة المرور *</Label>
          <div class="relative">
            <Input
              id="confirmPassword"
              v-model="form.confirmPassword"
              required
              autocomplete="new-password"
              :disabled="isSubmitting"
              :type="showConfirm ? 'text' : 'password'"
              placeholder="••••••••••"
              class="px-10"
            />
            <span class="absolute inset-y-0 inset-s-3 flex items-center text-gray-400 pointer-events-none">
              <Lock :size="16" />
            </span>
            <button
              type="button"
              class="absolute inset-y-0 inset-e-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              @click="showConfirm = !showConfirm"
              :aria-label="showConfirm ? 'إخفاء التأكيد' : 'إظهار التأكيد'"
              :aria-pressed="showConfirm"
            >
              <EyeOff v-if="showConfirm" :size="16" />
              <Eye v-else :size="16" />
            </button>
          </div>
        </div>

        <!-- Submit -->
        <Button type="submit" size="full" class="mt-2 !cursor-pointer" :disabled="isSubmitting">
          {{ isSubmitting ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة' }}
        </Button>

        <!-- Resend -->
        <p v-if="!auth.isAuthenticated" class="text-center text-sm text-gray-400">
          <RouterLink :to="{ name: 'ForgotPassword' }" class="hover:text-gray-700 hover:underline">طلب رمز تحقق جديد</RouterLink>
        </p>
      </form>

      <Button
        v-if="auth.isAuthenticated"
        type="button"
        size="full"
        class="mt-3 !cursor-pointer !h-auto !min-h-14 !flex !flex-col !gap-0.5 !rounded-xl !bg-blue-light !text-blue-dark !shadow-none hover:!bg-blue-light/70"
        @click="router.push({ name: 'Home' })"
      >
        <span class="font-bold">الانتقال إلى لوحة التحكم</span>
        <span class="text-xs font-normal text-gray-500">وتغيير كلمة المرور لاحقًا</span>
      </Button>

      <!-- Login Link -->
      <p v-if="!auth.isAuthenticated" class="text-center text-sm text-gray-500 mt-6">
        هل لديك حساب؟
        <button
          type="button"
          class="text-gray-900 font-semibold hover:underline ms-1 cursor-pointer"
          @click="router.push({ name: 'Login' })"
        >
          تسجيل الدخول
        </button>
      </p>

    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, Eye, EyeOff } from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth.store'
import { useNotification } from '@/composables/useNotification'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const notification = useNotification()

const showPassword = ref(false)
const showConfirm = ref(false)
const isSubmitting = ref(false)
const error = ref('')

const form = ref({
  currentPassword: '',
  password: '',
  confirmPassword: '',
})

async function handleSubmit() {
  if (isSubmitting.value) return
  error.value = ''
  if (!form.value.password || !form.value.confirmPassword) {
    error.value = 'يرجى إدخال كلمة المرور الجديدة وتأكيدها'
    return
  }
  if (form.value.password !== form.value.confirmPassword) {
    error.value = 'كلمتا المرور غير متطابقتين'
    return
  }
  if (auth.isAuthenticated && !form.value.currentPassword) {
    error.value = 'يرجى إدخال كلمة المرور الحالية'
    return
  }
  isSubmitting.value = true
  try {
    if (auth.isAuthenticated) {
      await authService.changePassword({ ...form.value })
      auth.markPasswordChanged()
    } else await authService.resetPassword({
      password: form.value.password,
      confirmPassword: form.value.confirmPassword
    })
    notification.success('تم تغيير كلمة المرور بنجاح')
    form.value.password = ''
    form.value.currentPassword = ''
    form.value.confirmPassword = ''
    if (auth.isAuthenticated) {
      const redirect = route.query.redirect
      await router.replace(typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        ? redirect : { name: 'Home' })
    } else {
      await router.replace({ name: 'Login' })
    }
  } catch (err) {
    error.value = err?.status === 401
      ? 'تصريح إعادة التعيين مفقود أو غير صالح. يلزم التحقق من الرمز وإعدادات المصادقة.'
      : err?.message || 'تعذّر تغيير كلمة المرور'
  } finally {
    isSubmitting.value = false
  }
}
</script>
