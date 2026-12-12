/*
 * Rule-based grammar, style and tone checker.
 * check(text, options) -> { issues: Issue[], stats }
 *
 * Issue = {
 *   id, start, end,           // range to underline
 *   fixStart, fixEnd,         // range replaced by a suggestion (defaults to start/end)
 *   category, sub,            // e.g. 'grammar', 'Subject-verb agreement'
 *   rule, title, message,
 *   replacements: string[],   // may be empty (advice only)
 *   original                  // text at fixStart..fixEnd
 * }
 */
(function (root) {
  const D = root.GrammarData;

  const CATEGORIES = {
    grammar: { label: 'Grammar', color: '#e5484d', priority: 1 },
    syntax: { label: 'Sentence structure', color: '#d6409f', priority: 3 },
    punctuation: { label: 'Punctuation & mechanics', color: '#f76b15', priority: 2 },
    spelling: { label: 'Spelling & word choice', color: '#e5484d', priority: 0 },
    style: { label: 'Style, clarity & tone', color: '#3e63dd', priority: 5 }
  };

  // ---------- helpers ----------
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const altern = (list) => list.filter(Boolean).slice().sort((a, b) => b.length - a.length).map(esc).join('|');
  const keysOf = (obj) => Object.keys(obj).filter((k) => obj[k] !== null);
  const APOS = "['’]";
  const normApos = (s) => s.replace(/’/g, "'");

  function matchCase(original, repl) {
    if (!repl) return repl;
    if (original.length > 1 && original === original.toUpperCase() && /[A-Z]/.test(original) && !/^I\b/.test(original)) {
      return repl.toUpperCase();
    }
    if (/^[A-Z]/.test(original) && /^[a-z]/.test(repl)) return repl[0].toUpperCase() + repl.slice(1);
    return repl;
  }
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const lower1 = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
  const keepApos = (original, repl) => (/’/.test(original) ? repl.replace(/'/g, '’') : repl);

  function prevWord(text, idx) {
    const m = /([A-Za-z'’]+)[^A-Za-z'’]*$/.exec(text.slice(Math.max(0, idx - 40), idx));
    return m ? normApos(m[1]).toLowerCase() : '';
  }
  function nextWord(text, idx) {
    const m = /^[^A-Za-z'’]*?([A-Za-z'’]+)/.exec(text.slice(idx, idx + 40));
    return m ? normApos(m[1]).toLowerCase() : '';
  }
  // what follows idx: '' for end/punctuation, otherwise the next word
  function nextToken(text, idx) {
    const rest = text.slice(idx, idx + 40);
    if (/^\s*($|[.,;:!?)\]"”])/.test(rest)) return '';
    return nextWord(text, idx);
  }

  function splitSentences(text) {
    const out = [];
    const abbr = /\b(mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|e\.g|i\.e|inc|ltd|co|no|fig|approx|dept|est|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|u\.s|a\.m|p\.m)\.$/i;
    let start = 0;
    const re = /([.!?]+["”')\]]*)(\s+|$)|\n+/g;
    let m;
    while ((m = re.exec(text))) {
      const end = m.index + (m[1] ? m[1].length : 0);
      if (m[1] && m[1][0] === '.' && abbr.test(text.slice(Math.max(start, m.index - 6), m.index + 1))) continue;
      if (m[1] && /^\.\d/.test(text.slice(m.index, m.index + 2))) continue;
      pushSentence(start, end, m[1] ? m[1][m[1].length - 1] : '');
      start = m.index + m[0].length;
      if (m[0] === '' ) re.lastIndex++;
    }
    if (start < text.length) pushSentence(start, text.length, '');
    function pushSentence(s, e, term) {
      while (s < e && /\s/.test(text[s])) s++;
      let e2 = e;
      while (e2 > s && /\s/.test(text[e2 - 1])) e2--;
      if (e2 > s) out.push({ start: s, end: e2, text: text.slice(s, e2), terminator: term });
    }
    return out;
  }

  function wordsIn(text, offset = 0) {
    const out = [];
    const re = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
    let m;
    while ((m = re.exec(text))) out.push({ w: m[0], lw: normApos(m[0]).toLowerCase(), start: offset + m.index, end: offset + m.index + m[0].length });
    return out;
  }

  function syllables(word) {
    let w = word.toLowerCase().replace(/[^a-z]/g, '');
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, m ? m.length : 1);
  }

  function needsAn(word) {
    const w = word.toLowerCase();
    if (/^[A-Z]{2,6}$/.test(word)) return /^[AEFHILMNORSX]/.test(word); // acronyms: "an FBI", "a NASA"? (letters)
    if (/^(hour|honest|honor|honour|heir|herb(?!al))/.test(w)) return true;
    if (/^(uni(?!n|mp)|use|usu|uti|ura|ure|uro|eu|ewe|one|once|ufo|uk|ukr|uga|ubiq|unanim|ute)/.test(w)) return false;
    return /^[aeiou]/.test(w);
  }

  function singularize(w) {
    const special = { people: 'person', children: 'child', kids: 'kid', cookies: 'cookie', movies: 'movie', pieces: 'piece', servings: 'serving', calories: 'calorie', employees: 'employee', resources: 'resource', features: 'feature', choices: 'choice', sales: 'sale', examples: 'example', apples: 'apple', issues: 'issue', cases: 'case', pages: 'page', minutes: 'minute', times: 'time', ideas: 'idea', mistakes: 'mistake', chances: 'chance' };
    if (special[w]) return special[w];
    if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    return w.replace(/s$/, '');
  }

  const PAST_TIME = /\b(yesterday|last (?:night|week|month|year|summer|winter|spring|fall|time)|\d+ (?:days?|weeks?|months?|years?|hours?|minutes?) ago|in (?:19|20)\d\d)\b/i;

  // ---------- main ----------
  function check(text, options = {}) {
    const opts = Object.assign({ tone: 'neutral', categories: {}, dictionary: [], ignored: [] }, options);
    const enabled = (c) => opts.categories[c] !== false;
    const dict = new Set((opts.dictionary || []).map((w) => w.toLowerCase()));
    const ignored = new Set(opts.ignored || []);
    const issues = [];
    const sentences = splitSentences(text);

    function add(o) {
      if (!enabled(o.category)) return;
      const fixStart = o.fixStart != null ? o.fixStart : o.start;
      const fixEnd = o.fixEnd != null ? o.fixEnd : o.end;
      const original = text.slice(fixStart, fixEnd);
      let reps = (o.replacements || []).filter((r) => r != null);
      reps = reps.filter((r, i) => reps.indexOf(r) === i && r !== original);
      if (o.replacements && o.replacements.length && !reps.length) return; // all suggestions identical to text
      const issue = Object.assign({}, o, { fixStart, fixEnd, original, replacements: reps, underlined: text.slice(o.start, o.end) });
      issue.key = issue.rule + '|' + issue.underlined.toLowerCase();
      if (ignored.has(issue.key)) return;
      issues.push(issue);
    }

    // run a regex over the text and call fn for each match
    function each(re, fn) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        fn(m, m.index);
        if (m[0].length === 0) re.lastIndex++;
      }
    }
    // simple word/phrase -> replacement rules
    function phraseRule(map, cfg, flags = 'gi') {
      const keys = keysOf(map);
      if (!keys.length) return;
      const re = new RegExp('(?<![\\w\'’-])(' + altern(keys) + ')(?![\\w-])', flags);
      each(re, (m, i) => {
        const key = Object.keys(map).find((k) => k.toLowerCase() === normApos(m[1]).toLowerCase());
        if (cfg.skip && cfg.skip(m, i, key)) return;
        let reps = map[key];
        if (reps == null) return;
        reps = Array.isArray(reps) ? reps : [reps];
        const o = Object.assign({}, cfg, { start: i, end: i + m[1].length, replacements: reps.map((r) => keepApos(m[1], matchCase(m[1], r))) });
        if (reps.length === 1 && reps[0] === '') extendForRemoval(o);
        delete o.skip;
        if (typeof cfg.message === 'function') o.message = cfg.message(m[1], reps);
        if (typeof cfg.title === 'function') o.title = cfg.title(m[1], reps);
        add(o);
      });
    }
    // when a word/phrase is deleted, also swallow one adjacent space (and a trailing comma)
    function extendForRemoval(o) {
      let s = o.start, e = o.end;
      if (text[e] === ',') e++;
      if (text[e] === ' ') e++;
      else if (s > 0 && text[s - 1] === ' ') s--;
      o.fixStart = s; o.fixEnd = e;
      // capitalize what becomes the new sentence start
      const atStart = s === 0 || /[.!?]\s*$/.test(text.slice(0, s)) || /\n\s*$/.test(text.slice(0, s));
      if (atStart) {
        const nw = /^[a-z]+/.exec(text.slice(e));
        if (nw) { o.fixEnd = e + nw[0].length; o.replacements = [cap(nw[0])]; return; }
      }
      o.replacements = [''];
    }

    const sentenceAt = (i) => sentences.find((s) => i >= s.start && i < s.end) || null;
    const isSentenceStart = (i) => { const s = sentenceAt(i); return !!s && s.start === i; };

    // ================= SPELLING & WORD CHOICE =================
    // Typos
    phraseRule(D.misspellings, {
      category: 'spelling', sub: 'Spelling', rule: 'misspelling', title: 'Spelling mistake',
      message: (w, r) => `"${w}" is misspelled. The correct spelling is "${r[0]}".`,
      skip: (m) => dict.has(m[1].toLowerCase())
    });
    // Commonly confused words & misused phrases
    phraseRule(D.misused, {
      category: 'spelling', sub: 'Commonly confused', rule: 'misused-phrase', title: 'Misused expression',
      message: (w, r) => `"${w}" is a common mix-up. The standard expression is "${r[0]}".`
    });
    each(/\b(more|less|fewer|rather|other|much|far|bigger|smaller|better|worse|older|younger|larger|greater|higher|lower|faster|slower|easier|harder|longer|shorter|stronger|weaker|cheaper|happier|smarter|nicer|taller|richer|earlier|later|simpler|safer|quicker)\s+(then)\b/gi, (m, i) => {
      const s = i + m[0].length - 4;
      add({ start: s, end: s + 4, category: 'spelling', sub: 'Commonly confused', rule: 'then-than', title: 'Use "than" for comparisons', message: '"Then" refers to time; "than" introduces a comparison.', replacements: [matchCase(m[2], 'than')] });
    });
    each(/\b(and|but|just|back|since|until|right|only|even)\s+(than)\b/gi, (m, i) => {
      if (/^(rather|other)$/i.test(m[1])) return;
      const s = i + m[0].length - 4;
      add({ start: s, end: s + 4, category: 'spelling', sub: 'Commonly confused', rule: 'than-then', title: 'Use "then" for time or sequence', message: '"Than" is for comparisons; "then" means "next" or "at that time".', replacements: ['then'] });
    });
    const confused = [
      { re: /\b(your)\s+(?=(?:welcome|a|an|the|going|not|so|very|gonna|doing|getting|making|coming|really|always|never|too|sure|probably|still|absolutely|definitely|kidding|correct|wrong about|right about)\b)/gi, rep: "you're", title: 'Use "you\'re" (you are)', msg: '"Your" shows possession; "you\'re" is short for "you are".' },
      { re: new RegExp("\\b(you" + APOS + "re)\\s+(?=(?:own|car|house|name|mom|dad|mother|father|friend|friends|family|phone|job|book|life|team|account|email|order|parents|kids|children|dog|cat|money|idea|turn|fault|work|help|time|best|first)\\b)", 'gi'), rep: 'your', title: 'Use "your" to show possession', msg: '"You\'re" means "you are". Use "your" for something that belongs to you.' },
      { re: /\b(its)\s+(?=(?:a|an|the|been|going|not|very|so|too|important|clear|true|possible|hard|easy|always|never|just|getting|raining|nice|okay|ok|over|about|like|all|only|also|really|still|what|how|because|done|gonna|almost|already|quite|time to|my|your|our|their|his|her)\b)/gi, rep: "it's", title: 'Use "it\'s" (it is / it has)', msg: '"Its" is possessive; "it\'s" is short for "it is" or "it has".' },
      { re: new RegExp("\\b(it" + APOS + "s)\\s+(?=(?:own|purpose|members|name|color|colour|size|value|contents|owner|shape|tail|original|goal|mission|users|customers|employees|surface|population|capital|history|impact|effect|ability|main|first|best|core)\\b)", 'gi'), rep: 'its', title: 'Use "its" to show possession', msg: '"It\'s" means "it is". The possessive form has no apostrophe: "its".' },
      { re: /\b(their)\s+(?=(?:is|are|was|were|isn't|aren't|wasn't|weren't|will be|has been|have been|must be|seems|seem|may be|might be)\b)/gi, rep: 'there', title: 'Use "there" here', msg: '"Their" shows possession. Use "there" with "is/are/was/were".' },
      { re: /\b(their)\s+(?=(?:going|doing|not going|always|coming|getting|making|trying|gonna|here|ready|late|right|wrong|both|all coming)\b)/gi, rep: "they're", title: 'Use "they\'re" (they are)', msg: '"Their" shows possession; "they\'re" is short for "they are".' },
      { re: /\b(there)\s+(?=(?:going|doing|not going|always|coming|getting|making|trying|being|gonna|own|car|house|friends|family|parents|team|names|home|kids|children|dog|best)\b)/gi, rep: null, title: 'Check "there / their / they\'re"', msg: '"There" is a place. Use "their" for possession or "they\'re" for "they are".' },
      { re: new RegExp("\\b(they" + APOS + "re)\\s+(?=(?:own|car|house|friends|family|parents|team|names|name|home|kids|children|dog|best|first|work|job|money)\\b)", 'gi'), rep: 'their', title: 'Use "their" to show possession', msg: '"They\'re" means "they are". Use "their" for possession.' },
      { re: /\b(whose)\s+(?=(?:going|coming|been|not|doing|ready|in charge|there|that|this)\b)/gi, rep: "who's", title: 'Use "who\'s" (who is)', msg: '"Whose" is possessive; "who\'s" means "who is" or "who has".' },
      { re: new RegExp("\\b(who" + APOS + "s)\\s+(?=(?:car|house|book|turn|idea|fault|job|phone|name|bag|responsibility|side|team|dog|keys)\\b)", 'gi'), rep: 'whose', title: 'Use "whose" for possession', msg: '"Who\'s" means "who is". The possessive is "whose".' },
      { re: /\b(?:to|will|would|could|might|don't|didn't|not|never|can't|won't|gonna|going to)\s+(loose)\b/gi, rep: 'lose', title: 'Use "lose"', msg: '"Loose" means not tight. "Lose" means to misplace or fail to win.' },
      { re: /\b(loosing)\b/gi, rep: 'losing', title: 'Use "losing"', msg: '"Loosing" means making something loose. You probably mean "losing".' },
      { re: /\b(?:an|the|positive|negative|side|no|any|significant|great|big|huge|major|lasting|desired|opposite|special|greenhouse|domino|ripple)\s+(affect)\b/gi, rep: 'effect', title: 'Use "effect" (noun)', msg: '"Effect" is usually the noun (a result). "Affect" is usually the verb (to influence).' },
      { re: /\b(?:will|would|can|could|may|might|not|does|did|greatly|negatively|positively|directly|seriously|also)\s+(effect)\b(?!\s+change)/gi, rep: 'affect', title: 'Use "affect" (verb)', msg: '"Affect" is usually the verb (to influence). "Effect" is usually the noun.' },
      { re: /\b(?:I|we|you|they|to|please|cannot|can't|don't|didn't|will|gladly|happily)\s+(except)\b(?!\s+for)/gi, rep: 'accept', title: 'Use "accept"', msg: '"Accept" means to receive or agree to; "except" means "excluding".' },
      { re: /\b(weather)\s+(?=or not\b)/gi, rep: 'whether', title: 'Use "whether"', msg: '"Weather" is about rain and sun. "Whether" introduces alternatives.' },
      { re: /\b(?:a|the)\s+(compliment)\s+(?=to\b)/gi, rep: 'complement', title: 'Use "complement"', msg: '"Complement" means something that completes; "compliment" is praise.' },
      { re: /\b(?:the|school|high school|vice)\s+(principle)\b(?!s? of)/gi, rep: 'principal', title: 'Use "principal"', msg: '"Principal" is a person in charge or the main thing; "principle" is a rule or belief.' },
      { re: /\b(?:to|will|would|could|don't|didn't|not)\s+(breath)\b/gi, rep: 'breathe', title: 'Use "breathe" (verb)', msg: '"Breath" is the noun; "breathe" is the verb.' },
      { re: /\b(?:a|the|deep|one|last|every|my|your|his|her|out of)\s+(breathe)\b/gi, rep: 'breath', title: 'Use "breath" (noun)', msg: '"Breathe" is the verb; "breath" is the noun.' },
      { re: /\b(?:I|we|you|they|he|she|to|will|would|could|didn't|don't|not)\s+(advice)\s+(?=(?:you|him|her|them|us|me|that|against)\b)/gi, rep: 'advise', title: 'Use "advise" (verb)', msg: '"Advice" is the noun; "advise" is the verb.' },
      { re: /\b(?:I|we|you|they|to|will|would|didn't|don't)\s+(suppose to)\b/gi, rep: 'supposed to', title: 'Use "supposed to"', msg: 'The expression is "supposed to".' },
      { re: /\b(use to)\b(?=\s+\w)/gi, rep: 'used to', title: 'Use "used to"', msg: 'For past habits, write "used to" (except after "did": "did you use to").', skip: (m, i) => /\b(did|didn't|didn['’]t)\s+(?:\w+\s+)?$/i.test(text.slice(Math.max(0, i - 20), i)) }
    ];
    confused.forEach((c) => each(c.re, (m, i) => {
      if (c.skip && c.skip(m, i)) return;
      const word = m[1];
      const start = i + m[0].lastIndexOf(word);
      let reps;
      if (c.rep) reps = [keepApos(word, matchCase(word, c.rep))];
      else {
        const nxt = nextWord(text, start + word.length);
        reps = /^(going|doing|not|always|coming|getting|making|trying|being|gonna)$/.test(nxt) ? [matchCase(word, "they're")] : [matchCase(word, 'their')];
      }
      add({ start, end: start + word.length, category: 'spelling', sub: 'Commonly confused', rule: 'confused-' + word.toLowerCase().replace(/[’']/g, ''), title: c.title, message: c.msg, replacements: reps });
    }));
    // less + countable -> fewer ; amount of + countable -> number of ; much + countable -> many
    const countRe = altern(D.countablePlurals);
    each(new RegExp('\\b(less)\\s+(?=(?:' + countRe + ')\\b)', 'gi'), (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Determiners', rule: 'less-fewer', title: 'Use "fewer" with countable nouns', message: 'Use "fewer" for things you can count (fewer people) and "less" for amounts (less water).', replacements: [matchCase(m[1], 'fewer')] }));
    each(new RegExp('\\b(amount)\\s+of\\s+(?=(?:' + countRe + ')\\b)', 'gi'), (m, i) => add({ start: i, end: i + 6, category: 'grammar', sub: 'Determiners', rule: 'amount-number', title: 'Use "number of" with countable nouns', message: '"Amount" is for uncountable things (amount of water). Use "number" for things you can count.', replacements: [matchCase(m[1], 'number')] }));
    each(new RegExp('\\b(?:how|too|so|very)\\s+(much)\\s+(?=(?:' + countRe + ')\\b)', 'gi'), (m, i) => { const s = i + m[0].lastIndexOf(m[1]); add({ start: s, end: s + 4, category: 'grammar', sub: 'Determiners', rule: 'much-many', title: 'Use "many" with countable nouns', message: '"Much" goes with uncountable nouns; "many" goes with plural countable nouns.', replacements: ['many'] }); });
    each(/\b(many)\s+(?=(?:information|advice|money|furniture|equipment|homework|knowledge|research|traffic|luggage|evidence|software|music|feedback|progress)\b)/gi, (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Determiners', rule: 'many-much', title: 'Use "much" with uncountable nouns', message: 'This noun is uncountable, so it takes "much" (or "a lot of"), not "many".', replacements: [matchCase(m[1], 'much'), matchCase(m[1], 'a lot of')] }));

    // Double negatives
    each(/(?:n['’]t|\bnot|\bnever)\s+(?:(\w+)\s+)?(no|nobody|nothing|nowhere|none|neither|no one)\b/gi, (m, i) => {
      if (m[1] && /^(say|said|saying|says|take|took|answer|answered|mean|that|only|just|accept)$/i.test(m[1])) return;
      const map = { no: 'any', nobody: 'anybody', nothing: 'anything', nowhere: 'anywhere', none: 'any', neither: 'either', 'no one': 'anyone' };
      const w = m[2];
      const s = i + m[0].length - w.length;
      add({ start: s, end: s + w.length, category: 'grammar', sub: 'Negation', rule: 'double-negative', title: 'Avoid the double negative', message: 'Two negatives cancel each other out in standard English. Use a positive word after "not".', replacements: [matchCase(w, map[w.toLowerCase()])] });
    });

    // Wordiness, redundancy, clichés
    phraseRule(D.wordy, { category: 'style', sub: 'Conciseness', rule: 'wordy', title: 'Wordy phrase', message: (w, r) => (r[0] ? `"${w}" can be said in fewer words: "${r[0]}".` : `"${w}" adds length without meaning. Consider removing it.`) });
    phraseRule(D.redundant, { category: 'spelling', sub: 'Redundancy', rule: 'redundant', title: 'Redundant phrase', message: (w, r) => `"${w}" repeats itself. "${r[0]}" says the same thing.` });
    phraseRule(D.cliches, { category: 'style', sub: 'Clarity', rule: 'cliche', title: 'Overused expression', message: (w) => `"${w}" is a cliché. A plain, specific phrase is usually stronger.` });

    // very + adjective -> one stronger word (synonyms)
    each(new RegExp('\\b(very|really|extremely|so)\\s+(' + altern(keysOf(D.veryAdj)) + ')\\b', 'gi'), (m, i) => {
      if (/^(so|really)$/i.test(m[1]) && opts.tone !== 'formal' && opts.tone !== 'persuasive') return;
      if (/^so$/i.test(m[1]) && /^\s+that\b/i.test(text.slice(i + m[0].length))) return;
      const nxt = nextWord(text, i + m[0].length);
      if (/^(to|at|about|of|in|for|with|from)$/.test(nxt) && /^(sure|aware|afraid|happy|good|bad|interested)$/i.test(m[2])) {/* still fine */}
      add({ start: i, end: i + m[0].length, category: 'spelling', sub: 'Synonyms', rule: 'very-adjective', title: 'Use a stronger word', message: `"${m[0]}" relies on an intensifier. A single precise word is more vivid.`, replacements: D.veryAdj[m[2].toLowerCase()].map((r) => matchCase(m[0], r)) });
    });
    // not + adjective -> antonym
    each(new RegExp('\\b(not)\\s+(' + altern(keysOf(D.notAntonym)) + ')\\b', 'gi'), (m, i) => {
      const after = nextWord(text, i + m[0].length);
      if (/^(enough|only|just|necessarily|because|than)$/.test(after)) return;
      if (/^\s+at\s+all\b/i.test(text.slice(i + m[0].length))) return;
      if (/^(could|can|was|is)$/i.test(m[2])) return;
      if (/\b(?:if|whether|or)\s*$/i.test(text.slice(Math.max(0, i - 10), i))) return;
      if (/^many$/i.test(m[2]) && /^(of)$/.test(after)) return;
      add({ start: i, end: i + m[0].length, category: 'spelling', sub: 'Antonyms', rule: 'not-antonym', title: 'Use the antonym', message: `"${m[0]}" can be replaced with its single-word opposite for tighter writing.`, replacements: D.notAntonym[m[2].toLowerCase()].map((r) => matchCase(m[0], r)) });
    });
    // plain language
    phraseRule(D.plainLanguage, { category: 'style', sub: 'Clarity', rule: 'plain-language', title: 'Use a simpler word', message: (w, r) => `"${w}" sounds stiff. "${r[0]}" means the same thing and reads faster.` });

    // ================= PUNCTUATION & MECHANICS =================
    // contractions missing apostrophes
    phraseRule(D.missingApostrophe, {
      category: 'punctuation', sub: 'Apostrophes', rule: 'missing-apostrophe', title: 'Missing apostrophe',
      message: (w, r) => `Contractions need an apostrophe: "${r[0]}".`,
      skip: (m, i, key) => {
        const w = m[1];
        if (dict.has(w.toLowerCase())) return true;
        if (key === 'im' && w === 'IM') return true;
        if (key === 'wont' && /^(his|her|their|my|your|was|is|as)$/.test(prevWord(text, i))) return true; // "as was his wont"
        if (key === 'hes' || key === 'shes' || key === 'whos' || key === 'hows') return false;
        if (key === 'cant' && /^(the|a|of)$/.test(prevWord(text, i))) return true;
        return false;
      }
    });
    phraseRule({ i: 'I' }, {
      category: 'punctuation', sub: 'Capitalization', rule: 'lowercase-i', title: 'Capitalize "I"', message: 'The pronoun "I" is always capitalized.',
      skip: (m, i) => /^\.[a-z]/i.test(text.slice(i + 1, i + 3)) || /[.\/]$/.test(text.slice(i - 1, i)) || /^[-.\/]/.test(text.slice(i + 1, i + 2))
    }, 'g');
    each(/(?<![\w'’])(i)(?=['’](?:m|ve|ll|d)\b)/g, (m, i) => add({ start: i, end: i + 1, category: 'punctuation', sub: 'Capitalization', rule: 'lowercase-i', title: 'Capitalize "I"', message: 'The pronoun "I" is always capitalized.', replacements: ['I'] }));
    phraseRule(D.wrongPossessives, { category: 'punctuation', sub: 'Apostrophes', rule: 'possessive-pronoun', title: 'No apostrophe in possessive pronouns', message: (w, r) => `Possessive pronouns never take an apostrophe: "${r[0]}".` });
    each(/\b(\d{2}|\d{4})['’]s\b/g, (m, i) => add({ start: i, end: i + m[0].length, category: 'punctuation', sub: 'Apostrophes', rule: 'decade-apostrophe', title: 'No apostrophe in plural decades', message: 'Plurals of numbers don\'t need an apostrophe: "the 1990s".', replacements: [m[1] + 's'] }));
    // capitalization of days, months, nationalities, languages
    each(new RegExp('\\b(' + altern(D.days.concat(D.months, D.properAdjectives)) + ')\\b', 'g'), (m, i) => {
      if (/^(french|english|turkey|china)$/.test(m[1]) && /^(fries|toast|muffin|breakfast|horn|press|door|kiss|braid)$/.test(nextWord(text, i + m[1].length))) return;
      add({ start: i, end: i + m[1].length, category: 'punctuation', sub: 'Capitalization', rule: 'proper-noun', title: 'Capitalize this word', message: 'Days, months, holidays, languages and nationalities are proper nouns and are capitalized.', replacements: [cap(m[1])] });
    });
    // spacing
    each(/([^\s.,;:!?])( +)([,;:!?]|\.(?!\.|\d))(?=\s|$|["”')])/g, (m, i) => {
      const s = i + m[1].length;
      if (m[3] === ':' && /^\s*[)(DPp]/.test(text.slice(s + m[0].length - m[1].length))) return;
      add({ start: s, end: s + m[2].length + m[3].length, category: 'punctuation', sub: 'Spacing', rule: 'space-before-punct', title: 'Remove the space before punctuation', message: 'Punctuation marks attach directly to the preceding word.', replacements: [m[3]] });
    });
    each(/([a-z])([,;])([A-Za-z])/g, (m, i) => add({ start: i + 1, end: i + 2, category: 'punctuation', sub: 'Spacing', rule: 'space-after-punct', title: 'Add a space after punctuation', message: 'Put a space after a comma or semicolon.', replacements: [m[2] + ' '] }));
    each(/([a-z]{2,})([.!?])([A-Z][a-z]+)/g, (m, i) => {
      if (/^(js|com|net|org|io|html|py|md|txt|json|css|jpg|png|pdf|ts|exe)$/i.test(m[3])) return;
      if (/[\/@]/.test(text.slice(Math.max(0, i - 30), i).split(/\s/).pop() || '')) return;
      const s = i + m[1].length;
      add({ start: s, end: s + 1, category: 'punctuation', sub: 'Spacing', rule: 'space-after-punct', title: 'Add a space after the sentence', message: 'Start a new sentence with a space after the end punctuation.', replacements: [m[2] + ' '] });
    });
    each(/([A-Za-z,;])( {2,})(?=[A-Za-z])/g, (m, i) => add({ start: i + 1, end: i + 1 + m[2].length, category: 'punctuation', sub: 'Spacing', rule: 'double-space', title: 'Remove extra spaces', message: 'Use a single space between words.', replacements: [' '] }));
    each(/([!?])\1+|,{2,}|(?<!\.)\.\.(?!\.)|;{2,}/g, (m, i) => add({ start: i, end: i + m[0].length, category: 'punctuation', sub: 'Punctuation', rule: 'repeated-punct', title: 'Repeated punctuation', message: 'One punctuation mark is enough. Repeated marks look informal.', replacements: m[0][0] === '.' ? ['.', '...'] : [m[0][0]] }));

    // direct speech: "Hello" he said -> "Hello," he said
    const speech = altern(D.speechVerbs);
    each(new RegExp('([A-Za-z])(["”])(\\s+)(?=(?:he|she|they|I|we|you|it|[A-Z][a-z]+)\\s+(?:' + speech + ')\\b)', 'g'), (m, i) => add({ start: i, end: i + 2, category: 'punctuation', sub: 'Direct speech', rule: 'speech-comma-inside', title: 'Add a comma before the closing quote', message: 'In direct speech, a comma separates the quote from the dialogue tag and goes inside the quotation marks: "Hello," she said.', replacements: [m[1] + ',' + m[2]] }));
    each(new RegExp('\\b(' + speech + ')(\\s+)(["“])(?=[A-Za-z])', 'gi'), (m, i) => {
      if (/^(told|called)$/i.test(m[1])) return;
      add({ start: i, end: i + m[1].length, category: 'punctuation', sub: 'Direct speech', rule: 'speech-comma-before', title: 'Add a comma before the quotation', message: 'Put a comma between the speech verb and the opening quotation mark: She said, "Hello."', replacements: [m[1] + ','] });
    });
    each(new RegExp('\\b(?:' + speech + ')[,:]?\\s+["“]([a-z])', 'gi'), (m, i) => { const s = i + m[0].length - 1; add({ start: s, end: s + 1, category: 'punctuation', sub: 'Direct speech', rule: 'speech-capital', title: 'Capitalize the quoted sentence', message: 'A full quoted sentence begins with a capital letter.', replacements: [m[1].toUpperCase()] }); });
    each(/([A-Za-z])(["”])([.,])(?!\d)/g, (m, i) => {
      if (opts.quoteStyle === 'british') return;
      add({ start: i + 1, end: i + 3, category: 'punctuation', sub: 'Direct speech', rule: 'punct-inside-quotes', title: 'Move the punctuation inside the quotes', message: 'In American English, periods and commas go inside closing quotation marks.', replacements: [m[3] + m[2]] });
    });
    // indirect speech
    each(/\b(?:asked|wondered|wanted to know|wonder|ask)\s+(?:(?:me|him|her|them|us|you|the \w+)\s+)?(?:what|where|when|why|how|if|whether|who)\b[^.?!"”\n]*(\?)/gi, (m, i) => {
      const s = i + m[0].length - 1;
      if (/^\s*(do|does|did|can|could|would|will|is|are)\b/i.test(text.slice(i, s))) return;
      add({ start: s, end: s + 1, category: 'punctuation', sub: 'Indirect speech', rule: 'indirect-question', title: 'Reported questions end with a period', message: 'An indirect (reported) question is a statement, so it ends with a period, not a question mark.', replacements: ['.'] });
    });
    each(/\b(asked|wondered)\s+(?:(me|him|her|them|us)\s+)?(what|where|when|why|how|who)\s+(is|are|was|were|will|can|did|do|does)\s+(I|you|he|she|it|we|they|the \w+|my \w+|his \w+|her \w+)\b/gi, (m, i) => {
      if (/^(did|do|does)$/i.test(m[4])) return;
      const tail = m[3] + ' ' + m[4] + ' ' + m[5];
      const s = i + m[0].length - tail.length;
      add({ start: s, end: i + m[0].length, category: 'grammar', sub: 'Indirect speech', rule: 'indirect-word-order', title: 'Use statement word order in reported questions', message: 'In indirect speech the subject comes before the verb: "She asked where I was," not "where was I".', replacements: [m[3] + ' ' + m[5] + ' ' + m[4]] });
    });
    each(/\b(said)\s+(me|him|her|us|them)\b/gi, (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Indirect speech', rule: 'said-told', title: 'Use "told" with an object', message: '"Say" doesn\'t take a person as its object. Use "told me" or "said to me".', replacements: [matchCase(m[1], 'told'), matchCase(m[1], 'said to')].map((r, k) => (k === 1 ? r : r)) }));
    each(/\b(told)\s+(that)\b/gi, (m, i) => {
      if (/^(was|were|been|be|is|am|are|being|get|got|getting)$/.test(prevWord(text, i))) return;
      add({ start: i, end: i + 4, category: 'grammar', sub: 'Indirect speech', rule: 'told-said', title: 'Use "said" without an object', message: '"Tell" needs a person ("told me that"). Without one, use "said that".', replacements: [matchCase(m[1], 'said')] });
    });
    each(/\b(said|told \w+)\s+that\s+(["“])/gi, (m, i) => add({ start: i, end: i + m[0].length, category: 'punctuation', sub: 'Indirect speech', rule: 'mixed-speech', title: 'Don\'t mix direct and indirect speech', message: 'Use either reported speech ("said that she was tired") or a direct quote ("said, \\"I am tired\\""), not both.', replacements: [m[1] + ', ' + m[2]] }));
    each(/\b(said|told \w+|explained|mentioned|promised|thought|believed|knew|claimed|announced)\s+(?:that\s+)?(he|she|they|we|I|you|it)\s+(will|can|is going to|are going to|am going to)\b/g, (m, i) => {
      const map = { will: 'would', can: 'could', 'is going to': 'was going to', 'are going to': 'were going to', 'am going to': 'was going to' };
      const s = i + m[0].length - m[3].length;
      add({ start: s, end: i + m[0].length, category: 'grammar', sub: 'Indirect speech', rule: 'backshift', title: 'Shift the tense back in reported speech', message: 'After a past-tense reporting verb, the reported verb usually moves back one tense (will → would, can → could). Keep it only if the statement is still true now.', replacements: [map[m[3]]] });
    });

    // ================= GRAMMAR =================
    // a / an
    each(/\b(a|an|A|An|AN)\s+([A-Za-z][\w-]*)/g, (m, i) => {
      const art = m[1], word = m[2];
      if (art === 'A' && !isSentenceStart(i)) return;
      if (/^(is|are|was|or|and|to|of|in|on|for|lot|la)$/i.test(word) || word.length === 1) return;
      if (/^[A-Z]{2,}$/.test(word) && word.length > 4) return;
      const an = needsAn(word);
      const isAn = art.toLowerCase() === 'an';
      if (an === isAn) return;
      add({ start: i, end: i + art.length, category: 'grammar', sub: 'Determiners', rule: 'a-an', title: an ? 'Use "an" before a vowel sound' : 'Use "a" before a consonant sound', message: an ? `"${word}" starts with a vowel sound, so use "an".` : `"${word}" starts with a consonant sound, so use "a".`, replacements: [matchCase(art, an ? 'an' : 'a')] });
    });
    // repeated words
    each(/\b([A-Za-z]+)(\s+)\1\b/gi, (m, i) => {
      if (/^(that|had|is|bye|no|yeah|very|so|ha|really|blah|knock|bla)$/i.test(m[1])) return;
      if (m[2].includes('\n')) return;
      const s = i + m[1].length;
      add({ start: s, end: i + m[0].length, category: 'spelling', sub: 'Repetition', rule: 'repeated-word', title: 'Repeated word', message: `"${m[1]}" appears twice in a row.`, replacements: [''] });
    });
    // subject-verb agreement
    const sva = (re, map, sub, title, message, guard) => each(re, (m, i) => {
      if (guard && guard(m, i)) return;
      const verb = m[m.length - 1];
      const s = i + m[0].length - verb.length;
      const rep = typeof map === 'function' ? map(m) : map[normApos(verb).toLowerCase()];
      if (!rep) return;
      add({ start: s, end: s + verb.length, category: 'grammar', sub, rule: 'sva', title, message: typeof message === 'function' ? message(m) : message, replacements: [keepApos(verb, matchCase(verb, rep))] });
    });
    const youGuard = (m, i) => /^you$/i.test(m[1]) && !(isSentenceStart(i) || /^(and|but|so|if|when|because|since|while|although|then|unless)$/.test(prevWord(text, i)) || /,\s*$/.test(text.slice(0, i)));
    sva(/\b(he|she|it|this)\s+(don['’]t)\b/gi, { "don't": "doesn't" }, 'Subject-verb agreement', 'Use "doesn\'t" with he/she/it', (m) => `"${m[1]}" is singular, so it takes "doesn't".`);
    sva(/\b(I|you|we|they)\s+(doesn['’]t|does|has)\b/g, { "doesn't": "don't", does: 'do', has: 'have' }, 'Subject-verb agreement', 'Make the verb agree with the subject', (m) => `"${m[1]}" takes the plural form of the verb.`, (m, i) => youGuard(m, i) || /^(what|which|that)$/.test(prevWord(text, i)));
    sva(/\b(he|she|it)\s+(have)\b/gi, { have: 'has' }, 'Subject-verb agreement', 'Use "has" with he/she/it', (m) => `"${m[1]}" is third-person singular, so use "has".`, (m, i) => D.auxiliaries.has(prevWord(text, i)) || /^(why|where|how|what|when|that)$/.test(prevWord(text, i)));
    sva(/\b(he|she|it)\s+(are|were)\b/gi, { are: 'is', were: 'was' }, 'Subject-verb agreement', 'Make the verb singular', (m) => `"${m[1]}" is singular, so the verb should be too.`, (m, i) => /^were$/i.test(m[2]) && /^(if|as|though|wish|wished)$/.test(prevWord(text, i)));
    sva(/\b(I)\s+(is|are)\b/g, { is: 'am', are: 'am' }, 'Subject-verb agreement', 'Use "am" with "I"', '"I" takes "am" in the present tense.');
    sva(/\b(you|we|they)\s+(is|was)\b/gi, { is: 'are', was: 'were' }, 'Subject-verb agreement', 'Make the verb plural', (m) => `"${m[1]}" takes "${/is/i.test(m[2]) ? 'are' : 'were'}".`, youGuard);
    sva(/\b(everyone|everybody|nobody|somebody|someone|anyone|anybody|no one|everything|nothing|something|each)\s+(are|were|have|don['’]t)\b/gi, { are: 'is', were: 'was', have: 'has', "don't": "doesn't" }, 'Subject-verb agreement', 'Indefinite pronouns are singular', (m) => `"${m[1]}" is grammatically singular and takes a singular verb.`);
    each(/\b(there)(\s+is|\s+was|['’]s)\s+(?=(?:many|several|numerous|two|three|four|five|six|seven|eight|nine|ten|dozens|hundreds|thousands|few|a few|lots of)\b)/gi, (m, i) => {
      const v = m[2].trim();
      const s = i + m[1].length + (v[0] === "'" || v[0] === '’' ? 0 : m[2].length - v.length);
      const e = i + m[1].length + m[2].length;
      const rep = /was/i.test(v) ? 'were' : (/^['’]/.test(v) ? ' are' : 'are');
      add({ start: s, end: e, category: 'grammar', sub: 'Subject-verb agreement', rule: 'there-is-plural', title: 'Use a plural verb', message: 'The subject comes after "there" and is plural, so use "there are/were".', replacements: [rep] });
    });
    // he/she + base verb
    each(new RegExp('\\b(he|she|it)\\s+(' + altern(keysOf(D.baseToThird)) + ')\\b', 'gi'), (m, i) => {
      if (/^it$/i.test(m[1]) && !isSentenceStart(i)) return;
      const pw = prevWord(text, i);
      if (D.auxiliaries.has(pw) || /^(that|if|lest|whether|why|how|what|where|when|than)$/.test(pw)) return;
      if (/^(do|go)$/i.test(m[2]) && /^\s+(?:not|n['’]t)\b/.test(text.slice(i + m[0].length))) return;
      const s = i + m[0].length - m[2].length;
      const rep = D.baseToThird[m[2].toLowerCase()];
      add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-third-person', title: 'Add -s for he/she/it', message: `With "${m[1]}", a present-tense verb needs the third-person form: "${rep}".`, replacements: [matchCase(m[2], rep)] });
    });
    // plural subject + third-person -s verb ("people talks", "they goes")
    const thirdToBase = {};
    keysOf(D.baseToThird).forEach((b) => (thirdToBase[D.baseToThird[b]] = b));
    each(new RegExp('\\b(they|we|people|children|kids|I|you)\\s+(' + altern(Object.keys(thirdToBase)) + ')\\b', 'gi'), (m, i) => {
      if (youGuard(m, i)) return;
      const pw = prevWord(text, i);
      if (/^(that|which|who)$/.test(pw)) return;
      const s = i + m[0].length - m[2].length;
      const rep = thirdToBase[m[2].toLowerCase()];
      add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-plural', title: 'Drop the -s for a plural subject', message: `"${m[1]}" ${/^(I|you)$/i.test(m[1]) ? 'takes' : 'is plural, so it takes'} the base form of the verb: "${rep}".`, replacements: [rep] });
    });
    // compound subject + singular verb ("John and I was")
    each(/\b(?:I|he|she|we|they|you|[A-Z][a-z]+)\s+and\s+(?:I|he|she|we|they|you|me|him|her|[A-Z][a-z]+)\s+(was|is|has|doesn['’]t)\b/g, (m, i) => {
      const sn = sentenceAt(i);
      if (!sn || (sn.start !== i && !/^(and|but|so|because|when|if|then|that|yesterday|today)$/.test(prevWord(text, i)))) return;
      const v = m[1];
      const s = i + m[0].length - v.length;
      const map = { was: 'were', is: 'are', has: 'have', "doesn't": "don't" };
      add({ start: s, end: s + v.length, category: 'grammar', sub: 'Subject-verb agreement', rule: 'sva-compound', title: 'Use a plural verb', message: 'Two subjects joined by "and" are plural and take a plural verb.', replacements: [keepApos(v, map[normApos(v)])] });
    });
    // present perfect with a finished past time ("I have gone ... yesterday")
    sentences.forEach((sn) => {
      if (!PAST_TIME.test(sn.text)) return;
      const re = /\b(have|has|['’]ve)\s+(?:(already|just|never|ever|not)\s+)?([a-z]+ed|gone|been|seen|done|eaten|written|taken|given|made|bought|told|found|met|had|come)\b/gi;
      let m;
      while ((m = re.exec(sn.text))) {
        if (m[2] && /^(never|ever|not|already|just)$/i.test(m[2])) continue;
        const P = { gone: 'went', been: 'was', seen: 'saw', done: 'did', eaten: 'ate', written: 'wrote', taken: 'took', given: 'gave', made: 'made', bought: 'bought', told: 'told', found: 'found', met: 'met', had: 'had', come: 'came' };
        let past = P[m[3].toLowerCase()] || m[3];
        if (past === 'was' && /\b(we|they|you)\s*$/i.test(sn.text.slice(0, m.index))) past = 'were';
        const contracted = /^['’]/.test(m[1]);
        const s = sn.start + m.index, e = s + m[0].length;
        add({ start: s, end: e, category: 'grammar', sub: 'Verb tenses', rule: 'perfect-with-past-time', title: 'Use the simple past with a finished time', message: 'The present perfect ("have gone") doesn\'t combine with a specific finished time like "yesterday" or "last week". Use the simple past.', replacements: [(contracted ? ' ' : '') + past] });
      }
    });
    // I/you/we/they been -> have been
    each(/\b(I|you|we|they|he|she|it)\s+(been)\b/gi, (m, i) => {
      if (/^(have|has|had|having|ve)$/.test(prevWord(text, i))) return;
      const has = /^(he|she|it)$/i.test(m[1]);
      add({ start: i, end: i + m[0].length, category: 'grammar', sub: 'Verb tenses', rule: 'missing-have', title: `Add "${has ? 'has' : 'have'}" before "been"`, message: '"Been" is a past participle and needs a helping verb (have/has/had).', replacements: [m[1] + (has ? ' has' : ' have') + ' been', m[1] + ' was'.replace('was', /^(I|he|she|it)$/i.test(m[1]) ? 'was' : 'were')] });
    });
    // have + simple past -> participle
    each(new RegExp('(?:\\b(?:have|has|had|having)|[\'’]ve|[\'’]d)\\s+(?:(?:already|just|never|ever|not|always|recently|finally|also|n[\'’]t)\\s+)?(' + altern(keysOf(D.pastToParticiple)) + ')\\b', 'gi'), (m, i) => {
      const w = m[1];
      const s = i + m[0].length - w.length;
      if (/^(had|['’]d)/i.test(m[0]) && /^(bit|did)$/i.test(w)) return;
      if (/['’]d/.test(m[0]) && !/^\s*['’]d\s+(?:already|just|never|ever|not|always)?\s*\w+\s/.test(m[0] + ' ')) {/* I'd went */}
      if (/^(have|has|had)/i.test(m[0]) && /^(saw|bit)$/i.test(w) && /^\s+(a|the|an)\b/i.test(text.slice(s + w.length))) return; // "have a saw"
      const rep = D.pastToParticiple[w.toLowerCase()];
      const sn = sentenceAt(i);
      if (sn && /^(have|has|['’]ve)/i.test(m[0]) && !/\b(never|ever|not|n['’]t)\b/i.test(m[0]) && PAST_TIME.test(sn.text)) {
        add({ start: i, end: s + w.length, category: 'grammar', sub: 'Verb tenses', rule: 'perfect-with-past-time', title: 'Use the simple past with a finished time', message: `"${m[0]}" mixes two tenses. With a finished time like "yesterday", use the simple past: "${w}".`, replacements: [(/^['’]/.test(m[0]) ? ' ' : '') + w] });
        return;
      }
      add({ start: s, end: s + w.length, category: 'grammar', sub: 'Verb tenses', rule: 'past-participle', title: 'Use the past participle', message: `After "have/has/had", use the past participle "${rep}", not the simple past "${w}".`, replacements: [matchCase(w, rep)] });
    });
    // did/modal/to + past -> base
    const toSafe = new Set(['went', 'came', 'took', 'gave', 'ate', 'wrote', 'knew', 'told', 'thought', 'bought', 'brought', 'began', 'drove', 'spoke', 'broke', 'chose', 'forgot', 'ran', 'swam', 'drank', 'sang', 'flew', 'grew', 'threw', 'became', 'understood', 'taught', 'caught', 'made', 'wanted', 'decided', 'tried']);
    each(new RegExp('\\b(did|didn[\'’]t|did not|does|doesn[\'’]t|does not|don[\'’]t|do not|to|will|won[\'’]t|can|can[\'’]t|cannot|could|couldn[\'’]t|would|wouldn[\'’]t|should|shouldn[\'’]t|might|must|may)\\s+(?:(not|never|ever|just|really|also|even|always|still)\\s+)?(' + altern(keysOf(D.pastToBase)) + ')\\b', 'gi'), (m, i) => {
      const aux = m[1].toLowerCase(), w = m[3];
      if (aux === 'to' && !toSafe.has(w.toLowerCase())) return;
      if (aux === 'to' && /^(according|due|thanks|prior|next|up|close|similar|compared|attached|addition|related|devoted|used|accustomed)$/.test(prevWord(text, i))) return;
      if (/^(may|can|will|must)$/.test(aux) && /^[A-Z]/.test(m[1]) && !isSentenceStart(i)) return; // names: Will, May
      if (/^(does|do)$/.test(aux) && /^(made|told)$/i.test(w)) return;
      const s = i + m[0].length - w.length;
      const rep = D.pastToBase[w.toLowerCase()];
      const auxLabel = aux === 'to' ? '"to"' : `"${m[1]}"`;
      add({ start: s, end: s + w.length, category: 'grammar', sub: 'Verb tenses', rule: 'base-form', title: 'Use the base form of the verb', message: `After ${auxLabel}, use the base form "${rep}". ${/^(did|didn)/.test(aux) ? 'The past tense is already shown by "did".' : ''}`.trim(), replacements: [matchCase(w, rep)] });
    });
    // could of / would of
    each(/\b(could|would|should|must|might|may)\s+(of)\b/gi, (m, i) => { const s = i + m[0].length - 2; add({ start: s, end: s + 2, category: 'grammar', sub: 'Verb tenses', rule: 'modal-of', title: 'Use "have", not "of"', message: `"${m[1]} of" is a mishearing of "${m[1]}'ve" — the correct form is "${m[1]} have".`, replacements: ['have'] }); });
    // pronouns: between you and I, with John and I
    each(/\b(between|for|with|from|about|against|without|behind|among|toward|towards|except|beside|near|like|to|by|at|of|than)\s+(you|him|her|them|us|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+and\s+(I)\b(?!['’])/g, (m, i) => {
      if (/^(to|by|at|of|like|than)$/.test(m[1]) && !/^(you|him|her|them|us)$/.test(m[2])) return;
      if (/^(than)$/.test(m[1])) return;
      const s = i + m[0].length - 1;
      add({ start: s, end: s + 1, category: 'grammar', sub: 'Pronouns', rule: 'object-pronoun', title: 'Use "me" after a preposition', message: `After "${m[1]}", use the object pronoun "me" (you'd say "${m[1]} me", not "${m[1]} I").`, replacements: ['me'] });
    });
    sentences.forEach((sn) => {
      const t = sn.text;
      let m = /^(Me|Him|Her|Them|Us)\s+and\s+(I|me|him|her|them|us|my\s+\w+|[A-Z][a-z]+|the\s+\w+)\b(?=\s+\w)/.exec(t);
      if (m && !(m[1] === 'Her' && /^(my|the)\b|^[A-Z]/.test(m[2]) && !/^(I|me)$/.test(m[2]))) {
        const subj = { me: 'I', him: 'he', her: 'she', them: 'they', us: 'we', i: 'I' };
        const a = subj[m[1].toLowerCase()];
        const bRaw = m[2];
        const b = subj[bRaw.toLowerCase()] || bRaw;
        let rep;
        if (a === 'I') rep = cap(b) + ' and I';
        else if (b === 'I') rep = cap(a) + ' and I';
        else rep = cap(a) + ' and ' + b;
        add({ start: sn.start, end: sn.start + m[0].length, category: 'grammar', sub: 'Pronouns', rule: 'subject-pronoun', title: 'Use subject pronouns', message: 'This is the subject of the sentence, so use subject pronouns (I, he, she, we, they). By convention, "I" goes last.', replacements: [rep] });
      }
      m = /^(I)\s+and\s+([A-Za-z]+)\b/.exec(t);
      if (m && !/^(I)$/.test(m[2]) && /^(my|our|his|her|their|[A-Z][a-z]+|he|she|they|we|you)$/.test(m[2]) && !/^(I|And|The|Then|So|But)$/.test(m[2])) {
        // "I and John went" -> "John and I went"
        const rest = /^I\s+and\s+((?:my|our|his|her|their)\s+\w+|[A-Z][a-z]+|he|she|they|we|you)\b/.exec(t);
        if (rest) add({ start: sn.start, end: sn.start + rest[0].length, category: 'grammar', sub: 'Pronouns', rule: 'i-last', title: 'Put yourself last', message: 'By convention, mention the other person first: "John and I", not "I and John".', replacements: [cap(rest[1]) + ' and I'] });
      }
    });
    each(/\b(\w+)\s+(and|or)\s+(myself)\s+(?=(?:will|are|were|went|have|had|can|would|should|did|plan|want|need)\b)/gi, (m, i) => { const s = i + m[0].indexOf(m[3], m[1].length + m[2].length); add({ start: s, end: s + 6, category: 'grammar', sub: 'Pronouns', rule: 'reflexive-subject', title: 'Use "I" as a subject', message: '"Myself" is reflexive. When it\'s part of the subject, use "I".', replacements: ['I'] }); });
    each(/\b(?:contact|call|email|tell|ask|inform|send|give|join|thank|help|see|text|message|cc)\s+(?:\w+\s+)?(?:and|or)\s+(myself)\b/gi, (m, i) => { const s = i + m[0].length - 6; add({ start: s, end: s + 6, category: 'grammar', sub: 'Pronouns', rule: 'reflexive-object', title: 'Use "me" here', message: '"Myself" is only correct when "I" is also the subject ("I hurt myself"). Here, use "me".', replacements: ['me'] }); });
    each(/\b(to|with|for|from)\s+(who)\b(?!\s+(?:is|are|was|were|has|have|had|will|would|can|could|should|did|does|do|might|may|must|knows|wants|needs|lives|works|cares|['’]s))/gi, (m, i) => { const s = i + m[0].length - 3; add({ start: s, end: s + 3, category: 'grammar', sub: 'Pronouns', rule: 'who-whom', title: 'Use "whom" after a preposition', message: '"Whom" is the object form of "who". After a preposition, use "whom".', replacements: [matchCase(m[2], 'whom')] }); });
    each(/\b(them)\s+(ones|days|there)\b/gi, (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Pronouns', rule: 'them-those', title: 'Use "those"', message: '"Them" is a pronoun, not a determiner. Use "those" before a noun.', replacements: [matchCase(m[1], 'those')] }));
    // determiners: this + plural, these + kind, every + plural
    each(/\b(this)\s+(?=(?:people|things|items|kinds|types|days|books|problems|issues|questions|ideas|students|cars|ones|changes|results|options|tasks|steps|rules|files|photos|pictures|documents|words)\b)/gi, (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Determiners', rule: 'this-these', title: 'Use "these" with plural nouns', message: '"This" goes with singular nouns. Use "these" for plurals.', replacements: [matchCase(m[1], 'these')] }));
    each(/\b(these|those)\s+(kind|type|sort)\s+of\b/gi, (m, i) => add({ start: i, end: i + m[1].length + 1 + m[2].length, category: 'grammar', sub: 'Determiners', rule: 'these-kind', title: 'Match the determiner and noun', message: `"${m[1]}" is plural but "${m[2]}" is singular. Make them agree.`, replacements: [m[1] + ' ' + m[2] + 's', matchCase(m[1], m[1].toLowerCase() === 'these' ? 'this' : 'that') + ' ' + m[2]] }));
    each(new RegExp('\\b(every|each|one|a single)\\s+(' + countRe + ')\\b', 'gi'), (m, i) => {
      if (/^one$/i.test(m[1]) && /^of\b/i.test(text.slice(i - 3, i))) return;
      if (/^(people|children|kids)$/.test(m[2]) && /^one$/i.test(m[1])) {/* one people -> one person */}
      if (/^one$/i.test(m[1]) && /^(of)$/.test(nextWord(text, i + m[0].length))) return;
      const s = i + m[0].length - m[2].length;
      add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Nouns', rule: 'singular-after-every', title: 'Use a singular noun', message: `"${m[1]}" is followed by a singular noun.`, replacements: [singularize(m[2].toLowerCase())] });
    });
    // nouns: uncountable/irregular plurals
    phraseRule(D.uncountablePlurals, { category: 'grammar', sub: 'Nouns', rule: 'uncountable-plural', title: 'Uncountable noun', message: (w, r) => `"${r[0]}" is uncountable, so it has no plural form. Use "${r[0]}" or "pieces of ${r[0]}".` });
    phraseRule(D.irregularPlurals, { category: 'grammar', sub: 'Nouns', rule: 'irregular-plural', title: 'Irregular plural', message: (w, r) => `The plural is irregular: "${r[0]}".` });
    // adjectives & adverbs
    each(/\b(real)\s+(?=(?:good|bad|nice|fast|quick|happy|sad|big|small|easy|hard|important|quickly|slowly|well|cool|fun|tired|excited|smart|close|soon|great|hot|cold|sorry|glad|helpful|interesting|beautiful)\b)/gi, (m, i) => add({ start: i, end: i + 4, category: 'grammar', sub: 'Adjectives & adverbs', rule: 'real-really', title: 'Use the adverb "really"', message: '"Real" is an adjective. To modify another adjective, use the adverb "really".', replacements: [matchCase(m[1], 'really'), matchCase(m[1], 'very')] }));
    each(/\b(did|does|done|went|goes|played|plays|performed|performs|works|worked|ran|runs|sings|sang|writes|wrote|speaks|spoke|slept|sleeps|cooks|cooked|handled|handles|behaved|scored|turned out|going|doing|playing|working|performing)\s+(?:(really|very|so|pretty|super|quite)\s+)?(good)\b/gi, (m, i) => {
      const s = i + m[0].length - 4;
      const nx = nextToken(text, s + 4);
      if (nx && !/^(on|in|at|today|yesterday|tonight|too|and|but|so|overall|this|last|during|with|for|together|again|lately|now|then|under|considering|enough)$/.test(nx)) return;
      if (/^(doing|did|does|done)$/i.test(m[1]) && /^(do|be)$/.test(prevWord(text, i))) return;
      add({ start: s, end: s + 4, category: 'grammar', sub: 'Adjectives & adverbs', rule: 'good-well', title: 'Use "well" to describe an action', message: '"Good" is an adjective (describes nouns). "Well" is the adverb that describes how something is done.', replacements: ['well'] });
    });
    each(new RegExp('\\b(' + D.adverbVerbs.join('|') + ')\\s+(' + altern(Object.keys(D.adjToAdverb)) + ')\\b', 'gi'), (m, i) => {
      const s = i + m[0].length - m[2].length;
      const nx = nextToken(text, s + m[2].length);
      if (nx && !/^(and|but|to|with|in|on|at|when|because|so|around|enough|today|now|again|or|if|until|while|for|this|after|before|during)$/.test(nx)) return;
      if (/^(feel|felt|look|looks|seem)$/i.test(m[1])) return;
      if (/^(think|thinks)$/i.test(m[1]) && !/^(clear|different|quick|fast|slow|careful)$/i.test(m[2])) return;
      if (/^(work|works|worked|working)$/i.test(m[1]) && /^(different|regular|perfect|proper|correct|smooth)$/i.test(m[2]) === false && !/^(careful|quiet|quick|slow|efficient|hard)$/i.test(m[2])) return;
      const rep = D.adjToAdverb[m[2].toLowerCase()];
      add({ start: s, end: s + m[2].length, category: 'grammar', sub: 'Adjectives & adverbs', rule: 'adj-adverb', title: 'Use an adverb to modify a verb', message: `"${m[2]}" is an adjective. To describe how someone ${m[1].toLowerCase()}, use the adverb "${rep}".`, replacements: [matchCase(m[2], rep)] });
    });
    each(new RegExp('\\b(more)\\s+(' + D.comparatives.join('|') + ')\\b', 'gi'), (m, i) => {
      if (/^(later|earlier)$/i.test(m[2])) return;
      add({ start: i, end: i + m[0].length, category: 'grammar', sub: 'Adjectives & adverbs', rule: 'double-comparative', title: 'Double comparative', message: `"${m[2]}" is already comparative, so "more" is unnecessary.`, replacements: [matchCase(m[1], m[2])] });
    });
    each(new RegExp('\\b(most)\\s+(' + D.superlatives.join('|') + ')\\b', 'gi'), (m, i) => add({ start: i, end: i + m[0].length, category: 'grammar', sub: 'Adjectives & adverbs', rule: 'double-superlative', title: 'Double superlative', message: `"${m[2]}" is already superlative, so "most" is unnecessary.`, replacements: [matchCase(m[1], m[2])] }));
    phraseRule(D.badComparatives, { category: 'grammar', sub: 'Adjectives & adverbs', rule: 'irregular-comparative', title: 'Irregular comparison', message: (w, r) => `"${w}" isn't standard. Use "${r[0]}".` });
    phraseRule({ "ain't": "isn't" }, { category: 'grammar', sub: 'Verbs', rule: 'aint', title: 'Avoid "ain\'t"', message: '"Ain\'t" is nonstandard. Use "isn\'t", "aren\'t", "am not" or "haven\'t" depending on the subject.' });

    // ================= SYNTAX & SENTENCE STRUCTURE =================
    const subRe = new RegExp('^(' + altern(D.subordinators.map(cap)) + ')\\b', '');
    sentences.forEach((sn, idx) => {
      const t = sn.text;
      const words = wordsIn(t, sn.start);
      // fragment: subordinate clause on its own
      const fm = subRe.exec(t);
      if (fm && !/,/.test(t) && sn.terminator === '.' && words.length <= 16 && words.length >= 2 && !/^(If so|If not|When so)\b/i.test(t)) {
        const prev = sentences[idx - 1];
        const o = { start: sn.start, end: sn.end - 1, category: 'syntax', sub: 'Sentence fragments', rule: 'fragment-subordinate', title: 'Sentence fragment', message: `"${fm[1]} …" is a dependent clause — it can't stand on its own. Join it to the previous sentence.`, replacements: [] };
        if (prev && prev.terminator === '.' && sn.start - prev.end <= 3 && !/\n/.test(text.slice(prev.end, sn.start))) {
          o.fixStart = prev.end - 1;
          o.fixEnd = sn.start + fm[1].length;
          o.replacements = [' ' + fm[1].toLowerCase()];
        }
        add(o);
      }
      const fm2 = /^(Such as|Including|Especially|Like|For instance|Except)\b/.exec(t);
      if (fm2 && !/,/.test(t.slice(fm2[0].length, fm2[0].length + 1)) && words.length <= 14 && sn.terminator === '.') {
        const prev = sentences[idx - 1];
        if (prev && prev.terminator === '.' && !/\b(is|are|was|were|has|have|had|will|can|do|does|did)\b/i.test(t)) {
          add({ start: sn.start, end: sn.end - 1, fixStart: prev.end - 1, fixEnd: sn.start + fm2[1].length, category: 'syntax', sub: 'Sentence fragments', rule: 'fragment-example', title: 'Sentence fragment', message: 'This phrase has no main verb, so it can\'t stand alone. Attach it to the previous sentence with a comma.', replacements: [', ' + fm2[1].toLowerCase()] });
        }
      }
      // comma splice with conjunctive adverb: "..., however, it ..."
      const cs = new RegExp(',\\s+(' + D.conjunctiveAdverbs.join('|') + ')(,?)\\s+(?=(?:' + D.subjects.join('|') + ')\\b)', 'gi');
      let m;
      while ((m = cs.exec(t))) {
        const before = t.slice(0, m.index);
        if (wordsIn(before).length < 3) continue;
        const s = sn.start + m.index;
        const adv = m[1].toLowerCase();
        add({ start: s, end: s + m[0].length - 1, category: 'syntax', sub: 'Clauses', rule: 'comma-splice-adverb', title: 'Comma splice', message: `"${m[1]}" connects two complete sentences. A comma isn't strong enough there — use a semicolon or a period.`, replacements: ['; ' + adv + ',', '. ' + cap(adv) + ','] });
      }
      // comma splice: "..., it is ..."
      const cs2 = /,\s+(it|this|that|there|I|we|they|he|she)\s+(is|was|are|were|am|has|have|will|had)\b/g;
      while ((m = cs2.exec(t))) {
        const before = t.slice(0, m.index);
        const bw = wordsIn(before);
        if (bw.length < 4) continue;
        if (new RegExp('\\b(' + D.subordinators.join('|') + '|which|who|that|what|where|how|whether)\\b', 'i').test(before)) continue;
        if (/^(in|on|at|after|before|during|for|from|with|without|by|despite|since|under|over|through|as|like|unlike|according|to|of|once|now|yes|no|well|oh|ok|okay|sure|also|then|however|therefore|honestly|first|second|finally|today|yesterday|tomorrow|unfortunately|luckily|sadly|thankfully)$/i.test(bw[0].w) || /ing$|ed$|ly$/.test(bw[0].lw)) continue;
        if (/\b(and|but|or|so|yet)\s*$/i.test(before) || /["“”]/.test(before)) continue;
        if (new RegExp('\\b(' + D.conjunctiveAdverbs.join('|') + ')\\s*$', 'i').test(before)) continue;
        if (!/\b(is|are|was|were|am|has|have|had|will|can|could|would|should|do|does|did|[a-z]+ed|[a-z]{3,}s)\b/i.test(before)) continue;
        if (/^that$/i.test(m[1])) continue;
        const s = sn.start + m.index;
        const pron = m[1];
        add({ start: s, end: s + m[0].length - m[2].length - 1, category: 'syntax', sub: 'Clauses', rule: 'comma-splice', title: 'Comma splice', message: 'Two independent clauses are joined by only a comma. Use a period, a semicolon, or add a conjunction.', replacements: ['. ' + cap(pron), '; ' + (pron === 'I' ? 'I' : pron.toLowerCase()), ', and ' + (pron === 'I' ? 'I' : pron.toLowerCase())] });
      }
      // dangling modifier
      const dm = /^(?:(?:After|While|When|Before|Upon)\s+)?([A-Z]?[a-z]+ing|Having\s+\w+|[A-Z][a-z]+ed)\b[^,.;!?]{0,60},\s+(the|it|there|this|my|our|his|her|their|your|a|an)\s+(\w+)/.exec(t);
      if (dm && !/^(During|Morning|Evening|Nothing|Something|Everything|Anything|According|Including|Regarding|Considering|Concerning|Given|Speaking|Generally|Assuming|Following|Bring|Being|Thing|King|Spring|String|Ring|Wedding|Building|Pudding|Ceiling|Sibling|Feeling|Seeing|Darling|Interesting|Exciting|Amazing|Surprisingly)/.test(dm[1])) {
        if (!/^(Speed|Need|Red|Bed|Embed|Exceed|Proceed|Seed|Shed|Wed|Indeed|Hundred)$/.test(dm[1])) {
          const comma = t.indexOf(',');
          add({ start: sn.start, end: sn.start + comma, category: 'syntax', sub: 'Modifiers', rule: 'dangling-modifier', title: 'Possible dangling modifier', message: `The opening phrase should describe the subject that comes right after the comma ("${dm[2]} ${dm[3]}"). If that's not who is doing the action, rewrite it, e.g. "Walking home, I saw…" instead of "Walking home, the trees…".`, replacements: [] });
        }
      }
      // misplaced "only" / "almost": "I only ate" is usually fine, flag "almost" before quantity verbs
      const mo = /\b(almost)\s+(ate|drank|spent|finished|read|lost|won|completed|used|sold)\s+(all|every|the whole|the entire)\b/i.exec(t);
      if (mo) {
        const s = sn.start + mo.index;
        add({ start: s, end: s + mo[0].length, category: 'syntax', sub: 'Modifiers', rule: 'misplaced-modifier', title: 'Misplaced modifier', message: `"${mo[1]}" modifies the word right after it. Placing it before "${mo[3]}" makes the meaning clearer.`, replacements: [mo[2] + ' ' + mo[1].toLowerCase() + ' ' + mo[3]] });
      }
      // long sentences -> readability
      if (words.length > 32) {
        const mid = sn.start + t.length / 2;
        const splits = [];
        const sr = /,\s+(and|but|so|yet)\s+(\w+)|;\s+(\w+)/g;
        let sm;
        while ((sm = sr.exec(t))) splits.push({ idx: sn.start + sm.index, len: sm[0].length, next: sm[2] || sm[3], conj: sm[1] });
        const o = { start: sn.start, end: sn.end, category: 'style', sub: 'Readability', rule: 'long-sentence', title: 'Long sentence', message: `This sentence has ${words.length} words. Sentences over ~25 words are harder to follow; consider splitting it.`, replacements: [] };
        if (splits.length) {
          splits.sort((a, b) => Math.abs(a.idx - mid) - Math.abs(b.idx - mid));
          const sp = splits[0];
          o.fixStart = sp.idx; o.fixEnd = sp.idx + sp.len;
          const nxt = sp.next === 'I' ? 'I' : cap(sp.next);
          o.replacements = [sp.conj === 'but' ? '. However, ' + lower1(sp.next === 'I' ? 'I' : sp.next) : sp.conj === 'so' ? '. As a result, ' + (sp.next === 'I' ? 'I' : lower1(sp.next)) : '. ' + nxt];
          if (sp.next === 'I') o.replacements = o.replacements.map((r) => r.replace(/ i$/, ' I'));
        }
        add(o);
      }
    });
    // sentence flow: repetitive openings
    for (let k = 2; k < sentences.length; k++) {
      const a = wordsIn(sentences[k - 2].text)[0], b = wordsIn(sentences[k - 1].text)[0], c = wordsIn(sentences[k].text, sentences[k].start)[0];
      if (a && b && c && a.lw === b.lw && b.lw === c.lw && !/^(i)$/.test(c.lw) || (a && b && c && a.lw === 'i' && b.lw === 'i' && c.lw === 'i' && k >= 3 && (wordsIn(sentences[k - 3].text)[0] || {}).lw === 'i')) {
        add({ start: c.start, end: c.end, category: 'syntax', sub: 'Sentence flow', rule: 'repetitive-openings', title: 'Vary your sentence openings', message: `Several sentences in a row start with "${c.w}". Varying how sentences begin makes the writing flow better — try starting with a transition, a time phrase, or the object.`, replacements: [] });
      }
    }
    // sentence start capitalization
    const looksLikeSearch = sentences.length === 1 && !/[.!?]$/.test(text.trim()) && wordsIn(text).length < 6;
    sentences.forEach((sn, idx) => {
      if (looksLikeSearch) return;
      const first = /^["“'‘(]*([a-z][A-Za-z]*)/.exec(sn.text);
      if (!first) return;
      const w = first[1];
      if (/[A-Z]/.test(w.slice(1)) || /^(e\.g|i\.e|etc|vs|http|www)/.test(sn.text.slice(first[0].length - w.length))) return;
      if (/^[a-z]+\.[a-z]/.test(sn.text)) return; // domains
      if (idx > 0) {
        const between = text.slice(sentences[idx - 1].end, sn.start);
        if (!/[.!?]["”')\]]*$/.test(text.slice(0, sentences[idx - 1].end)) && !/\n/.test(between)) return;
      }
      if (/^(i)$/.test(w)) return; // handled by lowercase-i
      const s = sn.start + first[0].length - w.length;
      add({ start: s, end: s + w.length, category: 'punctuation', sub: 'Capitalization', rule: 'sentence-capital', title: 'Capitalize the first word', message: 'Every sentence starts with a capital letter.', replacements: [cap(w)] });
    });
    // introductory word comma
    sentences.forEach((sn) => {
      const m = new RegExp('^(' + altern(D.introWords.map(cap)) + ')(?![,\\w\'’-])(\\s+)(\\w+)').exec(sn.text);
      if (!m) return;
      if (/^However$/.test(m[1]) && /^(much|many|you|hard|long|far|big|small|often|difficult|it|we|they|he|she|I|bad|good|well|late)$/.test(m[3])) return;
      if (/^(Instead|Finally|Lastly|Ultimately|Overall|Generally|Typically|Clearly|Obviously|Personally|Afterward|Afterwards|Similarly)$/.test(m[1]) && /^(of|to|is|was|are|were|the)$/.test(m[3]) && /^(Instead)$/.test(m[1])) return;
      if (/^(Finally|Ultimately|Clearly|Obviously|Generally|Typically|Similarly|Personally|Overall)$/.test(m[1]) && /^(is|was|are|were|be|been|speaking|made|got|came|went|found|decided|arrived|understood|reached|managed|realized|learned|saw|said)$/.test(m[3])) return;
      if (/^Of course$/.test(m[1]) && /^(not)$/.test(m[3])) return;
      if (/^In fact$/.test(m[1]) === false && /^(In addition|In conclusion|In contrast|In other words)$/.test(m[1]) && /^(to)$/.test(m[3])) return;
      add({ start: sn.start, end: sn.start + m[1].length, category: 'punctuation', sub: 'Commas', rule: 'intro-comma', title: 'Add a comma after the introductory word', message: `Introductory words and phrases like "${m[1]}" are followed by a comma.`, replacements: [m[1] + ','] });
    });
    // comma before but/so joining independent clauses
    each(/(\b[A-Za-z]+)\s+(but|so)\s+(I|we|he|she|they|you|it)\s+([a-z]+)/g, (m, i) => {
      const sn = sentenceAt(i);
      if (!sn) return;
      const before = text.slice(sn.start, i + m[1].length);
      if (wordsIn(before).length < 4) return;
      if (/^(also|too|then|and)$/.test(m[4]) || /^(not|only|all|anything|nothing|everything|everyone|nobody|even|just)$/i.test(m[1])) return;
      if (m[2] === 'so' && /^(can|could|would|will|might|may|wouldn['’]t|don['’]t|didn['’]t)$/.test(m[4])) return; // purpose clause
      if (m[2] === 'so' && /^(much|many|far|long|that)$/.test(m[3])) return;
      if (/,\s*$/.test(before)) return;
      if (!/\b(is|are|was|were|am|has|have|had|will|can|could|would|should|do|does|did|[a-z]+ed|[a-z]{3,}s|[a-z]+n['’]t)\b/i.test(before)) return;
      add({ start: i, end: i + m[1].length + 1 + m[2].length, fixStart: i + m[1].length, fixEnd: i + m[1].length + /^\s+/.exec(m[0].slice(m[1].length))[0].length, category: 'punctuation', sub: 'Commas', rule: 'compound-comma', title: `Add a comma before "${m[2]}"`, message: `"${m[2]}" joins two complete clauses here, so it should be preceded by a comma.`, replacements: [', '] });
    });

    // ================= STYLE, CLARITY & TONE =================
    // passive voice
    const partRe = '([a-z]{3,}ed|' + D.irregularParticiples.join('|') + ')';
    each(new RegExp('\\b(am|is|are|was|were|be|been|being|is being|was being)\\s+(?:(\\w+ly)\\s+)?' + partRe + '\\b(\\s+by\\b)?', 'gi'), (m, i) => {
      const part = m[3].toLowerCase();
      if (D.statePastParticiples.has(part)) return;
      if (/^(need|seed|feed|bed|red|shed|speed|breed|proceed|exceed|succeed|indeed|embed|hundred|sacred|naked|wicked|ragged|rugged|beloved|learned|aged|married|tired|scared)$/.test(part)) return;
      if (/^\s+(to|that|about|with|in|of)\b/.test(text.slice(i + m[0].length)) && !m[4]) {
        if (/^(supposed|used|known|said|thought|believed|expected|required|allowed|meant)$/.test(part)) return;
      }
      const sn = sentenceAt(i);
      const o = { start: i, end: i + m[0].length - (m[4] ? m[4].length : 0), category: 'style', sub: 'Passive voice', rule: 'passive-voice', title: 'Passive voice', message: 'Passive voice can hide who is doing the action and adds words. Active voice is usually clearer and more direct.', replacements: [] };
      // try a rewrite for "<Subj> was/were <part> by <agent>."
      if (sn && m[4] && /^(was|were)$/i.test(m[1]) && !m[2]) {
        const subj = text.slice(sn.start, i).trim();
        const after = text.slice(i + m[0].length, sn.end);
        const am = /^\s+((?:the|a|an|my|our|his|her|their|your|this|that|these|those)\s+)?([A-Za-z][\w'-]*(?:\s+[A-Za-z][\w'-]*)?)\s*([.!]?)$/.exec(after);
        const sw = wordsIn(subj);
        if (am && sw.length >= 1 && sw.length <= 5 && !/,/.test(subj)) {
          const P2P = { written: 'wrote', taken: 'took', given: 'gave', seen: 'saw', done: 'did', known: 'knew', shown: 'showed', chosen: 'chose', driven: 'drove', eaten: 'ate', broken: 'broke', spoken: 'spoke', stolen: 'stole', forgotten: 'forgot', begun: 'began', drawn: 'drew', thrown: 'threw', grown: 'grew', blown: 'blew', hidden: 'hid', beaten: 'beat', bitten: 'bit', frozen: 'froze', woken: 'woke', worn: 'wore', torn: 'tore', sung: 'sang', run: 'ran', undertaken: 'undertook' };
          const past = P2P[part] || m[3];
          const agent = (am[1] || '') + am[2];
          const subjLower = /^(The|A|An|My|Our|His|Her|Their|Your|This|That|These|Those)\b/.test(subj) ? lower1(subj) : subj;
          const agentCap = cap(agent.replace(/^me$/i, 'I').replace(/^him$/i, 'he').replace(/^her$/i, 'she').replace(/^us$/i, 'we').replace(/^them$/i, 'they'));
          o.start = sn.start; o.end = sn.end - (am[3] ? 1 : 0);
          o.replacements = [agentCap + ' ' + past + ' ' + subjLower.replace(/^i$/, 'me').replace(/^he$/i, 'him').replace(/^she$/i, 'her').replace(/^we$/i, 'us').replace(/^they$/i, 'them')];
          o.message = 'This sentence is in the passive voice. Putting the doer first makes it more direct.';
        }
      }
      add(o);
    });
    // tone-specific
    const tone = opts.tone;
    if (tone === 'formal') {
      phraseRule(D.contractions, { category: 'style', sub: 'Tone: formal', rule: 'formal-contraction', title: 'Expand the contraction', message: 'Formal writing usually avoids contractions.', skip: (m) => /’/.test(m[1]) && false });
      phraseRule(D.informalWords, { category: 'style', sub: 'Tone: formal', rule: 'formal-informal-word', title: 'Informal wording', message: (w, r) => (r[0] ? `"${w}" sounds casual. "${r[0]}" fits a formal tone better.` : `"${w}" is too casual for formal writing.`) });
      sentences.forEach((sn) => {
        const m = /^(And|But|So|Plus|Also)\b,?\s+/.exec(sn.text);
        if (m) {
          const map = { And: 'In addition,', But: 'However,', So: 'Therefore,', Plus: 'In addition,', Also: 'Additionally,' };
          add({ start: sn.start, end: sn.start + m[1].length + (m[0].includes(',') ? 1 : 0), category: 'style', sub: 'Tone: formal', rule: 'formal-start-conjunction', title: 'Formal sentence opening', message: `Starting a sentence with "${m[1]}" reads as conversational. A transition word sounds more formal.`, replacements: [map[m[1]]] });
        }
      });
      each(/!/g, (m, i) => { if (text[i - 1] === '!' || text[i + 1] === '=') return; add({ start: i, end: i + 1, category: 'style', sub: 'Tone: formal', rule: 'formal-exclamation', title: 'Exclamation mark', message: 'Exclamation marks feel emotional or casual in formal writing.', replacements: ['.'] }); });
    }
    if (tone === 'friendly') {
      phraseRule(D.formalWords, { category: 'style', sub: 'Tone: friendly', rule: 'friendly-formal-word', title: 'Sounds stiff', message: (w, r) => `"${w}" sounds formal. "${r[0]}" feels warmer and more conversational.` });
      sentences.forEach((sn) => {
        const m = /^(Dear\s+Sir\s+or\s+Madam|To whom it may concern)\b/i.exec(sn.text);
        if (m) add({ start: sn.start, end: sn.start + m[0].length, category: 'style', sub: 'Tone: friendly', rule: 'friendly-greeting', title: 'Impersonal greeting', message: 'A personal greeting sounds friendlier.', replacements: ['Hi there', 'Hello'] });
      });
    }
    if (tone === 'persuasive') {
      phraseRule(Object.fromEntries(D.hedges.map((h) => [h, ['']])), { category: 'style', sub: 'Tone: persuasive', rule: 'persuasive-hedge', title: 'Hedging weakens your point', message: (w) => `"${w}" makes your claim sound uncertain. State it directly to be more persuasive.` });
      phraseRule({ 'could': 'can', 'would like to': 'want to', 'try to': '', 'should consider': 'should', 'it might be a good idea to': 'you should' }, { category: 'style', sub: 'Tone: persuasive', rule: 'persuasive-weak', title: 'Use more confident wording', message: (w, r) => (r[0] ? `"${r[0]}" sounds more confident than "${w}".` : `"${w}" undercuts the action. Remove it.`), skip: (m, i) => /^could$/i.test(m[1]) && !/^(help|improve|save|increase|reduce|make|give|boost|change|transform|benefit)$/.test(nextWord(text, i + 5)) });
    }
    if (tone !== 'friendly') {
      const fillers = tone === 'neutral' ? ['basically', 'literally', 'actually', 'totally'] : D.fillers;
      phraseRule(Object.fromEntries(fillers.map((h) => [h, ['']])), {
        category: 'style', sub: 'Conciseness', rule: 'filler-word', title: 'Filler word', message: (w) => `"${w}" rarely adds meaning. Cutting it makes the sentence tighter.`,
        skip: (m, i) => {
          const w = m[1].toLowerCase();
          if (w === 'just' && /^(a|the|as|like|in|about|before|after|now|then|because|enough|right|fine|cause)$/.test(nextWord(text, i + 4))) return true;
          if (w === 'just' && /^(was|is|be|not)$/.test(prevWord(text, i))) return true;
          if (w === 'quite' && /^(a|the)$/.test(nextWord(text, i + 5))) return true;
          if (w === 'really' && /^(not|is|was)$/.test(prevWord(text, i))) return true;
          if (/^(simply|certainly|definitely|seriously|honestly)$/.test(w) && opts.tone === 'persuasive') return true;
          return false;
        }
      });
    }

    // repetition of the same word nearby (with synonym suggestions)
    {
      const ws = wordsIn(text);
      const lastSeen = new Map();
      ws.forEach((wd, k) => {
        const lw = wd.lw;
        if (lw.length < 4 || D.stopwords.has(lw) || /^[A-Z]/.test(wd.w) && k > 0 && !/[.!?]\s*$/.test(text.slice(0, wd.start))) { lastSeen.set(lw, k); return; }
        const prevK = lastSeen.get(lw);
        if (prevK != null && k - prevK <= 12) {
          const syn = D.thesaurus[lw];
          if (syn) add({ start: wd.start, end: wd.end, category: 'spelling', sub: 'Repetition', rule: 'word-repetition', title: `"${wd.w}" is repeated`, message: `You used "${wd.w}" just ${k - prevK} words ago. A synonym keeps the writing fresh.`, replacements: syn.map((r) => matchCase(wd.w, r)) });
        }
        lastSeen.set(lw, k);
      });
    }

    // ================= post-processing =================
    // protect URLs, emails, mentions, code
    const prot = [];
    each(/\bhttps?:\/\/\S+|\bwww\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|`[^`]*`|(?<!\w)[@#][\w-]+|\b\w+\.(?:com|org|net|io|edu|gov|js|py|html|css|json|md)\b/g, (m, i) => prot.push([i, i + m[0].length]));
    const inProt = (a, b) => prot.some(([s, e]) => a < e && b > s);

    // dedupe: keep higher-priority issue when ranges overlap
    const pr = (iss) => CATEGORIES[iss.category].priority * 10 + (iss.replacements.length ? 0 : 5);
    const sorted = issues.filter((x) => !inProt(x.start, x.end) && x.end > x.start).sort((a, b) => pr(a) - pr(b) || (a.end - a.start) - (b.end - b.start));
    // sentence-wide issues only clash through the text they would replace
    const WIDE = new Set(['fragment-subordinate', 'fragment-example', 'long-sentence', 'dangling-modifier']);
    const span = (x) => (WIDE.has(x.rule) ? (x.replacements.length ? [x.fixStart, x.fixEnd] : null) : [Math.min(x.start, x.fixStart), Math.max(x.end, x.fixEnd)]);
    const kept = [];
    for (const iss of sorted) {
      const a = span(iss);
      const clash = a && kept.some((k) => { const b = span(k); return b && a[0] < b[1] && a[1] > b[0]; });
      if (!clash) kept.push(iss);
    }
    kept.sort((a, b) => a.start - b.start || a.end - b.end);
    kept.forEach((k, n) => (k.id = k.rule + ':' + k.start + ':' + n));

    return { issues: kept, stats: computeStats(text, sentences) };
  }

  function computeStats(text, sentences) {
    const ws = wordsIn(text);
    const nWords = ws.length;
    const nSent = Math.max(1, sentences.length);
    const syl = ws.reduce((s, w) => s + syllables(w.w), 0);
    const flesch = nWords ? 206.835 - 1.015 * (nWords / nSent) - 84.6 * (syl / nWords) : 0;
    const grade = nWords ? 0.39 * (nWords / nSent) + 11.8 * (syl / nWords) - 15.59 : 0;
    const lower = ' ' + text.toLowerCase() + ' ';
    const count = (list) => list.reduce((n, p) => n + (lower.match(new RegExp('\\b' + esc(p) + '\\b', 'g')) || []).length, 0);
    const contractions = (text.match(/\b\w+['’](t|re|ve|ll|d|m|s)\b/gi) || []).length;
    const informal = count(keysOf(D.informalWords)) + contractions + (text.match(/!/g) || []).length + (text.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length * 2;
    const formal = count(keysOf(D.formalWords)) + count(['therefore', 'furthermore', 'consequently', 'regarding', 'thus', 'hence', 'whereas']);
    const hedges = count(D.hedges);
    const confident = count(['will', 'must', 'clearly', 'proven', 'guarantee', 'definitely', 'certainly', 'essential', 'now', 'today']);
    const per100 = (n) => (nWords ? (n / nWords) * 100 : 0);
    let tone = 'Neutral';
    if (per100(informal) > 4 && per100(informal) > per100(formal)) tone = 'Friendly / casual';
    else if (per100(formal) > 1.5) tone = 'Formal';
    if (per100(hedges) > 2.5) tone += ' · tentative';
    else if (per100(confident) > 2.5) tone += ' · confident';
    let ease = 'Very difficult';
    if (flesch >= 90) ease = 'Very easy'; else if (flesch >= 70) ease = 'Easy'; else if (flesch >= 60) ease = 'Plain English'; else if (flesch >= 50) ease = 'Fairly difficult'; else if (flesch >= 30) ease = 'Difficult';
    return {
      words: nWords, sentences: sentences.length, characters: text.length,
      avgSentenceLength: +(nWords / nSent).toFixed(1),
      readingTimeSec: Math.round((nWords / 238) * 60),
      fleschReadingEase: Math.round(Math.max(0, Math.min(100, flesch))),
      readabilityLabel: ease,
      gradeLevel: Math.max(0, Math.round(grade)),
      tone
    };
  }

  // Map LanguageTool matches into our issue shape
  function fromLanguageTool(text, matches) {
    const catMap = { TYPOS: 'spelling', CONFUSED_WORDS: 'spelling', SEMANTICS: 'spelling', REDUNDANCY: 'spelling', GRAMMAR: 'grammar', PUNCTUATION: 'punctuation', CASING: 'punctuation', TYPOGRAPHY: 'punctuation', COMPOUNDING: 'spelling', STYLE: 'style', PLAIN_ENGLISH: 'style', COLLOQUIALISMS: 'style', REGIONALISMS: 'spelling', MISC: 'grammar', NONSTANDARD_PHRASES: 'spelling' };
    return (matches || []).map((m, n) => {
      const catId = m.rule && m.rule.category ? m.rule.category.id : 'MISC';
      const category = catMap[catId] || 'grammar';
      return {
        id: 'lt:' + m.offset + ':' + n, start: m.offset, end: m.offset + m.length, fixStart: m.offset, fixEnd: m.offset + m.length,
        category, sub: (m.rule && m.rule.category && m.rule.category.name) || 'Grammar', rule: 'lt-' + (m.rule ? m.rule.id : 'x'),
        title: m.shortMessage || (m.rule && m.rule.description) || 'Suggestion', message: m.message,
        replacements: (m.replacements || []).slice(0, 4).map((r) => r.value), original: text.substr(m.offset, m.length),
        underlined: text.substr(m.offset, m.length), source: 'LanguageTool', key: 'lt-' + (m.rule ? m.rule.id : 'x') + '|' + text.substr(m.offset, m.length).toLowerCase()
      };
    });
  }

  function merge(local, remote) {
    const out = local.slice();
    for (const r of remote) {
      if (!out.some((l) => r.start < l.end && r.end > l.start)) out.push(r);
    }
    return out.sort((a, b) => a.start - b.start);
  }

  root.GrammarEngine = { check, CATEGORIES, splitSentences, fromLanguageTool, merge, computeStats };
})(typeof globalThis !== 'undefined' ? globalThis : this);
