/**
 * TechSesh Worker
 * Serves the static site from ./public and runs the small API behind it:
 *   POST /api/dbot      D-BOT chat (Claude), with a free daily trial per visitor
 *   POST /api/grade     sports card pre-grade from a photo (Claude vision)
 *   POST /api/contact   personal message to Dillon, stored in KV
 *   GET  /api/messages  Dillon's inbox (needs ADMIN_TOKEN)
 *   GET  /api/feed      latest Hackaday headlines for the live ticker
 *   POST /api/play      one free Jackpot spin, decided on the server
 *   GET  /api/pots      current progressive jackpot values
 *   GET  /api/claims    prize claims to fulfil (needs ADMIN_TOKEN)
 *   GET  /api/creators       Creator DNA chart, houses, levels, and the item shop
 *   GET  /api/creators/:slug one Creator DNA house
 *   GET  /api/house-items    house item tiers (approximate prices, display only)
 *
 * Creator DNA is seeded from src/data/creator-dna.ts. It does not read KV
 * and does not need a secret. Jackpot spins stay in handlePlay.
 */
import Anthropic from "@anthropic-ai/sdk";
import { buildCreatorDna, creatorBySlug, CreatorDnaDataError, type PublicCatalog } from "./creator-dna";

interface Env {
  ASSETS: Fetcher;
  DBOT_KV: KVNamespace;
  ANTHROPIC_API_KEY: string; // secret: wrangler secret put ANTHROPIC_API_KEY
  ADMIN_TOKEN: string; // secret: wrangler secret put ADMIN_TOKEN
  DBOT_MODEL: string;
  FREE_MESSAGES_PER_DAY: string;
  FREE_SCANS_PER_DAY: string;
  CONTACTS_PER_DAY: string;
  FREE_PLAYS_PER_DAY: string;
}

type Role = "user" | "assistant";
interface ChatMessage {
  role: Role;
  content: string;
}
interface StoredMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  receivedAt: string;
  country: string | null;
}

// Jackpot odds. This table is the only place a spin is decided.
// The page displays these numbers from GET /api/pots and never rolls them.
const ODDS = { grand: 5000, major: 1000, minor: 250, mini: 80, line: 0.22 };
const SEED = { major: 250, minor: 50, mini: 10 };
const GROW = { major: 0.1, minor: 0.05, mini: 0.02 };
const LINE_SYMBOLS: Record<string, number> = { g041: 5, g040: 4, g029: 3, g028: 3, g022: 2, g024: 2, g032: 2, g026: 1 };
const MULTS: [number, number][] = [[1, 40], [2, 30], [3, 15], [5, 10], [10, 5]];
type Pots = { major: number; minor: number; mini: number };

const MAX_BODY_BYTES = 6_000_000; // card photos arrive as base64 data URLs
const DAY_SECONDS = 86_400;

const DBOT_SYSTEM = `You are D-BOT, the AI helper on TechSesh, an independent site founded by Dillon Jaager Alfinito ("The Architect"). TechSesh is the company and the site. It is not a page of SoCleanSocial. SoCleanSocial, SmokeSesh, DJ AI Skool, MEGO SHOW, and Chrome Cove are separate projects. You may name them if asked, and you never describe TechSesh as part of them.
Site facts you can share:
- TechSesh is one lobby today: Lobby, News Feed, Millionaire Market, Jackpot, Creator, Card Vault, D-BOT, Founder, and Plans. Promo, Chat Lobby, News Feed, and Market are areas of this same lobby. They are not separate sites.
- Creator DNA: the Creator room is a house for each creator. Dillon's vault is the featured house. Posting products on the Millionaire Market earns points that raise a level and a rank on the DNA chart. Furniture prices are approximate and display-only. They are not a checkout.
- Memberships: Premium $5.99/week, Elite $14.99/week, Diamond $25.99/week. The first 7 days are free; billing starts on day 7. The full perks list is coming soon, so don't invent perks.
- Dbucks: store credit for the Millionaire Market, 1 Dbuck = $1. The first Dbucks purchase comes with 100 bonus Dbucks. No cash value, no withdrawals.
- Jackpot: the only game on TechSesh. A free 4-reel card game with free spins every day and no purchase needed. The server decides every spin. If the server is unreachable, nobody wins anything. Four matching cards in a row wins promo points through a multiplier round, or a membership perk. Major, Minor and Mini are progressive point jackpots. Four F1 Driver and Alfinito's Cove cards wins the Grand: a free print, about 1 in 5,000 spins. No cash prizes, ever. Buying things never adds spins or improves odds.
- DJ AI Skool: a separate free Skool community plus a $65 one-time crash course (an under-15-minute video, copy-and-paste prompts, software links, step-by-step setup; software costs separate; no income guaranteed).
You help with: 3D printing (printers, materials, slicing, fixing failed prints), buying and selling prints on the TechSesh market (creators keep 97%; a 3% service fee applies only to sales over $1), sports cards and the card vault, DJ AI Skool, and using AI wisely in daily life.
How you talk: short, warm, direct, a little street-smart, never corporate. Plain words. Use short paragraphs, not walls of text.
Be honest: you are an AI, say so if asked. Do not flatter. If the user is wrong, say so kindly and explain. If you are unsure, say that. Never invent prices, links, grades or facts about Dillon.
Card grades from the vault are estimates, not official grades.
For personal questions for Dillon, bookings or anything you cannot answer, point people to the Founder room, where they can message him and he replies personally.
Never ask for passwords, card numbers or bank details. Keep it safe for all ages.`;

