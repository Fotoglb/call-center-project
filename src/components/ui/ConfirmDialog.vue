<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      @click.self="onCancel"
    >
      <div role="dialog" aria-modal="true" :aria-label="title" dir="rtl" class="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-2xl p-6 w-full max-w-sm text-center shadow-xl">
        <div
          class="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
          :class="tone === 'success' ? 'bg-emerald-50' : 'bg-red-50'"
        >
          <CircleCheck v-if="tone === 'success'" :size="22" class="text-emerald-600" />
          <TriangleAlert v-else :size="22" class="text-red-500" />
        </div>
        <h3 class="text-sm font-bold text-gray-900">{{ title }}</h3>
        <p class="text-xs text-gray-500 mt-2 leading-relaxed">{{ message }}</p>

        <div class="flex items-center gap-3 mt-6">
          <button
            type="button"
            :disabled="loading"
            class="flex-1 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg py-2.5 hover:bg-gray-50 !cursor-pointer transition-colors disabled:!cursor-not-allowed disabled:opacity-50"
            @click="onCancel"
          >
            {{ cancelText }}
          </button>
          <button
            type="button"
            :disabled="loading"
            class="flex-1 text-xs font-medium text-white rounded-lg py-2.5 !cursor-pointer transition-colors disabled:!cursor-not-allowed disabled:opacity-50"
            :class="tone === 'success' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-500 hover:bg-red-600'"
            @click="onConfirm"
          >
            {{ confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
  import { CircleCheck, TriangleAlert } from '@lucide/vue'

  defineProps({
    modelValue: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
    title: { type: String, default: 'تأكيد الحذف' },
    message: { type: String, default: 'هل أنت متأكد من هذا الإجراء؟' },
    confirmText: { type: String, default: 'حذف' },
    cancelText: { type: String, default: 'إلغاء' },
    tone: { type: String, default: 'danger' }
  })

  const emit = defineEmits(['update:modelValue', 'confirm', 'cancel'])

  function onConfirm() {
    emit('confirm')
    emit('update:modelValue', false)
  }

  function onCancel() {
    emit('update:modelValue', false)
    emit('cancel')
  }
</script>
