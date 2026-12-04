# Tech Sesh

Page two of SoCleanSocial. It's a hotel lobby built around an elongated glass fish tank, with elevators that run up to the sky and down below the floor. Swipe sideways and the room turns:

| Room | What it does |
|---|---|
| Lobby | Fish-tank hero, LED lobby screens, stories, a welcome note that sends people to message Dillon |
| Feed | Post with a photo, like, share (copies a link), follow |
| Print Market | Every new 3D printable, filtered by category (cars, houses, household, animal helmets, tools, toys), with search, buy and free downloads |
| Creator | Profile with followers, likes and shares, a top 5 best friends list, and a creator block to upload a 3D file and sell it. It shows the 3% fee live |
| Card Vault | Football mode, 100 free starter credits, photo scan and pre-grade by D-BOT, and the vault grid |
| D-BOT | Real Claude-powered chat with a free daily trial |
| Founder | Dillon's links, members-only videos that send people to Skool or checkout, the 30-minute 1-on-1 AI architect sit-down, the $65 / 15-minute DJ AI Skool class, and a personal message form |
| Plans | Tech Sesh membership and DJ AI Skool as separate subscriptions, creator fees, the free trial, and free access for people with disabilities |

A live Hackaday headline ticker runs across the top. It pauses on hover.

## Files

```
public/index.html   the whole front end (one file, no build step)
public/_headers     security headers for the static site
src/index.ts        Cloudflare Worker: /api/dbot, /api/grade, /api/contact, /api/messages, /api/feed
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

Then go to Cloudflare dashboard → Workers → techsesh → Settings → Domains & Routes, and add `techsesh.socleansocial.com` or a route such as `socleansocial.com/techsesh*`.

Local test: copy `.dev.vars.example` to `.dev.vars`, fill it in, then run `npm run dev`.

## Read your messages

```bash
curl https://YOUR-DOMAIN/api/messages -H "authorization: Bearer YOUR_ADMIN_TOKEN"
```

## Settings to fill in

At the top of the script in `public/index.html`, in `CONFIG`:

- `skoolUrl`: your DJ AI Skool link
- `checkoutUrl`: a Stripe payment link for the $5.99/month membership
- `coachingUrl`: your booking or payment link for the 30-minute sit-down
- `siteUrl` and the `SITE` paths: the links to Foundation, Millionaire Market, SoFacts Hub and ChillSociety. The paths are guesses, so match them to the live site.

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
- **Accounts and real follower counts.** These need a database. Use the dedicated SoCleanSocial Supabase project planned in the SoCleanSocial repo.
- **3D file uploads.** Turn on R2 storage in Cloudflare and add an upload route.
- **Paid sales with the 3% fee.** Use Stripe Connect. Each sale over $1 sets an `application_fee_amount` of 3%. Stripe takes its own processing fee as well.
- **Members-only video.** Host the videos on Skool or on a private, signed-URL player such as Cloudflare Stream. No website can fully stop screen recording. A viewer-name watermark and members-only streaming are the practical protections.
- **Card grades.** These are AI estimates to help decide what to send to PSA, BGS or SGC. They are not official grades, and the page says so.
