import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toOctal, fromOctal, toSymbolic, fromSymbolic, applySymbolic, toAssign } from '../assets/js/lib/chmod.js';

test('octal and symbolic agree', () => {
  for (const [o, s] of [['755', 'rwxr-xr-x'], ['644', 'rw-r--r--'], ['600', 'rw-------'], ['4755', 'rwsr-xr-x'], ['2750', 'rwxr-s---'], ['1777', 'rwxrwxrwt'], ['1776', 'rwxrwxrwT'], ['4644', 'rwSr--r--']]) {
    assert.equal(toSymbolic(fromOctal(o)), s, o);
    assert.equal(toOctal(fromSymbolic(s)), o, s);
  }
  assert.equal(fromSymbolic('-rwxr-xr-x'), 0o755);
  assert.equal(fromSymbolic('drwxr-xr-x.'), 0o755);
  assert.equal(fromOctal('8'), null);
  assert.equal(toOctal(0o7), '007');
});

test('symbolic changes', () => {
  assert.equal(applySymbolic(0o644, 'u+x'), 0o744);
  assert.equal(applySymbolic(0o777, 'go-w'), 0o755);
  assert.equal(applySymbolic(0o000, 'a=r,u+w'), 0o644);
  assert.equal(applySymbolic(0o644, '+x'), 0o755);
  assert.equal(applySymbolic(0o755, 'u+s'), 0o4755);
  assert.equal(applySymbolic(0o777, '+t'), 0o1777);
  assert.equal(applySymbolic(0o4755, 'u=rwx'), 0o755);
  assert.equal(applySymbolic(0o740, 'o=g'), 0o744);
  assert.equal(applySymbolic(0o644, 'a+X'), 0o644);
  assert.equal(applySymbolic(0o744, 'a+X'), 0o755);
  assert.equal(applySymbolic(0o644, 'u+x-w'), 0o544);
  assert.equal(typeof applySymbolic(0o644, 'u*x'), 'string');
  assert.equal(typeof applySymbolic(0o644, 'u'), 'string');
});

test('assignment form', () => {
  assert.equal(toAssign(0o755), 'u=rwx,g=rx,o=rx');
  assert.equal(toAssign(0o1777), 'u=rwx,g=rwx,o=rwxt');
  assert.equal(toAssign(0o600), 'u=rw,g=,o=');
});
