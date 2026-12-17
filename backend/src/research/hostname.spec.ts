import { BadRequestException } from '@nestjs/common';
import { normalizeHostname } from './hostname';

describe('normalizeHostname', () => {
  it('lowercases and strips port and trailing dot', () => {
    expect(normalizeHostname('  Foo.Example.com:443.')).toBe('foo.example.com');
    expect(normalizeHostname('Foo.Example.com.:443')).toBe('foo.example.com');
  });
  it('rejects invalid names', () => {
    expect(() => normalizeHostname('bad host')).toThrow(BadRequestException);
    expect(() => normalizeHostname('')).toThrow(BadRequestException);
    expect(() => normalizeHostname('-a.com')).toThrow(BadRequestException);
  });
});
