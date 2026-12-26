import type { StudioConfig } from '@/content/models';

export const studioConfig: StudioConfig = {
  studio: 'UV Interactives',
  founderName: 'Bhuvaneshwaran M',
  founderShort: 'Bhuvanesh',
  tagline: "Let's build games TOGETHER",
  motto: 'A rising tide lifts all boats.',
  contactEmail: 'huntingblu@gmail.com',
  contactLocation: 'Chennai, India',
  nativePlace: 'Madurai',
  socials: {
    linkedin: 'https://www.linkedin.com/in/bhuvaneshwaran-m-765885b3/',
    github: 'https://github.com/uv-interactives',
  },
  // The address the site is actually served from. Every share-preview image,
  // canonical link and sitemap entry is built from this, so it must resolve.
  // why not uvinteractives.com yet: that domain does not resolve (checked
  // 2026-12-26), so WhatsApp / LinkedIn / Slack could not fetch the preview
  // image at all. Switch back the day the custom domain goes live.
  siteUrl: 'https://uv-i.vercel.app',
};
