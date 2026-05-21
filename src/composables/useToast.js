import { reactive } from 'vue';

const toasts = reactive([]);
let seed = 1;

function push(type, message) {
  const toast = { id: seed++, type, message };
  toasts.push(toast);
  window.setTimeout(() => {
    const index = toasts.findIndex((item) => item.id === toast.id);
    if (index >= 0) {
      toasts.splice(index, 1);
    }
  }, 3600);
}

export function useToast() {
  return {
    toasts,
    success: (message) => push('success', message),
    error: (message) => push('error', message),
    info: (message) => push('info', message)
  };
}

