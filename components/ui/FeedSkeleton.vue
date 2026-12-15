<template>
  <div class="sk" aria-hidden="true">
    <div v-for="g in groups" :key="g" class="grp">
      <div class="fd-skel head"></div>
      <div class="fd-card">
        <div v-for="r in rows" :key="r" class="row">
          <div class="fd-skel dot"></div>
          <div class="txt"><div class="fd-skel l1" :style="{ width: 40 + ((r * 17 + g * 11) % 35) + '%' }"></div><div class="fd-skel l2"></div></div>
          <div class="fd-skel pill"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ groups?: number; rows?: number }>(), { groups: 2, rows: 3 })
</script>

<style scoped>
.grp{margin-top:26px}
.head{width:120px;height:16px;margin-bottom:12px}
.row{display:grid;grid-template-columns:28px minmax(0,1fr) 88px;gap:16px;align-items:center;padding:18px 20px;border-bottom:1px solid var(--border)}
.row:last-child{border-bottom:0}
.dot{width:26px;height:26px;border-radius:50%}
.txt{display:grid;gap:8px}
.l1{height:14px}
.l2{height:11px;width:28%}
.pill{height:26px;border-radius:99px}
</style>
