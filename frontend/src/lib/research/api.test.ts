import { describe, it, expect, vi, beforeEach } from 'vitest'
vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))
import api from '@/lib/api'
import { researchApi } from './api'

beforeEach(() => { Object.values(api).forEach((f: any) => f.mockReset().mockResolvedValue({ data: {} })) })

describe('researchApi', () => {
  it('createProject posts body', async () => {
    await researchApi.createProject({ name: 'X' })
    expect(api.post).toHaveBeenCalledWith('/api/research/projects', { name: 'X' })
  })
  it('updateProject patches, deleteProject deletes', async () => {
    await researchApi.updateProject('p1', { summary: 's' })
    expect(api.patch).toHaveBeenCalledWith('/api/research/projects/p1', { summary: 's' })
    await researchApi.deleteProject('p1')
    expect(api.delete).toHaveBeenCalledWith('/api/research/projects/p1')
  })
  it('addDomain posts hostname, removeDomain deletes', async () => {
    await researchApi.addDomain('p1', 'a.example.com')
    expect(api.post).toHaveBeenCalledWith('/api/research/projects/p1/domains', { hostname: 'a.example.com' })
    await researchApi.removeDomain('p1', 'd1')
    expect(api.delete).toHaveBeenCalledWith('/api/research/projects/p1/domains/d1')
  })
  it('resources add/remove', async () => {
    await researchApi.addResource('p1', { label: 'L', url: 'https://u' })
    expect(api.post).toHaveBeenCalledWith('/api/research/projects/p1/resources', { label: 'L', url: 'https://u' })
    await researchApi.removeResource('p1', 'r1')
    expect(api.delete).toHaveBeenCalledWith('/api/research/projects/p1/resources/r1')
  })
})
