import test from 'node:test';
import assert from 'node:assert/strict';
import { requireToken } from '../lib/auth.js';

const call = (mw, req) => {
  let status = 200, passed = false;
  const res = { status(s) { status = s; return this; }, json() { return this; } };
  mw({ headers: {}, socket: { remoteAddress: '127.0.0.1' }, ...req }, res, () => { passed = true; });
  return passed ? 'pass' : status;
};

test('token required when set', () => {
  const mw = requireToken('secret-token');
  assert.equal(call(mw, {}), 401);
  assert.equal(call(mw, { headers: { authorization: 'Bearer wrong-token!' } }), 401);
  assert.equal(call(mw, { headers: { authorization: 'Bearer secret-token' } }), 'pass');
  assert.equal(call(mw, { headers: { cookie: 'a=b; kk_token=secret-token' } }), 'pass');
});

test('without a token only direct local requests pass', () => {
  const mw = requireToken('');
  assert.equal(call(mw, {}), 'pass');
  assert.equal(call(mw, { headers: { 'cf-connecting-ip': '1.2.3.4' } }), 401);
  assert.equal(call(mw, { headers: { 'x-forwarded-for': '1.2.3.4' } }), 401);
  assert.equal(call(mw, { socket: { remoteAddress: '10.0.0.5' } }), 401);
});
