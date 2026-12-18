# Analysing patterns

Each analysis is a class that takes the pattern: `Explain\Explainer`, `Pcre\Requirements`, `ReDoS\Detector`,
`Lint\Linter` and `Optimize\Optimizer`, all under `EugeneErg\RegularExpression\`. Since 3.0 none of them is a
method of `RegularExpression`.

## In plain words

```php
(new Explainer())->explain(RegularExpression::fromPattern('/^(?<y>\d{4})-(\d\d)$/m'));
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
$found = (new Detector())->find(RegularExpression::fromPattern('/^(a+)+$/'));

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

(new Requirements())->of($pattern);
// ['alphabetic assertion names: (*pla:…), (*atomic:…)' => '10.33']
(new Requirements())->minimum($pattern);   // "10.33"
```

The syntax a release brought, from 10.23 to 10.47, the newest first; `minimum()` is `"10.30"` for a pattern that needs nothing newer. It is checked against a real PCRE2 10.42 on the PCRE2 test suite, both ways: each pattern it says needs a release after 10.42 is one 10.42 refuses to compile, and each pattern 10.42 refuses is one it says needs a later release.

## Lint

```php
foreach (Linter::default()->lint(RegularExpression::fromPattern('/^(?:jpe?g|png|gif)$|[A-z]+\.[jpg|png]/')) as $finding) {
    echo "$finding->severity $finding->rule: $finding->part → $finding->fix\n";
}
// warning class.suspiciousRange: A-z → A-Za-z
// warning class.alternation: [jpg|png] → (?:jpg|png)
```

Each `Finding` has the `rule`, a `severity`, a `message` in plain English, the `part` it is about and, when there is one, the `fix` to write instead.

| Severity | Rules |
|---|---|
| error | `unicode.multibyteWithoutU`: `[é]` or `é+` without `u` — PCRE reads the character as bytes |
| warning: never matches | `anchor.impossible` (`a^b`, `a\zb`, `a$b`), `anchor.impossibleBoundary` (`a\bb`), `backreference.unset` (`\1(a)`), `quantifier.possessiveImpossible` (`a*+a`), `lookaround.impossible` (`(?=a)b`), `alternation.unreachable` (`(?:dog\|dogs)` at the end) |
| warning | `anchor.alternation` (`^a\|b\|c$`), `class.suspiciousRange` (`[A-z]`), `class.alternation` (`[jpg\|png]`), `class.octalReference` (`[\1]`), `unicode.propertyWithoutU`, `quantifier.lazyAtEnd` (`a.+?`), `quantifier.emptyRepeat` (`(a*)*`), `quantifier.assertion` (`(?=a)+`), `alternation.dotNewline` (`(.\|\n)`), `alternation.duplicate`, `quantifier.zero` (`b{0}`), `redos` |
| info | `class.digits` (`[0-9]`), `quantifier.mergeable` (`\d\d\d\d`, `aa*`), `alternation.characters` (`(?:a\|b)`), `alternation.empty` (`(?:ab\|)`), `group.redundant` (`(?:ab)c`), `group.empty`, `group.emptyCapture`, `class.duplicate` (`[a-z_\d0-9]`), `class.single` (`[.]`), `class.singleRange` (`[a-a]`), `quantifier.redundant` (`b{1}`), `modifier.unused` (`/\d+/i`), `modifier.redundant` (`(?i)` under `i`), `group.quantifiedCapture` (`(\d)+`), `literal.invisible`, `anchor.dollarNewline` (`^\d+$` lets `"1\n"` through) |

35 rules in all. A rule speaks only when it is sure: `^\s+|\s+$` trims both ends and is left alone, `^` after a line break in `m` mode is fine, a lazy repeat in `U` mode is greedy, `[\w.+-]` is what it says. The rules are tried on the PCRE2 test suite and on 671 patterns from real code: a part said never to match changes nothing when it is replaced by `(*FAIL)`, and every simplification matches all the same.

`lint(reDoSSeconds: 0)` leaves the ReDoS search out.

## Optimize

```php
$o = Optimizer::default()->optimize(RegularExpression::fromPattern('/(?:[0-9][0-9][0-9][0-9])-(?:a|b)/i'));

$o->optimized;   // /\d{4}-[ab]/i
$o->changes;     // ['[0-9] becomes \d', '\d\d\d\d becomes \d{4}', '(?:\d{4}) becomes \d{4}', 'a|b becomes [ab]', …]
```

It makes the simplifications the linter reports, and drops a lazy repeat that ends the pattern, a branch written twice and modifiers that change nothing. Every set of rewrites is kept only when PCRE matches the same with both patterns — every match, its groups and offsets — on strings made from each of them, their near misses and strings containing a match. That is a check, not a proof; on the PCRE2 test suite no optimized pattern matches a subject differently.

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
- reports the errors and likely mistakes the linter finds, and with `lintSimplifications: true` what can be written plainer;
- knows the groups: `match()` returns a result whose `group('year')` is `string`, or `string|null` for a group that may not take part, and the callback of `replace()` gets the same type.

```neon
parameters:
    regularExpression:
        reDoS: false          # on by default
        reDoSSeconds: 1.0     # time for each pattern
        lint: false           # on by default
        lintSimplifications: true   # off by default
```

### Laravel and Symfony

Frameworks keep patterns in plain strings. The extension knows where to look and checks them as its own — compiling, lint, ReDoS — without depending on either framework:

```php
Route::get('/code/{code}', …)->where('code', '[A-z]+');
// Laravel route where() for {code} [A-z]+: the range A-z takes the punctuation between letters and digits too …

