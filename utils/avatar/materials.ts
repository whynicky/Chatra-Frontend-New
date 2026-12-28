export const materialKind = (name: string): 'presentation' | 'script' | null => {
  const ext = name.split('.').pop()?.toLowerCase()
  if (ext && ['pptx', 'ppt', 'pdf'].includes(ext)) return 'presentation'
  if (ext && ['doc', 'docx', 'rtf', 'txt', 'md'].includes(ext)) return 'script'
  return null
}

export const MAX_AVATAR_FILE_BYTES = 30 * 1024 * 1024
