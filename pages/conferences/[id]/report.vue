<template><div /></template>

<script setup lang="ts">
// Старый адрес отчёта: теперь посещаемость живёт во вкладке «Участники» страницы конференции.
definePageMeta({ layout: 'default' })
const route = useRoute()
await navigateTo({ path: `/conferences/${route.params.id}`, query: { tab: 'people' } }, { replace: true })
</script>
