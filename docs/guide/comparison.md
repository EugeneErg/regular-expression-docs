# Comparison

## Generating strings

The [benchmark](https://github.com/EugeneErg/RegularExpression/tree/main/benchmarks/generators) takes every pattern of the PCRE2 test suite that some subject of the suite matches as a whole — 1 378 patterns, from `\d+` to recursion, conditionals and verbs — and asks each generator for one string. The string is then matched against the pattern by PCRE: as a whole, the way this library promises, or anywhere in it, the way `preg_match()` without anchors does.

| | This library | PHPRegex generator | ReverseRegex | RegRev |
|---|---:|---:|---:|---:|
| Version | 2.0 | 2.0.0-RC1 | 0.8.0 (ilario-pierbattista fork) | 0.4.0 |
| Matched as a whole | **1 378** | 1 348 | 220 | 234 |
| Matched only in part | 0 | 10 | 71 | 68 |
| Not matched | 0 | 0 | 180 | 647 |
| Pattern refused or error | 0 | 20 | 907 | 429 |

PHP 8.3, PCRE2 10.42, one string per pattern, each generator with its default settings and a fixed seed where it takes one.

- **PHPRegex** handles most of the suite too. It refused recursion and backreference patterns such as `^(\d+|\((?1)([+*-])(?1)\)|-(?1))$` and `^(xa|=?\1a)+$`, `\C` in UTF mode, and some conditionals.
- **ReverseRegex** and **RegRev** support a subset of the syntax — literals, classes, quantifiers, alternation — and are meant for simple formats, where they work.

What else the generators offer:

| | This library | PHPRegex generator | ReverseRegex | RegRev |
|---|---|---|---|---|
| Length you ask for | min and max, aimed at while building | `maxRepetition` only | no | no |
| Non-matching strings | near misses of a matching string | yes (`TestCaseGenerator`) | no | no |
| Several different strings | `generateMany()` | by calling again | by calling again | by calling again |
| Reproducible | a seeded `Randomizer` | a seed | a seeded random source | through `mt_srand()` |
| Strings checked by PCRE | always | through `generate()` | no | no |

## Wrappers of preg_*

| | This library | composer/pcre | spatie/regex | T-Regx |
|---|---|---|---|---|
| Errors as exceptions | yes | yes | yes | yes |
| Match as an object | `MatchResult` | arrays, or result objects with `Regex` | `MatchResult` | yes |
| Pattern as an object | yes | no, static calls | no, static calls | yes |
| Safe patterns from user input | `literal()` only | no | no | prepared patterns |
| Syntax tree, groups, lengths | yes | no | no | no |
| String generation | yes | no | no | no |

composer/pcre is the standard choice for a safer `preg_*` — Composer itself depends on it — and ships a PHPStan extension that types the matches; T-Regx has the richest matching API. Pick this library when you also want the patterns' strings or structure.

## Syntax trees

| | This library | PHPRegex parser |
|---|---|---|
| Tree of the PCRE2 syntax | yes, immutable nodes | yes, immutable nodes |
| Checked against PCRE | the whole PCRE2 test suite: groups, every subject matched by the pattern written back | compile verdicts on the PCRE2 test suite, matches on 212 patterns |
| Pattern written back | canonical, same matches as the original | yes |
| PCRE version targeting | 10.42 / 10.43+ syntax | per PCRE2 release |
| ReDoS detection, explanation, linting | no | yes |
| PHPStan, Psalm, Rector, Symfony, Laravel | no | yes |

PHPRegex is a toolkit for analysing patterns in a codebase. This library reads patterns to make strings from them, and proves its reading against PCRE match by match.

## When to pick something else

- **You only want `preg_*` that cannot fail silently**: composer/pcre.
- **You build patterns from user input**: T-Regx and its prepared patterns.
- **You audit patterns for ReDoS, or want regex rules in PHPStan or Rector**: PHPRegex.
- **Your formats are simple and you already use Faker**: its `regexify()` covers classes and quantifiers.
