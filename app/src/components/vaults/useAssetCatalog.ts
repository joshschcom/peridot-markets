'use client';
import { useEffect, useMemo, useState } from 'react';
import { network, getDeployments } from '@/lib/peridot/network';
import { MOCK_CUSTOM_TOKENS, readMockState } from '@/lib/peridot/mock';
import { coverageFrom, type FeedCoverage } from '@/lib/vaults/price-sources';
import { loadOracleSnapshots } from '@/lib/vaults/token-intake-client';
import { mergeAssets, type CatalogAsset, type ExtraAsset } from '@/lib/vaults/assets';
import { useAquariusPools } from './useAquariusPools';
import { isBlockedYieldVault } from '@/lib/peridot/blocked';

/** Every asset a user can pick, deduplicated by contract id: known network assets, Aquarius pool tokens, launchpad tokens.
 * Known assets render immediately; pools and launchpad tokens attach when they arrive. */
export function useAssetCatalog(): { assets: CatalogAsset[]; loading: boolean; note: string } {
  const { loading, result } = useAquariusPools();
  const [launched, setLaunched] = useState<ExtraAsset[]>([]);
  const [feeds, setFeeds] = useState<FeedCoverage | undefined>();
  useEffect(() => {
    if (network.useMocks) return;
    let cancelled = false;
    loadOracleSnapshots().then(s => { if (!cancelled && s.length) setFeeds(coverageFrom(s)); }).catch(() => { /* badges stay on "verify" */ });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (network.useMocks) return;
    let cancelled = false;
    import('@/lib/launchpad/client').then(async ({ listLaunches, listPlainTokens }) => {
      const [curves, plain] = await Promise.all([listLaunches().catch(() => []), listPlainTokens().catch(() => [])]);
      if (cancelled) return;
      setLaunched([...curves.map(l => ({ address: l.token, symbol: l.symbol, name: l.name, decimals: 7, origin: 'launchpad' as const })), ...plain.map(t => ({ address: t.token, symbol: t.symbol, name: t.name, decimals: 7, origin: 'launchpad' as const }))].reverse());
    }).catch(() => { /* The launchpad is optional on this network. */ });
    return () => { cancelled = true; };
  }, []);
  const assets = useMemo(() => {
    let vaultKeys: string[] = [];
    // Manifest entries whose vault is on the app blocklist (lib/peridot/blocked.ts) do not earn a "Vault available" badge.
    try { const d = getDeployments().external?.defindex_vaults; if (d && typeof d === 'object') vaultKeys = Object.entries(d as Record<string, unknown>).filter(([, v]) => typeof v !== 'string' || !isBlockedYieldVault(v)).map(([k]) => k); } catch { /* no manifest */ }
    if (network.useMocks) {
      const state = readMockState();
      const demo: ExtraAsset[] = Object.entries(MOCK_CUSTOM_TOKENS).map(([address, t]) => ({ address, symbol: t.symbol, name: t.name, decimals: t.decimals, origin: 'demo' }));
      return mergeAssets(network.name, { pools: result?.pools ?? [], extra: demo, vaultKeys, allow: new Set([...Object.keys(state.tokens), ...Object.keys(MOCK_CUSTOM_TOKENS)]) });
    }
    return mergeAssets(network.name, { pools: result?.pools ?? [], extra: launched, vaultKeys, feeds });
  }, [result, launched, feeds]);
  const note = loading && !result ? 'Loading Aquarius pools...' : result?.primary === 'demo' ? 'Demo data.' : '';
  return { assets, loading: loading && !result, note };
}
