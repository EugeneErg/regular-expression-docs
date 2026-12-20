import { defineConfig } from 'vitepress'
import { groups } from '../../scripts/packages.mjs'
import { productsFooter, productsNav } from '../../scripts/products.mjs'

export default defineConfig({
  title: 'Regular expression',
  description: 'Random strings from PCRE patterns for PHP tests — matching ones, of a given length, near misses — and patterns as objects.',
  base: '/regular-expression-docs/',
  cleanUrls: true,
  lastUpdated: true,
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/why' },
      { text: 'Generating', link: '/guide/generating' },
      { text: 'Recipes', link: '/guide/recipes' },
      { text: 'Playground', link: '/playground' },
      { text: 'Comparison', link: '/guide/comparison' },
      { text: 'Packages', link: '/packages/' },
      productsNav('Regular expression'),
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            { text: 'Why this library', link: '/guide/why' },
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Generating strings', link: '/guide/generating' },
            { text: 'Matching and replacing', link: '/guide/matching' },
            { text: 'The syntax tree', link: '/guide/syntax-tree' },
            { text: 'Analysing patterns', link: '/guide/analysing' },
            { text: 'JavaScript and JSON Schema', link: '/guide/ecmascript' },
            { text: 'Upgrading', link: '/guide/upgrading' },
            { text: 'Recipes', link: '/guide/recipes' },
            { text: 'Comparison', link: '/guide/comparison' },
          ],
        },
      ],
      '/packages/': groups.map((group) => ({
        text: group.title,
        items: group.packages.map((pkg) => ({ text: pkg.name, link: `/packages/${pkg.slug}` })),
      })),
    },
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: 'https://github.com/EugeneErg/RegularExpression' }],
    editLink: {
      pattern: 'https://github.com/EugeneErg/regular-expression-docs/edit/main/docs/:path',
    },
    footer: { message: `MIT licensed · Also: ${productsFooter('Regular expression')}` },
  },
})
