# TechSesh

TechSesh is its own site, the company and the lobby at techsesh.com. It is not a page of SoCleanSocial. The lobby is one page. Pick a room and that room fills the page:

| Room | What it does |
|---|---|
| Lobby | Welcome, doors into News, Market, Jackpot and D-BOT, stories, and a note that sends people to message Dillon |
| Feed | Post with a photo, like, share (copies a link), follow |
| Millionaire Market | Every new 3D design by category, paid with Dbucks, promo points or a free-print voucher. The wallet shows all three. Your first Dbucks purchase adds 100 Dbucks on us |
| Jackpot | The only TechSesh game. A free 4-reel card game that uses TechSesh ticket cards in shiny chrome, over an animated ocean with F1 powerboats racing. Four in a row wins and goes to a multiplier round. Major, Minor and Mini are progressive point jackpots. Four F1 Driver and Alfinito's Cove cards wins the Grand: a free print. Card Vault stays in the next room |
| Creator | Creator DNA houses. Dillon’s vault is the featured house: fly-through, plaque, level and points, a hero invention, and a display-only item shop. A DNA chart ranks the houses. Each house has its own link. The shelf (name, best friends, upload) stays folded at the bottom |
| Card Vault | Football mode, 100 free starter credits, photo scan and pre-grade by D-BOT, and the vault grid |
| D-BOT | Real Claude-powered chat with a free daily trial |
| Founder | Dillon's stage and studio photos, links to his other projects, members-only videos (Tape One, News Desk), the 30-minute 1-on-1 AI architect sit-down, the $65 one-time DJ AI Skool crash course, and a personal message form |
| Plans | Premium $5.99/week, Elite $14.99/week and Diamond $25.99/week. Billing starts on day 7. Also DJ AI Skool, creator fees, the free tier, and free access for people with disabilities |

A live Hackaday headline ticker runs across the top. It pauses on hover, focus, or the Pause button.

## Files

```
public/index.html   the whole front end (one file, no build step)
public/favicon.svg  site icon
public/_headers     security headers for the static site
public/img/         photos, posters, lobby video and the ticket card art (tickets/)
public/img/creator/ Dillon’s vault still (vault.png) and the 8 second fly-through (vault.mp4)
src/data/creator-dna.ts  editable Creator DNA houses, plaque, levels, and approximate prices
src/creator-dna.ts  turns that file into ranks, levels, and the shop order
src/index.ts        Cloudflare Worker: /api/dbot, /api/grade, /api/contact, /api/messages, /api/feed,
                    /api/play, /api/pots, /api/claims, /api/creators, /api/creators/:slug, /api/house-items
wrangler.jsonc      Worker config
```

## Put it live on Cloudflare

```bash
npm install
npx wrangler login
npx wrangler kv namespace create DBOT_KV      # paste the id into wrangler.jsonc
npx wrangler secret put ANTHROPIC_API_KEY     # from console.anthropic.com
npx wrangler secret put ADMIN_TOKEN           # any long random string, for reading your inbox
npx wrangler deploy
```

Then go to Cloudflare dashboard → Workers → techsesh → Settings → Domains & Routes, and add `techsesh.com` once that domain is registered. Do not attach this Worker to SoCleanSocial.

The domain is not owned yet. Promo, Chat Lobby, News Feed, and Market are areas of this one lobby, not four sites. `AREAS` in `public/index.html` maps the hostnames `promo`, `chat`, `news`, and `market` to a starting room. That only matters when the page is actually opened on a subdomain of `techsesh.com`. Every room stays available.

Local test: copy `.dev.vars.example` to `.dev.vars`, fill it in, then run `npm run dev`.

## Read your messages

```bash
curl https://YOUR-DOMAIN/api/messages -H "authorization: Bearer YOUR_ADMIN_TOKEN"
```

## Creator DNA

The Creator room is a 3D DNA strain of polished titanium, clear glass, and diamond, lit like a gallery. Dillon’s vault is the top pod. Drag to orbit, and scroll or pinch to zoom from one rung out to the whole strand. Click a glass pod, or use the links under the strain, to open that house. If the browser has no WebGL, the same houses are listed on the page instead. The scene is `src/dna-strain.js`, bundled to `public/js/dna-strain.js` (`npm run bundle:dna`) so the Worker serves it with no secrets. The page loads `GET /api/creators`, which does not use KV and does not need a secret. Edit `src/data/creator-dna.ts` to change prices, level names, the plaque, and the sample houses.

