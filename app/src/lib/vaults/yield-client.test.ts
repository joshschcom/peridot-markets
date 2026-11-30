import test from 'node:test';
import assert from 'node:assert/strict';

// Demo mode keeps any regression from reaching an RPC; the blocklist check must answer before the demo short-circuit.
process.env.NEXT_PUBLIC_USE_MOCKS = 'true';
process.env.NEXT_PUBLIC_NETWORK = 'mainnet';

test('a blocked DeFindex vault is never quoted, even when passed explicitly', async () => {
  const { quoteDefindex, quoteVenue } = await import('./yield-client');
  const { BLOCKED_YIELD_VAULTS } = await import('@/lib/peridot/blocked');
  const xlm = 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA';
  for (const q of [await quoteDefindex(xlm, BLOCKED_YIELD_VAULTS[0]), await quoteVenue('defindex', { token: xlm, vault: BLOCKED_YIELD_VAULTS[0] })]) {
    assert.equal(q.kind, 'na');
    assert.match(q.reason ?? '', /discontinued/);
  }
});
