// Run: node grammar-extension/test/engine.test.js
require('../src/engine/data.js');
require('../src/engine/engine.js');
const { check } = globalThis.GrammarEngine;

function apply(text, issue, k = 0) {
  return text.slice(0, issue.fixStart) + issue.replacements[k] + text.slice(issue.fixEnd);
}

// [input, expected text after applying the first suggestion of the issue with that rule, rule, options]
const fixes = [
  // grammar basics
  ['He don\'t like it.', 'He doesn\'t like it.', 'sva'],
  ['She go to school every day.', 'She goes to school every day.', 'sva-third-person'],
  ['They was late again.', 'They were late again.', 'sva'],
  ['Everyone are welcome.', 'Everyone is welcome.', 'sva'],
  ['There is many reasons to stay.', 'There are many reasons to stay.', 'there-is-plural'],
  ['I have went there before.', 'I have gone there before.', 'past-participle'],
  ['She had ran the race.', 'She had run the race.', 'past-participle'],
  ['I didn\'t went to the party.', 'I didn\'t go to the party.', 'base-form'],
  ['You should of called.', 'You should have called.', 'modal-of'],
  ['This is between you and I.', 'This is between you and me.', 'object-pronoun'],
  ['Me and him went to the mall.', 'He and I went to the mall.', 'subject-pronoun'],
  ['Please contact John or myself.', 'Please contact John or me.', 'reflexive-object'],
  ['I ate an banana.', 'I ate a banana.', 'a-an'],
  ['It took a hour.', 'It took an hour.', 'a-an'],
  ['There were less people today.', 'There were fewer people today.', 'less-fewer'],
  ['I need some informations.', 'I need some information.', 'uncountable-plural'],
  ['The childs played outside.', 'The children played outside.', 'irregular-plural'],
  ['This is more better.', 'This is better.', 'double-comparative'],
  ['She did good on the test.', 'She did well on the test.', 'good-well'],
  ['That was real good.', 'That was really good.', 'real-really'],
  ['Please drive careful.', 'Please drive carefully.', 'adj-adverb'],
  ['I don\'t have no money.', 'I don\'t have any money.', 'double-negative'],
  ['I love this books.', 'I love these books.', 'this-these'],
  ['People talks too much.', 'People talk too much.', 'sva-plural'],
  ['They goes home early.', 'They go home early.', 'sva-plural'],
  ['John and I was tired.', 'John and I were tired.', 'sva-compound'],
  ['I have went to the store yesterday.', 'I went to the store yesterday.', 'perfect-with-past-time'],
  ['I have gone there yesterday.', 'I went there yesterday.', 'perfect-with-past-time'],
  ["I've seen him last week.", 'I saw him last week.', 'perfect-with-past-time'],
  ['I been working all day.', 'I have been working all day.', 'missing-have'],
  // syntax
  ['I stayed home. Because I was sick.', 'I stayed home because I was sick.', 'fragment-subordinate'],
  ['I wanted to go, however, it rained.', 'I wanted to go; however, it rained.', 'comma-splice-adverb'],
  ['We were upset. Because we needed some informations.', 'We were upset because we needed some informations.', 'fragment-subordinate'],
  ['The movie was long, it was also boring.', 'The movie was long. It was also boring.', 'comma-splice'],
  ['I almost ate all the cookies.', 'I ate almost all the cookies.', 'misplaced-modifier'],
  // punctuation & mechanics
  ['i think so.', 'I think so.', 'lowercase-i'],
  ['we met on monday.', 'We met on monday.', 'sentence-capital'],
  ['We met on monday.', 'We met on Monday.', 'proper-noun'],
  ['I dont know.', 'I don\'t know.', 'missing-apostrophe'],
  ['The dog wagged its\' tail.', 'The dog wagged its tail.', 'possessive-pronoun'],
  ['Hello , world.', 'Hello, world.', 'space-before-punct'],
  ['Wow!!! Nice.', 'Wow! Nice.', 'repeated-punct'],
  ['"Hello" she said.', '"Hello," she said.', 'speech-comma-inside'],
  ['She said "hello."', 'She said, "hello."', 'speech-comma-before'],
  ['She asked me where I was going?', 'She asked me where I was going.', 'indirect-question'],
  ['She said me that it was late.', 'She told me that it was late.', 'said-told'],
  ['However the plan failed.', 'However, the plan failed.', 'intro-comma'],
  ['I was really tired after work but I kept going.', 'I was really tired after work, but I kept going.', 'compound-comma'],
  ['He grew up in the 1990\'s.', 'He grew up in the 1990s.', 'decade-apostrophe'],
  // spelling & word choice
  ['I recieved your message.', 'I received your message.', 'misspelling'],
  ['Your welcome!', 'You\'re welcome!', 'confused-your'],
  ['Its going to rain.', 'It\'s going to rain.', 'confused-its'],
  ["Their going to be late.", "They're going to be late.", 'confused-their'],
  ['Their is a problem.', 'There is a problem.', 'confused-their'],
  ['She is taller then me.', 'She is taller than me.', 'then-than'],
  ['Don\'t loose your keys.', 'Don\'t lose your keys.', 'confused-loose'],
  ['It had a big affect on me.', 'It had a big effect on me.', 'confused-affect'],
  ['I could care less.', 'I couldn\'t care less.', 'misused-phrase'],
  ['The food was very good.', 'The food was excellent.', 'very-adjective'],
  ['That is not possible.', 'That is impossible.', 'not-antonym'],
  ['The the end.', 'The end.', 'repeated-word'],
  ['This is a free gift.', 'This is a gift.', 'redundant'],
  ['The idea is good and the plan is good too.', 'The idea is good and the plan is great too.', 'word-repetition'],
  // style
  ['We met in order to plan.', 'We met to plan.', 'wordy'],
  ['Due to the fact that it rained, we left.', 'Because it rained, we left.', 'wordy'],
  ['We utilize many tools.', 'We use many tools.', 'plain-language'],
  ['The cake was eaten by the kids.', 'The kids ate the cake.', 'passive-voice'],
  ['I can\'t attend.', 'I cannot attend.', 'formal-contraction', { tone: 'formal' }],
  ['We gotta finish this.', 'We have to finish this.', 'formal-informal-word', { tone: 'formal' }],
  ['Please purchase the tickets.', 'Please buy the tickets.', 'friendly-formal-word', { tone: 'friendly' }],
  ['I think we should launch now.', 'We should launch now.', 'persuasive-hedge', { tone: 'persuasive' }],
  ['It was basically fine.', 'It was fine.', 'filler-word']
];

