# Matching and replacing

`RegularExpression` wraps `preg_*` with two differences: results are objects, and every error is an exception.

## Making a pattern

```php
use EugeneErg\RegularExpression\RegularExpression;

RegularExpression::fromPattern('/(?<year>\d{4})-(?<month>\d\d)/i');   // any delimiter: #…#, ~…~, {…}, (…) …
new RegularExpression('a/b', 'i');                                    // written as /a\/b/i
new RegularExpression('a/b', 'i', '#');                               // written as #a/b#i
RegularExpression::literal('1.5 (beta)');                             // matches exactly that text
$pattern->withModifiers('iu');                                        // the same pattern, other modifiers
```

`pattern`, `modifiers`, `openDelimiter` and `closeDelimiter` are public read-only properties, `(string) $pattern` is the pattern as `preg_*` take it. The delimiter is escaped where the pattern has it unescaped, so `'a/b'` and `'a\/b'` both work.

## Values in a pattern

Text from users or settings goes into a pattern through `template()`, never by joining strings:

```php
RegularExpression::template('^{{word}}\s+{{kinds}}$', [
    'word' => 'a.b c',            // a string is quoted: matches exactly that text
    'kinds' => ['cat', 'dog?'],   // a list is an alternation of quoted texts
], 'i');
// /^a\.b\ c\s+(?:cat|dog\?)$/i
```

::: v-pre
An empty list matches nothing (`(*FAIL)`). A placeholder with no value, or a value with no placeholder, throws. `\{{` is a literal `{{`. Whitespace is escaped as well, so the values stay literal under the `x` modifier — `RegularExpression::quote()` does the same for one text, and `literal()` uses it.
:::

## Matching

```php
$date = RegularExpression::fromPattern('/(?<year>\d{4})-(?<month>\d\d)(?<day>-\d\d)?/');

$date->matches('2026-12');                 // true

$match = $date->match('on 2026-12!');      // MatchResult, or null when nothing matches
$match->text();                            // "2026-12"
$match->offset();                          // 3, in bytes
$match->group('year');                     // "2026"
$match->group(2);                          // "12"
$match->group('day');                      // null: the group took no part
$match->has('day');                        // false
$match->capture('month');                  // Capture { text: "12", offset: 8 }
$match->groups();                          // [0 => "2026-12", "year" => "2026", 1 => "2026", "month" => "12", 2 => "12"]

$date->matchAll('2026-12, 2027-01');       // list<MatchResult>
$date->match($subject, offset: 10);        // start searching at byte 10
```

A group that took no part in the match is missing, not `''`: `(a)?b` on `"b"` has no group 1, while `(a*)b` has group 1 equal to `''`.

## Replacing

```php
$date->replace('2026-12', '$2/$1');                                    // "12/2026"
$date->replace('2026-12', fn (MatchResult $m): string => $m->group('month'));   // "12"
$date->replace(['a' => '2026-12', 'b' => 'none'], '$1');                // ["a" => "2026", "b" => "none"]
$date->replace($text, '…', limit: 1, count: $count);                   // $count: how many were made
```

One method for strings and arrays (keys kept), with a replacement string — `$1`, `${name}` — or a callback that gets a `MatchResult` with offsets. The return type follows the subject.

## Filtering and splitting

```php
$number = new RegularExpression('^\d+$');
$number->filter(['12', 'ab', '3']);                 // [0 => "12", 2 => "3"]
$number->filter(['12', 'ab', '3'], invert: true);    // [1 => "ab"]

$comma = new RegularExpression('(,)');
$comma->split('a,b,,c');                            // ["a", "b", "", "c"]
$comma->split('a,b,,c', withoutEmpty: true);        // ["a", "b", "c"]
$comma->split('a,b', withDelimiters: true);         // ["a", ",", "b"]
$comma->splitWithOffsets('a,b');                    // [Capture("a", 0), Capture("b", 2)]
```

## Errors

`preg_*` reports a failure — the backtrack or recursion limit, broken UTF-8 in a `u` pattern — by returning `false` or `null`, which code easily reads as "no match". Here every method throws `RegularExpressionException` with PCRE's message and error code:

```php
ini_set('pcre.backtrack_limit', '1000');

(new RegularExpression('(?:\D+|<\d+>)*[!?]'))->match('foobar foobar foobar foobar');
// RegularExpressionException: Backtrack limit exhausted
```

## Several patterns

`RegularExpressions` applies patterns one after another, each to what the ones before it made, as `preg_replace()` does with an array of patterns:

```php
use EugeneErg\RegularExpression\RegularExpressions;

$cleanup = new RegularExpressions(new RegularExpression('\s+'), new RegularExpression('^ | $'));

$cleanup->replace('  a   b  ', [' ', '']);   // "a b"
$cleanup->replace('  a   b  ', '_');         // "_a_b_": one replacement for all
```

Replacements may be strings and callbacks mixed, one for each pattern.
