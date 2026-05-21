import { createRouter, createWebHistory } from 'vue-router';
import ChatView from '../views/ChatView.vue';
import DashboardView from '../views/DashboardView.vue';
import DebugView from '../views/DebugView.vue';
import MultiAgentsView from '../views/MultiAgentsView.vue';
import ScenesIntentsView from '../views/ScenesIntentsView.vue';
import AgentsView from '../views/AgentsView.vue';
import MappingsView from '../views/MappingsView.vue';

const routes = [
  { path: '/', name: 'chat', component: ChatView, meta: { title: '用户端' } },
  { path: '/admin', name: 'dashboard', component: DashboardView, meta: { title: '概览' } },
  { path: '/admin/debug', name: 'debug', component: DebugView, meta: { title: '识别调试' } },
  { path: '/admin/multi-agents', name: 'multi-agents', component: MultiAgentsView, meta: { title: 'Multi-Agent' } },
  { path: '/admin/scenes-intents', name: 'scenes-intents', component: ScenesIntentsView, meta: { title: '场景意图' } },
  { path: '/admin/agents', name: 'agents', component: AgentsView, meta: { title: 'Agent' } },
  { path: '/admin/mappings', name: 'mappings', component: MappingsView, meta: { title: '外部接入' } }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;

