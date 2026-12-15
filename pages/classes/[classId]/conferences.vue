<template>
  <ConferenceList :class-id="classId" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
definePageMeta({ layout: 'default' })
const route = useRoute()
const classId = computed(() => Number(route.params.classId))
</script>
