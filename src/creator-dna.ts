/**
 * Turns the Creator DNA catalog into ranked houses.
 * The editable numbers live in ./data/creator-dna.ts. This file only computes.
 */
import {
  CREATOR_DNA,
  type CreatorDnaData,
  type CreatorSeed,
  type DnaProduct,
  type HouseItem,
  type ItemCategory,
  type LevelBand,
} from "./data/creator-dna";

export const CATEGORIES: { id: ItemCategory; label: string }[] = [
  { id: "couch", label: "Couches" },
  { id: "tv", label: "Flatscreen TVs" },
  { id: "surround", label: "Surround sound systems" },
  { id: "printer", label: "3D printers" },
  { id: "station", label: "Computer stations" },
];

const TIER_RANK: Record<string, number> = { luxury: 0, premium: 1, mid: 2, entry: 3 };

export interface PublicProduct extends DnaProduct {
  points: number;
  featured: boolean;
}

export interface PublicLevelStep {
  level: number;
  title: string;
  pointsNeeded: number;
}

export interface PublicCreator {
  slug: string;
  name: string;
  example: boolean;
  featured: boolean;
  tagline: string;
  points: number;
  level: number;
  levelTitle: string;
  /** 0 to 1, how far this level is toward the next. 1 at Apex. */
  levelProgress: number;
  nextLevel: PublicLevelStep | null;
  rank: number;
  productCount: number;
  products: PublicProduct[];
  featuredProduct: PublicProduct;
  placedItemIds: string[];
  businesses: CreatorSeed["businesses"];
  hero: CreatorSeed["hero"] | null;
}

export interface PublicChartRow {
  rank: number;
  slug: string;
  name: string;
  example: boolean;
  level: number;
  levelTitle: string;
  points: number;
  productCount: number;
}

export interface PublicCatalog {
  priceNote: string;
  editFile: string;
  rules: string;
  points: CreatorDnaData["points"];
  levels: LevelBand[];
  categories: { id: ItemCategory; label: string; items: HouseItem[] }[];
  creators: PublicCreator[];
  chart: PublicChartRow[];
}

export class CreatorDnaDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CreatorDnaDataError";
  }
}

function productPoints(data: CreatorDnaData, product: DnaProduct): number {
  return data.points.perListing + product.popularity * data.points.perPopularity;
}

function levelFor(levels: LevelBand[], points: number): LevelBand {
  let current = levels[0];
  for (const band of levels) {
    if (points >= band.minPoints) current = band;
  }
  return current;
}

function validate(data: CreatorDnaData): string[] {
  const errors: string[] = [];
  if (!data.levels.length || data.levels[0].minPoints !== 0) errors.push("levels must start at 0 points");
  const slugs = new Set<string>();
  const itemIds = new Set<string>();
  for (const item of data.items) {
    if (itemIds.has(item.id)) errors.push(`duplicate item id ${item.id}`);
    itemIds.add(item.id);
    if (!Number.isFinite(item.price) || item.price < 0) errors.push(`bad price on ${item.id}`);
  }
  if (!data.creators.some((c) => c.featured && !c.example)) errors.push("one real creator must be featured");
  for (const creator of data.creators) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(creator.slug)) errors.push(`bad slug ${creator.slug}`);
    if (slugs.has(creator.slug)) errors.push(`duplicate slug ${creator.slug}`);
    slugs.add(creator.slug);
    if (!creator.products.length) errors.push(`${creator.slug} needs at least one product`);
    for (const id of creator.placedItemIds) {
      if (!itemIds.has(id)) errors.push(`${creator.slug} places unknown item ${id}`);
    }
  }
  return errors;
}

function toPublic(data: CreatorDnaData, creator: CreatorSeed, rank: number): PublicCreator {
  const products = creator.products.map((product) => ({
    ...product,
    points: productPoints(data, product),
    featured: false,
  }));
  products.sort((a, b) => b.popularity - a.popularity || b.points - a.points || a.name.localeCompare(b.name));
  products[0].featured = true;
  const points = products.reduce((sum, product) => sum + product.points, 0);
  const band = levelFor(data.levels, points);
  const next = data.levels.find((level) => level.minPoints > points) ?? null;
  const span = next ? next.minPoints - band.minPoints : 1;
  const levelProgress = next ? Math.min(1, Math.max(0, (points - band.minPoints) / span)) : 1;
  return {
    slug: creator.slug,
    name: creator.name,
    example: creator.example,
    featured: !!creator.featured,
    tagline: creator.tagline,
    points,
    level: band.level,
    levelTitle: band.title,
    levelProgress,
    nextLevel: next ? { level: next.level, title: next.title, pointsNeeded: next.minPoints - points } : null,
    rank,
    productCount: products.length,
    products,
    featuredProduct: products[0],
    placedItemIds: [...creator.placedItemIds],
    businesses: creator.businesses ?? [],
    hero: creator.hero ?? null,
  };
}

/** Ranked catalog. Throws CreatorDnaDataError if the editable file is inconsistent. */
export function buildCreatorDna(data: CreatorDnaData = CREATOR_DNA): PublicCatalog {
  const errors = validate(data);
  if (errors.length) throw new CreatorDnaDataError(errors.join("; "));
  const scored = data.creators.map((creator) => {
    const points = creator.products.reduce((sum, product) => sum + productPoints(data, product), 0);
    return { creator, points, productCount: creator.products.length };
  });
  scored.sort(
    (a, b) => b.points - a.points || b.productCount - a.productCount || a.creator.name.localeCompare(b.creator.name),
  );
  const rankOf = new Map(scored.map((row, index) => [row.creator.slug, index + 1]));
  const creators = data.creators.map((creator) => toPublic(data, creator, rankOf.get(creator.slug) || 0));
  const bySlug = new Map(creators.map((creator) => [creator.slug, creator]));
  const chart: PublicChartRow[] = scored.map((row, index) => {
    const creator = bySlug.get(row.creator.slug)!;
    return {
      rank: index + 1,
      slug: creator.slug,
      name: creator.name,
      example: creator.example,
      level: creator.level,
      levelTitle: creator.levelTitle,
      points: creator.points,
      productCount: creator.productCount,
    };
  });
  const categories = CATEGORIES.map((category) => ({
    ...category,
    items: data.items
      .filter((item) => item.category === category.id)
      .slice()
      .sort((a, b) => b.price - a.price || (TIER_RANK[a.tier] ?? 9) - (TIER_RANK[b.tier] ?? 9)),
  }));
  return {
    priceNote: data.priceNote,
    editFile: data.editFile,
    rules: data.rules,
    points: data.points,
    levels: data.levels,
    categories,
    creators,
    chart,
  };
}

export function creatorBySlug(catalog: PublicCatalog, slug: string): PublicCreator | null {
  const id = slug.toLowerCase();
  return catalog.creators.find((creator) => creator.slug === id) ?? null;
}
