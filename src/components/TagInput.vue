<template>
  <div class="tag-input">
    <div class="input-row">
      <input v-model.trim="draft" :placeholder="placeholder" @keydown.enter.prevent="add" />
      <button class="button ghost" type="button" title="添加" @click="add">
        <Plus :size="16" />
        添加
      </button>
    </div>
    <div class="tag-list">
      <button v-for="(item, index) in modelValue" :key="`${item}-${index}`" class="tag removable" type="button" @click="remove(index)">
        {{ item }}
        <X :size="13" />
      </button>
      <span v-if="modelValue.length === 0" class="muted">暂无</span>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  placeholder: { type: String, default: '输入后添加' }
});

const emit = defineEmits(['update:modelValue']);
const draft = ref('');

function add() {
  const value = draft.value.trim();
  if (!value || props.modelValue.includes(value)) {
    draft.value = '';
    return;
  }
  emit('update:modelValue', [...props.modelValue, value]);
  draft.value = '';
}

function remove(index) {
  emit('update:modelValue', props.modelValue.filter((_, itemIndex) => itemIndex !== index));
}
</script>

