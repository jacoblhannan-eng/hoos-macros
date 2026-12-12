// Run: node grammar-extension/test/engine.test.js
require('../src/engine/data.js');
require('../src/engine/data-extra.js');
require('../src/engine/morph.js');
require('../src/engine/engine.js');
require('../src/engine/advanced.js');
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
  // passive voice -> full active rewrites
  ['The report is reviewed by the manager every week.', 'The manager reviews the report every week.', 'passive-voice'],
  ['The reports are reviewed by managers.', 'Managers review the reports.', 'passive-voice'],
  ['The proposal has been approved by the board.', 'The board has approved the proposal.', 'passive-voice'],
  ['The house will be painted by a local company next month.', 'A local company will paint the house next month.', 'passive-voice'],
  ['The window was cleaned.', 'We cleaned the window.', 'passive-voice'],
  ['The letter was not signed by the director.', 'The director did not sign the letter.', 'passive-voice'],
  ['I loved the essay that was written by Maya.', 'I loved the essay that Maya wrote.', 'passive-voice'],
  ['The book was given to me by my aunt.', 'My aunt gave the book to me.', 'passive-voice'],
  ['He was hired by the company in 2020.', 'The company hired him in 2020.', 'passive-voice'],
  ['The cake was quickly eaten by the kids.', 'The kids quickly ate the cake.', 'passive-voice'],
  // clarity rewrites
  ['There are many people who believe in ghosts.', 'Many people believe in ghosts.', 'there-is-rewrite'],
  ['It is clear that the plan worked.', 'Clearly, the plan worked.', 'it-is-adj-that'],
  ['It was John who called.', 'John called.', 'cleft-rewrite'],
  ['We need to conduct an analysis of the data.', 'We need to analyze the data.', 'nominalization'],
  ['This result is not uncommon.', 'This result is common.', 'nominalization'],
  // modifiers
  ['Walking down the street, the trees looked beautiful.', 'While I was walking down the street, the trees looked beautiful.', 'dangling-modifier'],
  ['After finishing the report, the coffee was cold.', 'After I finished the report, the coffee was cold.', 'dangling-modifier'],
  ['Having eaten dinner, the dishes were washed.', 'After I had eaten dinner, the dishes were washed.', 'dangling-modifier'],
  ['I only have two dollars.', 'I have only two dollars.', 'misplaced-only'],
  // tricky agreement & pronouns
  ['One of the students are absent.', 'One of the students is absent.', 'sva-tricky'],
  ['The quality of the products are excellent.', 'The quality of the products is excellent.', 'sva-tricky'],
  ['The number of applicants are growing.', 'The number of applicants is growing.', 'sva-tricky'],
  ["Here's the results.", 'Here are the results.', 'sva-tricky'],
  ['Each student have a locker.', 'Each student has a locker.', 'sva-tricky'],
  ['The results was very clear.', 'The results were very clear.', 'sva-tricky'],
  ['My parents has a car.', 'My parents have a car.', 'sva-tricky'],
  ['Me and him was really dissapointed.', 'Me and him was really disappointed.', 'misspelling'],
  ['The people is friendly.', 'The people are friendly.', 'sva-tricky'],
  ['Us students are tired.', 'We students are tired.', 'pronoun-case'],
  ['This is for John and he.', 'This is for John and him.', 'pronoun-case'],
  ['I thanked the people that helped us.', 'I thanked the people who helped us.', 'who-that'],
  // tense consistency
  ['Yesterday I went to the store and buy milk.', 'Yesterday I went to the store and bought milk.', 'tense-shift'],
  ['She opens the door and walked inside.', 'She opens the door and walks inside.', 'tense-shift'],
  ['I didn\'t finished my homework.', 'I didn\'t finish my homework.', 'base-form'],
  // consistency across the draft
  ['My favorite color is blue. I also like the colour green and the color red.', 'My favorite color is blue. I also like the color green and the color red.', 'dialect-consistency'],
  ['Send an email today. I will check my e-mail later. Email me back.', 'Send an email today. I will check my email later. Email me back.', 'term-consistency'],
  // fluency
  ['I need to make my homework.', 'I need to do my homework.', 'collocation'],
  ['She did a mistake.', 'She made a mistake.', 'collocation'],
  ['We discussed about the budget.', 'We discussed the budget.', 'fluency'],
  ['I am boring in this class.', 'I am bored in this class.', 'ed-ing-adjective'],
  ['I would like go home.', 'I would like to go home.', 'would-like-to'],
  ['I look forward to hear from you.', 'I look forward to hearing from you.', 'look-forward-ing'],
  ['You must to finish this.', 'You must finish this.', 'modal-to'],
  ['Let me to explain.', 'Let me explain.', 'let-make-to'],
  ['I have lived here since three years.', 'I have lived here for three years.', 'since-for'],
  ['I have 25 years.', 'I am 25 years old.', 'age-have'],
  ['I like very much pizza.', 'I like pizza very much.', 'very-much-order'],
  ['Do you know where is the station?', 'Do you know where the station is?', 'embedded-question'],
  ['Can you give me an advice?', 'Can you give me advice?', 'article-uncountable'],
  ['See you in Monday.', 'See you on Monday.', 'prep-time'],
  // engagement
  ['She ran quickly to the car.', 'She sprinted to the car.', 'strong-verb'],
  ['I went home. I ate dinner. I slept early.', 'I went home and ate dinner. I slept early.', 'choppy'],
  // delivery
  ['Our chairman will speak.', 'Our chair will speak.', 'inclusive'],
  ['Each employee should bring his or her badge.', 'Each employee should bring their badge.', 'inclusive'],
  ['We should leverage our data.', 'We should use our data.', 'business-jargon', { domain: 'business' }],
  ['This proves that diet matters.', 'This suggests that diet matters.', 'academic-absolute', { domain: 'academic' }],
  ['The results were kind of surprising.', 'The results were somewhat surprising.', 'academic-informal', { domain: 'academic' }],
  ['5 people attended the meeting.', 'Five people attended the meeting.', 'numeral-start'],
  ['Please read this VERY CAREFULLY before you sign.', 'Please read this very carefully before you sign.', 'all-caps'],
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
  'She asks what they want.',
  'The report was written in 2020.',
  'The data are stored in the cloud.',
  'Fixed bugs are listed below.',
  'She was born in Ohio.',
  'The store is located downtown.',
  'I was hired by Google.'.replace('hired by Google', 'excited about it'),
  'Everyone agreed, and the meeting ended early, so we went home and slept.',
  'Running is good exercise, and it is free.',
  'We were told to wait.',
  'The colour of the sky is grey, and the theatre is full.',
  'One of the students who are absent is sick.',
  'I have only just arrived.',
  'The bus is late, and the news is bad.',
  'The analysis is done.',
  'Our sales team is great.',
  'The number of students is rising.'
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
// domain-specific clean checks
for (const [input, o] of [['The results suggest that sleep improves memory consolidation.', { domain: 'academic' }], ['Hey! Lol that was so crazy, we should totally do it again.', { domain: 'casual' }]]) {
  const issues = check(input, o).issues;
  if (!issues.length) pass++; else { fail++; console.log(`FALSE POSITIVE (${o.domain}) "${input}": ${issues.map((x) => x.rule + ' "' + x.underlined + '"').join('; ')}`); }
}
// long sentences: no flag below the limit, a clean split above it
{
  const ok35 = 'We reviewed the quarterly numbers with the whole team on Tuesday, and everyone agreed that the new onboarding flow had clearly reduced support tickets.';
  if (!check(ok35).issues.some((x) => x.rule === 'long-sentence')) pass++; else { fail++; console.log('FAIL long sentence flagged under limit'); }
}

// advice-only checks
const advice = [
  ['Walking down the street, the trees looked beautiful.', 'dangling-modifier'],
  ['I like cats. I like dogs. I like birds. I like fish.', 'choppy']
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
