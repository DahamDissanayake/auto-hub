import { BadRequestException } from '@nestjs/common';

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeHostname(raw: string): string {
  let h = (raw ?? '').trim().toLowerCase();
  h = h.replace(/\.$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  if (!h || h.length > 253 || !h.split('.').every((l) => LABEL.test(l))) {
    throw new BadRequestException('Invalid hostname');
  }
  return h;
}
