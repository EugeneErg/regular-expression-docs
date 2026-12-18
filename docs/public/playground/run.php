<?php

declare(strict_types=1);

// The playground's side in PHP: reads the pattern and the subject the page wrote, and answers with
// everything the page shows, as JSON.

spl_autoload_register(static function (string $class): void {
    $roots = [
        'EugeneErg\\RegularExpression\\' => '/lib/RegularExpression/',
        'EugeneErg\\PegParser\\' => '/lib/peg-parser/',
        'EugeneErg\\RegexGrammar\\' => '/lib/regex-grammar/',
    ];

    foreach ($roots as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $file = $dir . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';

            if (is_file($file)) {
                require $file;
            }
        }
    }
});

use EugeneErg\RegularExpression\ReDoS\Detector;
use EugeneErg\RegularExpression\Pcre\Requirements;
use EugeneErg\RegularExpression\Optimize\Optimizer;
use EugeneErg\RegularExpression\Lint\Linter;
use EugeneErg\RegularExpression\Generation\StringGenerator;
use EugeneErg\RegularExpression\Explain\Explainer;
use EugeneErg\RegularExpression\RegularExpression;
use EugeneErg\RegularExpression\Ecma262\Translator;
use EugeneErg\RegularExpression\Ecma262\UntranslatableException;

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

$section('explain', static fn () => (new Explainer())->explain($regex));
$section('lint', static fn () => array_map(static fn ($finding) => (array) $finding, Linter::default()->lint($regex, 0.5)));
$section('optimize', static function () use ($regex): array {
    $optimization = Optimizer::default()->optimize($regex);

    return ['pattern' => (string) $optimization->optimized, 'changes' => $optimization->changes];
});
$section('generate', static function () use ($regex): array {
    $near = [];

    for ($i = 0; $i < 5; ++$i) {
        try {
            $near[] = (new StringGenerator())->generateNonMatching($regex);
        } catch (Throwable) {
            break;
        }
    }

    try {
        $simplest = (new StringGenerator())->simplest($regex);
    } catch (Throwable) {
        $simplest = null;
    }

    return ['simplest' => $simplest, 'matching' => (new StringGenerator())->generateMany($regex, 5), 'near' => $near];
});
$section('ecma', static function () use ($regex, $subject): array {
    try {
        $translation = (new Translator())->fromPcre($regex);
    } catch (UntranslatableException $exception) {
        return ['issues' => array_map(static fn ($issue) => [
            'offset' => $issue->offset,
            'length' => $issue->length,
            'construct' => $issue->construct,
            'kind' => $issue->kind->value,
            'reason' => $issue->reason,
        ], $exception->issues), 'source' => $regex->pattern];
    }

    return [
        'pattern' => $translation->pattern,
        'unicodeOnly' => $translation->unicodeOnly,
        'needsLookbehind' => $translation->needsLookbehind,
        // what preg_match says of the subject, for the page to set beside what the browser's RegExp says
        'pcre' => $subject === '' ? null : $regex->matches($subject),
    ];
});
$section('redos', static fn () => array_map(static fn ($v) => (array) $v, (new Detector())->find($regex, 1.0)));
$section('pcre', static fn () => ['needs' => (new Requirements())->of($regex), 'minimum' => (new Requirements())->minimum($regex)]);
$section('tree', static fn () => [
    'normalized' => (string) $regex->normalize(),
    'groups' => $regex->groups(),
    'minLength' => $regex->minLength(),
    'maxLength' => $regex->maxLength(),
]);

// the grammar's check against PCRE takes a while: only when its tab is open
$grammarAsked = is_file('/input/grammar') && file_get_contents('/input/grammar') === '1';

$grammarAsked && $section('grammar', static function () use ($regex, $subject): array {
    // the tree as an outline: one node a line, its text after it
    $outline = static function (EugeneErg\PegParser\Nodes\Node $node, int $depth) use (&$outline): string {
        $line = str_repeat('  ', $depth) . $node->name . ' ' . json_encode($node->text, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";

        foreach ($node->children as $child) {
            if ($child instanceof EugeneErg\PegParser\Nodes\Node) {
                $line .= $outline($child, $depth + 1);
            }
        }

        return $line;
    };
    $grammar = EugeneErg\RegexGrammar\RegexGrammar::from($regex);
    $result = ['rules' => array_keys($grammar->rules), 'mismatches' => EugeneErg\RegexGrammar\RegexGrammar::mismatches($regex, 30)];

    if ($subject !== '') {
        try {
            $result['tree'] = $outline((new EugeneErg\PegParser\Parser($grammar))->parse($subject), 0);
        } catch (EugeneErg\PegParser\Exceptions\ParseException $exception) {
            $result['parseError'] = $exception->getMessage();
        }
    }

    return $result;
});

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
