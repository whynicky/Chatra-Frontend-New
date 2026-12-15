<template>
  <header class="fh fd-rise" style="--i:0">
    <span class="deco" aria-hidden="true"><slot name="deco" /></span>
    <div class="titles">
      <slot name="back" />
      <h1>{{ title }}</h1>
      <p v-if="subtitle">{{ subtitle }}</p>
    </div>
    <div class="side"><slot /></div>
  </header>
</template>

<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<style scoped>
.fh{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:116px;padding:26px 34px;margin-bottom:28px;box-sizing:border-box;border-radius:24px;overflow:hidden;background:linear-gradient(120deg,#dff6fa 0%,#f1fbfd 55%,#fff 100%);border:1px solid rgba(var(--teal-rgb),.18);box-shadow:var(--fd-shadow)}
html.dark .fh{background:linear-gradient(120deg,rgba(var(--teal-rgb),.16),var(--surface))}
.deco{position:absolute;right:170px;top:50%;transform:translateY(-50%) rotate(-7deg);color:var(--teal);opacity:.12;pointer-events:none}
.titles{position:relative;min-width:0}
h1{margin:0 0 6px;font-size:34px;font-weight:800;letter-spacing:-.03em;color:var(--text1);line-height:1.1}
p{margin:0;font-size:15px;color:var(--text3);max-width:56ch;line-height:1.45}
.side{position:relative;display:flex;align-items:center;gap:12px;flex-shrink:0}
@media (max-width:640px){
  .fh{flex-direction:column;align-items:stretch;padding:22px 20px;margin-bottom:20px;min-height:0}
  h1{font-size:27px}
  .deco{right:-30px}
  .side{justify-content:space-between}
}
</style>
