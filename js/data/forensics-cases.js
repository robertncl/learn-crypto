/* Made-up cases for Module 14. Wording is in js/i18n/en.js (in.<id>.*, tr.<id>.note);
   the evidence is shown as an explorer would print it, in every language. */

export const CAUSES = ['approval', 'key', 'flaw', 'admin'];

/* Each case's id is also its cause. */
export const INCIDENTS = [
  {
    id: 'key',
    evidence: `14:02:11  from 0x41c7…9e02 (victim)  →  0xb3f0…71dd   ETH    18.4
14:02:23  from 0x41c7…9e02 (victim)  →  0xb3f0…71dd   USDC   52,000
14:02:35  from 0x41c7…9e02 (victim)  →  0xb3f0…71dd   LINK   3,150

Every transaction: signed by the victim’s own address
Same minute: 2 more addresses from the same seed phrase emptied`,
  },
  {
    id: 'flaw',
    evidence: `One transaction, sent by 0x8d2e…04bb (created 9 minutes earlier)

 1  FlashLoan   Lender → 0x8d2e contract       20,000,000 USDC
 2  Swap        USDC → TKN                     TKN price × 14
 3  Deposit     0x8d2e contract → Protocol     TKN as collateral
 4  Borrow      Protocol → 0x8d2e contract     6,300 ETH
 5  Repay       0x8d2e contract → Lender       20,010,000 USDC`,
  },
  {
    id: 'approval',
    evidence: `3 weeks ago  victim calls  USDC.approve(0xd4a1…c3f8, unlimited)

Today        0xd4a1…c3f8 calls  USDC.transferFrom(
               victim, 0x5e77…20ab, 48,200)

Victim’s ETH and other tokens: untouched
Same spender today: 212 other owners`,
  },
  {
    id: 'admin',
    evidence: `09:14:47  ProxyAdmin owner 0x77aa…1b0c calls  upgradeTo(0xe19d…5f60)
09:14:47  Event  Upgraded(implementation: 0xe19d…5f60)
09:15:11  0xc05b…88e4 calls  sweep()   →   4,100 ETH leave the vault

0xe19d…5f60: source not verified, deployed 09:13:59
Team’s release calendar: no upgrade planned`,
  },
];

export const ACTIONS = ['follow', 'freeze', 'watch', 'cross', 'mixer'];

/* The trail of one theft, amounts in ETH (network fees ignored). `to` lists where an address sent
   its money; an address with no `to` is as far as this chain takes you. */
export const TRAIL = {
  start: { address: '0xbad1…6f3c', amount: 1000, action: 'follow', to: ['a', 'b'] },
  a: { address: '0x2c90…d17e', amount: 600, action: 'follow', to: ['cex1', 'a2'] },
  b: { address: '0x9e4b…03a5', amount: 400, action: 'follow', to: ['bridge', 'b2'] },
  cex1: { address: '0x51f8…aa29', amount: 50, action: 'freeze' },
  a2: { address: '0x7703…e8c4', amount: 550, action: 'follow', to: ['mixer', 'hold'] },
  bridge: { address: '0xb21d…4c70', amount: 250, action: 'cross' },
  b2: { address: '0xf06a…92b1', amount: 150, action: 'follow', to: ['cex2'] },
  mixer: { address: '0x10de…7b7b', amount: 300, action: 'mixer' },
  hold: { address: '0x3a5c…c60d', amount: 250, action: 'watch' },
  cex2: { address: '0xcc17…5d82', amount: 150, action: 'freeze' },
};

/* Bitcoin transactions for the clustering demo. A–E belong to the suspect, P and Q to strangers. */
export const SUSPECT = ['A', 'B', 'C', 'D', 'E'];
export const BTC_TXS = [
  { inputs: ['A', 'B'], change: 'C', in: [['A', 0.7], ['B', 0.5]], out: [['shop', 1], ['C', 0.1998]] },
  { inputs: ['C', 'D'], change: 'E', in: [['C', 0.1998], ['D', 0.4006]], out: [['exchange', 0.5], ['E', 0.1002]] },
  { inputs: ['E', 'P', 'Q'], coinjoin: true, in: [['E', 0.1002], ['P', 0.1002], ['Q', 0.1002]], out: [['?', 0.1], ['?', 0.1], ['?', 0.1]] },
];
