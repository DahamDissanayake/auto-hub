import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BadRequestException, ConflictException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { IrService } from './ir.service';
import { IrDeviceService } from './ir-device.service';
import { IrRemote } from './entities/ir-remote.entity';
import { IrButton } from './entities/ir-button.entity';

describe('IrService', () => {
  let service: IrService;
  const remotes = { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), delete: jest.fn(), create: jest.fn((x) => x) };
  const buttons = { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), delete: jest.fn(), create: jest.fn((x) => x) };
  const device = { learn: jest.fn(), send: jest.fn() };
  const ds = { query: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const m = await Test.createTestingModule({
      providers: [
        IrService,
        { provide: getRepositoryToken(IrRemote), useValue: remotes },
        { provide: getRepositoryToken(IrButton), useValue: buttons },
        { provide: IrDeviceService, useValue: device },
        { provide: DataSource, useValue: ds },
      ],
    }).compile();
    service = m.get(IrService);
  });

  it('onModuleInit creates both tables if missing', async () => {
    await service.onModuleInit();
    const sql = ds.query.mock.calls.map((c) => c[0]).join('\n');
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS ir_remotes/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS ir_buttons/);
    expect(sql).toMatch(/ON DELETE CASCADE/);
  });

  it('createRemote trims the name and rejects a duplicate with 400', async () => {
    remotes.findOne.mockResolvedValueOnce(null);
    remotes.save.mockResolvedValue({ id: 'r1', name: 'TV' });
    await service.createRemote('  TV ');
    expect(remotes.save).toHaveBeenCalledWith({ name: 'TV' });
    remotes.findOne.mockResolvedValueOnce({ id: 'r1' });
    await expect(service.createRemote('TV')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createRemote('   ')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('addButton rejects empty or oversized timings and unknown remote', async () => {
    remotes.findOne.mockResolvedValue({ id: 'r1' });
    await expect(service.addButton('r1', { label: 'Power', timings: [] })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.addButton('r1', { label: 'Power', timings: new Array(2001).fill(500) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.addButton('r1', { label: 'Power', timings: [500, -3] })).rejects.toBeInstanceOf(BadRequestException);
    remotes.findOne.mockResolvedValue(null);
    await expect(service.addButton('zz', { label: 'Power', timings: [500] })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('addButton saves with default carrier 38000', async () => {
    remotes.findOne.mockResolvedValue({ id: 'r1' });
    buttons.save.mockResolvedValue({ id: 'b1' });
    await service.addButton('r1', { label: 'Power', timings: [9000, 4500, 560] });
    expect(buttons.save).toHaveBeenCalledWith(
      expect.objectContaining({ remoteId: 'r1', label: 'Power', carrierHz: 38000, timings: [9000, 4500, 560] }));
  });

  it('deleteRemote removes its buttons first', async () => {
    remotes.findOne.mockResolvedValue({ id: 'r1' });
    await service.deleteRemote('r1');
    expect(buttons.delete).toHaveBeenCalledWith({ remoteId: 'r1' });
    expect(remotes.delete).toHaveBeenCalledWith('r1');
  });

  it('send loads the button and transmits it repeat times', async () => {
    buttons.findOne.mockResolvedValue({ id: 'b1', timings: [560, 560, 560], carrierHz: 38000 });
    await service.send('b1', 3);
    expect(device.send).toHaveBeenCalledTimes(3);
    expect(device.send).toHaveBeenCalledWith([560, 560, 560], 38000);
    await expect(service.send('b1', 21)).rejects.toBeInstanceOf(BadRequestException);
    buttons.findOne.mockResolvedValue(null);
    await expect(service.send('nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('learn passes the device timeout error through and returns timings', async () => {
    device.learn.mockResolvedValue([1, 2, 3]);
    await expect(service.learn()).resolves.toEqual({ timings: [1, 2, 3] });
    device.learn.mockRejectedValue(new Error('No IR signal received'));
    await expect(service.learn()).rejects.toThrow('No IR signal received');
  });

  describe('press', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      device.send.mockReset();
      buttons.findOne.mockResolvedValue({ id: 'b1', remoteId: 'r1', label: 'Up', timings: [560], carrierHz: 38000 });
      remotes.findOne.mockResolvedValue({ id: 'r1', name: 'AC' });
    });
    afterEach(() => jest.useRealTimers());

    it('sends once and names the button', async () => {
      await expect(service.press('b1')).resolves.toEqual({ message: 'AC Up sent' });
      expect(device.send).toHaveBeenCalledTimes(1);
      expect(device.send).toHaveBeenCalledWith([560], 38000);
    });

    it('waits while the device is busy', async () => {
      device.send.mockRejectedValueOnce(new ConflictException()).mockRejectedValueOnce(new ConflictException());
      const p = service.press('b1');
      await jest.advanceTimersByTimeAsync(300);
      await expect(p).resolves.toEqual({ message: 'AC Up sent' });
      expect(device.send).toHaveBeenCalledTimes(3);
    });

    it('gives up after 3 seconds', async () => {
      device.send.mockRejectedValue(new ConflictException('IR device busy'));
      let settled = false;
      const p = expect(service.press('b1').finally(() => { settled = true; })).rejects.toBeInstanceOf(ConflictException);
      await jest.advanceTimersByTimeAsync(2800);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(400);
      expect(settled).toBe(true);
      await p;
    });

    it('does not retry other errors', async () => {
      device.send.mockRejectedValue(new ServiceUnavailableException());
      await expect(service.press('b1')).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(device.send).toHaveBeenCalledTimes(1);
    });

    it('reports a deleted button', async () => {
      buttons.findOne.mockResolvedValue(null);
      await expect(service.press('gone')).rejects.toThrow('Button not found');
      expect(device.send).not.toHaveBeenCalled();
    });
  });
});
