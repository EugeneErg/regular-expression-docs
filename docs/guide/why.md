# Why this library

Validation code is full of regular expressions: usernames, SKUs, phone numbers, postcodes, slugs, IBANs. Testing it means inventing inputs by hand — a few that should pass, a few that should not — and the hand-picked ones are the easy ones. Nobody writes the 16-character username at the very limit, or the SKU with one digit too many.

This library turns the pattern into the inputs:

```php
use EugeneErg\RegularExpression\RegularExpression;
use EugeneErg\RegularExpression\Generation\StringGenerator;

$sku = RegularExpression::fromPattern('/[A-Z]{3}-\d{4}/');

(new StringGenerator())->generate($sku);                         // e.g. "GEE-0403"
(new StringGenerator())->generateMany($sku, 20);                   // twenty different SKUs
(new StringGenerator())->generateMany($sku, 20, matching: false);  // twenty near misses, e.g. "FCN9867", "YQO8-68", "IMJ4-282", "EEL-403["
```

What sets it apart:

- **Lengths.** `generate(minLength: 16, maxLength: 16)` aims at the length while it builds the string, so edge cases at a limit come out directly instead of by luck.
- **Near misses.** A non-matching string is most often a matching one with one character taken out, put in, changed or moved. Those are the inputs a validator gets wrong.
- **The whole syntax.** Lookarounds, backreferences, recursion, conditionals and verbs are handled where other generators stop. On the PCRE2 test suite it finds a string for every pattern that has one — see the [comparison](/guide/comparison).
- **Checked, not hoped.** Every string is matched against the whole pattern by PCRE before it is returned.

The same `RegularExpression` object also matches, replaces and splits — with an exception for every `preg_*` error — and gives the syntax tree of the pattern: its groups, the lengths it can match, the pattern in a canonical form.

## Who it is for

- **Tests of validation**: form requests, DTOs, value objects, `Assert` or Symfony `Regex` constraints. Feed a data provider with matching strings and near misses.
- **Fixtures and fake data** that must follow a format your code checks, where Faker has no formatter for it.
- **Fuzzing and property-based tests**: many different inputs of controlled length, reproducible with a seed.
- **Tools that read patterns**: the syntax tree, the groups and the lengths of a pattern, checked against PCRE.

## When not to use it

- **Only a safer `preg_*`.** If you never generate strings, composer/pcre is the smaller, de-facto standard wrapper.
- **Static analysis of patterns.** For ReDoS detection, explaining patterns, or PHPStan, Psalm and Rector rules, PHPRegex is the richer toolkit.
- **Strings from other regex dialects.** Patterns are read as PCRE2 reads them; JavaScript or POSIX patterns may mean something else.
