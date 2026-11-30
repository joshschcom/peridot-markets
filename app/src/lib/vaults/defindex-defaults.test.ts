import test from 'node:test';
import assert from 'node:assert/strict';
import { StrKey } from '@stellar/stellar-sdk';
import { DEFINDEX_DEFAULTS, DEFINDEX_SYMBOLS, defaultDefindexVault, defaultDefindexVaultBySymbol, defindexUnavailableReason, offeredDefindexDefaults } from './defindex-defaults';
import { isBlockedYieldVault } from '@/lib/peridot/blocked';
import mainnet from '@/lib/peridot/deployments/mainnet.json';

const XLM = 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA';

test('mainnet has exactly one valid vault per supported token, each with a source note', () => {
  const list = DEFINDEX_DEFAULTS.mainnet;
  assert.deepEqual(list.map(d => d.symbol), DEFINDEX_SYMBOLS);
  for (const d of list) {
    assert.ok(StrKey.isValidContract(d.vault), d.vault);
    assert.ok(StrKey.isValidContract(d.token), d.token);
    assert.match(d.source, /addresses\.md/);
  }
  assert.equal(new Set(list.map(d => d.vault)).size, list.length);
  assert.equal(new Set(list.map(d => d.token)).size, list.length);
});

test('the XLM entry keeps its manifest history but is blocked and never offered', () => {
  const manifest = (mainnet as { external: { defindex_vaults: Record<string, string>; xlm: string; usdc: string } }).external;
  // History is kept: the data row still matches the manifest.
  assert.equal(DEFINDEX_DEFAULTS.mainnet.find(d => d.symbol === 'XLM')?.vault, manifest.defindex_vaults.XLM);
  assert.ok(isBlockedYieldVault(manifest.defindex_vaults.XLM));
  // Lookups never return it, by token or by symbol.
  assert.equal(defaultDefindexVault('mainnet', XLM), undefined);
  assert.equal(defaultDefindexVault('mainnet', manifest.xlm), undefined);
  assert.equal(defaultDefindexVaultBySymbol('mainnet', 'xlm'), undefined);
  assert.ok(offeredDefindexDefaults('mainnet').every(d => !isBlockedYieldVault(d.vault)));
  assert.deepEqual(offeredDefindexDefaults('mainnet').map(d => d.symbol), ['USDC', 'EURC']);
  assert.equal(defaultDefindexVault('mainnet', manifest.usdc)?.symbol, 'USDC');
  assert.match(defindexUnavailableReason('mainnet', XLM, 'XLM') ?? '', /XLM DeFindex vault is discontinued/);
  assert.match(defindexUnavailableReason('mainnet', XLM) ?? '', /discontinued/);
});

test('lookups by token and by symbol agree; unknown tokens and testnet are refused with a reason', () => {
  assert.equal(defaultDefindexVaultBySymbol('mainnet', 'usdc')?.vault, defaultDefindexVault('mainnet', 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75')?.vault);
  assert.equal(defaultDefindexVault('mainnet', 'CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR'), undefined);
  assert.equal(defindexUnavailableReason('mainnet', 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75'), null);
  assert.match(defindexUnavailableReason('mainnet', 'CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR', 'PDEMO') ?? '', /PDEMO has no Peridot DeFindex vault/);
  assert.match(defindexUnavailableReason('mainnet', '') ?? '', /Verify a token first/);
  assert.match(defindexUnavailableReason('testnet', XLM) ?? '', /mainnet only/);
  assert.equal(DEFINDEX_DEFAULTS.testnet.length, 0);
});
