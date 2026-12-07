<?php

declare(strict_types=1);

// The playground's side in PHP: reads the pattern and the subject the page wrote, and answers with
// everything the page shows, as JSON.

spl_autoload_register(static function (string $class): void {
    foreach (['EugeneErg\\RegularExpression\\' => '/lib/RegularExpression/', 'EugeneErg\\PegParser\\' => '/lib/peg-parser/'] as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $file = $dir . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';

            if (is_file($file)) {
                require $file;
            }
        }
    }
});

use EugeneErg\RegularExpression\RegularExpression;

$pattern = (string) file_get_contents('/input/pattern');
$subject = (string) file_get_contents('/input/subject');
$out = ['php' => PHP_VERSION, 'pcreVersion' => PCRE_VERSION];
$section = static function (string $name, callable $make) use (&$out): void {
    try {
        $out[$name] = $make();
    } catch (Throwable $exception) {
        $out[$name] = ['error' => $exception->getMessage()];
    }
};

try {
    $regex = RegularExpression::fromPattern($pattern);
    $regex->syntaxTree();
} catch (Throwable $exception) {
    $out['error'] = $exception->getMessage();
    echo json_encode($out, JSON_INVALID_UTF8_SUBSTITUTE);

    return;
}

$section('explain', static fn () => $regex->explain());
$section('lint', static fn () => array_map(static fn ($finding) => (array) $finding, $regex->lint(0.5)));
$section('optimize', static function () use ($regex): array {
    $optimization = $regex->optimize();

    return ['pattern' => (string) $optimization->optimized, 'changes' => $optimization->changes];
});
$section('generate', static function () use ($regex): array {
    $near = [];

    for ($i = 0; $i < 5; ++$i) {
        try {
            $near[] = $regex->generateNonMatching();
        } catch (Throwable) {
            break;
        }
    }

    return ['matching' => $regex->generateMany(5), 'near' => $near];
});
$section('redos', static fn () => array_map(static fn ($v) => (array) $v, $regex->findReDoS(1.0)));
$section('pcre', static fn () => ['needs' => $regex->pcreRequirements(), 'minimum' => $regex->minimumPcreVersion()]);
$section('tree', static fn () => [
    'normalized' => (string) $regex->normalize(),
    'groups' => $regex->groups(),
    'minLength' => $regex->minLength(),
    'maxLength' => $regex->maxLength(),
]);

if ($subject !== '') {
    $section('match', static function () use ($regex, $subject): array {
        $matches = [];

        foreach ($regex->matchAll($subject) as $match) {
            $groups = [];

            foreach ($match->captures as $key => $capture) {
                $groups[] = ['group' => $key, 'text' => $capture->text, 'offset' => $capture->offset];
            }

            $matches[] = $groups;
        }

        return $matches;
    });
}

echo json_encode($out, JSON_INVALID_UTF8_SUBSTITUTE);