// sentences that must produce NO issue (guards against false positives)
const clean = [
  'Does he have a car?',
  'Let it go.',
  'If he were taller, he would play.',
  'The things that don\'t work are listed below.',
  'Everything I told you is true.',
  'I went to the store and I bought milk.',
  'She has a saw in the garage.',
  'Plan A is better than plan B.',
  'He is a university student.',
  'It was an honest mistake.',
  'We need a one-time fix.',
  'I had had enough.',
  'He said that that was fine.',
  'When I arrived, it was dark.',
  'I was told that the meeting moved.',
  'She is interested in art.',
  'The report is based on data.',
  'Visit https://example.com/teh-page for info.',
  'Email me at teh@example.com today.',
  'I saved money so I could buy a bike.',
  'The results are in.',
  'Can you help me with this?',
  'They are going to the park.',
  'It is what it is.',
  'Its tail was long.',
  'I can\'t say no to that.',
  'It is not good at all.',
  'I have never seen it before.',
  'The tool that people likes is gone.'.replace('likes', 'like'),
  'She asks what they want.'
];

let pass = 0, fail = 0;
for (const [input, expected, rule, opts] of fixes) {
  const { issues } = check(input, opts || {});
  const iss = issues.find((x) => x.rule === rule || x.rule.startsWith(rule));
  const got = iss && iss.replacements.length ? apply(input, iss) : null;
  if (got === expected) pass++;
  else { fail++; console.log(`FAIL [${rule}] "${input}"\n   expected: "${expected}"\n   got:      ${JSON.stringify(got)}\n   issues: ${issues.map((x) => x.rule + '→' + JSON.stringify(x.replacements)).join(', ')}`); }
}
for (const input of clean) {
  const issues = check(input, {}).issues.filter((x) => x.rule !== 'passive-voice'); // passive voice is a valid style note
  if (!issues.length) pass++;
  else { fail++; console.log(`FALSE POSITIVE "${input}": ${issues.map((x) => `${x.rule} "${x.underlined}"→${JSON.stringify(x.replacements)}`).join('; ')}`); }
}
// advice-only checks
const advice = [
  ['Walking down the street, the trees looked beautiful.', 'dangling-modifier'],
  ['I like cats. I like dogs. I like birds. I like fish.', 'repetitive-openings']
];
for (const [input, rule] of advice) {
  const { issues } = check(input, {});
  if (issues.some((x) => x.rule === rule)) pass++; else { fail++; console.log(`MISSING [${rule}] "${input}": ${issues.map((x) => x.rule).join(', ')}`); }
}
const long = 'The committee met on Tuesday to discuss the new budget proposal that had been circulating for weeks, and the members eventually agreed that the plan needed several important revisions before it could be presented to the board for a final vote next month.';
const li = check(long).issues.find((x) => x.rule === 'long-sentence');
if (li && li.replacements[0] && apply(long, li).includes('weeks. The members')) pass++; else { fail++; console.log('FAIL long-sentence', li); }

const s = check('This is a simple sentence. It is easy to read.').stats;
if (s.words === 10 && s.sentences === 2 && s.fleschReadingEase > 70) pass++; else { fail++; console.log('FAIL stats', s); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
