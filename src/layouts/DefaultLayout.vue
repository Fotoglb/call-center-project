<template>
  <div class="flex h-dvh bg-muted overflow-hidden">
    <!-- Sidebar (right in RTL) -->
    <AppSidebar />

    <!-- Main Area -->
    <div class="flex flex-col flex-1 min-w-0 overflow-hidden">
      <!-- Header -->
      <AppHeader />

      <!-- Page Content -->
      <main class="flex-1 min-h-0 min-w-0 overflow-y-auto pb-20 md:pb-0" style="scrollbar-gutter: stable">
        <div class="min-w-0 p-4 lg:p-6">
          <RouterView />
        </div>
      </main>
    </div>

    <AppBottomNav />
  </div>
</template>

<script setup>
  import { RouterView } from 'vue-router'
  import AppSidebar from '@/components/layout/AppSidebar.vue'
  import AppHeader from '@/components/layout/AppHeader.vue'
  import AppBottomNav from '@/components/layout/AppBottomNav.vue'
</script>