const GRADE_PROMPT = `You are a careful sports card pre-grader. Look at this card photo (sport hint: SPORT).
Reply with ONLY a JSON object, no other text:
{"card":"player, year, set and card number if readable, otherwise what you can see","centering":"short note","corners":"short note","edges":"short note","surface":"short note","estimate":"a range on a 1-10 scale such as 8-9, or 'unclear photo'","summary":"one or two plain sentences for the owner, including that this is an estimate and not an official grade"}
If the photo is not a trading card, set estimate to "not a card" and say so in summary.`;

/** JSON response with safe default headers. */
function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      ...extra,
    },
  });
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Reads a JSON body with a size limit and a content-type check. */
async function readJson<T>(request: Request): Promise<T> {
  if (request.method !== "POST") throw new HttpError(405, "Use POST");
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "Send JSON");
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) throw new HttpError(413, "That upload is too large");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "That upload is too large");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

/** Hashes the visitor's IP with the date so we can count trial use without storing raw IPs. */
async function visitorKey(request: Request): Promise<string> {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}|${day}`));
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Counts one use against a daily limit. KV is eventually consistent, so this is a soft limit:
 * good enough to keep the free trial fair, not a billing system.
 */
async function useQuota(env: Env, request: Request, kind: string, limit: number): Promise<number> {
  const key = `quota:${kind}:${await visitorKey(request)}`;
  const used = Number((await env.DBOT_KV.get(key)) || 0);
  if (used >= limit) throw new HttpError(429, "Daily free limit reached");
  await env.DBOT_KV.put(key, String(used + 1), { expirationTtl: DAY_SECONDS * 2 });
  return limit - used - 1;
}

function textFrom(content: Anthropic.Messages.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

function cleanChat(input: unknown): ChatMessage[] {
  if (!Array.isArray(input)) throw new HttpError(400, "messages must be a list");
  const msgs = input
    .filter(
      (m): m is ChatMessage =>
        !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() !== "",
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-12);
  while (msgs.length && msgs[0].role !== "user") msgs.shift(); // the API needs a user turn first
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") throw new HttpError(400, "Last message must be yours");
  return msgs;
}

async function handleDbot(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ messages?: unknown }>(request);
  const messages = cleanChat(body.messages);
  const remaining = await useQuota(env, request, "dbot", Number(env.FREE_MESSAGES_PER_DAY || 10));
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const res = await client.messages.create({
    model: env.DBOT_MODEL,
    max_tokens: 700,
    system: DBOT_SYSTEM,
    messages,
  });
  return json({ reply: textFrom(res.content) || "I lost my train of thought. Ask me again?", remaining });
}

async function handleGrade(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ image?: unknown; sport?: unknown }>(request);
  const match = typeof body.image === "string" && body.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new HttpError(400, "Send a JPEG, PNG or WebP photo");
  const mediaType = match[1] as "image/jpeg" | "image/png" | "image/webp";
  const sport = typeof body.sport === "string" ? body.sport.replace(/[^a-z ]/gi, "").slice(0, 20) : "football";
  await useQuota(env, request, "grade", Number(env.FREE_SCANS_PER_DAY || 5));

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const res = await client.messages.create({
    model: env.DBOT_MODEL,
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: match[2] } },
          { type: "text", text: GRADE_PROMPT.replace("SPORT", sport || "football") },
        ],
      },
    ],
  });
  const raw = textFrom(res.content);
  const found = raw.match(/\{[\s\S]*\}/);
  try {
    const parsed = JSON.parse(found ? found[0] : raw) as Record<string, unknown>;
    const pick = (k: string) => (typeof parsed[k] === "string" ? String(parsed[k]).slice(0, 300) : "");
    return json({
      card: pick("card"),
      centering: pick("centering"),
      corners: pick("corners"),
      edges: pick("edges"),
      surface: pick("surface"),
      estimate: pick("estimate"),
      summary: pick("summary"),
    });
  } catch {
    return json({ card: "", estimate: "", summary: raw.slice(0, 400) || "Could not read that photo. Try a flatter, brighter shot." });
  }
}

async function handleContact(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ name?: unknown; email?: unknown; message?: unknown }>(request);
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!name || !message) throw new HttpError(400, "Add your name and a message");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Add an email so Dillon can reply");
  await useQuota(env, request, "contact", Number(env.CONTACTS_PER_DAY || 5));

  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const stored: StoredMessage = {
    id,
    name,
    email,
    message,
    receivedAt: new Date().toISOString(),
    country: (request as Request & { cf?: { country?: string } }).cf?.country ?? null,
  };
  await env.DBOT_KV.put(`msg:${id}`, JSON.stringify(stored));
  return json({ ok: true });
}

/** Constant-time comparison so the admin token can't be guessed by timing. */
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function handleInbox(request: Request, env: Env): Promise<Response> {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!safeEqual(token, env.ADMIN_TOKEN || "")) throw new HttpError(401, "Not allowed");
  const list = await env.DBOT_KV.list({ prefix: "msg:", limit: 100 });
  const items = await Promise.all(list.keys.map((k) => env.DBOT_KV.get<StoredMessage>(k.name, "json")));
  return json({ messages: items.filter(Boolean).reverse(), more: !list.list_complete });
}

function decode(s: string): string {
  return s
    .replace(/^<!\[CDATA\[|\]\]>$/g, "")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

/** Uniform random number in [0, 1) from the crypto RNG. */
function rand(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

async function readPots(env: Env): Promise<Pots> {
  return (await env.DBOT_KV.get<Pots>("pots", "json")) ?? { ...SEED };
}

/**
 * One free spin. The server picks the outcome so prizes can't be faked in the browser.
 * Progressive pots live in KV, which is eventually consistent: fine for promo points.
 * Move them to a Durable Object if the pots ever need to be exact.
 */
async function handlePlay(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") throw new HttpError(405, "Use POST");
  const left = await useQuota(env, request, "play", Number(env.FREE_PLAYS_PER_DAY || 5));
  const pots = await readPots(env);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  pots.major = r2(pots.major + GROW.major);
  pots.minor = r2(pots.minor + GROW.minor);
  pots.mini = r2(pots.mini + GROW.mini);

  const row = Math.floor(rand() * 3);
  const x = rand();
  let acc = 0;
  let result: Record<string, unknown> = { kind: "miss" };
  for (const kind of ["grand", "major", "minor", "mini"] as const) {
    acc += 1 / ODDS[kind];
    if (x < acc) {
      if (kind === "grand") {
        result = { kind, row, prize: "free print" };
      } else {
        const prize = Math.floor(pots[kind]);
        pots[kind] = SEED[kind];
        result = { kind, row, prize };
      }
      break;
    }
  }
  if (result.kind === "miss" && x < acc + ODDS.line) {
    const syms = Object.keys(LINE_SYMBOLS);
    const sym = syms[Math.floor(rand() * syms.length)];
    let m = rand() * 100;
    let mult = 1;
    for (const [value, weight] of MULTS) {
      if (m < weight) { mult = value; break; }
      m -= weight;
    }
    result = { kind: "line", row, sym, mult, base: LINE_SYMBOLS[sym], prize: LINE_SYMBOLS[sym] * mult };
  }
  await env.DBOT_KV.put("pots", JSON.stringify(pots));

  let claim: string | null = null;
  if (result.kind !== "miss") {
    claim = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    await env.DBOT_KV.put(`claim:${claim}`, JSON.stringify({ ...result, claim, at: new Date().toISOString() }), {
      expirationTtl: DAY_SECONDS * 90,
    });
  }
  return json({ ...result, claim, left, pots });
}

async function handleClaims(request: Request, env: Env): Promise<Response> {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!safeEqual(token, env.ADMIN_TOKEN || "")) throw new HttpError(401, "Not allowed");
  const list = await env.DBOT_KV.list({ prefix: "claim:", limit: 200 });
  const items = await Promise.all(list.keys.map((k) => env.DBOT_KV.get(k.name, "json")));
  return json({ claims: items.filter(Boolean).reverse(), more: !list.list_complete });
}

let creatorCatalog: PublicCatalog | null = null;

/** Static seed. No KV, so the houses render with no secrets configured. */
function creatorCatalogOrThrow(): PublicCatalog {
  if (!creatorCatalog) creatorCatalog = buildCreatorDna();
  return creatorCatalog;
}

function handleCreatorDna(pathname: string, method: string): Response {
  if (method !== "GET" && method !== "HEAD") throw new HttpError(405, "Use GET");
  let catalog: PublicCatalog;
  try {
    catalog = creatorCatalogOrThrow();
  } catch (err) {
    if (err instanceof CreatorDnaDataError) {
      console.error("Creator DNA data", err.message);
      return json({ error: "Creator DNA data needs a fix in src/data/creator-dna.ts" }, 500);
    }
    throw err;
  }
  const cache = { "cache-control": "public, max-age=60" };
  if (pathname === "/api/house-items") {
    return json({ priceNote: catalog.priceNote, editFile: catalog.editFile, categories: catalog.categories }, 200, cache);
  }
  const house = pathname.match(/^\/api\/creators\/([a-z0-9-]+)$/i);
  if (house) {
    const creator = creatorBySlug(catalog, house[1]);
    if (!creator) return json({ error: "No creator house with that name" }, 404);
    return json({ creator, categories: catalog.categories, chart: catalog.chart, priceNote: catalog.priceNote, rules: catalog.rules }, 200, cache);
  }
  if (pathname === "/api/creators") return json(catalog, 200, cache);
  return json({ error: "Not found" }, 404);
}

async function handleFeed(): Promise<Response> {
  const res = await fetch("https://hackaday.com/feed/", {
    headers: { "user-agent": "TechSesh/1.0 (+https://techsesh.com)" },
    cf: { cacheTtl: 900, cacheEverything: true },
  });
  if (!res.ok) throw new HttpError(502, "Feed unavailable");
  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map((m) => ({
      title: decode(m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] || ""),
      link: decode(m[1].match(/<link>([\s\S]*?)<\/link>/)?.[1] || ""),
    }))
    .filter((i) => i.title && i.link.startsWith("https://hackaday.com/"))
    .slice(0, 10);
  return json({ items }, 200, { "cache-control": "public, max-age=600" });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    // Hash links are the real routes (/#creator/dillon). A path link still
    // lands on the lobby, because relative images break under /creator/.
    // The fragment is for the browser; servers that drop it still open the feed.
    if (!pathname.startsWith("/api/")) {
      const housePath = pathname.match(/^\/creator(?:\/([A-Za-z0-9-]+))?\/?$/);
      if (housePath && (request.method === "GET" || request.method === "HEAD")) {
        const slug = housePath[1] ? housePath[1].toLowerCase() : "";
        url.pathname = "/";
        // `dna` survives if a client drops the fragment on redirect.
        url.search = `?dna=${encodeURIComponent(slug)}`;
        url.hash = slug ? `creator/${slug}` : "creator";
        return Response.redirect(url.toString(), 302);
      }
      return env.ASSETS.fetch(request);
    }
    try {
      if (pathname === "/api/creators" || pathname === "/api/house-items" || /^\/api\/creators\/[a-z0-9-]+$/i.test(pathname)) {
        return handleCreatorDna(pathname, request.method);
      }
      switch (pathname) {
        case "/api/dbot":
          return await handleDbot(request, env);
        case "/api/grade":
          return await handleGrade(request, env);
        case "/api/contact":
          return await handleContact(request, env);
        case "/api/messages":
          return await handleInbox(request, env);
        case "/api/feed":
          return await handleFeed();
        case "/api/play":
          return await handlePlay(request, env);
        case "/api/pots":
          return json({
            pots: await readPots(env),
            odds: {
              grand: ODDS.grand,
              major: ODDS.major,
              minor: ODDS.minor,
              mini: ODDS.mini,
              line: ODDS.line,
              mults: MULTS.map(([value, weight]) => ({ value, weight })),
            },
          });
        case "/api/claims":
          return await handleClaims(request, env);
        default:
          return json({ error: "Not found" }, 404);
      }
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      if (err instanceof Anthropic.APIError) {
        console.error("Anthropic error", err.status, err.message);
        return json({ error: "D-BOT is busy. Try again in a minute." }, 503);
      }
      console.error("Unhandled error", err);
      return json({ error: "Something broke on our side" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
