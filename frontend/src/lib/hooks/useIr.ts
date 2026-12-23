import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface IrButtonInfo { id: string; label: string; carrierHz: number }
export interface IrRemoteInfo { id: string; name: string; buttons: IrButtonInfo[] }

export interface IrKeyStatus { active: boolean; createdAt: string | null; lastUsedAt: string | null }

export function useIrKey() {
  return useQuery<IrKeyStatus>({
    queryKey: ['ir', 'key'],
    queryFn: async () => (await api.get('/api/ir/key')).data,
  })
}

export function useIrKeyActions() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['ir', 'key'] })
  return {
    create: useMutation<{ key: string }, unknown, void>({
      mutationFn: async () => (await api.post('/api/ir/key')).data,
      onSuccess: refresh,
    }),
    revoke: useMutation<unknown, unknown, void>({
      mutationFn: async () => (await api.delete('/api/ir/key')).data,
      onSuccess: refresh,
    }),
  }
}

export function useIrRemotes() {
  return useQuery<IrRemoteInfo[]>({
    queryKey: ['ir', 'remotes'],
    queryFn: async () => (await api.get('/api/ir/remotes')).data,
  })
}

export function useIrActions() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['ir', 'remotes'] })
  return {
    learn: useMutation<{ timings: number[] }, unknown, void>({
      mutationFn: async () => (await api.post('/api/ir/learn')).data,
    }),
    createRemote: useMutation<IrRemoteInfo, unknown, string>({
      mutationFn: async (name) => (await api.post('/api/ir/remotes', { name })).data,
      onSuccess: refresh,
    }),
    saveButton: useMutation<unknown, unknown, { remoteId: string; label: string; timings: number[] }>({
      mutationFn: async ({ remoteId, ...body }) => (await api.post(`/api/ir/remotes/${remoteId}/buttons`, body)).data,
      onSuccess: refresh,
    }),
    send: useMutation<unknown, unknown, { id: string; repeat?: number }>({
      mutationFn: async ({ id, repeat = 1 }) => (await api.post(`/api/ir/buttons/${id}/send`, { repeat })).data,
    }),
    deleteRemote: useMutation<unknown, unknown, string>({
      mutationFn: async (id) => (await api.delete(`/api/ir/remotes/${id}`)).data,
      onSuccess: refresh,
    }),
    deleteButton: useMutation<unknown, unknown, string>({
      mutationFn: async (id) => (await api.delete(`/api/ir/buttons/${id}`)).data,
      onSuccess: refresh,
    }),
  }
}
