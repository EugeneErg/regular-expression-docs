# Generating strings

The methods of `Generation\StringGenerator`, each given the `RegularExpression`:

| Method | Gives |
|---|---|
| `generate($regex, ?int $minLength, ?int $maxLength)` | one string the whole pattern matches |
| `generateNonMatching($regex, ?int $minLength, ?int $maxLength)` | one string it does not match |
| `generateContaining($regex, ?int $minLength, ?int $maxLength)` | one string the pattern finds a match in, as `preg_match()` searches |
| `generateMany($regex, int $count, ?int $minLength, ?int $maxLength, bool $matching = true)` | `$count` different strings, matching or not |
| `simplest($regex)` | the simplest matching string, the same every time: for people to read |

The generator's own settings are in its constructor (see [settings](#settings)). Every string is matched against the whole pattern by PCRE before it is returned; when none is found, `Generation\NoStringFoundException` says why.

## The simplest string

```php
(new StringGenerator())->simplest(RegularExpression::fromPattern('/^[A-Z]{3}-\d{4}$/'));   // "AAA-0000", every time
```

For an example in documentation or in an error message, where a random string would change every run and
read worse: the first branch, the fewest repeats, the plainest character of each class (a small letter, a
capital, a digit, other printable ASCII, then a small letter beyond ASCII, the lowest), the case as written.
Where a lookaround or a backreference refuses that string, the search goes on with a fixed seed. A test holds
the string of each of 671 real patterns, so it does not change within 3.x. A pattern that cannot match
(`[^\s\S]`, `a(?!a)a`) throws `NoStringFoundException`.

## How a string is made

The syntax tree of the pattern is walked with random choices: a branch of an alternation, a repeat count, a character from those a class allows. On the way:

- **backreferences** repeat what their group made, **subroutine calls** and **recursion** make the group again, and a call like `(?1(2))` keeps the groups it returns;
- **conditionals** follow their condition — a group set or not, recursion, the PCRE version;
- **lookarounds**, `\b`, `^` and `$` are checked where they stand, and a part that breaks one is made again; a positive lookbehind may write its text over what came before it, so `(?>.*)(?<=abcd)` is met at once;
- a branch with an end anchor that more text must follow is not taken: `(?:\d+(?:\s|$)){30}\w+` never picks `$` too early;
- **`(*ACCEPT)`** ends the call or the match, **`(*FAIL)`** abandons the attempt; **scan substrings** `(*scs:…)` make their group fit.

Characters come from printable ASCII first, then from the rest of Latin-1 or, with the `u` modifier, Unicode, when a class (`\p{Cyrillic}`, `[^\x00-\x7f]`) allows nothing simpler:

```php
(new StringGenerator())->generate(RegularExpression::fromPattern('/\p{Cyrillic}{4,6}/u'));     // e.g. "ѭАѽєӟЗ"
(new StringGenerator())->generate(RegularExpression::fromPattern('/<(?<tag>[a-z]+)>[^<]*<\/\k<tag>>/'));   // e.g. "<eelwushe>lmv1</eelwushe>"
```

## Lengths

```php
$username = RegularExpression::fromPattern('/[a-z][a-z0-9_]{2,15}/');

(new StringGenerator())->generate($username, minLength: 16, maxLength: 16);   // e.g. "efehgezbxr5615ph"
(new StringGenerator())->generate($username, maxLength: 5);                   // 3 to 5 characters
(new StringGenerator())->generate(RegularExpression::fromPattern('/\((?:[^()]|(?R))*\)/'), 10, 10);   // e.g. "(Tv!zI1vg)"
```

Lengths are in characters: code points with the `u` modifier, bytes without. The generator does not make strings and throw away the wrong ones: it picks a length between the bounds, then branches and repeat counts so that the parts add up to it. Subroutine calls and backreferences count with the lengths of their groups.

A length the pattern cannot have is refused before any attempt:

