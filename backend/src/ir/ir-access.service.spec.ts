import { IrAccessService } from './ir-access.service';

/** In-memory stand-in for the single-row table. */
function fakeRepo() {
  let row: any = null;
  return {
    row: () => row,
    findOne: async () => row,
    save: async (r: any) => { row = { ...r }; return row; },
    delete: async () => { row = null; },
    update: async (where: any, patch: any) => {
      if (row && row.id === where.id && row.keyHash === where.keyHash) row = { ...row, ...patch };
    },
  };
}

describe('IrAccessService', () => {
  let repo: ReturnType<typeof fakeRepo>;
  let svc: IrAccessService;
  const ds = { query: jest.fn() };
  beforeEach(() => { ds.query.mockClear(); repo = fakeRepo(); svc = new IrAccessService(repo as any, ds as any); });

  it('creates its table if missing', async () => {
    await svc.onModuleInit();
    expect(ds.query.mock.calls[0][0]).toMatch(/CREATE TABLE IF NOT EXISTS ir_access_key/);
  });

  it('create returns the key once and stores only its hash', async () => {
    const { key } = await svc.create();
    expect(key).toMatch(/^ir_[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(repo.row())).not.toContain(key);
  });

  it('verify accepts the current key and records its use', async () => {
    const { key } = await svc.create();
    expect(repo.row().lastUsedAt).toBeNull();
    await expect(svc.verify(key)).resolves.toBe(true);
    expect(repo.row().lastUsedAt).toBeInstanceOf(Date);
  });

  it('verify rejects missing, wrong, replaced and revoked keys', async () => {
    await expect(svc.verify('ir_anything')).resolves.toBe(false);
    const { key: old } = await svc.create();
    await expect(svc.verify(undefined)).resolves.toBe(false);
    await expect(svc.verify('')).resolves.toBe(false);
    await expect(svc.verify(old + 'x')).resolves.toBe(false);
    const { key: current } = await svc.create();
    await expect(svc.verify(old)).resolves.toBe(false);
    await expect(svc.verify(current)).resolves.toBe(true);
    await svc.revoke();
    await expect(svc.verify(current)).resolves.toBe(false);
  });

  it('status never exposes the key or its hash', async () => {
    await expect(svc.status()).resolves.toEqual({ active: false, createdAt: null, lastUsedAt: null });
    await svc.create();
    await expect(svc.status()).resolves.toEqual({ active: true, createdAt: expect.any(Date), lastUsedAt: null });
  });
});
