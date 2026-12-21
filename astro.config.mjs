import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: process.env.SITE_URL || 'https://oblonggrape.com',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
  // Omaha OG7 was Omaha CW7 until December 2026; keep its published address working.
  redirects: { '/omaha-cw7': `${(process.env.BASE_PATH || '/').replace(/\/$/, '')}/omaha-og7/` },
  // Keep page styling with the HTML so a separate CSS request cannot leave it unstyled.
  build: { inlineStylesheets: 'always' },
  integrations: [starlight({
    title: 'oblong grape',
    description: 'Practical training in building software with AI, based on the Oblong Grape development process.',
    favicon: '/favicon.svg',
    customCss: ['./src/styles/docs.css'],
    components: { SiteTitle: './src/components/DocsBrand.astro', ThemeSelect: './src/components/ThemeSwitch.astro', Head: './src/components/DocsHead.astro', Footer: './src/components/DocsFooter.astro' },
    sidebar: [{ label: 'Learning', items: [
      { label: 'Student access', link: '/learning/' },
    ] }],
    pagefind: false,
    editLink: undefined,
  })],
});