Prices are approximate US retail ranges as of December 2026. They are not quotes and not a checkout. “Show in this house” only changes a preview stored on the visitor’s device.

House links:

- `/#creator` the feed, with Dillon’s vault first
- `/#creator/dillon`
- `/#creator/nova-circuit`
- `/#creator/cabin-theory`
- `/#creator/bench-filament`
- `/#creator/signal-helmet`

`/creator/dillon` redirects to `/#creator/dillon`. The other four houses are labeled examples. They are not real people.

Dillon confirmed the plaque on 6 Dec 2026: SoCleanSocial, SmokeSesh, Millionaire Marketplace, and MEGOSHOW. SmokeSesh still has no public URL.

Still open in `src/data/creator-dna.ts`:

- Dillon’s real bestseller, in place of the placeholder prints (the highest popularity number is the hero invention)
- The four example houses, when real creators join

Points are `25` per product posted, plus `1` per popularity mark. Popularity stands in for saves and sales until the market is live. Rank is points, then product count, then name. The top rung is rank 1.

## Jackpot

| Outcome | Odds per spin | Prize |
|---|---|---|
| Grand: four F1 Driver / Alfinito's Cove cards, any mix | 1 in 5,000 | Free-print voucher |
| Major: four Offshore Red | 1 in 1,000 | Progressive points, starts at 250 |
| Minor: four Yacht After Dark | 1 in 250 | Progressive points, starts at 50 |
| Mini: four Supercar Meet | 1 in 80 | Progressive points, starts at 10 |
| Any other four in a row | about 22% | Card points (1 to 5) times the multiplier (x1 40%, x2 30%, x3 15%, x5 10%, x10 5%), or a membership perk |

The Worker decides every spin. The browser never rolls the odds and never pays a prize the Worker did not return. If `/api/play` fails, Jackpot shows an unavailable state and awards nothing. Every win is saved as a claim. Read the claims with:

```bash
curl https://YOUR-DOMAIN/api/claims -H "authorization: Bearer YOUR_ADMIN_TOKEN"
```

The odds live in one place: the `ODDS` table in `src/index.ts`. `GET /api/pots` sends those numbers to the page for the paytable. Everyone gets 5 free spins a day (`FREE_PLAYS_PER_DAY`).

Spins are never sold. Buying Dbucks or a membership doesn't add spins or change the odds, and there are no cash prizes. That keeps it a free promotional game rather than gambling. Have a lawyer write the official rules before real prizes go out. Sweepstakes rules vary by state.

## Settings to fill in

At the top of the script in `public/index.html`, in `CONFIG`:

- `skoolUrl`: already set to your DJ AI Skool community
- `crashCourseUrl`: a checkout link for the $65 crash course
- `tiers[].url`: a Stripe payment link for each weekly tier, with a 7-day free trial
- `dbucksCheckoutUrl`: a Stripe link for Dbucks packs
- `coachingUrl`: your booking or payment link for the 30-minute sit-down
- `perk`: the membership perk offered as a Jackpot prize
- `siteUrl`: the intended origin, `https://techsesh.com`. It does not resolve until the domain is registered. Checkout buttons stay disabled until their own URLs are filled in.

Until a link is filled in, its button says it goes live once you add it.

The D-BOT model and the free limits are in `wrangler.jsonc` under `vars`.

## Working now vs. still to connect

**Working now:**
- the D-BOT chat and its daily trial
- card pre-grades
- the founder message inbox
- the live headline feed
- every room and swipe

**Sample content:** the feed posts and market listings are labelled samples. Replace them with real ones, or add your own free models from your library to `SAMPLE_ITEMS`.

**Kept on the visitor's device for now:** likes, follows, best friends, listings and the vault.

**Still to connect:**
- **Accounts and real follower counts.** These need a database that belongs to TechSesh.
- **3D file uploads.** Turn on R2 storage in Cloudflare and add an upload route.
- **Paid sales with the 3% fee.** Use Stripe Connect. Each sale over $1 sets an `application_fee_amount` of 3%. Stripe takes its own processing fee as well.
- **Members-only video.** Host the videos on Skool or on a private, signed-URL player such as Cloudflare Stream. No website can fully stop screen recording. A viewer-name watermark and members-only streaming are the practical protections.
- **Card grades.** These are AI estimates to help decide what to send to PSA, BGS or SGC. They are not official grades, and the page says so.
