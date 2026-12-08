# Nyxen – launchpad on Elysium

```
index.html          markup only
css/style.css       all styles
js/config.js        YOUR SETTINGS (Privy app id, Montra builder code, X, Telegram, $NYXEN CA, RPC)
js/app.js           explore, launch, trade, earnings, routing, intro (Montra contracts + API on Elysium)
js/fx.js            effects: three.js galaxy, GSAP + ScrollTrigger, Lenis, cursor, tilt
logos/              nyxen.webp (nav), nyxen-mark.webp (intro + emblem)
favicon.png
og.png              link preview banner (Telegram, X, Discord, WhatsApp)
vercel.json         makes /launch, /fees and /token/0x… open the site
api/montra.js       Vercel function that forwards photo + token detail uploads to Montra
```

Deploy: push this folder to GitHub and import it in Vercel (framework: Other, no build step).
Edit only js/config.js for keys and links.

Paths start with "/", so open it through a server, not by double-clicking the file:
`npx serve .` then open http://localhost:3000

Link preview: og.png is linked as https://nyxenpad.xyz/og.png in index.html.
If your domain changes, update the og:url / og:image / twitter:image lines.
Telegram caches old previews: send your link to @WebpageBot to refresh it.

How launching works: tokens are created through Montra's LaunchFactory on Elysium. Each token
opens its own Uniswap v4 pool paired with HYPE, so Dexscreener and GMGN can track it.
Trades on the token page go through Montra's LaunchRouter. Creator fees are claimed from the
launch hook on the Earnings page.

Builder code: register `builderCode` (js/config.js) at https://montramarkets.xyz/builders/join
with the wallet that should be paid, BEFORE you announce the site. Only launches made after the
code is registered earn you a share of the trading fees.