```php
(new StringGenerator())->generate(RegularExpression::fromPattern('/\d{2}/'), 5);
// RegularExpressionException: No string matching /\d{2}/ of length 5 or more can exist:
// its strings have 2 to 2 characters.
```

When the lengths are only known roughly — `(?:ab)+` cannot have 3 characters, but its bounds are 2 to unlimited — the generator tries `attempts` times and then says it found nothing.

## Near misses

```php
$phone = RegularExpression::fromPattern('/\+\d{1,3} \d{3} \d{3}-\d{2}-\d{2}/');

(new StringGenerator())->generateMany($phone, 5, matching: false);
// e.g. "+46 004 840-1-57", "+979 50a9 496-06-79", "+6 548 6P00-01-01", "+14 375 15785-11", "vv\"\f+D"
```

Three times in four, a non-matching string is a matching one with one change — sometimes two or three: a character taken out, put in, replaced, or two swapped. The characters put in come from the pattern itself and from printable ASCII, so `\d` gets a letter and `-` goes missing. The rest are random strings. Without the `u` modifier no byte beyond ASCII is made up, so the strings stay valid UTF-8.

A pattern that matches every string, such as `/.*/s`, has no non-matching string: the generator throws after `attempts` tries.

## Patterns for searching

Some patterns are written for `preg_match()` to find something inside a text, and no string matches them as a whole: `(And|Or)(?=[A-Z])` wants a capital letter after the match. `generateContaining()` makes a string the pattern finds a match in — a leading lookbehind and a trailing lookahead become text around the match:

```php
(new StringGenerator())->generateContaining(RegularExpression::fromPattern('/(And|Or)(?=[A-Z])/'));
// e.g. "OrO", "OrP", "AndN"
```

Every string is checked with `preg_match()` before it is returned. The lengths count the whole string, the context included.

## Many different strings

```php
(new StringGenerator())->generateMany(RegularExpression::fromPattern('/[a-c]{2}/'), 9);   // all nine, in random order
(new StringGenerator())->generateMany(RegularExpression::fromPattern('/a|b/'), 3);
// NoStringFoundException: Only 2 different strings matching /a|b/ were found, 3 were wanted.
```

`generateMany()` stops when `attempts` strings in a row repeat ones it already has, and says how many it found.

## Settings

```php
use EugeneErg\RegularExpression\Generation\StringGenerator;

$generator = new StringGenerator(
    maxRepetition: 3,     // *, + and {n,} repeat at most 3 times more than their minimum (default 8)
    attempts: 100,        // strings made before giving up (default 100)
    randomizer: new Random\Randomizer(new Random\Engine\Mt19937(42)),   // repeatable strings
    maxLength: 100_000,   // the longest string in bytes: (a{1000}){1000} is given up (default 100 000)
);

$generator->generate($pattern);
```

A length you ask for overrides `maxRepetition`: `generate(minLength: 200)` on `\d+` makes 200 digits.

## Faker

```php
use EugeneErg\RegularExpression\Faker\RegularExpressionProvider;

$faker = Faker\Factory::create();
$faker->addProvider(new RegularExpressionProvider($faker));

$faker->regex('/[A-Z]{2}\d{4}/');          // e.g. "PH6411"
$faker->regex('/\w+@\w+\.com/', 10, 20);   // 10 to 20 characters
$faker->regexNot('/[A-Z]{2}\d{4}/');       // a string it does not match
```

The strings follow `$faker->seed()`, so seeded factories and tests stay repeatable. Unlike Faker's own `regexify()`, which covers classes and quantifiers, the provider takes any PCRE2 pattern.

## How well it works

On the PCRE2 test suite — every pattern that some subject of the suite matches as a whole, 1 378 of them — the generator finds a string for all of them, with each of the three seeds tried. With a length picked among those a pattern was seen to make, it hits the length in 677 cases of 678. The [comparison](/guide/comparison) runs the same patterns through other generators.
