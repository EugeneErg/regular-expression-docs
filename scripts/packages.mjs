// Every package of the family, for the menus and the list of packages; each has its page in docs/packages/.
export const owner = 'EugeneErg';

export const groups = [
  {
    title: 'Core',
    packages: [
      { slug: 'regular-expression', repo: 'RegularExpression', name: 'eugene-erg/regular-expression', summary: 'PCRE patterns as objects: strings that match them or miss them, matching with exceptions, the syntax tree.' },
    ],
  },
  {
    title: 'Tools',
    packages: [
      { slug: 'regex-grammar', repo: 'regex-grammar', name: 'eugene-erg/regex-grammar', summary: 'Recursive patterns as parsers: (?(DEFINE)…), (?&name) and (?R) become a grammar whose named groups are the nodes of a tree.' },
    ],
  },
  {
    title: 'Under the hood',
    packages: [
      { slug: 'peg-parser', repo: 'peg-parser', name: 'eugene-erg/peg-parser', summary: 'Parsing expression grammars with PCRE terminals: the parser that reads the patterns.' },
    ],
  },
];

export const packages = groups.flatMap((group) => group.packages);
