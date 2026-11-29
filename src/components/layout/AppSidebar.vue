<template>
  <aside
    class="hidden md:flex flex-col w-56 bg-primary border-s border-accent/20 h-screen flex-shrink-0 shadow-sm"
  >
    <!-- Logo -->
    <div class="flex items-center gap-3 px-4 py-5 border-b border-accent/20 flex-shrink-0">
      <img
        src="@/assets/logo-fotodev.jpg"
        alt="Fotodev"
        class="w-[58px] h-[35px] rounded-[4px] object-contain bg-white shrink-0"
      />
      <div class="leading-tight min-w-0">
        <p class="text-sm font-black text-white whitespace-nowrap">CRM - Fotodev</p>
        <p class="text-xs text-accent/70 mt-0.5 whitespace-nowrap">منصة خدمة العملاء</p>
      </div>
    </div>

    <!-- Nav -->
    <nav class="flex-1 py-3 overflow-y-auto space-y-0.5 px-3">
      <template v-for="item in navItems" :key="item.path">
        <RouterLink
          v-if="!item.disabled"
          :to="item.path"
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-accent/70 hover:text-white hover:bg-white/5 transition-colors"
          :class="{ 'exact-active': item.exact }"
          active-class="!text-white !bg-secondary font-semibold"
          :exact-active-class="item.exact ? '!text-white !bg-secondary font-semibold' : ''"
        >
          <component :is="item.icon" :size="16" class="shrink-0" />
          <span>{{ item.label }}</span>
        </RouterLink>
        <div
          v-else
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-accent/35 cursor-not-allowed select-none"
          aria-disabled="true"
        >
          <component :is="item.icon" :size="16" class="shrink-0" />
          <span>{{ item.label }}</span>
        </div>
      </template>
    </nav>

    <!-- Logout -->
    <div class="border-t border-accent/20 p-3 flex-shrink-0">
      <button
        class="flex items-center gap-3 w-full px-3 py-2.5 text-sm text-accent/60 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
        @click="handleLogout"
        :disabled="authStore.isLoggingOut"
        :aria-busy="authStore.isLoggingOut"
      >
        <LogOut :size="16" class="shrink-0" />
        <span>تسجيل الخروج</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
  import { computed } from 'vue'
  import { useRouter } from 'vue-router'
  import {
    Home,
    Users,
    PhoneIncoming,
    PhoneCall,
    BarChart2,
    Settings,
    HelpCircle,
    MessageCircleQuestionMark,
    LogOut
  } from '@lucide/vue'
  import { useAuthStore } from '@/stores/auth.store'

  const router = useRouter()
  const authStore = useAuthStore()

  const allNavItems = [
    { label: 'لوحة التحكم', path: '/', icon: Home, exact: true, permission: 'dashboard.view' },
    { label: 'إدارة العملاء', path: '/customers', icon: Users, permission: 'customers.list' },
    { label: 'إضافة عميل', path: '/customers/add', icon: Users, createOnly: true, permission: 'customers.create' },
    { label: 'مركز الاتصال', path: '/calls/history', icon: PhoneIncoming, permission: 'callCenter.queue' },
    { label: 'سجل المكالمات', path: '/calls', icon: PhoneCall, permission: 'callCenter.queue' },
    { label: 'التقارير', path: '/reports', icon: BarChart2, permission: 'reports.daily' },
    { label: 'المستخدمون', path: '/users', icon: Users, permission: 'employees.manage' },
    { label: 'إضافة موظف', path: '/auth/register', icon: MessageCircleQuestionMark, permission: 'employees.register' },
    { label: 'الإعدادات', path: '/settings', icon: Settings, disabled: true },
    { label: 'المساعدة', path: '/help', icon: HelpCircle, disabled: true }
  ]

  const navItems = computed(() => allNavItems.filter(item => (!item.permission || authStore.can(item.permission)) && authStore.canOpen(item.path) && (!item.createOnly || (authStore.can('customers.create') && !authStore.can('customers.list')))))

  async function handleLogout() {
    await authStore.logout()
    router.push({ name: 'Login' })
  }
</script>
