<template>
  <div class="app-shell" :class="{ 'chat-route-shell': isChatRoute }">
    <aside class="app-nav" :class="{ compact: navCollapsed, 'chat-route-nav': isChatRoute }">
      <div class="brand">
        <div class="brand-mark">IR</div>
        <div class="brand-text">
          <strong>Intent Router</strong>
          <span>Multi-Agent Console</span>
        </div>
      </div>

      <nav>
        <RouterLink v-for="item in navItems" :key="item.to" :to="item.to" :title="item.label">
          <component :is="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <button class="nav-collapse icon-button" type="button" title="折叠菜单" @click="navCollapsed = !navCollapsed">
        <PanelLeftClose v-if="!navCollapsed" :size="18" />
        <PanelLeftOpen v-else :size="18" />
      </button>
    </aside>

    <main class="app-main" :class="{ 'chat-route-main': isChatRoute }">
      <header v-if="!isChatRoute" class="topbar">
        <div class="topbar-copy">
          <p class="eyebrow">{{ currentSection }}</p>
          <h1>{{ route.meta.title || 'Intent Recognition' }}</h1>
        </div>
        <div class="topbar-actions">
          <span class="api-pill" :title="apiBaseUrl">
            <span class="api-pill-dot"></span>
            {{ apiBaseUrl }}
          </span>
          <button class="button ghost" type="button" @click="openSettings">
            <Settings :size="16" />
            接口配置
          </button>
        </div>
      </header>
      <RouterView />
    </main>

    <Modal v-model="settingsOpen" title="接口配置">
      <div class="form-grid one">
        <label class="field">
          <span>后端 API 地址</span>
          <input v-model.trim="settings.apiBaseUrl" placeholder="http://localhost:5001" />
        </label>
        <label class="field">
          <span>outerAuthToken</span>
          <input v-model.trim="settings.outerAuthToken" placeholder="core-dep TokenFilter 需要时填写" />
        </label>
      </div>
      <template #footer>
        <button class="button ghost" type="button" @click="settingsOpen = false">取消</button>
        <button class="button primary" type="button" @click="saveSettings">
          <Save :size="16" />
          保存
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import {
  Bot,
  Boxes,
  Bug,
  Compass,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Save,
  Settings,
  Waypoints
} from 'lucide-vue-next';
import Modal from './Modal.vue';
import { getApiBaseUrl, getOuterAuthToken, setApiBaseUrl, setOuterAuthToken } from '../api/client';
import { useToast } from '../composables/useToast';

const route = useRoute();
const toast = useToast();
const navCollapsed = ref(false);
const settingsOpen = ref(false);
const apiBaseUrl = ref(getApiBaseUrl());
const settings = reactive({
  apiBaseUrl: '',
  outerAuthToken: ''
});

const navItems = [
  { to: '/', label: '用户端', icon: MessageSquare },
  { to: '/admin', label: '概览', icon: LayoutDashboard },
  { to: '/admin/debug', label: '识别调试', icon: Bug },
  { to: '/admin/multi-agents', label: 'Multi-Agent', icon: Boxes },
  { to: '/admin/scenes-intents', label: '场景意图', icon: Compass },
  { to: '/admin/agents', label: 'Agent', icon: Bot },
  { to: '/admin/mappings', label: '外部接入', icon: KeyRound }
];

const currentSection = computed(() => (route.path === '/' ? '工作台' : '管理后台'));
const isChatRoute = computed(() => route.path === '/');

function openSettings() {
  settings.apiBaseUrl = getApiBaseUrl();
  settings.outerAuthToken = getOuterAuthToken();
  settingsOpen.value = true;
}

function saveSettings() {
  setApiBaseUrl(settings.apiBaseUrl);
  setOuterAuthToken(settings.outerAuthToken);
  apiBaseUrl.value = getApiBaseUrl();
  settingsOpen.value = false;
  toast.success('接口配置已保存');
}
</script>
