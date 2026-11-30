import test from 'node:test';
import assert from 'node:assert/strict';
import { StrKey } from '@stellar/stellar-sdk';
import { BLOCKED_MARKETS, BLOCKED_YIELD_VAULTS, blockedMarketsIn, isActionAllowed, isBlockedMarket, isBlockedYieldVault, keepMarketView, withoutBlockedMarkets } from './blocked';
import mainnet from './deployments/mainnet.json';

const G1_XLM = 'CCK7R22G3HOZDJXU6DVDEXK4HZ6AS3DHHFCAFOMY22XQEA3DJHRRSNXI';
const G1_USDC = 'CCZHYRBCNKB5F3RPMD4VV747NIV6QFJ4EBZLPWDSQWHNNKYDO62OVIRM';
const DEFINDEX_XLM = 'CCB2AR5X3KP4WQKE7HNSUSDS7SHFMC2WPVSZ2ZXJ6DHXOKHFFKOZE6GK';

test('blocklist holds the group 1 XLM market and the Peridot XLM DeFindex vault, as valid contract ids', () => {
  assert.ok(isBlockedMarket(G1_XLM));
  assert.ok(isBlockedYieldVault(DEFINDEX_XLM));
  assert.ok(!isBlockedMarket(G1_USDC));
  assert.ok(!isBlockedMarket(DEFINDEX_XLM));
  assert.ok(!isBlockedYieldVault(G1_XLM));
  assert.ok(!isBlockedMarket(undefined) && !isBlockedMarket(null) && !isBlockedMarket(''));
  assert.ok(!isBlockedYieldVault(undefined) && !isBlockedYieldVault(''));
  for (const id of [...BLOCKED_MARKETS.map(b => b.market), ...BLOCKED_YIELD_VAULTS]) assert.ok(StrKey.isValidContract(id), id);
  assert.equal(BLOCKED_MARKETS[0].groupId, 1);
});

test('the blocked ids are the ones the manifest still records (history kept, not deleted)', () => {
  assert.equal(mainnet.demo.markets.XLM, G1_XLM);
  assert.equal(mainnet.external.defindex_vaults.XLM, DEFINDEX_XLM);
});

test('withoutBlockedMarkets removes only blocked markets and keeps the rest of the group', () => {
  const group = { id: 1, name: 'Meridian', markets: [G1_USDC, G1_XLM] };
  const visible = withoutBlockedMarkets(group);
  assert.deepEqual(visible.markets, [G1_USDC]);
  assert.equal(visible.name, 'Meridian');
  assert.deepEqual(group.markets, [G1_USDC, G1_XLM], 'input is not mutated');
  const clean = { id: 3, markets: [G1_USDC] };
  assert.equal(withoutBlockedMarkets(clean), clean, 'groups without blocked markets are returned as is');
  assert.deepEqual(blockedMarketsIn(group).map(b => b.market), [G1_XLM]);
  assert.deepEqual(blockedMarketsIn(clean), []);
});

test('a blocked market allows only withdraw and repay; other markets allow everything', () => {
  for (const a of ['Supply', 'Borrow', 'Enable collateral'] as const) assert.equal(isActionAllowed(G1_XLM, a), false, a);
  for (const a of ['Withdraw', 'Repay'] as const) assert.equal(isActionAllowed(G1_XLM, a), true, a);
  for (const a of ['Supply', 'Withdraw', 'Borrow', 'Repay', 'Enable collateral'] as const) assert.equal(isActionAllowed(G1_USDC, a), true, a);
});

test('a blocked market view is kept only for a wallet with a balance or debt to exit', () => {
  assert.equal(keepMarketView({ address: G1_XLM, receiptBalance: 0n, debt: 0n }), false);
  assert.equal(keepMarketView({ address: G1_XLM, receiptBalance: 1n, debt: 0n }), true);
  assert.equal(keepMarketView({ address: G1_XLM, receiptBalance: 0n, debt: 1n }), true);
  assert.equal(keepMarketView({ address: G1_USDC, receiptBalance: 0n, debt: 0n }), true);
});
