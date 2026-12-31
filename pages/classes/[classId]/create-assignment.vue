<template>
  <div class="assignment-create-page">
    <LazyCreateAssignmentModal :class-id="classId" full-page @close="goBack" @created="goBack" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from '#app'

definePageMeta({ layout: 'default' })
const route = useRoute()
const router = useRouter()
const classId = computed(() => Number(route.params.classId))
const goBack = () => router.push(`/classes/${classId.value}?tab=assignments`)
</script>

<style scoped>
.assignment-create-page { min-height: 100%; }
</style>
