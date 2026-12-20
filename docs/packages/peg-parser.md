---
title: "eugene-erg/peg-parser"
---

<div v-pre>

# peg-parser

Parsing expression grammars ([PEG](https://en.wikipedia.org/wiki/Parsing_expression_grammar)) for PHP.
A grammar is a set of named rules built from a few expressions; the parser turns a string into a tree of
named nodes and tokens, or says where and why it does not match. It is the parser of
[eugene-erg/icu-message-format-parser](https://github.com/EugeneErg/icu-message-format-parser).

```bash
composer require eugene-erg/peg-parser
```

```php
use EugeneErg\PegParser\Grammar;
use EugeneErg\PegParser\Parser;
use EugeneErg\PegParser\Peg;

$grammar = new Grammar(
    rules: [
        'message' => Peg::many(Peg::choice(Peg::ref('argument'), Peg::token('text', Peg::pattern('[^{]++')))),
        'argument' => Peg::node('argument', '{', Peg::token('name', Peg::pattern('\w+')), '}'),
    ],
    start: 'message',
);

$tree = (new Parser($grammar))->parse('Hello, {name}!');
// Node('message', [Token('text', 'Hello, '), Node('argument', [Token('name', 'name')]), Token('text', '!')])
```

## Expressions

| `Peg::` | PEG | Matches |
|---|---|---|
| `literal('ab')`, or just `'ab'` | `"ab"` | exactly this text |
| `pattern('[a-z]+', flags: 'i')` | | a PCRE pattern at the current place (anchored with `\G`, flag `u` always on) |
| `any()` | `.` | one character |
| `seq(a, b)` | `a b` | a, then b |
| `choice(a, b)` | `a / b` | the first that matches: **ordered**, no ambiguity |
| `many(a)` / `some(a)` / `optional(a)` | `a*` / `a+` / `a?` | as many as possible (greedy, no backtracking into it) |
| `repeat(a, 2, 5)` | `a{2,5}` | from 2 to 5 times |
| `and(a)` / `not(a)` | `&a` / `!a` | checks what follows without consuming it |
| `end()` | `!.` | the end of the subject |
| `empty()` | `ε` | nothing, always matches |
| `ref('rule')` | `rule` | a rule of the grammar, so rules can be recursive |

Wherever an expression is expected, a string is a literal; several expressions in `many()`, `optional()`,
`node()` and the like are a sequence.

## The tree

Only two expressions produce output, everything else is syntax:

- `Peg::node('name', …)` — a `Node` with the nodes and tokens found inside, the matched `text` and `offset`;
  `get('name')` and `all('name')` find children.
- `Peg::token('name', expression, value: null)` — a `Token` with the matched text, or `value` if given
  (`Peg::token('quote', "''", "'")`). For a pattern, its named groups are in `$token->groups`:
  `Peg::token('range', Peg::pattern('\{(?<from>\d+),(?<to>\d+)\}'))`.

`parse()` returns a `Node` named after the start rule. The whole subject must match. `matches()` only says
whether it does.

## Errors

`ParseException` (a `LogicException`) points at the furthest place the parser reached and lists what it
expected there:

```
Unexpected end of input at line 2, column 30, expected an option key or "}".
```

It has `lineNumber`, `column` (from 1, in characters), `offset` (from 0, in characters), `byteOffset` and
`expected`. Name an expression for errors with `Peg::expected('an option key', …)`: then the description
is reported instead of the patterns inside it.

Mistakes in the grammar are `GrammarException`, thrown at once: a pattern that does not compile, an unknown
rule, an empty literal, left recursion (`e = e "+" a`), and a pattern that hits a PCRE limit while matching
— it is never taken for "does not match".

## Speed

Every pattern is one `preg_match()` at an offset, so a long run of text is read in one step: the parse is
linear in the length of the subject. A million characters of text and arguments take a few hundred
milliseconds, plain text alone a few milliseconds.

- **Write long runs with possessive quantifiers**: `[^'{]*+(?:'(?!\{)[^'{]*+)*+` rather than
  `(?:[^'{]|'(?!\{))+`. The second repeats a group per character and runs out of the PCRE JIT stack on
  long input (you get a `GrammarException`, not a wrong result).
- `choice()` backtracks: an alternative that fails late is matched again by the next one. When a grammar
  backtracks a lot, `new Grammar(…, memoize: true)` remembers every rule result by offset (packrat
  parsing): linear time on any grammar, at the cost of memory.

## A grammar from a recursive pattern

A grammar already written as a PCRE pattern, with `(?(DEFINE)…)`, `(?&name)` or `(?R)`, need not be written again:
[eugene-erg/regex-grammar](https://github.com/EugeneErg/regex-grammar) turns it into a `Grammar` whose named groups
are the nodes of the tree, and finds where it and PCRE read a subject differently.

```php
$grammar = EugeneErg\RegexGrammar\RegexGrammar::from('/\((?:[^()]++|(?R))*\)/');
(new Parser($grammar))->matches('(a(b)c)');   // true
```

## Development

```bash
composer check   # pint, phpstan (level max), phpunit
```

</div>

---

<small>`composer require eugene-erg/peg-parser` · [peg-parser on GitHub](https://github.com/EugeneErg/peg-parser)</small>