$request->validate(['email' => 'required|regex:/^[jpg|png]$/D']);
// Laravel validation rule regex /^[jpg: Laravel splits the rules of a field at every |; … write the rules as an array.

#[Assert\Regex('/^(/')]
// Symfony Regex constraint /^(/: invalid regular expression: … missing closing parenthesis at offset 2.
```

| Framework | Where |
|---|---|
| Laravel | `where()` of a route, `Route::pattern()` and `patterns()`, the `regex:` and `not_regex:` rules — split at `\|` as Laravel splits a field's rules given as a string |
| Symfony | the `Regex` constraint, as an attribute or with `new`; the `requirements` of a route attribute |

A route's part is checked as the router compiles it: anchored, with `sDu`. `frameworks: false` switches this off.

## Psalm

The same checks — patterns that do not compile, ReDoS, the linter, the patterns of Laravel and Symfony — run in Psalm:

```bash
vendor/bin/psalm-plugin enable eugene-erg/regular-expression
```

```xml
<plugins>
    <pluginClass class="EugeneErg\RegularExpression\Psalm\Plugin">
        <reDoSSeconds>1.0</reDoSSeconds>
        <lintSimplifications>true</lintSimplifications>
    </pluginClass>
</plugins>
```

The settings are those of the PHPStan extension, all optional: `reDoS`, `reDoSSeconds`, `lint`, `lintSimplifications`, `frameworks`. The issues are `InvalidRegularExpression`, `RegularExpressionReDoS`, `RegularExpressionLint` and `UnknownRegularExpressionGroup`.

The groups are typed as in PHPStan. For Psalm, `RegularExpression` and `MatchResult` take the pattern as a template, which `match()` and `matchAll()` carry on:

```php
$m = RegularExpression::fromPattern('/(?<user>\w+)@(?<tld>\.com)?/')->match($email);
// MatchResult<'/(?<user>\w+)@(?<tld>\.com)?/'>|null
$m?->group('user');   // string once $m is not null
$m?->group('tld');    // string|null
$m?->group('hots');   // UnknownRegularExpressionGroup
```

A plain `RegularExpression` in a signature still means any pattern. The callback of `replace()` is not typed this way in Psalm yet.

## Rector

```php
use EugeneErg\RegularExpression\Rector\LiteralPregToStringFunctionRector;
use EugeneErg\RegularExpression\Rector\OptimizeRegularExpressionRector;

return RectorConfig::configure()->withRules([
    OptimizeRegularExpressionRector::class,
    LiteralPregToStringFunctionRector::class,
]);
```

`OptimizeRegularExpressionRector` writes the literal patterns of `preg_*` calls, `fromPattern()` and `new RegularExpression()` as [`optimize()`](#optimize) does. On the source of Laravel 12 it changes 14 files:

```diff
-if (preg_match('/^[0-9]+\-[0-9]+$/', $range)) {
+if (preg_match('/^\d+-\d+$/', $range)) {
-return preg_replace('/[^0-9]/', '', $value);
+return preg_replace('/\D/', '', $value);
```

`LiteralPregToStringFunctionRector` takes the regular expression out of plain text: `preg_replace('/, /', '; ', $s)` becomes `str_replace(', ', '; ', $s)`, `/…/i` on ASCII `str_ireplace()`, `preg_split('/::/', $s)` `explode('::', $s)` — only where the result cannot differ: no `u`, a replacement without `$` or `\`, no limit, no flags.

## Command line

One pattern at a time, with no analyser:

```bash
vendor/bin/regex lint '/^[A-z]+$/'           # --all adds the notes, --json
vendor/bin/regex explain '/^(?<y>\d{4})$/'
vendor/bin/regex optimize '/[0-9][0-9]+/'
vendor/bin/regex generate '/[A-Z]{2}\d{3}/' --count=5 --seed=1   # --not, --containing, --min, --max
vendor/bin/regex redos '/^(a+)+$/'
vendor/bin/regex pcre '/(*pla:a)b/'
```

`-` reads the pattern from the input. The exit code is 1 when `lint` finds an error or a likely mistake, or `redos` an input PCRE gives up on, and 2 for a pattern that does not compile.

## In real code

The linter run on the 671 patterns of the [benchmark corpus](/guide/comparison) — Laravel, Symfony, Monolog and the libraries they bring — reports one likely mistake and ten repeats PCRE gives up on; the notes are left out here.

- `symfony/string`, `WcswidthDataGenerator.php`: `/^([A-H\d]{4,})(?:\.\.([A-H\d]{4,}))? +; [W|F]/m` — the class `[W|F]` matches `W`, `F` and `|`; `(?:W|F)` or `[WF]` was meant.
- `laravel/framework`, `Validation/Rules/Password.php`: `/(\p{Ll}+.*\p{Lu})|(\p{Lu}+.*\p{Ll})/u` — on about 3 000 letters of one case PCRE gives up and `preg_match()` returns `false` instead of `0` — in a few milliseconds with the JIT. Here it does no harm: `false` fails the check as `0` would, and a password with both cases matches at once. In code that tells `false` from `0`, or runs without the JIT, it would.
- `symfony/finder` (`NumberComparator`, `DateComparator`), `monolog/monolog` (`Utils`), `laravel/framework` (`BladeCompiler`), `symfony/routing` and `symfony/error-handler` (class name checks): `\s*` or a repeated group next to one that matches the same, on inputs written by developers rather than users.

Each report comes with the input PCRE gives up on: none is a guess.
'''

