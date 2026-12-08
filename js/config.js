/* ===================== NYXEN SETTINGS ===================== */
window.NYXEN = {
  /* privyAppId: App ID from https://dashboard.privy.io . Set = "Connect wallet" uses Privy
     (email, Google or any wallet). Empty = browser wallet (MetaMask, Rabby, …) directly.
     In the Privy dashboard, allow chain 99901 (Elysium) for this app. */
  privyAppId: 'cmwlqubz6019o0hlbdycv7smw',
  /* builderCode: your Montra builder code (3-32 chars: a-z, 0-9, dashes). Register it first at
     https://montramarkets.xyz/builders/join with the wallet that should be paid. Every launch from
     this site carries it, and Montra pays you a share of the trading fees of those tokens. */
  builderCode: 'nyxen',
  x: 'https://x.com/nyxenpadxyz',
  telegram: 'https://t.me/nyxenpadxyz',
  telegramChat: 'https://t.me/useNyxen',
  /* ca: your $NYXEN contract. Empty shows "Soon" in the menu. */
  ca: '',
  /* rpc: optional. Your own Elysium RPC (Alchemy, QuickNode, …) is tried first. */
  rpc: '',
  preview: false
};
