<template>
  <span v-if="people.length || extra" class="av" :style="{ '--size': size + 'px' }">
    <span v-for="(p, i) in people" :key="p.id" class="a" :style="{ background: tint(p.id), zIndex: 10 - i }" :title="p.name">{{ (p.name || '?').trim().charAt(0).toUpperCase() }}</span>
    <span v-if="extra > 0" class="a more">+{{ extra }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(defineProps<{ people: { id: number; name: string }[]; total?: number; size?: number }>(), { total: 0, size: 28 })
const extra = computed(() => Math.max(0, (props.total || 0) - props.people.length))
const TINTS = ['#0a93a8', '#e0883a', '#7a63e0', '#2fa56a', '#d9546e', '#4a86e8']
const tint = (id: number) => TINTS[Math.abs(id) % TINTS.length]
</script>

<style scoped>
.av{display:inline-flex;align-items:center}
.a{width:var(--size);height:var(--size);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:calc(var(--size) * .42);font-weight:700;border:2px solid var(--surface);margin-left:calc(var(--size) * -.3);box-sizing:border-box}
.a:first-child{margin-left:0}
.a.more{background:var(--surface2);color:var(--text3)}
</style>
