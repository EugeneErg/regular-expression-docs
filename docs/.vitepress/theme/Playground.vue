<script setup>
// PHP in the browser (php-wasm) with the library in it: a pattern in, everything the library says
// about it out. Nothing leaves the browser.
import { computed, onMounted, ref, watch } from 'vue';
import { withBase } from 'vitepress';

const pattern = ref('/^(?<user>[\\w.+-]+)@(?<host>[\\w-]+(?:\\.[\\w-]+)+)$/');
const subject = ref('ann@example.com');
const tab = ref('explain');
const status = ref('Loading PHP… (about 7 MB, once; the browser keeps it)');
const busy = ref(true);
const result = ref(null);
let php = null;

const tabs = [
  ['explain', 'Explain'],
  ['lint', 'Lint'],
  ['optimize', 'Optimize'],
  ['generate', 'Generate'],
  ['match', 'Match'],
  ['redos', 'ReDoS'],
  ['ecma', 'JavaScript'],
  ['tree', 'Groups'],
  ['pcre', 'PCRE versions'],
  ['grammar', 'Grammar'],
];

// a recursive pattern, for the Grammar tab: regex-grammar makes it a parser with a tree
const arithmetic = '/(?(DEFINE)(?<sum>(?&product)(?:\\s*[-+]\\s*(?&product))*)(?<product>(?&value)(?:\\s*[*\\/]\\s*(?&value))*)(?<value>\\d+|\\(\\s*(?&sum)\\s*\\)))\\s*(?&sum)\\s*/';

function example() {
  pattern.value = arithmetic;
  subject.value = '1 + 2 * (3 - 4)';
  tab.value = 'grammar';
  run();
}

const section = computed(() => result.value?.[tab.value]);

// the translation run by this browser's own RegExp, beside what preg_match said
const browser = computed(() => {
  const ecma = result.value?.ecma;

  if (!ecma?.pattern || !subject.value) {
    return null;
  }

  try {
    return new RegExp(ecma.pattern, 'u').test(subject.value);
  } catch (error) {
    return error.message;
  }
});

// the pattern without its delimiters, with each refused construct marked
const marked = computed(() => {
  const issues = result.value?.ecma?.issues;

  if (!issues?.length) {
    return [];
  }

  // offsets count code points of the pattern without delimiters
  const source = [...result.value.ecma.source];
  const parts = [];
  let at = 0;

  for (const issue of issues) {
    if (issue.offset < at) {
      continue;
    }

    parts.push({ text: source.slice(at, issue.offset).join(''), issue: false });
    parts.push({ text: source.slice(issue.offset, issue.offset + issue.length).join(''), issue: true });
    at = issue.offset + issue.length;
  }

  parts.push({ text: source.slice(at).join(''), issue: false });

  return parts;
});

async function boot() {
  const [{ PHP, loadPHPRuntime }, { getPHPLoaderModule }] = await Promise.all([
    import('@php-wasm/universal'),
    import('@php-wasm/web-8-3'),
  ]);
  const [runtime, library, runner] = await Promise.all([
    getPHPLoaderModule().then((loader) => loadPHPRuntime(loader, { processId: 1 })),
    fetch(withBase('/playground/library.json')).then((response) => response.json()),
    fetch(withBase('/playground/run.php')).then((response) => response.text()),
  ]);
  php = new PHP(runtime);

  for (const [repo, { files }] of Object.entries(library)) {
    for (const [path, text] of Object.entries(files)) {
      const full = `/lib/${repo}/${path}`;
      php.mkdir(full.slice(0, full.lastIndexOf('/')));
      php.writeFile(full, text);
    }
  }

  php.mkdir('/input');
  php.writeFile('/run.php', runner);
  status.value = `PHP ${library.RegularExpression.version === 'local' ? '' : '· library ' + library.RegularExpression.version}`;
}

