import type { ImageMetadata } from 'astro';

export interface Release {
  /** Unique permanent catalog number. Begin with OBL001, then OBL002, etc. */
  catalogNumber: `OBL${number}`;
  artist: string;
  title: string;
  /** Import original artwork from src/assets; omit until approved artwork exists. */
  artwork?: { src: ImageMetadata; alt: string };
  /** Confirmed listening destinations only; omit links that are not public yet. */
  listeningLinks: readonly { label: string; url: `https://${string}` }[];
  /** Optional confirmed release date, in YYYY-MM-DD format. */
  releaseDate?: string;
}

// Reserve the first number without creating an unpublished or invented release.
export const firstCatalogNumber = 'OBL001' satisfies Release['catalogNumber'];

// Add confirmed releases in the order they should appear in the catalog.
export const releases: readonly Release[] = [];
