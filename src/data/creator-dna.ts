/**
 * Creator DNA catalog. This is the file Dillon edits.
 *
 * Prices are approximate US retail ranges checked in December 2026.
 * They are planning numbers, not quotes, offers, or what TechSesh charges.
 * A "Show in this house" click is display-only. Nothing is billed.
 *
 * Benchmarks behind the ranges (street prices move; edit the numbers):
 * - Couches: IKEA / Wayfair budget sofas, Article and West Elm mid sofas,
 *   Arhaus / BoConcept premium, RH Cloud and leather sofas at the top.
 * - Flatscreen TVs: budget 55-inch 4K, 65-inch Mini-LED / step-down OLED,
 *   77-inch OLED (LG C6 class), 83-inch flagship OLED up through a 97-inch.
 * - Surround: a compact soundbar, a bar + sub + rears, a Sonos Arc Ultra
 *   class Atmos set, then a dedicated-room theater (not one store SKU).
 * - 3D printers: Bambu A1 class, enclosed P1S / P2S / Prusa MK4S class,
 *   H2D / Prusa XL / Form 4 class, UltiMaker S-series and small production machines.
 * - Computer stations: the whole desk, not just the tower (PC, monitors, desk, chair).
 *   Everyday setup, creator dual-monitor setup, workstation class, studio command station.
 *
 * Points: each product posted is worth `points.perListing`, plus
 * `points.perPopularity` for every popularity mark. Popularity is a sample
 * stand-in for saves and sales until the Millionaire Marketplace is live.
 * Rank is points, then product count, then name. Higher on the DNA chart is better.
 *
 * Dillon confirmed the vault plaque on 6 Dec 2026:
 * SoCleanSocial, SmokeSesh, Millionaire Marketplace, MEGOSHOW.
 * SmokeSesh still has no public URL.
 *
 * STILL PLACEHOLDERS:
 * - Dillon's products, especially the featured invention (highest popularity)
 * - example creators, when real creators join
 */

export type TierName = "entry" | "mid" | "premium" | "luxury";
export type ItemCategory = "couch" | "tv" | "surround" | "printer" | "station";

export interface HouseItem {
  id: string;
  category: ItemCategory;
  tier: TierName;
  name: string;
  /** Representative street price in US dollars. Approximate. Edit this. */
  price: number;
  /** Shown under the price so the band is visible, not only the single number. */
  range: string;
  blurb: string;
}

export interface DnaProduct {
  id: string;
  name: string;
  blurb: string;
  /** Sample popularity. Each mark adds points.perPopularity. */
  popularity: number;
  /** True while this is not a real Millionaire Marketplace listing. */
  placeholder?: boolean;
}

export interface PlaqueBusiness {
  name: string;
  /** https link, "#market" for the Millionaire Market room, or "" if unknown. */
  href: string;
  /** Set true only after Dillon confirms the name and the link. */
  confirmed: boolean;
  /** Kept for Dillon. The page shows a short confirm line, not this whole note. */
  note: string;
}

export interface CreatorHero {
  poster: string;
  video?: string;
  posterAlt: string;
  videoLabel?: string;
}

export interface CreatorSeed {
  slug: string;
  name: string;
  /** Example houses must stay labeled. Dillon is the real founder profile. */
  example: boolean;
  /** The feed leads with this house. */
  featured?: boolean;
  tagline: string;
  products: DnaProduct[];
  /** Item ids already marked "in this house". Display only, not a receipt. */
  placedItemIds: string[];
  businesses?: PlaqueBusiness[];
  hero?: CreatorHero;
}

export interface LevelBand {
  level: number;
  title: string;
  minPoints: number;
}

export interface CreatorDnaData {
  /** Shown on the shop. Keep it honest when prices change. */
  priceNote: string;
  /** Where Dillon edits this catalog. Shown in the shop fine print. */
  editFile: string;
  rules: string;
  points: { perListing: number; perPopularity: number };
  levels: LevelBand[];
  items: HouseItem[];
  creators: CreatorSeed[];
}

