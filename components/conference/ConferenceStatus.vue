<template>
  <span :class="['cs', status]"><i v-if="status === 'live'"></i>{{ t('conf.status.' + status) }}</span>
</template>

<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'
defineProps<{ status: 'scheduled' | 'live' | 'ended' }>()
const { t } = useI18n()
</script>

<style scoped>
.cs{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:600;background:var(--glass2);color:var(--text3);white-space:nowrap}
.cs.live{background:var(--green-l);color:var(--green)}
.cs.live i{width:6px;height:6px;border-radius:50%;background:var(--green);animation:csp 1.4s infinite}
.cs.scheduled{background:var(--teal-l);color:var(--teal-d)}
@keyframes csp{0%,100%{opacity:1}50%{opacity:.35}}
</style>
