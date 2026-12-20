# JavaScript and JSON Schema

A PCRE pattern from PHP, written in ECMA-262 so that it matches the same strings in JavaScript: for the
`pattern` of a JSON Schema or an OpenAPI document, for a form checked in the browser before PHP checks it
again. And [the other way](#from-javascript-to-php): a pattern from a schema or from JavaScript, checked in PHP.

```php
use EugeneErg\RegularExpression\Ecma262\Translator;
use EugeneErg\RegularExpression\RegularExpression;

$translation = (new Translator())->fromPcre(RegularExpression::fromPattern('/^[A-Z]{3}-\d{4}$/u'));

$translation->pattern;           // ^[A-Z]{3}-\p{Nd}{4}(?=\n?$)
$translation->unicodeOnly;       // true: right only with the u flag
$translation->needsLookbehind;   // false: no (?<=…), which Safari before 16.4 lacks
```

In JavaScript: `new RegExp(translation, 'u')`. Try any pattern on the JavaScript tab of the
[playground](../playground), where your browser runs the translation beside PHP.

## Why not copy the pattern

The same text means different things in the two engines, and a copied pattern lets through what PHP refuses,
or the other way round:

| PCRE in PHP | ECMA-262 | Written as |
|---|---|---|
| `$` matches before a final line break: `/^\d+$/` takes `"12\n"` | `$` is the end | `(?=\n?$)`, or `$` with the `D` modifier |
| `\d` and `\w` with `u` are Unicode: `٣` is a digit | ASCII only | `\p{Nd}`, `[\p{L}\p{N}_]` |
| `\s` is the space PCRE counts | Unicode space, `\uFEFF` too | the characters PCRE takes |
| `i` takes the Kelvin sign for `k` and `ſ` for `s` with `u` | needs the `i` flag for the whole pattern | `[Kk\u212A]`, `[Ssſ]` |
| `m` ends lines at `\n` | at `\n`, `\r`, `\u2028`, `\u2029` | `(?:^\|(?<=\n)(?!$))`, `(?=\n\|$)` |
| `a++`, `(?>…)` never give back | no possessive repeats or atomic groups | `(?=(a+))\1`, later groups renumbered |
| `\R` is atomic, `U` makes repeats lazy, `A` anchors | — | written out |

What a class, `\d`, `\w`, `\s`, `.` or a letter under `i` takes is asked of PCRE itself, character by
character, so the translation follows the PCRE your PHP has. A class of plain characters and ranges is
written as you wrote it.

## What has no equivalent

Refused, all at once, in the order of the pattern:

```php
use EugeneErg\RegularExpression\Ecma262\UntranslatableException;

try {
    (new Translator())->fromPcre(RegularExpression::fromPattern('/(a)?b\1|(?R)/'));
} catch (UntranslatableException $exception) {
    foreach ($exception->issues as $issue) {
        $issue->offset;      // 5, then 8: in characters of the pattern without delimiters
        $issue->length;      // 2, then 4
        $issue->construct;   // \1, then (?R)
        $issue->kind;        // IssueKind::UnsetBackreference, then IssueKind::Recursion
        $issue->reason;      // for people; it may be reworded
    }
}
```

`IssueKind` is what to decide on: recursion, conditionals, backtracking verbs, callouts, branch resets,
duplicate names, `\G`, `\K`, `\X`, `\C`, start options that change matching, a backreference under `i`, a
backreference to a group that may not be set (PCRE fails it, ECMA-262 matches it as empty), and atomic
groups, possessive repeats or backreferences inside a lookbehind, which ECMA-262 reads backwards.

A pattern without `u` reads bytes in PHP: `/^.{3}$/` refuses `ёж`, four bytes. Whatever can take one byte of a
character (`.`, `[^a]`, `\W`, a byte above 0x7F) is refused with `IssueKind::ByteSemantics` or
`IssueKind::Bytes`. Add `u`, or translate it as if it had `u`:

```php
(new Translator(assumeUtf8: true))->fromPcre($regex)->assumedUtf8;   // true
```

`new Translator(modifiers: true)` writes letters under `i` as ES2025 `(?i:…)` groups, for engines that have them.

## From JavaScript to PHP

`toPcre()` reads a pattern as `RegExp` reads it with its flags and writes it in PCRE:

```php
$translator = new Translator();

$translator->toPcre('^\d+$');                          // /^[0-9]+$/Du
$translator->toPcre('^[a-z]+$', 'i')->matches('ABC');   // true
$translator->toPcre('(a)?b\1')->matches('b');           // true, as in JavaScript
```

The flags are `RegExp`'s: `i`, `m`, `s`, `u`, `v` and `y` change what matches, `d` and `g` do not; the default is
`u`, as JSON Schema means it. The same differences are written out the other way:

| ECMA-262 | Written in PCRE as |
|---|---|
| `\d`, `\w`, `\s` are ASCII (and JavaScript's spaces) | `[0-9]`, `[0-9A-Z_a-z]`, the space characters: PHP's `u` would make them Unicode |
| `i` with `u`: simple case folding; without `u`: upper case, never a letter beyond ASCII to an ASCII one | the cases written out: `/k/iu` takes the Kelvin sign, `/k/i` does not |
| `.`, `^`, `$` and `m` end lines at `\n`, `\r`, `\u2028`, `\u2029`; `$` is the end | those characters, and the `D` modifier |
| `\b` over ASCII word characters | lookarounds |
| a backreference to a group not set matches nothing | `(?(1)\g{1})`: PCRE would fail it |
| `y` anchors where the search starts | the `A` modifier |

A class of plain characters and ranges is written as you wrote it. A pattern `RegExp` refuses throws
`InvalidPatternException`; what PCRE cannot do throws `UntranslatableException` with the same issues: a
backreference to a group in a repeat (ECMA-262 clears it at each round, PCRE keeps it), a lookbehind whose branches
differ in length, a property PCRE does not know, a group name beyond ASCII, the set operations of `v`, Annex B
octal escapes and, without `u`, whatever takes half of a character beyond U+FFFF.

## How it is checked

`Ecma262\DifferentialTest` translates the patterns of both corpora — 671 from real projects and the PCRE2 test
suite — and Node runs each translation on the suite's subjects and on generated matches, near misses and search
strings, each also with a line break, a letter beyond ASCII and a character beyond U+FFFF around it: 2 490
patterns, about 200 000 subjects, no difference from `preg_match()`.

The other way, the same patterns read as ECMA-262 with and without `u`: 6 500 translated on 400 000 subjects,
and every pattern `RegExp` refuses refused too. Case folding is checked against V8 for every character with a
case.

Unicode properties written as `\p{…}` follow the JavaScript engine's Unicode version, which may be newer than
PCRE's, and case folding follows PHP's mbstring: a character assigned since may differ.
