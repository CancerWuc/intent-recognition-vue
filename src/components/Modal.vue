<template>
  <Teleport to="body">
    <div v-if="modelValue" class="modal-backdrop" @mousedown.self="close">
      <section class="modal-panel" :class="size" role="dialog" aria-modal="true">
        <header class="modal-header">
          <h2>{{ title }}</h2>
          <button class="icon-button" type="button" title="关闭" @click="close">
            <X :size="18" />
          </button>
        </header>
        <div class="modal-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="modal-footer">
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  title: { type: String, required: true },
  size: { type: String, default: '' }
});

const emit = defineEmits(['update:modelValue']);

function close() {
  emit('update:modelValue', false);
}
</script>