export const CREATOR_DNA: CreatorDnaData = {
  priceNote:
    "Prices are approximate US retail ranges as of December 2026, not quotes. Showing a piece in a house does not buy it and does not charge anyone.",
  editFile: "src/data/creator-dna.ts",
  rules:
    "Posting a product on the Millionaire Marketplace earns DNA points. Each listing is worth a flat amount, and popularity adds more. Points raise a level. The DNA chart ranks creators by points, then by how many products they have posted.",
  points: { perListing: 25, perPopularity: 1 },
  levels: [
    { level: 1, title: "Spark", minPoints: 0 },
    { level: 2, title: "Filament", minPoints: 200 },
    { level: 3, title: "Base Pair", minPoints: 500 },
    { level: 4, title: "Strand", minPoints: 900 },
    { level: 5, title: "Helix", minPoints: 1400 },
    { level: 6, title: "Double Helix", minPoints: 2100 },
    { level: 7, title: "Vault", minPoints: 3000 },
    { level: 8, title: "Crystal", minPoints: 4500 },
    { level: 9, title: "Chrome", minPoints: 6500 },
    { level: 10, title: "Apex", minPoints: 9000 },
  ],
  items: [
    // Couches. Highest price first when the page renders; order here is luxury → entry
    // so the file reads the same way. Entry ~$500–$1,100, mid ~$1,300–$2,500,
    // premium ~$3,000–$5,500, luxury ~$7,800–$17,200.
    {
      id: "couch-luxury",
      category: "couch",
      tier: "luxury",
      name: "Cloud-scale sofa",
      price: 9800,
      range: "About $7,800–$17,200",
      blurb: "Oversized lounge sofa in the class of a designer cloud couch or a long leather chesterfield.",
    },
    {
      id: "couch-premium",
      category: "couch",
      tier: "premium",
      name: "Lounge in natural hide",
      price: 4200,
      range: "About $3,000–$5,500",
      blurb: "A deep three-seat in the class of Arhaus, BoConcept, or upper leather sofas.",
    },
    {
      id: "couch-mid",
      category: "couch",
      tier: "mid",
      name: "Tailored three-seat",
      price: 1799,
      range: "About $1,300–$2,500",
      blurb: "A fabric or leather three-seat in the Article, Castlery, or West Elm class.",
    },
    {
      id: "couch-entry",
      category: "couch",
      tier: "entry",
      name: "Apartment sofa",
      price: 749,
      range: "About $500–$1,100",
      blurb: "A straightforward three-seat in the IKEA, Wayfair, or starter-sofa class.",
    },

    // Flatscreen TVs. Entry ~$250–$550, mid ~$900–$1,800,
    // premium ~$2,500–$4,500 (77-inch OLED), luxury ~$5,500–$25,000 (83-inch flagship through 97-inch).
    {
      id: "tv-luxury",
      category: "tv",
      tier: "luxury",
      name: "83-inch flagship OLED",
      price: 6500,
      range: "About $5,500–$25,000",
      blurb: "Flagship OLED around an 83-inch gallery model. The top of the range reaches a 97-inch class set.",
    },
    {
      id: "tv-premium",
      category: "tv",
      tier: "premium",
      name: "77-inch OLED",
      price: 3700,
      range: "About $2,500–$4,500",
      blurb: "A 77-inch OLED in the LG C-series or Samsung step-up class.",
    },
    {
      id: "tv-mid",
      category: "tv",
      tier: "mid",
      name: "65-inch bright 4K",
      price: 1300,
      range: "About $900–$1,800",
      blurb: "A 65-inch Mini-LED or step-down OLED, the size most living rooms actually buy.",
    },
    {
      id: "tv-entry",
      category: "tv",
      tier: "entry",
      name: "55-inch 4K screen",
      price: 399,
      range: "About $250–$550",
      blurb: "A 50- to 55-inch 4K LED from a value brand. Fine for a first screen.",
    },

    // Surround sound. Entry bar ~$150–$400, mid 5.1 ~$800–$1,900,
    // premium Atmos set ~$2,000–$3,500, luxury dedicated room ~$8,000–$40,000.
    {
      id: "surround-luxury",
      category: "surround",
      tier: "luxury",
      name: "Dedicated theater",
      price: 12000,
      range: "About $8,000–$40,000",
      blurb: "A planning figure for separates, subs, and install in a dedicated room. Not a single store SKU.",
    },
    {
      id: "surround-premium",
      category: "surround",
      tier: "premium",
      name: "Atmos set with up-firing rears",
      price: 2600,
      range: "About $2,000–$3,500",
      blurb: "A flagship soundbar, a real sub, and a matching pair of up-firing surrounds.",
    },
    {
      id: "surround-mid",
      category: "surround",
      tier: "mid",
      name: "Bar, sub, and rears",
      price: 1400,
      range: "About $800–$1,900",
      blurb: "A mid soundbar, a sub, and a pair of rear speakers. Real 5.1, not virtual height only.",
    },
    {
      id: "surround-entry",
      category: "surround",
      tier: "entry",
      name: "Compact soundbar",
      price: 249,
      range: "About $150–$400",
      blurb: "A small bar for dialogue and music. No separate rears.",
    },

    // 3D printers. Entry ~$180–$400, mid enclosed ~$400–$950,
    // premium prosumer ~$1,200–$2,600, luxury professional ~$6,000–$30,000.
    {
      id: "printer-luxury",
      category: "printer",
      tier: "luxury",
      name: "Professional production printer",
      price: 8999,
      range: "About $6,000–$30,000",
      blurb: "A shop machine in the UltiMaker S-series or small industrial class, not a hobby bed-slinger.",
    },
    {
      id: "printer-premium",
      category: "printer",
      tier: "premium",
      name: "Prosumer multi-material printer",
      price: 1799,
      range: "About $1,200–$2,600",
      blurb: "Large or multi-material desktop printer in the H2D, Prusa XL, or Form 4 class.",
    },
    {
      id: "printer-mid",
      category: "printer",
      tier: "mid",
      name: "Enclosed filament printer",
      price: 699,
      range: "About $400–$950",
      blurb: "An enclosed CoreXY or Prusa-class machine that can hold heat for tougher plastics.",
    },
    {
      id: "printer-entry",
      category: "printer",
      tier: "entry",
      name: "Beginner filament printer",
      price: 299,
      range: "About $180–$400",
      blurb: "A small auto-calibrating printer for PLA and PETG. The usual first machine.",
    },

    // Computer stations include the computer, monitors, desk, and chair.
    // Entry ~$900–$1,800, mid ~$2,800–$5,000, premium ~$7,000–$14,000, luxury ~$18,000–$45,000.
    {
      id: "station-luxury",
      category: "station",
      tier: "luxury",
      name: "Studio command station",
      price: 24000,
      range: "About $18,000–$45,000",
      blurb: "A high workstation or dual-GPU creator tower, reference monitors, and a custom desk.",
    },
    {
      id: "station-premium",
      category: "station",
      tier: "premium",
      name: "Workstation and 4K pair",
      price: 9500,
      range: "About $7,000–$14,000",
      blurb: "A workstation-class tower, two 4K displays, a solid sit-stand desk, and an ergonomic chair.",
    },
    {
      id: "station-mid",
      category: "station",
      tier: "mid",
      name: "Creator desk, two monitors",
      price: 3600,
      range: "About $2,800–$5,000",
      blurb: "A creator PC, two monitors, a standing desk, and a chair you can sit in all day.",
    },
    {
      id: "station-entry",
      category: "station",
      tier: "entry",
      name: "Everyday desk and PC",
      price: 1200,
      range: "About $900–$1,800",
      blurb: "A basic desk, one monitor, and an everyday computer for browsing, chat, and light edits.",
    },
  ],
  creators: [
    {
      slug: "dillon",
      name: "Dillon Jaager Alfinito",
      example: false,
      featured: true,
      tagline: "The vault. First house on Creator DNA.",
      hero: {
        poster: "img/creator/vault.png",
        video: "img/creator/vault.mp4",
        posterAlt:
          "Dillon’s vault: a round room in purple neon, chrome, and gold, with crystal DNA helices, a purple Formula 1 car, an indoor pool and waterfall, a Tyrannosaurus rex skeleton, an astronaut suit, a wall of rifles, stacks of cash and gold bars, and a large screen showing Dillon in a tuxedo.",
        videoLabel: "Silent eight-second fly-through of Dillon’s vault. The still shows the same room.",
      },
      // PLACEHOLDER prints. Dillon: replace these with real Millionaire Marketplace listings.
      // The product with the highest popularity is the hero invention.
      products: [
        {
          id: "helix-signal-lamp",
          name: "Helix Signal Lamp",
          blurb: "A crystal lamp shaped like one rung of a DNA helix. Placeholder until Dillon names his real bestseller.",
          popularity: 980,
          placeholder: true,
        },
        {
          id: "chrome-cove-frame",
          name: "Chrome Cove ticket frame",
          blurb: "A chrome frame sized for a TechSesh ticket card. Placeholder listing.",
          popularity: 640,
          placeholder: true,
        },
        {
          id: "vault-key-tray",
          name: "Vault key tray",
          blurb: "A small tray with a nucleotide pattern on the rim. Placeholder listing.",
          popularity: 420,
          placeholder: true,
        },
        {
          id: "purple-wing-clip",
          name: "Purple wing desk clip",
          blurb: "A desk clip shaped like a front wing. Placeholder listing.",
          popularity: 310,
          placeholder: true,
        },
        {
          id: "nucleotide-bookends",
          name: "Nucleotide bookends",
          blurb: "A pair of base-pair bookends. Placeholder listing.",
          popularity: 240,
          placeholder: true,
        },
        {
          id: "pool-towel-hook",
          name: "Pool-edge towel hook",
          blurb: "A wall hook meant for the indoor pool. Placeholder listing.",
          popularity: 180,
          placeholder: true,
        },
        {
          id: "armor-wall-peg",
          name: "Armor wall peg",
          blurb: "A heavy peg for a display wall. Placeholder listing.",
          popularity: 120,
          placeholder: true,
        },
        {
          id: "gold-bar-stand",
          name: "Gold-bar phone stand",
          blurb: "A phone stand shaped like a small bar. Placeholder listing.",
          popularity: 70,
          placeholder: true,
        },
      ],
      placedItemIds: ["tv-luxury", "surround-premium"],
      // Dillon confirmed these four names, the MEGOSHOW spelling, and the
      // "Millionaire Marketplace" wording on 6 Dec 2026. SmokeSesh still needs a URL.
      businesses: [
        {
          name: "SoCleanSocial",
          href: "https://socleansocial.com",
          confirmed: true,
          note: "Confirmed. Same link as the Founder room.",
        },
        {
          name: "SmokeSesh",
          href: "",
          confirmed: true,
          note: "Name confirmed. No public URL is in the project yet.",
        },
        {
          name: "Millionaire Marketplace",
          href: "#market",
          confirmed: true,
          note: "Wording confirmed. On this site the room is labeled Millionaire Market.",
        },
        {
          name: "MEGOSHOW",
          href: "https://megoshow.com",
          confirmed: true,
          note: "Spelling confirmed as MEGOSHOW. The Founder room also says MEGO SHOW.",
        },
      ],
    },
    {
      slug: "nova-circuit",
      name: "Nova Circuit",
      example: true,
      tagline: "Example house. Circuit-shaped prints, sample numbers only.",
      products: [
        { id: "orbit-visor", name: "Orbit visor", blurb: "Sample print. A visor with a ring of trace lines.", popularity: 560 },
        { id: "strand-hook", name: "Double-strand wall hook", blurb: "Sample print. Two hooks twisted like a helix.", popularity: 400 },
        { id: "spool-tree", name: "Filament spool tree", blurb: "Sample print. A stand for five spools.", popularity: 280 },
        { id: "base-coasters", name: "Neon base-pair coasters", blurb: "Sample print. A set of four coasters.", popularity: 180 },
        { id: "helix-clip", name: "Helix cable clip", blurb: "Sample print. A clip for a desk cable.", popularity: 110 },
      ],
      placedItemIds: ["printer-mid"],
    },
    {
      slug: "cabin-theory",
      name: "Cabin Theory",
      example: true,
      tagline: "Example house. More products than Nova Circuit, fewer points, so a lower rung.",
      products: [
        { id: "loft-aframe", name: "Loft A-frame", blurb: "Sample print. A small cabin with a loft.", popularity: 240 },
        { id: "roof-cabin", name: "Removable roof cabin", blurb: "Sample print. The roof lifts off.", popularity: 190 },
        { id: "porch-bracket", name: "Porch light bracket", blurb: "Sample print. A bracket for a tiny porch.", popularity: 160 },
        { id: "stair-module", name: "Tiny stair module", blurb: "Sample print. Stairs that snap to the loft.", popularity: 130 },
        { id: "window-lattice", name: "Window lattice", blurb: "Sample print. A lattice panel.", popularity: 100 },
        { id: "chimney-cap", name: "Chimney cap", blurb: "Sample print. A cap for the cabin chimney.", popularity: 70 },
      ],
      placedItemIds: ["couch-mid"],
    },
    {
      slug: "bench-filament",
      name: "Bench & Filament",
      example: true,
      tagline: "Example house. Shop tools, sample numbers only.",
      products: [
        { id: "jaw-pads", name: "Bench vise jaw pads", blurb: "Sample print. Soft jaws for a vise.", popularity: 280 },
        { id: "bit-holder", name: "Hex bit holder", blurb: "Sample print. A holder for a row of bits.", popularity: 180 },
        { id: "caliper-hook", name: "Caliper wall hook", blurb: "Sample print. A hook sized for calipers.", popularity: 100 },
        { id: "parts-tray", name: "Parts tray", blurb: "Sample print. A tray with six wells.", popularity: 60 },
      ],
      placedItemIds: ["station-entry"],
    },
    {
      slug: "signal-helmet",
      name: "Signal Helmet Co.",
      example: true,
      tagline: "Example house. Two sample helmet prints, lowest rung on the chart.",
      products: [
        { id: "signal-wolf", name: "Signal wolf helmet", blurb: "Sample print. A wearable helmet in four parts.", popularity: 170 },
        { id: "ear-kit", name: "Snap-fit ear kit", blurb: "Sample print. Ears that snap onto the helmet.", popularity: 85 },
      ],
      placedItemIds: ["tv-entry"],
    },
  ],
};