async function run() {
  busy.value = true;
  status.value = 'Running…';
  const started = performance.now();

  try {
    php.writeFile('/input/pattern', pattern.value);
    php.writeFile('/input/subject', subject.value);
    php.writeFile('/input/grammar', tab.value === 'grammar' ? '1' : '0');
    const response = await php.run({ scriptPath: '/run.php' });
    result.value = JSON.parse(response.text);
    status.value = `PHP ${result.value.php}, PCRE2 ${result.value.pcreVersion.split(' ')[0]}, no JIT · ${Math.round(performance.now() - started)} ms`;
  } catch (error) {
    result.value = { error: String(error) };
    status.value = 'Failed';
  } finally {
    busy.value = false;
  }
}

// the Grammar tab is worked out only when it is open
watch(tab, (now) => {
  if (now === 'grammar' && php && !busy.value && result.value && !result.value.error && !('grammar' in result.value)) {
    run();
  }
});

onMounted(async () => {
  try {
    await boot();
    await run();
  } catch (error) {
    status.value = `PHP could not start in this browser: ${error}`;
  }
});
</script>

<template>
  <div class="playground">
    <label>Pattern, with delimiters and modifiers
      <input v-model="pattern" class="mono" spellcheck="false" @keydown.enter="run" />
    </label>
    <label>Subject, for Match and Grammar
      <textarea v-model="subject" class="mono" rows="2" spellcheck="false"></textarea>
    </label>
    <div class="bar">
      <button :disabled="busy" @click="run">Run</button>
      <span class="status">{{ status }}</span>
    </div>

    <p v-if="result?.error" class="error">{{ result.error }}</p>

    <template v-else-if="result">
      <nav>
        <button v-for="[key, title] in tabs" :key="key" :class="{ active: tab === key }" @click="tab = key">{{ title }}</button>
      </nav>

      <p v-if="section?.error" class="error">{{ section.error }}</p>

      <pre v-else-if="tab === 'explain'">{{ section }}</pre>

      <div v-else-if="tab === 'lint'">
        <p v-if="!section?.length">Nothing found.</p>
        <ul>
          <li v-for="(finding, i) in section" :key="i">
            <strong :class="finding.severity">{{ finding.severity }}</strong> <code>{{ finding.rule }}</code>
            at <code>{{ finding.part }}</code>: {{ finding.message }}
            <span v-if="finding.fix !== null"> — write <code>{{ finding.fix === '' ? '(nothing)' : finding.fix }}</code></span>
          </li>
        </ul>
      </div>

      <div v-else-if="tab === 'optimize'">
        <pre>{{ section?.pattern }}</pre>
        <p v-if="!section?.changes?.length">Nothing to change.</p>
        <ul><li v-for="(change, i) in section?.changes" :key="i">{{ change }}</li></ul>
      </div>

      <div v-else-if="tab === 'generate'">
        <h4>Simplest, for people to read</h4>
        <pre>{{ section?.simplest === null ? '— no string found' : JSON.stringify(section?.simplest) }}</pre>
        <h4>Matching</h4>
        <pre>{{ section?.matching?.map((s) => JSON.stringify(s)).join('\n') }}</pre>
        <h4>Near misses</h4>
        <pre>{{ section?.near?.map((s) => JSON.stringify(s)).join('\n') || '—' }}</pre>
      </div>

      <div v-else-if="tab === 'match'">
        <p v-if="!subject">Write a subject above.</p>
        <p v-else-if="!section?.length">No match.</p>
        <table v-for="(match, i) in section" :key="i">
          <tr><th>Group</th><th>Text</th><th>Offset</th></tr>
          <tr v-for="group in match" :key="group.group"><td>{{ group.group }}</td><td class="mono">{{ JSON.stringify(group.text) }}</td><td>{{ group.offset }}</td></tr>
        </table>
      </div>

      <div v-else-if="tab === 'redos'">
        <p v-if="!section?.length">No ReDoS found: PCRE finished every input the search built within its limits.</p>
        <div v-for="(v, i) in section" :key="i">
          <p><strong>{{ v.kind }}</strong> at <code>{{ v.part }}</code>: {{ v.reason }}. Avoided with <code>{{ v.fix }}</code>.</p>
          <pre>{{ JSON.stringify(v.attack.length > 80 ? v.attack.slice(0, 40) + '…' + v.attack.slice(-20) : v.attack) }} ({{ v.attack.length }} characters)</pre>
        </div>
      </div>

      <div v-else-if="tab === 'ecma'">
        <template v-if="section?.pattern !== undefined">
          <p>The same pattern in ECMA-262, for JavaScript and JSON Schema: <code>new RegExp(…, 'u')</code></p>
          <pre>{{ section.pattern }}</pre>
          <p>
            <span v-if="section.unicodeOnly">Needs the <code>u</code> flag. </span>
            <span v-if="section.needsLookbehind">Uses lookbehind (Safari 16.4 and later). </span>
          </p>
          <p v-if="browser !== null">
            On the subject: PHP {{ section.pcre ? 'matches' : 'does not match' }},
            this browser {{ browser === true ? 'matches' : browser === false ? 'does not match' : 'fails: ' + browser }}.
          </p>
        </template>
        <template v-else-if="section?.issues">
          <p>No ECMA-262 equivalent. What stands in the way:</p>
          <pre><template v-for="(part, i) in marked" :key="i"><mark v-if="part.issue">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></pre>
          <ul>
            <li v-for="(issue, i) in section.issues" :key="i"><code>{{ issue.construct }}</code> ({{ issue.kind }}): {{ issue.reason }}</li>
          </ul>
        </template>
      </div>

      <div v-else-if="tab === 'tree'">
        <p>Written back: <code>{{ section?.normalized }}</code></p>
        <p>Length: {{ section?.minLength }} to {{ section?.maxLength ?? 'unlimited' }}</p>
        <table>
          <tr><th>Group</th><th>Name</th></tr>
          <tr v-for="(name, number) in section?.groups" :key="number"><td>{{ number }}</td><td>{{ name ?? '—' }}</td></tr>
        </table>
      </div>

      <div v-else-if="tab === 'grammar'">
        <p>
          The pattern as a parser, with <a href="https://github.com/EugeneErg/regex-grammar">regex-grammar</a>: its named groups
          are the nodes of the tree of the subject. <button class="link" @click="example">Example: arithmetic</button>
        </p>
        <p v-if="!subject">Write a subject above to see its tree.</p>
        <p v-else-if="section?.parseError" class="error">{{ section.parseError }}</p>
        <pre v-else>{{ section?.tree }}</pre>
        <p v-if="section?.mismatches?.length">
          Where the grammar and PCRE part ways (a PEG does not backtrack across calls):
          <code v-for="(s, i) in section.mismatches.slice(0, 5)" :key="i">{{ JSON.stringify(s) }} </code>
        </p>
        <p v-else-if="section">No mismatch with PCRE found on the strings tried.</p>
      </div>

      <div v-else-if="tab === 'pcre'">
        <p>Needs PCRE2 {{ section?.minimum }}.</p>
        <ul><li v-for="(version, syntax) in section?.needs" :key="syntax">{{ syntax }}: {{ version }}</li></ul>
      </div>
    </template>
  </div>
