import { EventEmitter } from 'events';
import { Logger } from '@nestjs/common';
import { ImapPollerService } from './imap-poller.service';

type Script = (client: FakeImapFlow) => AsyncGenerator<any>;

// Stands in for the real client: same emitter behaviour, no network.
class FakeImapFlow extends EventEmitter {
  static created: FakeImapFlow[] = [];
  static script: Script;
  static connectError: Error | null = null;
  release = jest.fn();
  close = jest.fn();
  logout = jest.fn(async () => { this.emit('close'); });
  listenersAtConnect = 0;

  constructor(public options: any) {
    super();
    FakeImapFlow.created.push(this);
  }
  async connect() {
    this.listenersAtConnect = this.listenerCount('error');
    if (FakeImapFlow.connectError) throw FakeImapFlow.connectError;
  }
  async getMailboxLock() { return { release: this.release }; }
  async search() { return [1, 2]; }
  fetch() { return FakeImapFlow.script(this); }
}

jest.mock('imapflow', () => ({
  get ImapFlow() { return FakeImapFlow; },
}));

const reply = (inReplyTo: string) => ({ envelope: { inReplyTo } });
const never = () => new Promise<void>(() => {});

describe('ImapPollerService', () => {
  let logs: { id: number; messageId: string; repliedAt: Date | null }[];
  let accounts: { id: number; email: string; smtpUser: string | null }[];
  let logRepo: { find: jest.Mock; update: jest.Mock };
  let accountRepo: { find: jest.Mock };
  let service: ImapPollerService;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    FakeImapFlow.created = [];
    FakeImapFlow.connectError = null;
    FakeImapFlow.script = async function* () { yield reply('<a@x>'); yield reply('<b@x>'); };
    logs = [
      { id: 1, messageId: '<a@x>', repliedAt: null },
      { id: 2, messageId: '<b@x>', repliedAt: null },
    ];
    accounts = [{ id: 1, email: 'one@x', smtpUser: null }];
    logRepo = {
      find: jest.fn(async () => logs.filter(l => !l.repliedAt).map(l => ({ ...l }))),
      update: jest.fn(async (where: any, patch: any) => {
        Object.assign(logs.find(l => l.id === (where.id ?? where)), patch);
      }),
    };
    accountRepo = { find: jest.fn(async () => accounts) };
    service = new ImapPollerService(
      logRepo as any,
      accountRepo as any,
      { getDecrypted: async () => ({ appPassword: 'secret' }) } as any,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('marks replies, then releases the lock and logs out', async () => {
    await service.pollAll();
    expect(logs.every(l => l.repliedAt)).toBe(true);
    const [client] = FakeImapFlow.created;
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(client.logout).toHaveBeenCalledTimes(1);
  });

  it('survives an error event emitted outside any await, during and after a poll', async () => {
    FakeImapFlow.script = async function* (client) {
      // Emitted from a bare callback, as a socket does: unhandled, it kills the process.
      setImmediate(() => client.emit('error', new Error('Connection not available')));
      await never();
    };
    await service.pollAll();

    const [client] = FakeImapFlow.created;
    expect(client.listenersAtConnect).toBeGreaterThan(0);
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(client.close).toHaveBeenCalled();
    expect(() => client.emit('error', new Error('late error'))).not.toThrow();
  });

  it('ends the poll when the connection closes without an error event', async () => {
    FakeImapFlow.script = async function* (client) {
      setImmediate(() => client.emit('close'));
      await never();
    };
    await expect(service.pollInbox(1, 'one@x')).rejects.toThrow('closed');
  });

  it('closes the client when connecting fails', async () => {
    FakeImapFlow.connectError = new Error('Invalid credentials');
    await expect(service.pollInbox(1, 'one@x')).rejects.toThrow('Invalid credentials');
    expect(FakeImapFlow.created[0].close).toHaveBeenCalled();
  });

  it('a dropped connection fails only that account', async () => {
    accounts.push({ id: 2, email: 'two@x', smtpUser: null });
    FakeImapFlow.script = async function* (client) {
      if (client.options.auth.user === 'one@x') {
        setImmediate(() => client.emit('error', new Error('Connection not available')));
        await never();
      }
      yield reply('<a@x>');
    };
    await service.pollAll();
    expect(FakeImapFlow.created).toHaveLength(2);
    expect(logs[0].repliedAt).not.toBeNull();
  });

  it('a poll cut off half way neither loses nor double-counts replies', async () => {
    const full = FakeImapFlow.script;
    FakeImapFlow.script = async function* (client) {
      yield reply('<a@x>');
      setImmediate(() => client.emit('error', new Error('Connection not available')));
      await never();
    };
    await service.pollAll();
    const firstReply = logs[0].repliedAt;
    expect(firstReply).not.toBeNull();
    expect(logs[1].repliedAt).toBeNull();

    FakeImapFlow.script = full;
    await service.pollAll();
    expect(logs[0].repliedAt).toBe(firstReply);
    expect(logs[1].repliedAt).not.toBeNull();
    expect(logRepo.update).toHaveBeenCalledTimes(2);
  });

  it('only ever sets repliedAt on a log that has none', async () => {
    await service.pollAll();
    for (const [where] of logRepo.update.mock.calls) {
      expect(where).toEqual({ id: expect.any(Number), repliedAt: expect.objectContaining({ _type: 'isNull' }) });
    }
  });

  it('does not start a poll while another is running', async () => {
    let finish: () => void;
    const gate = new Promise<void>(r => { finish = r; });
    FakeImapFlow.script = async function* () { await gate; yield reply('<a@x>'); };
    const first = service.pollAll();
    await service.pollAll();
    expect(accountRepo.find).toHaveBeenCalledTimes(1);
    finish();
    await first;
    await service.pollAll();
    expect(accountRepo.find).toHaveBeenCalledTimes(2);
  });

  it('retries on the next run, then backs off, and resets after a success', async () => {
    FakeImapFlow.connectError = new Error('down');
    const attempts: number[] = [];
    for (let run = 1; run <= 45; run++) {
      const before = FakeImapFlow.created.length;
      await service.pollAll();
      if (FakeImapFlow.created.length > before) attempts.push(run);
    }
    // Waits of 1, 2, 4, 8, then at most 12 runs (one hour).
    expect(attempts).toEqual([1, 2, 4, 8, 16, 28, 40]);

    FakeImapFlow.connectError = null;
    FakeImapFlow.script = async function* () {};
    for (let run = 46; run <= 52; run++) await service.pollAll();
    const recovered = FakeImapFlow.created.length;
    await service.pollAll();
    expect(FakeImapFlow.created).toHaveLength(recovered + 1);
  });

  it('does not reject when the account list cannot be read', async () => {
    accountRepo.find.mockRejectedValueOnce(new Error('database is locked'));
    await expect(service.pollAll()).resolves.toBeUndefined();
  });
});
