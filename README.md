# regular-expression docs

The documentation site of [eugene-erg/regular-expression](https://github.com/EugeneErg/RegularExpression): https://eugeneerg.github.io/regular-expression-docs/

This is where the packages are documented: the guides in `docs/guide/`, a page for each package in `docs/packages/` (listed in `scripts/packages.mjs`). The readme of each package's repository is short and points here; change the documentation here. The site is rebuilt every night, for the playground to run the latest releases.

The "Products" menu and the footer link to the author's other sites (`scripts/products.mjs`); the same file is in every docs repository.

```bash
npm ci
npm run dev                                  # the playground with the latest releases
LIBRARY_FROM=~/src npm run dev               # with local clones in ~/src/<repo>
```
