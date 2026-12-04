# The syntax tree

A pattern is read into a tree once, on first use, by a PEG grammar of the PCRE2 syntax.

```php
$pattern = RegularExpression::fromPattern('/(?<year>\d{4})-(\d\d)?/');

$pattern->groups();        // [1 => "year", 2 => null]
$pattern->minLength();     // 5
$pattern->maxLength();     // 7, or null when there is no limit
$pattern->syntaxTree();    // Syntax\Nodes\Pattern
$pattern->normalize();     // the pattern written back from the tree: /(?<year>\d{4})-(\d\d)?/
```

## Nodes

The tree is made of immutable nodes in `EugeneErg\RegularExpression\Syntax\Nodes`:

| Node | Stands for |
|---|---|
| `Pattern` | the whole pattern: start options such as `(*UTF)`, the body, the groups |
| `Alternation` of `Sequence`s | `a|b|c` |
| `Literal` | one character, by code point |
| `CharacterType` | `\d`, `\w`, `.`, `\R`, `\X` … |
| `UnicodeProperty` | `\p{Lu}`, `\P{Cyrillic}` |
| `CharacterClass` | `[…]`, with `Range` and `PosixClass` items; `ExtendedCharacterClass` for `(?[…])` |
| `Quantified` | a node with `min`, `max` (null for no limit) and greedy, lazy or possessive |
| `Group` | capturing (number, name), non-capturing with options, atomic, branch reset, lookarounds, script runs, scan substrings |
| `Conditional` | `(?(1)…|…)`, `(?(<name>)…)`, `(?(R)…)`, `(?(DEFINE)…)`, `(?(VERSION>=10.4)…)`, assertion conditions |
| `Backreference`, `Subroutine` | `\1`, `\k<name>`, `(?1)`, `(?&name)`, `(?R)`, `(?1(2,3))` |
| `Assertion` | `^`, `$`, `\b`, `\A`, `\z`, `\G`, `\K` … |
| `OptionSetting`, `Verb`, `Callout` | `(?i)`, `(*SKIP)`, `(?C1)` |

Each node writes itself back with `__toString()` and knows the fewest and the most characters it can match.

## What is covered

The PCRE2 syntax PHP uses: escapes in every form (`\x{…}`, `\o{…}`, `\cX`, `\N{U+…}`, octal or backreference by PCRE's rules), `\Q…\E`, classes with POSIX names, all quantifier forms, named groups in the three syntaxes, branch reset, relative references (resolved to numbers), recursion and subroutine calls, conditionals, verbs, callouts, start-of-pattern options, comments, and the `x` and `xx` modes — also switched on inside a pattern with `(?x)`. The `n` modifier (no auto capture) is honoured in numbering, and the PCRE2 10.43–10.47 additions are read too.

Some syntax depends on the PCRE version: `{,3}` and spaces inside braces are quantifiers since 10.43 and text before. The installed version decides, or ask for one:

```php
(string) (new RegularExpression('a{,3}'))->syntaxTree('10.42');   // "a\{,3\}"
(string) (new RegularExpression('a{,3}'))->syntaxTree('10.43');   // "a{0,3}"
```

## The canonical pattern

`normalize()` writes the pattern back from the tree: comments and extended-mode spaces dropped, escapes normalised (`\x41` → `A`, `a{0,}` → `a*`, `\k'n'` → `\k<n>`), and a form that means the same in every mode:

```php
RegularExpression::fromPattern("/(?x) a{1,}  # one or more\n [0-9] /i")->normalize();   // /(?x)a+[0-9]/i
```

## Lengths

Lengths are in characters (bytes without `u`). A node alone knows little about a backreference or a recursion — 0 to unlimited — and `\K` or `(*ACCEPT)` are not taken into account. The generator works the lengths out further, with groups' lengths for calls and backreferences.

## Checked against PCRE

The tests read the 3 000+ patterns of the PCRE2 test suite as normal and as extended patterns and check each one the installed PCRE compiles against PCRE itself:

- the groups are PCRE's groups;
- the pattern written back compiles, reads back to itself, and matches each of the suite's 6 600 subjects exactly as the original;
- every match is within the computed lengths.

They run on PCRE2 10.42 locally and on 10.47 in CI.
