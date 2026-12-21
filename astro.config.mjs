import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sidebar from './src/sidebar.json' with { type: 'json' };

// Netlify supplies URL for production, including when building deploy previews.
const site = process.env.SITE_URL || process.env.URL;

export default defineConfig({
  ...(site ? { site } : {}),
  output: 'static',
  redirects: {
    // The in-world deployment notice uses this shorter URL.
    '/development/release-notes': '/development-docs/release-notes/',
  },
  integrations: [
    starlight({
      title: 'KOR',
      // The docs collection already includes a branded 404 page.
      disable404Route: true,
      routeMiddleware: './src/route-data.ts',
      description: 'KOR Synthetic RLV Controller documentation for Second Life.',
      logo: {
        light: './public/logo/230x50web.png',
        dark: './public/logo/230x50web_white.png',
        alt: 'KOR',
        replacesTitle: true,
      },
      favicon: '/favicon.svg',
      sidebar,
      components: { Search: './src/components/Search.astro' },
      social: [
        { icon: 'discord', label: 'Discord Help', href: 'https://discord.gg/ReCV36N8h8' },
        { icon: 'external', label: 'In-world support', href: 'https://my.secondlife.com/darx.snowpaw' },
      ],
      // LSL is not bundled with Shiki; keep these examples as readable plain text.
      expressiveCode: { shiki: { langAlias: { lsl: 'text' } } },
      customCss: ['./src/styles/custom.css'],
    }),
  ],
});
