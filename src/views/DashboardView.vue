<template>
  <section class="page">
    <div class="page-header overview-hero">
      <div>
        <p class="eyebrow">总览</p>
        <h2>今天想从哪块开始看？</h2>
        <p>这里把系统里的服务编排、识别配置和执行能力都收在一起，方便你快速切到想处理的那一层。</p>
      </div>
      <button class="button ghost" type="button" @click="load">
        <RefreshCw :size="16" />
        更新一下
      </button>
    </div>

    <div class="grid stats-grid">
      <article class="stat-card stat-card-multi">
        <div class="stat-icon"><Boxes :size="22" /></div>
        <div>
          <div class="stat-value">{{ stats.multiAgents }}</div>
          <div class="stat-label">服务编排</div>
        </div>
      </article>
      <article class="stat-card stat-card-scene">
        <div class="stat-icon"><Compass :size="22" /></div>
        <div>
          <div class="stat-value">{{ stats.scenes }}</div>
          <div class="stat-label">场景入口</div>
        </div>
      </article>
      <article class="stat-card stat-card-intent">
        <div class="stat-icon"><Waypoints :size="22" /></div>
        <div>
          <div class="stat-value">{{ stats.intents }}</div>
          <div class="stat-label">意图节点</div>
        </div>
      </article>
      <article class="stat-card stat-card-agent">
        <div class="stat-icon"><Bot :size="22" /></div>
        <div>
          <div class="stat-value">{{ stats.agents }}</div>
          <div class="stat-label">执行 Agent</div>
        </div>
      </article>
    </div>

    <div class="grid card-grid">
      <RouterLink class="item-card route-card route-card-multi" to="/admin/multi-agents">
        <div class="item-card-header">
          <h3 class="item-title">服务编排</h3>
          <Boxes :size="18" />
        </div>
        <p class="item-desc">梳理每套服务入口、默认策略和启用状态，先把“谁来接单”安排明白。</p>
      </RouterLink>
      <RouterLink class="item-card route-card route-card-scene" to="/admin/scenes-intents">
        <div class="item-card-header">
          <h3 class="item-title">场景与意图</h3>
          <Compass :size="18" />
        </div>
        <p class="item-desc">把用户问题拆成两层来看，先定场景，再把意图和最终 Agent 串起来。</p>
      </RouterLink>
      <RouterLink class="item-card route-card route-card-agent" to="/admin/agents">
        <div class="item-card-header">
          <h3 class="item-title">Agent 能力</h3>
          <Bot :size="18" />
        </div>
        <p class="item-desc">维护调用方式、模型参数和测试入口，看看每个执行端现在状态怎么样。</p>
      </RouterLink>
      <RouterLink class="item-card route-card route-card-mapping" to="/admin/mappings">
        <div class="item-card-header">
          <h3 class="item-title">外部接入</h3>
          <KeyRound :size="18" />
        </div>
        <p class="item-desc">把外部接入标识和内部服务键对应起来，少一点绕路，多一点顺手。</p>
      </RouterLink>
    </div>
  </section>
</template>

<script setup>
import { onMounted, reactive } from 'vue';
import { RouterLink } from 'vue-router';
import { Bot, Boxes, Compass, KeyRound, RefreshCw, Waypoints } from 'lucide-vue-next';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const stats = reactive({
  multiAgents: '-',
  scenes: '-',
  intents: '-',
  agents: '-'
});

async function load() {
  try {
    const [multiAgents, scenes, intents, agents] = await Promise.all([
      api.multiAgents(),
      api.scenes(),
      api.intents(),
      api.agents()
    ]);
    stats.multiAgents = multiAgents.length;
    stats.scenes = scenes.length;
    stats.intents = intents.length;
    stats.agents = agents.length;
  } catch (error) {
    toast.error(`加载概览失败：${error.message}`);
  }
}

onMounted(load);
</script>
