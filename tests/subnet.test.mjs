import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIPv4, fmtIPv4, parseCidr, subnet, prefixFromMask, split, addressKind } from '../assets/js/lib/subnet.js';

test('parses and formats addresses', () => {
  assert.equal(fmtIPv4(parseIPv4('192.168.1.10')), '192.168.1.10');
  assert.equal(parseIPv4('255.255.255.255'), 0xffffffff);
  for (const bad of ['256.1.1.1', '1.2.3', '1.2.3.4.5', '01.2.3.4', 'a.b.c.d', '']) assert.equal(parseIPv4(bad), null, bad);
});

test('reads every input style', () => {
  assert.deepEqual(parseCidr('10.0.0.5/24'), { ip: parseIPv4('10.0.0.5'), prefix: 24 });
  assert.deepEqual(parseCidr('10.0.0.5 255.255.255.192'), { ip: parseIPv4('10.0.0.5'), prefix: 26 });
  assert.deepEqual(parseCidr('10.0.0.5/255.255.0.0'), { ip: parseIPv4('10.0.0.5'), prefix: 16 });
  assert.deepEqual(parseCidr('10.0.0.5'), { ip: parseIPv4('10.0.0.5'), prefix: 32 });
  assert.equal(typeof parseCidr('10.0.0.5/33'), 'string');
  assert.equal(typeof parseCidr('10.0.0.5 255.0.255.0'), 'string');
});

test('a /24', () => {
  const s = subnet(parseIPv4('192.168.1.10'), 24);
  assert.equal(fmtIPv4(s.network), '192.168.1.0');
  assert.equal(fmtIPv4(s.broadcast), '192.168.1.255');
  assert.equal(fmtIPv4(s.mask), '255.255.255.0');
  assert.equal(fmtIPv4(s.wildcard), '0.0.0.255');
  assert.equal(fmtIPv4(s.first), '192.168.1.1');
  assert.equal(fmtIPv4(s.last), '192.168.1.254');
  assert.equal(s.usable, 254);
  assert.equal(s.kind, 'Private (RFC 1918)');
});

test('edge prefixes', () => {
  const s0 = subnet(parseIPv4('8.8.8.8'), 0);
  assert.equal(s0.total, 4294967296);
  assert.equal(fmtIPv4(s0.broadcast), '255.255.255.255');
  const s31 = subnet(parseIPv4('10.0.0.1'), 31);
  assert.equal(s31.usable, 2);
  assert.equal(fmtIPv4(s31.first), '10.0.0.0');
  const s32 = subnet(parseIPv4('10.0.0.1'), 32);
  assert.equal(s32.usable, 1);
  assert.equal(prefixFromMask(parseIPv4('255.255.240.0')), 20);
});

test('splits and classifies', () => {
  const r = split(parseIPv4('192.168.1.0'), 24, 26);
  assert.equal(r.count, 4);
  assert.deepEqual(r.nets.map(fmtIPv4), ['192.168.1.0', '192.168.1.64', '192.168.1.128', '192.168.1.192']);
  assert.equal(addressKind(parseIPv4('100.64.3.1')), 'Carrier-grade NAT (RFC 6598)');
  assert.equal(addressKind(parseIPv4('172.32.0.1')), 'Public');
  assert.equal(addressKind(parseIPv4('172.31.255.1')), 'Private (RFC 1918)');
});
