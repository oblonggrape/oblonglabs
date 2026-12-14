import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: process.env.SITE_URL || 'https://oblonggrape.com',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
  // Keep page styling with the HTML so a separate CSS request cannot leave it unstyled.
  build: { inlineStylesheets: 'always' },
  integrations: [starlight({
    title: 'oblong labs',
    description: 'Practical training in AI-assisted app development from Oblong Labs.',
    favicon: '/favicon.svg',
    customCss: ['./src/styles/docs.css'],
    components: { SiteTitle: './src/components/DocsBrand.astro', ThemeSelect: './src/components/ThemeSwitch.astro', Head: './src/components/DocsHead.astro' },
    sidebar: [{ label: 'Training', items: [
      { label: 'Overview', slug: 'learning' },
    ] }],
    pagefind: false,
    editLink: undefined,
  })],
});