</template>

<style scoped>
.playground { display: grid; gap: 12px; margin-top: 16px; }
label { display: grid; gap: 4px; font-size: 14px; color: var(--vp-c-text-2); }
input, textarea { width: 100%; padding: 8px 10px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); font-size: 14px; }
.mono { font-family: var(--vp-font-family-mono); }
.bar { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.bar button { padding: 6px 18px; border-radius: 6px; background: var(--vp-c-brand-1); color: var(--vp-c-white); font-weight: 600; }
.bar button:disabled { opacity: .5; }
.status { font-size: 13px; color: var(--vp-c-text-2); }
nav { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--vp-c-divider); }
nav button { padding: 6px 10px; font-size: 14px; color: var(--vp-c-text-2); border-bottom: 2px solid transparent; }
nav button.active { color: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); }
pre { white-space: pre-wrap; word-break: break-all; background: var(--vp-c-bg-soft); padding: 10px 12px; border-radius: 6px; font-size: 13px; }
.error { color: var(--vp-c-danger-1); }
button.link { color: var(--vp-c-brand-1); text-decoration: underline; }
strong.error { color: var(--vp-c-danger-1); }
button.link { color: var(--vp-c-brand-1); text-decoration: underline; }
strong.warning { color: var(--vp-c-warning-1); }
strong.info { color: var(--vp-c-text-2); }
mark { background: var(--vp-c-danger-soft); color: inherit; border-radius: 3px; }
</style>
