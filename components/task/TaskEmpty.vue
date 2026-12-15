<template>
  <div class="te">
    <svg class="art" viewBox="0 0 320 220" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="te-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#eef4f6"/></linearGradient>
        <linearGradient id="te-clip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45d2e6"/><stop offset="1" stop-color="#0a93a8"/></linearGradient>
        <linearGradient id="te-ok" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45d2e6"/><stop offset="1" stop-color="#0a93a8"/></linearGradient>
        <linearGradient id="te-warm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9c8ce"/><stop offset="1" stop-color="#8fa3ab"/></linearGradient>
        <radialGradient id="te-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#00B1C9" stop-opacity=".26"/><stop offset="1" stop-color="#00B1C9" stop-opacity="0"/></radialGradient>
        <filter id="te-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#063F4A" flood-opacity=".22"/></filter>
        <filter id="te-sh2" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#063F4A" flood-opacity=".2"/></filter>
      </defs>
      <ellipse cx="160" cy="112" rx="150" ry="92" fill="url(#te-glow)"/>
      <ellipse cx="160" cy="204" rx="86" ry="8" fill="#063F4A" opacity=".13"/>

      <g filter="url(#te-sh)" transform="rotate(-4 160 110)">
        <rect x="96" y="30" width="128" height="164" rx="14" fill="url(#te-paper)"/>
        <rect x="132" y="20" width="56" height="26" rx="9" fill="url(#te-clip)"/>
        <rect x="146" y="26" width="28" height="7" rx="3.500" fill="#fff" opacity=".85"/>
        <g>
          <circle cx="120" cy="72" r="9" fill="url(#te-ok)"/><path d="M115.500 72l3 3 6-6.500" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="136" y="66" width="64" height="7" rx="3.500" fill="#d3dde2"/><rect x="136" y="78" width="40" height="5" rx="2.500" fill="#e5ecef"/>
          <circle cx="120" cy="108" r="9" fill="url(#te-ok)"/><path d="M115.500 108l3 3 6-6.500" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="136" y="102" width="52" height="7" rx="3.500" fill="#d3dde2"/><rect x="136" y="114" width="58" height="5" rx="2.500" fill="#e5ecef"/>
          <circle cx="120" cy="144" r="9" fill="#fff" stroke="#b9c8ce" stroke-width="2"/>
          <rect x="136" y="138" width="60" height="7" rx="3.500" fill="#d3dde2"/><rect x="136" y="150" width="34" height="5" rx="2.500" fill="#e5ecef"/>
          <circle cx="120" cy="178" r="9" fill="#fff" stroke="#b9c8ce" stroke-width="2"/>
          <rect x="136" y="172" width="46" height="7" rx="3.500" fill="#d3dde2"/>
        </g>
      </g>

      <g filter="url(#te-sh2)">
        <rect x="232" y="58" width="74" height="34" rx="17" fill="#fff"/>
        <circle cx="250" cy="75" r="9" fill="url(#te-warm)"/><path d="M250 70v5.500l3.500 2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <rect x="264" y="69" width="32" height="5" rx="2.500" fill="#d3dde2"/><rect x="264" y="78" width="20" height="4" rx="2" fill="#e5ecef"/>
      </g>
      <g filter="url(#te-sh2)">
        <rect x="16" y="104" width="70" height="34" rx="17" fill="#fff"/>
        <circle cx="34" cy="121" r="9" fill="url(#te-ok)"/><path d="M29.500 121l3 3 6-6.500" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="48" y="115" width="30" height="5" rx="2.500" fill="#d3dde2"/><rect x="48" y="124" width="18" height="4" rx="2" fill="#e5ecef"/>
      </g>
      <circle cx="40" cy="48" r="5" fill="#00B1C9" opacity=".25"/><circle cx="296" cy="150" r="7" fill="#00B1C9" opacity=".18"/>
      <path d="M268 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#00B1C9" opacity=".6"/>
    </svg>
    <h3>{{ title }}</h3>
    <p v-if="text">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; text?: string }>()
</script>

<style scoped>
.te{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:36px 20px 40px}
.art{width:min(300px,80%);height:auto;margin-bottom:6px}
.te h3{margin:6px 0 0;font-size:19px;font-weight:800;letter-spacing:-.02em;color:var(--text1)}
.te p{margin:0;font-size:14px;color:var(--text3);max-width:340px;line-height:1.5}
</style>
