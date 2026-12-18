# Getting started

## Install

```bash
composer require eugene-erg/regular-expression
```

PHP 8.3+ with `ext-mbstring`. The only dependency is [eugene-erg/peg-parser](/packages/peg-parser), which reads the patterns.

## A pattern

```php
use EugeneErg\RegularExpression\RegularExpression;

$username = RegularExpression::fromPattern('/[a-z][a-z0-9_]{2,15}/');   // as preg_* take it
$username = new RegularExpression('[a-z][a-z0-9_]{2,15}');            // the same: "/" and no modifiers
$title = new RegularExpression('\p{Lu}\p{Ll}+', 'u');               // with modifiers
```

The pattern compiles when the object is made: an invalid one, or an unknown modifier, throws `RegularExpressionException` right there.

## Strings for a test

```php
(new StringGenerator())->generate($username);                              // e.g. "efehgezbxr5615ph"
(new StringGenerator())->generate($username, minLength: 3, maxLength: 3);    // e.g. "efe": the shortest
(new StringGenerator())->generateMany($username, 5);                         // five different usernames
(new StringGenerator())->generateNonMatching($username);                   // e.g. "hm07eJtajfl"
```

"Matching" means **as a whole**: the pattern matches the entire string, as if it were written `\A(?:…)\z`. A non-matching string may still contain a match — `"z1o5b\"pmh8980"` starts with one — which is exactly what an unanchored validator lets through.

In a PHPUnit test:

```php
public static function usernames(): iterable
{
    $pattern = RegularExpression::fromPattern(User::USERNAME_PATTERN);

    foreach ((new StringGenerator())->generateMany($pattern, 20) as $valid) {
        yield $valid => [$valid, true];
    }

    foreach ((new StringGenerator())->generateMany($pattern, 20, matching: false) as $invalid) {
        yield $invalid => [$invalid, false];
    }
}

#[DataProvider('usernames')]
public function testUsername(string $username, bool $valid): void
{
    self::assertSame($valid, User::isValidUsername($username));
}
```

## The same strings every run

```php
use EugeneErg\RegularExpression\Generation\StringGenerator;
use Random\Engine\Mt19937;
use Random\Randomizer;

$generator = new StringGenerator(randomizer: new Randomizer(new Mt19937(42)));

$generator->generate($username);   // "vbpq5fb", every time
```

## Matching

```php
$username->matches('bob_42');                // true
$username->match('hi, bob_42!')?->text();     // "bob_42"
$username->replace('bob_42', '[$0]');        // "[bob_42]"
```

## Next

- [Generating strings](/guide/generating): lengths, many strings, near misses, the generator's settings.
- [Matching and replacing](/guide/matching): `MatchResult`, callbacks, errors.
- [The syntax tree](/guide/syntax-tree): groups, lengths, the canonical pattern.
- [Recipes](/guide/recipes).
