# Analysing patterns

## In plain words

```php
RegularExpression::fromPattern('/^(?<y>\d{4})-(\d\d)$/m')->explain();
```

```
- the start of a line
- group 1 "y":
  - a digit — 4 times
- "-"
- group 2:
  - a digit — 2 times
- the end of a line
```

One part per line, nested as the pattern is. The `m` and `s` modes, including those switched inside the pattern, change what `^`, `$` and `.` are said to be; Unicode properties get their names, bytes that are not printable are escaped.

## ReDoS

```php
$found = RegularExpression::fromPattern('/^(a+)+$/')->findReDoS();

$found[0]->kind;     // "exponential" (or "polynomial")
$found[0]->part;     // "(a+)+"
$found[0]->reason;   // "it repeats a part that repeats itself: …"
$found[0]->attack;   // "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"
$found[0]->fix;      // "(a+)++"
```

Every repeat that could backtrack without end gets an input built to make it do so, and PCRE runs it, without JIT and with the default backtrack limit. Only a repeat on which PCRE gives up is reported, so a report is never a false alarm and its `attack` is the proof. An empty list is not a proof of safety. The search stops after `findReDoS(seconds: 5.0)`.

## PCRE versions

PHP builds bring different PCRE2 releases; a pattern written on one may not compile, or mean something else, on another.

```php
$pattern = RegularExpression::fromPattern('/(*pla:a)(?<n>a){2,}+\g<n>/');

$pattern->pcreRequirements();
// ['alphabetic assertion names: (*pla:…), (*atomic:…)' => '10.33']
$pattern->minimumPcreVersion();   // "10.33"
```

The syntax a release brought, from 10.23 to 10.47, the newest first; `minimumPcreVersion()` is `"10.30"` for a pattern that needs nothing newer. It is checked against a real PCRE2 10.42 on the PCRE2 test suite, both ways: each pattern it says needs a release after 10.42 is one 10.42 refuses to compile, and each pattern 10.42 refuses is one it says needs a later release.

## PHPStan

With [phpstan/extension-installer](https://github.com/phpstan/extension-installer) the extension is on by itself; without it:

```neon
includes:
    - vendor/eugene-erg/regular-expression/extension.neon
```

For patterns made of constant strings — `new RegularExpression('…')`, `fromPattern('…')`, `literal('…')`, `->withModifiers('…')` — PHPStan then:

- reports a pattern that does not compile, with PCRE's message;
- reports `group('name')` of a group the pattern does not have;
- reports ReDoS, with the input that proves it;
- knows the groups: `match()` returns a result whose `group('year')` is `string`, or `string|null` for a group that may not take part, and the callback of `replace()` gets the same type.

```neon
parameters:
    regularExpression:
        reDoS: false          # on by default
        reDoSSeconds: 1.0     # time for each pattern
```
