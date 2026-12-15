<template>
  <TeacherInbox v-if="isStaff" />
  <StudentTasks v-else />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '~/stores/auth.store'

definePageMeta({ layout: 'default' })

// «Задания»: у студента — что сдать, у преподавателя и админа — что проверить.
const auth = useAuthStore()
const isStaff = computed(() => auth.user?.role === 'teacher' || auth.user?.role === 'admin')
</script>
