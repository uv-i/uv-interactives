import type { MetadataRoute } from 'next';

/** Crawling stays allowed on purpose: a crawler has to open a page to see its noindex header. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' } };
}
