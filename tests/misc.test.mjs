import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSize, human, transferTime } from '../assets/js/lib/bytes.js';
import { parseTime, isoUtc } from '../assets/js/lib/epoch.js';
import { encode, decode, peekJwt } from '../assets/js/lib/encode.js';
import { password, randomInt, entropyBits, uuidV4, uuidV7, inspectUuid, pool } from '../assets/js/lib/secrets.js';
import { webcrypto } from 'node:crypto';

const fill = (b) => webcrypto.getRandomValues(b);

test('sizes', () => {
  assert.equal(parseSize('1.5 GB'), 1.5e9);
  assert.equal(parseSize('1 GiB'), 1073741824);
  assert.equal(parseSize('10G'), 10 * 1024 ** 3);
  assert.equal(parseSize('100 Mbit'), 12.5e6);
  assert.equal(parseSize('1,024'), 1024);
  assert.equal(typeof parseSize('5 parsecs'), 'string');
  assert.equal(human(1e12, true), '931.32 GiB');
  assert.equal(human(1536, false), '1.54 kB');
  assert.equal(transferTime(1e9, 1e9), '8 s');
  assert.equal(transferTime(1e12, 1e8), '22 h 13 min');
});

test('timestamps', () => {
  assert.deepEqual(parseTime('1700000000'), { ms: 1.7e12, read: 'seconds' });
  assert.equal(parseTime('1700000000123').read, 'milliseconds');
  assert.equal(parseTime('1700000000123456').read, 'microseconds');
  assert.equal(parseTime('1700000000123456789').read, 'nanoseconds');
  assert.equal(isoUtc(parseTime('2026-12-16T00:00:00Z').ms), '2026-12-16T00:00:00Z');
  assert.equal(isoUtc(0), '1970-01-01T00:00:00Z');
  assert.equal(typeof parseTime('yesterday-ish'), 'string');
});

test('encodings round-trip, UTF-8 included', () => {
  const text = 'नमस्ते, Darwin 🌏 & a/b?c=d';
  for (const c of ['base64', 'base64url', 'url', 'hex']) assert.equal(decode(c, encode(c, text)), text, c);
  assert.equal(encode('base64', 'hi'), 'aGk=');
  assert.equal(encode('base64url', 'hi?>'), 'aGk_Pg');
  assert.equal(decode('base64', 'aGk'), 'hi');
  assert.equal(decode('hex', '0x68:69'), 'hi');
  assert.throws(() => decode('base64', 'a$b'), /valid Base64/);
  assert.throws(() => decode('hex', 'abc'), /even/);
  assert.throws(() => decode('url', '%zz'), /hex digits/);
  const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig';
  assert.match(peekJwt(jwt).payload, /1234567890/);
});

test('passwords', () => {
  const groups = pool(['lower', 'upper', 'digits', 'symbols'], true);
  assert.ok(!groups.join('').includes('O') && !groups.join('').includes('1'));
  for (let i = 0; i < 50; i++) {
    const p = password(12, groups, fill);
    assert.equal(p.length, 12);
    for (const g of groups) assert.ok([...p].some((c) => g.includes(c)), `${p} misses a set`);
  }
  const counts = new Array(6).fill(0);
  for (let i = 0; i < 6000; i++) counts[randomInt(6, fill)]++;
  assert.ok(counts.every((n) => n > 850 && n < 1150), counts.join());
  assert.equal(Math.round(entropyBits(20, 94)), 131);
});

test('uuids', () => {
  const v4 = uuidV4(fill);
  assert.match(v4, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(inspectUuid(v4).version, 4);
  const ms = Date.UTC(2026, 11, 16, 7, 52);
  const v7 = uuidV7(ms, fill);
  assert.equal(inspectUuid(v7).version, 7);
  assert.equal(inspectUuid(v7).ms, ms);
  assert.ok(uuidV7(ms, fill) < uuidV7(ms + 1, fill));
  // v1 example from RFC 9562 appendix A.1: 2022-02-22T19:22:22Z
  assert.equal(new Date(inspectUuid('C232AB00-9414-11EC-B3C8-9F6BDECED846').ms).toISOString(), '2022-02-22T19:22:22.000Z');
  assert.equal(inspectUuid('00000000-0000-0000-0000-000000000000').version, 0);
  assert.equal(typeof inspectUuid('not-a-uuid'), 'string');
});
