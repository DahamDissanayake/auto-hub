import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { researchApi, type Kind } from '@/lib/research/api'
import type { ProjectInput, ProjectDetail, ProjectSummary, ThreadEntry } from '@/lib/research/types'

export function useProjects() {
  return useQuery<ProjectSummary[]>({ queryKey: ['research', 'projects'], queryFn: researchApi.listProjects })
}

export function useProject(id: string | null | undefined) {
  return useQuery<ProjectDetail>({
    queryKey: ['research', 'project', id],
    queryFn: () => researchApi.getProject(id as string),
    enabled: !!id,
  })
}

export function useThread(taskId: string | null | undefined) {
  return useQuery<ThreadEntry[]>({
    queryKey: ['research', 'thread', taskId],
    queryFn: () => researchApi.thread(taskId as string),
    enabled: !!taskId,
  })
}

export function useResearchActions() {
  const qc = useQueryClient()
  const all = () => qc.invalidateQueries({ queryKey: ['research'] })
  const useM = <V,>(fn: (v: V) => Promise<unknown>) => useMutation<unknown, unknown, V>({ mutationFn: fn, onSuccess: all })
  return {
    createProject: useM((v: ProjectInput) => researchApi.createProject(v)),
    updateProject: useM((v: { id: string; body: Partial<ProjectInput> }) => researchApi.updateProject(v.id, v.body)),
    deleteProject: useM((id: string) => researchApi.deleteProject(id)),
    addResource: useM((v: { id: string; label: string; url: string }) => researchApi.addResource(v.id, { label: v.label, url: v.url })),
    removeResource: useM((v: { id: string; rid: string }) => researchApi.removeResource(v.id, v.rid)),
    addDomain: useM((v: { id: string; hostname: string }) => researchApi.addDomain(v.id, v.hostname)),
    removeDomain: useM((v: { id: string; did: string }) => researchApi.removeDomain(v.id, v.did)),
    create: useM((v: { projectId: string; kind: Kind; body: unknown }) => researchApi.create(v.projectId, v.kind, v.body)),
    update: useM((v: { kind: Kind; id: string; body: unknown }) => researchApi.update(v.kind, v.id, v.body)),
    remove: useM((v: { kind: Kind; id: string }) => researchApi.remove(v.kind, v.id)),
    setDone: useM((v: { id: string; done: boolean }) => researchApi.setDone(v.id, v.done)),
    setChoice: useM((v: { id: string; chosen: string | null; notes?: string }) => researchApi.setChoice(v.id, v.chosen, v.notes)),
    postEntry: useM((v: { taskId: string; body: string; images?: File[] }) => researchApi.postEntry(v.taskId, v.body, v.images)),
    editEntry: useM((v: { id: string; body: string }) => researchApi.editEntry(v.id, v.body)),
    hideEntry: useM((v: { id: string; hidden: boolean }) => researchApi.hideEntry(v.id, v.hidden)),
    deleteEntry: useM((id: string) => researchApi.deleteEntry(id)),
    importReflexVla: useM((_: void) => researchApi.importReflexVla()),
  }
}
