import api from '@/lib/api'
import type { ProjectDetail, ProjectSummary, ThreadEntry } from './types'

export type Kind = 'phases' | 'tasks' | 'gates' | 'decisions' | 'suites'
const B = '/api/research'

export const researchApi = {
  listProjects: async (): Promise<ProjectSummary[]> => (await api.get(`${B}/projects`)).data,
  getProject: async (id: string): Promise<ProjectDetail> => (await api.get(`${B}/projects/${id}`)).data,
  create: async (id: string, kind: Kind, body: unknown) => (await api.post(`${B}/projects/${id}/${kind}`, body)).data,
  update: async (kind: Kind, id: string, body: unknown) => (await api.patch(`${B}/${kind}/${id}`, body)).data,
  remove: async (kind: Kind, id: string) => (await api.delete(`${B}/${kind}/${id}`)).data,
  setDone: async (id: string, done: boolean) => (await api.post(`${B}/tasks/${id}/done`, { done })).data,
  setChoice: async (id: string, chosen: string | null, notes?: string) =>
    (await api.put(`${B}/decisions/${id}/choice`, { chosen, notes })).data,
  thread: async (taskId: string): Promise<ThreadEntry[]> => (await api.get(`${B}/tasks/${taskId}/thread`)).data,
  postEntry: async (taskId: string, body: string, images: File[] = []): Promise<ThreadEntry> => {
    const fd = new FormData()
    fd.append('body', body)
    images.forEach((f) => fd.append('images', f))
    return (await api.post(`${B}/tasks/${taskId}/thread`, fd)).data
  },
  editEntry: async (id: string, body: string) => (await api.patch(`${B}/entries/${id}`, { body })).data,
  hideEntry: async (id: string, hidden: boolean) => (await api.post(`${B}/entries/${id}/hide`, { hidden })).data,
  deleteEntry: async (id: string) => (await api.delete(`${B}/entries/${id}`)).data,
  importReflexVla: async () => (await api.post(`${B}/import/reflex-vla`)).data,
}
