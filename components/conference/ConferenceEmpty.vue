<template>
  <div class="ce">
    <svg class="art" viewBox="0 0 320 220" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ce-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3b45"/><stop offset="1" stop-color="#16222a"/></linearGradient>
        <linearGradient id="ce-scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d4b58"/><stop offset="1" stop-color="#062c35"/></linearGradient>
        <linearGradient id="ce-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf0"/><stop offset="1" stop-color="#c3cad0"/></linearGradient>
        <linearGradient id="ce-t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45d2e6"/><stop offset="1" stop-color="#0a93a8"/></linearGradient>
        <linearGradient id="ce-t2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd28a"/><stop offset="1" stop-color="#f29a4b"/></linearGradient>
        <linearGradient id="ce-t3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9a7ff"/><stop offset="1" stop-color="#7a63e0"/></linearGradient>
        <linearGradient id="ce-t4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9be7b4"/><stop offset="1" stop-color="#3fb978"/></linearGradient>
        <radialGradient id="ce-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#00B1C9" stop-opacity=".28"/><stop offset="1" stop-color="#00B1C9" stop-opacity="0"/></radialGradient>
        <filter id="ce-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#063F4A" flood-opacity=".22"/></filter>
        <filter id="ce-sh2" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#063F4A" flood-opacity=".2"/></filter>
      </defs>
      <ellipse cx="160" cy="112" rx="150" ry="92" fill="url(#ce-glow)"/>
      <ellipse cx="160" cy="198" rx="104" ry="9" fill="#063F4A" opacity=".13"/>

      <g filter="url(#ce-sh)">
        <rect x="66" y="34" width="188" height="122" rx="12" fill="url(#ce-lid)"/>
        <rect x="74" y="42" width="172" height="106" rx="7" fill="url(#ce-scr)"/>
        <!-- 2x2 grid of participants -->
        <g>
          <rect x="80" y="48" width="81" height="45" rx="6" fill="url(#ce-t1)"/>
          <circle cx="120.500" cy="64" r="9" fill="#fff" opacity=".92"/>
          <path d="M101 93c0-11 8.500-18 19.500-18S140 82 140 93z" fill="#fff" opacity=".92"/>
          <rect x="165" y="48" width="81" height="45" rx="6" fill="url(#ce-t2)"/>
          <circle cx="205.500" cy="64" r="9" fill="#fff" opacity=".92"/>
          <path d="M186 93c0-11 8.500-18 19.500-18S225 82 225 93z" fill="#fff" opacity=".92"/>
          <rect x="80" y="97" width="81" height="45" rx="6" fill="url(#ce-t3)"/>
          <circle cx="120.500" cy="113" r="9" fill="#fff" opacity=".92"/>
          <path d="M101 142c0-11 8.500-18 19.500-18S140 131 140 142z" fill="#fff" opacity=".92"/>
          <rect x="165" y="97" width="81" height="45" rx="6" fill="url(#ce-t4)"/>
          <circle cx="205.500" cy="113" r="9" fill="#fff" opacity=".92"/>
          <path d="M186 142c0-11 8.500-18 19.500-18S225 131 225 142z" fill="#fff" opacity=".92"/>
        </g>
        <rect x="165" y="48" width="81" height="45" rx="6" stroke="#fff" stroke-width="2" opacity=".9"/>
        <path d="M74 60l50-18h-34z" fill="#fff" opacity=".05"/>
      </g>
      <path d="M44 156h232l-10 20a8 8 0 01-7 4H61a8 8 0 01-7-4z" fill="url(#ce-base)"/>
      <rect x="138" y="156" width="44" height="5" rx="2.500" fill="#aab3ba"/>

      <!-- floating chips -->
      <g filter="url(#ce-sh2)">
        <rect x="14" y="70" width="58" height="30" rx="15" fill="#fff"/>
        <circle cx="31" cy="85" r="8" fill="#e6f9fb"/>
        <path d="M31 80.500a2.500 2.500 0 015 0v4a2.500 2.500 0 01-5 0z" fill="#00B1C9"/>
        <path d="M28.500 85a5 5 0 0010 0" stroke="#00B1C9" stroke-width="1.400" stroke-linecap="round"/>
        <rect x="44" y="80" width="20" height="4" rx="2" fill="#d6dde2"/><rect x="44" y="87" width="13" height="4" rx="2" fill="#e6ebee"/>
      </g>
      <g filter="url(#ce-sh2)">
        <rect x="248" y="104" width="56" height="34" rx="17" fill="#fff"/>
        <text x="262" y="127" font-size="17">✋</text>
        <circle cx="291" cy="121" r="5" fill="#ff6b5e"/>
      </g>
      <g filter="url(#ce-sh2)">
        <path d="M232 16h56a10 10 0 0110 10v16a10 10 0 01-10 10h-34l-12 10v-10h-10a10 10 0 01-10-10V26a10 10 0 0110-10z" fill="#00B1C9"/>
        <rect x="236" y="26" width="38" height="4.500" rx="2.250" fill="#fff"/><rect x="236" y="35" width="24" height="4.500" rx="2.250" fill="#fff" opacity=".7"/>
      </g>
      <circle cx="30" cy="40" r="5" fill="#00B1C9" opacity=".25"/><circle cx="296" cy="176" r="7" fill="#00B1C9" opacity=".18"/>
      <path d="M52 142l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f29a4b" opacity=".85"/>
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
.ce{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:40px 20px 44px}
.art{width:min(320px,80%);height:auto;margin-bottom:6px}
.ce h3{margin:6px 0 0;font-size:19px;font-weight:800;letter-spacing:-.02em;color:var(--text1)}
.ce p{margin:0 0 14px;font-size:14px;color:var(--text3);max-width:340px;line-height:1.5}
</style>
