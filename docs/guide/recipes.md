# Recipes

## A data provider from the validation pattern

Keep the pattern in one place and let the test derive its inputs from it:

```php
final class Sku
{
    public const PATTERN = '/^[A-Z]{3}-\d{4}$/';

    public static function isValid(string $value): bool
    {
        return preg_match(self::PATTERN, $value) === 1;
    }
}

final class SkuTest extends TestCase
{
    public static function skus(): iterable
    {
        $generator = new StringGenerator(randomizer: new Randomizer(new Mt19937(1)));   // the same cases every run
        $pattern = RegularExpression::fromPattern(Sku::PATTERN);

        foreach ($generator->generateMany($pattern, 25) as $sku) {
            yield "valid $sku" => [$sku, true];
        }

        foreach ($generator->generateMany($pattern, 25, matching: false) as $sku) {
            yield 'invalid ' . json_encode($sku) => [$sku, false];
        }
    }

    #[DataProvider('skus')]
    public function testIsValid(string $sku, bool $expected): void
    {
        self::assertSame($expected, Sku::isValid($sku));
    }
}
```

## Catching an unanchored pattern

Strings are matched as a whole, the way a validator should match them. A validator that forgot its anchors fails on the near misses, because many of them contain a valid value:

```php
const SKU = '/[A-Z]{3}-\d{4}/';   // no ^ and $

foreach ((new StringGenerator())->generateMany(RegularExpression::fromPattern(SKU), 25, matching: false) as $invalid) {
    self::assertSame(0, preg_match(SKU, $invalid), $invalid);   // fails for "\IOS-9733": the anchors are missing
}
```

## The limits of a length rule

When a form also limits the length, test the edges directly:

```php
$username = RegularExpression::fromPattern('/^[a-z][a-z0-9_]*$/');

(new StringGenerator())->generate($username, minLength: 3, maxLength: 3);     // the shortest allowed
(new StringGenerator())->generate($username, minLength: 16, maxLength: 16);   // the longest allowed
(new StringGenerator())->generate($username, minLength: 17, maxLength: 17);   // one too long: the length rule must reject it
```

## Rules of eugene-erg/assert

An [Assert](https://eugeneerg.github.io/assert-docs/) rule with a pattern can be tested with strings from the same pattern:

```php
use EugeneErg\Assert\Assert;
use EugeneErg\RegularExpression\Generation\StringGenerator;

$rule = Assert::key('sku')->isString()->matchesRegularExpression(Sku::PATTERN);
$pattern = RegularExpression::fromPattern(Sku::PATTERN);

foreach ((new StringGenerator())->generateMany($pattern, 20) as $sku) {
    self::assertTrue($rule->validate(['sku' => $sku]));
}

foreach ((new StringGenerator())->generateMany($pattern, 20, matching: false) as $sku) {
    self::assertFalse($rule->validate(['sku' => $sku]));
}
```

## Fake data in a format

Fixtures for codes that Faker has no formatter for:

```php
$order = RegularExpression::fromPattern('/ORD-\d{4}-[A-Z0-9]{6}/');

$numbers = (new StringGenerator())->generateMany($order, 1000);   // a thousand different order numbers
```

## Does the pattern allow what you think?

The lengths and groups of a pattern often answer a review question without a test:

```php
$iban = RegularExpression::fromPattern('/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/');

$iban->minLength();   // 15
$iban->maxLength();   // 34
(new StringGenerator())->generate($iban, minLength: 34, maxLength: 34);   // the longest it accepts
```

## A pattern that should match nothing

```php
(new StringGenerator())->generate(RegularExpression::fromPattern('/a^b/'));
// RegularExpressionException: No string matching /a^b/ was found in 100 attempts.
```

Not a proof — the generator gives up after `attempts` tries — but a fast hint that a pattern is broken.
