/** App-side blocklist for discontinued markets and yield vaults. Pure data plus filters, node-testable, no chain reads.
 *
 * This is an app-only control: nothing here changes on-chain state. Deployment manifests and the DeFindex defaults keep
 * their history; lookups filter through this module instead.
 *
 * Reason (2026-11-30): the Peridot XLM DeFindex vault CCB2AR5X...E6GK is marked compromised and the DeFindex
 * integration discontinued in our records (it is on the do-not-invoke list). The group 1
 * ("Meridian") XLM market CCK7R22G...SNXI is still attached to it, so the app:
 *   - removes that market from every group list and the group dashboard for wallets without a balance in it;
 *   - shows it to existing holders only as "discontinued, withdraw or repay only" and refuses supply, borrow and
 *     enable-collateral for it;
 *   - never offers, quotes, validates or reads the vault directly. */

export type LendingAction = 'Supply' | 'Withdraw' | 'Borrow' | 'Repay' | 'Enable collateral';

export interface BlockedMarket { market: string; groupId: number; symbol: string; reason: string }

export const BLOCKED_MARKETS: readonly BlockedMarket[] = [
  { market: 'CCK7R22G3HOZDJXU6DVDEXK4HZ6AS3DHHFCAFOMY22XQEA3DJHRRSNXI', groupId: 1, symbol: 'XLM', reason: 'routes into the discontinued Peridot XLM DeFindex vault' },
];

export const BLOCKED_YIELD_VAULTS: readonly string[] = [
  'CCB2AR5X3KP4WQKE7HNSUSDS7SHFMC2WPVSZ2ZXJ6DHXOKHFFKOZE6GK', // Peridot XLM DeFindex vault, compromised / discontinued
];

const blockedMarketIds = new Set(BLOCKED_MARKETS.map(m => m.market));
const blockedVaultIds = new Set(BLOCKED_YIELD_VAULTS);

export const isBlockedMarket = (market: string | null | undefined): boolean => !!market && blockedMarketIds.has(market);
export const isBlockedYieldVault = (vault: string | null | undefined): boolean => !!vault && blockedVaultIds.has(vault);

/** Actions still offered on a blocked market: only ways to exit an existing position. */
export const EXIT_ONLY_ACTIONS: readonly LendingAction[] = ['Withdraw', 'Repay'];
export function isActionAllowed(market: string, action: LendingAction): boolean {
  return !isBlockedMarket(market) || EXIT_ONLY_ACTIONS.includes(action);
}

/** The group with blocked markets removed from its market list. Other fields are untouched. */
export function withoutBlockedMarkets<G extends { markets: readonly string[] }>(group: G): G {
  return group.markets.some(isBlockedMarket) ? { ...group, markets: group.markets.filter(m => !isBlockedMarket(m)) } : group;
}

/** Blocked markets that a group lists, for a notice on that group's page. */
export function blockedMarketsIn(group: { markets: readonly string[] }): BlockedMarket[] {
  return BLOCKED_MARKETS.filter(b => group.markets.includes(b.market));
}

/** A blocked market stays visible only to a wallet that still has a balance or debt to exit. */
export function keepMarketView(view: { address: string; receiptBalance: bigint; debt: bigint }): boolean {
  return !isBlockedMarket(view.address) || view.receiptBalance > 0n || view.debt > 0n;
}
