---
layout: home

hero:
  name: Regular expression
  text: Strings from PCRE patterns, for PHP tests
  tagline: Give it the pattern your code validates with, and get strings that pass, strings of the length you ask for, and near misses that should fail. Every one is checked against PCRE before you get it.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Why?
      link: /guide/why
    - theme: alt
      text: Comparison
      link: /guide/comparison

features:
  - title: Matching strings
    details: (new StringGenerator())->generate(RegularExpression::fromPattern('/[A-Z]{3}-\d{4}/')) gives something like "GEE-0403". Seed the generator and the same strings come back every run.
  - title: The length you ask for
    details: generate(minLength 8, maxLength 12). Branches and repeat counts are chosen so the parts add up; a length the pattern cannot have is refused at once, with the lengths it can.
  - title: Near misses
    details: generateNonMatching() takes a matching string and breaks it a little, a character out, in, changed or moved — the inputs that find off-by-one bugs in validation.
  - title: The whole PCRE2 syntax
    details: Lookarounds, backreferences, recursion and subroutine calls, conditionals, (*ACCEPT), scan substrings and the other PCRE2 10.47 additions.
  - title: Checked against PCRE itself
    details: A string for each of the 1 378 patterns of the PCRE2 test suite that have one, and the pattern read back to the same matches on all 6 600 subjects of the suite.
  - title: Patterns as objects
    details: match() gives a MatchResult or null, replace() takes a string or a callback, and every preg_* error — the backtrack limit, broken UTF-8 — is an exception, never "no match".
---
