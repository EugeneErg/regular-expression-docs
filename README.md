# regular-expression docs

The documentation site of [eugene-erg/regular-expression](https://github.com/EugeneErg/RegularExpression): https://eugeneerg.github.io/regular-expression-docs/

The guides live here, in `docs/guide/`. The package pages are built from the readme of each package's repository (`scripts/packages.mjs`), so a package is documented in one place; the site is rebuilt every night to follow them.

The "Products" menu and the footer link to the author's other sites (`scripts/products.mjs`); the same file is in every docs repository.

```bash
npm ci
npm run dev                                  # readmes from GitHub
READMES_FROM=~/src npm run dev               # readmes from local clones in ~/src/<repo>
```
