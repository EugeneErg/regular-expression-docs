// The author's other products, for the "Products" menu. The same file is in every docs repository:
// collections-docs, icu-i18n-docs, assert-docs, telegram-bot-api-client-docs, regular-expression-docs and
// open-api-docs.
// Add a product to all of them.
export const products = [
  { name: 'Collections', link: 'https://eugeneerg.github.io/collections-docs/', summary: 'Immutable typed collections' },
  { name: 'ICU i18n translator', link: 'https://eugeneerg.github.io/icu-i18n-docs/', summary: 'Machine translation of ICU messages' },
  { name: 'Assert', link: 'https://eugeneerg.github.io/assert-docs/', summary: 'Composable validation rules' },
  { name: 'Telegram Bot API client', link: 'https://eugeneerg.github.io/telegram-bot-api-client-docs/', summary: 'Typed Telegram Bot API client' },
  { name: 'Regular expression', link: 'https://eugeneerg.github.io/regular-expression-docs/', summary: 'Strings from PCRE patterns, and patterns as objects' },
  { name: 'OpenAPI', link: 'https://eugeneerg.github.io/open-api-docs/', summary: 'OpenAPI 3.0, 3.1 and 3.2 documents as PHP objects' },
];

// The "Products" menu of the site named `current`: its own entry leads home, the others to their sites.
export function productsNav(current) {
  return {
    text: 'Products',
    items: products.map((product) => ({
      text: product.name,
      link: product.name === current ? '/' : product.link,
    })),
  };
}

// A footer line with links to the other products.
export function productsFooter(current) {
  return products
    .filter((product) => product.name !== current)
    .map((product) => `<a href="${product.link}">${product.name}</a>`)
    .join(' · ');
}
