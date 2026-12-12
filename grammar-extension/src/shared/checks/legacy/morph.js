/* Verb morphology used by sentence rewrites: participle -> base/past, base -> 3rd person/past/-ing. */
(function (root) {
  const IRREGULAR = {
    // participle: [base, past]
    written: ['write', 'wrote'], taken: ['take', 'took'], given: ['give', 'gave'], seen: ['see', 'saw'], done: ['do', 'did'],
    made: ['make', 'made'], known: ['know', 'knew'], shown: ['show', 'showed'], chosen: ['choose', 'chose'], driven: ['drive', 'drove'],
    eaten: ['eat', 'ate'], broken: ['break', 'broke'], spoken: ['speak', 'spoke'], stolen: ['steal', 'stole'], forgotten: ['forget', 'forgot'],
    built: ['build', 'built'], sent: ['send', 'sent'], paid: ['pay', 'paid'], held: ['hold', 'held'], told: ['tell', 'told'],
    found: ['find', 'found'], brought: ['bring', 'brought'], bought: ['buy', 'bought'], caught: ['catch', 'caught'], taught: ['teach', 'taught'],
    thought: ['think', 'thought'], kept: ['keep', 'kept'], left: ['leave', 'left'], lost: ['lose', 'lost'], meant: ['mean', 'meant'],
    met: ['meet', 'met'], read: ['read', 'read'], run: ['run', 'ran'], said: ['say', 'said'], sold: ['sell', 'sold'], spent: ['spend', 'spent'],
    won: ['win', 'won'], put: ['put', 'put'], cut: ['cut', 'cut'], hit: ['hit', 'hit'], set: ['set', 'set'], shut: ['shut', 'shut'],
    hurt: ['hurt', 'hurt'], begun: ['begin', 'began'], drawn: ['draw', 'drew'], thrown: ['throw', 'threw'], grown: ['grow', 'grew'],
    blown: ['blow', 'blew'], hidden: ['hide', 'hid'], beaten: ['beat', 'beat'], bitten: ['bite', 'bit'], frozen: ['freeze', 'froze'],
    woken: ['wake', 'woke'], worn: ['wear', 'wore'], torn: ['tear', 'tore'], sung: ['sing', 'sang'], understood: ['understand', 'understood'],
    undertaken: ['undertake', 'undertook'], led: ['lead', 'led'], fed: ['feed', 'fed'], fought: ['fight', 'fought'], heard: ['hear', 'heard'],
    laid: ['lay', 'laid'], hung: ['hang', 'hung'], ridden: ['ride', 'rode'], shaken: ['shake', 'shook'], sworn: ['swear', 'swore'],
    struck: ['strike', 'struck'], spun: ['spin', 'spun'], won_: null, overseen: ['oversee', 'oversaw'], overtaken: ['overtake', 'overtook'],
    rewritten: ['rewrite', 'rewrote'], mistaken: ['mistake', 'mistook'], forbidden: ['forbid', 'forbade'], forgiven: ['forgive', 'forgave'],
    withdrawn: ['withdraw', 'withdrew'], upheld: ['uphold', 'upheld'], dealt: ['deal', 'dealt'], felt: ['feel', 'felt'], had: ['have', 'had'],
    gotten: ['get', 'got'], got: ['get', 'got'], come: ['come', 'came'], become: ['become', 'became'], gone: ['go', 'went'], been: ['be', 'was'],
    sat: ['sit', 'sat'], stood: ['stand', 'stood'], slept: ['sleep', 'slept'], lit: ['light', 'lit'], bound: ['bind', 'bound'], wound: ['wind', 'wound'],
    sought: ['seek', 'sought'], spread: ['spread', 'spread'], quit: ['quit', 'quit'], bet: ['bet', 'bet'], cast: ['cast', 'cast'], forecast: ['forecast', 'forecast'],
    ran: ['run', 'ran'], went: ['go', 'went'], came: ['come', 'came'], took: ['take', 'took'], gave: ['give', 'gave'], ate: ['eat', 'ate'], wrote: ['write', 'wrote'],
    knew: ['know', 'knew'], saw: ['see', 'saw'], did: ['do', 'did'], began: ['begin', 'began'], drove: ['drive', 'drove'], spoke: ['speak', 'spoke'],
    broke: ['break', 'broke'], chose: ['choose', 'chose'], forgot: ['forget', 'forgot'], swam: ['swim', 'swam'], drank: ['drink', 'drank'],
    sang: ['sing', 'sang'], flew: ['fly', 'flew'], grew: ['grow', 'grew'], threw: ['throw', 'threw'], became: ['become', 'became'], wore: ['wear', 'wore'], stole: ['steal', 'stole']
  };
  const BASE_TO_PAST = {};
  const BASE_TO_PP = {};
  for (const pp in IRREGULAR) {
    const v = IRREGULAR[pp];
    if (!v) continue;
    if (!BASE_TO_PAST[v[0]]) BASE_TO_PAST[v[0]] = v[1];
    if (!BASE_TO_PP[v[0]] && !/^(ran|went|came|took|gave|ate|wrote|knew|saw|did|began|drove|spoke|broke|chose|forgot|swam|drank|sang|flew|grew|threw|became|wore|stole|got)$/.test(pp)) BASE_TO_PP[v[0]] = pp;
  }
  Object.assign(BASE_TO_PAST, { be: 'was', have: 'had', go: 'went', do: 'did', say: 'said', get: 'got', fly: 'flew', swim: 'swam', drink: 'drank', ring: 'rang', sink: 'sank' });
  Object.assign(BASE_TO_PP, { go: 'gone', get: 'gotten', fly: 'flown', swim: 'swum', drink: 'drunk' });

  const KEEP_DOUBLE = new Set(['add', 'odd', 'buzz', 'fizz', 'jazz', 'err', 'purr', 'ebb', 'egg', 'inn', 'butt', 'putt', 'fuss', 'pass', 'miss', 'kiss', 'boss', 'toss', 'press', 'dress', 'guess', 'bless', 'stuff', 'puff', 'sniff', 'cliff']);
  const DROP_L = new Set(['controlled', 'patrolled', 'compelled', 'expelled', 'propelled', 'rebelled', 'excelled', 'cancelled', 'labelled', 'travelled', 'modelled', 'levelled', 'fuelled', 'totalled', 'signalled', 'dialled', 'counselled', 'marvelled', 'quarrelled', 'enrolled', 'fulfilled', 'instilled', 'distilled', 'controlling', 'patrolling', 'compelling', 'expelling', 'propelling', 'cancelling', 'labelling', 'travelling', 'modelling', 'levelling', 'fuelling', 'signalling', 'enrolling', 'fulfilling']);
  const NO_E = new Set(['visit', 'edit', 'limit', 'benefit', 'exhibit', 'inherit', 'credit', 'deposit', 'audit', 'prohibit', 'orbit', 'profit', 'posit', 'solicit', 'elicit', 'vomit', 'target', 'market', 'budget', 'pocket', 'interpret', 'covet', 'bracket', 'ticket', 'pivot', 'ballot', 'pilot', 'develop', 'envelop', 'gallop', 'gossip', 'worship', 'focus', 'bias', 'canvas', 'offer', 'order', 'answer', 'enter', 'cover', 'gather', 'consider', 'deliver', 'remember', 'happen', 'open', 'listen', 'travel', 'label', 'model', 'cancel', 'level', 'signal', 'total', 'fuel', 'honor', 'color', 'favor', 'labor', 'monitor', 'mirror', 'anchor', 'author', 'sponsor', 'censor', 'tailor', 'harbor', 'flavor', 'mentor', 'doctor', 'repair', 'despair', 'impair', 'pair', 'chair', 'appear', 'clear', 'fear', 'gear', 'summon', 'reckon', 'beckon', 'season', 'question', 'mention', 'function', 'position', 'pardon', 'abandon', 'imprison', 'reason', 'poison', 'avoid', 'join', 'explain', 'contain', 'obtain', 'maintain', 'train', 'complain', 'remain', 'gain', 'rain', 'ruin', 'treat', 'heat', 'seat', 'cheat', 'repeat', 'defeat', 'float', 'wait', 'await', 'shout', 'doubt', 'load', 'head', 'plead', 'need', 'seed', 'feed', 'succeed', 'proceed', 'exceed', 'fail', 'mail', 'nail', 'sail', 'boil', 'soil', 'spoil', 'toil', 'veil', 'coil', 'reveal', 'appeal', 'conceal', 'heal', 'seal', 'steal', 'peel', 'kneel', 'feel', 'leak', 'peak', 'soak', 'seem', 'deem', 'claim', 'aim', 'steam', 'dream', 'gleam', 'zoom', 'loom', 'doom', 'groom', 'boom', 'fuel', 'sour', 'pour', 'tour', 'detour', 'devour', 'flour', 'cool', 'fool', 'pool', 'tool', 'beam', 'roam', 'foam', 'moan', 'loan', 'groan', 'mean', 'clean', 'lean', 'scan', 'plan', 'own', 'frown', 'drown', 'crown', 'yawn', 'dawn', 'warn', 'earn', 'learn', 'turn', 'burn', 'return', 'concern', 'govern', 'mourn', 'scorn', 'adorn', 'cater', 'alter', 'filter', 'master', 'foster', 'bother', 'wonder', 'render', 'tender', 'surrender', 'number', 'hammer', 'murmur', 'differ', 'suffer', 'refer', 'prefer', 'defer', 'infer', 'confer', 'transfer', 'stir', 'occur', 'incur', 'recur', 'blur', 'spur', 'debut', 'audit', 'exhibit', 'limit', 'merit', 'spirit', 'commit', 'admit', 'permit', 'omit', 'emit', 'submit', 'transmit', 'regret', 'upset', 'forget', 'abet', 'happen', 'shorten', 'lessen', 'widen', 'threaten', 'frighten', 'lighten', 'strengthen', 'sharpen', 'deepen', 'awaken', 'harden', 'soften', 'flatten', 'fatten', 'brighten', 'tighten', 'straighten', 'worsen', 'fasten', 'glisten', 'christen', 'moisten', 'chasten', 'hasten', 'dampen', 'ripen', 'deafen', 'gladden', 'sadden', 'madden', 'redden', 'burden', 'garden', 'pardon']);
  const NEEDS_E = new Set(['create', 'guide', 'persuade', 'require', 'acquire', 'inquire', 'enquire', 'condone', 'postpone', 'phone', 'zone', 'tone', 'atone', 'hone', 'clone', 'drone', 'intone', 'enthrone', 'ignore', 'explore', 'restore', 'adore', 'implore', 'deplore', 'store', 'score', 'bore', 'snore', 'interfere', 'adhere', 'persevere', 'cohere', 'revere', 'sincere', 'cite', 'excite', 'recite', 'unite', 'invite', 'ignite', 'incite', 'promote', 'devote', 'denote', 'demote', 'note', 'vote', 'quote', 'complete', 'delete', 'compete', 'deplete', 'secrete', 'scale', 'inhale', 'exhale', 'impale', 'tune', 'prune', 'attune', 'commune', 'immune', 'console', 'cajole', 'pole', 'hope', 'cope', 'elope', 'scope', 'grope', 'mope']);

  function irregularBase(w) { const v = IRREGULAR[w]; return v ? v[0] : null; }

  // "created" -> "create", "stopped" -> "stop", "studied" -> "study"
  function toBase(word) {
    const w = word.toLowerCase();
    if (IRREGULAR[w]) return IRREGULAR[w][0];
    if (root.GrammarData && root.GrammarData.pastToBase[w]) return root.GrammarData.pastToBase[w];
    if (!/ed$/.test(w)) return w;
    if (/ied$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/eed$/.test(w) && !/(need|seed|feed|heed|bleed|breed|speed|succeed|proceed|exceed|weed|deed)ed$/.test(w) && !/(needed|seeded|feeded|heeded)$/.test(w)) {
      if (/[^e]eed$/.test(w) || /^(agreed|freed|guaranteed|decreed|refereed|disagreed)$/.test(w)) return w.slice(0, -1);
    }
    let stem = w.slice(0, -2);
    const dbl = /([bdfglmnprstvz])\1$/.exec(stem);
    if (dbl) {
      if (KEEP_DOUBLE.has(stem)) return stem;
      if (dbl[1] === 'l') return DROP_L.has(w) ? stem.slice(0, -1) : stem;
      if (/(ss|ff|zz)$/.test(stem)) return stem;
      return stem.slice(0, -1);
    }
    if (NO_E.has(stem)) return stem;
    if (NEEDS_E.has(stem + 'e')) return stem + 'e';
    return needsE(stem) ? stem + 'e' : stem;
  }
  function needsE(stem) {
    const V = 'aeiouy';
    const last = stem[stem.length - 1], prev = stem[stem.length - 2] || '', prev2 = stem[stem.length - 3] || '';
    if (/(ng|sh|ch|ck|x|w|y)$/.test(stem)) return false;
    if (/[vz]$/.test(stem) || /[^c]c$/.test(stem) || /u$/.test(stem) || /th$/.test(stem)) return true;
    if (/g$/.test(stem)) return true;
    if (/s$/.test(stem)) return !/ss$/.test(stem);
    if (/[^aeioulrwn]l$/.test(stem)) return true; // settle, handle, struggle
    if (V.includes(last)) return false;
    // vowel + consonant ending
    if (!V.includes(prev)) return false; // consonant cluster: want, help, work
    const twoVowels = V.includes(prev2);
    if (twoVowels) return false; // treat, wait, avoid
    if (/[aeiou]r$/.test(stem)) return !/er$/.test(stem) && !(/or$/.test(stem) && stem.length > 4);
    if (/en$|on$|el$|et$|it$|op$|al$/.test(stem)) {
      if (/et$/.test(stem)) return /(let|pet)$/.test(stem);
      if (/it$/.test(stem)) return /(nit|vit)$/.test(stem) || stem.length <= 4;
      if (/op$/.test(stem)) return stem.length <= 4;
      if (/al$/.test(stem)) return /(hal|cal)$/.test(stem);
      return false;
    }
    return true; // like, decide, update, name, rule, smile, describe
  }
  // "making" -> "make"
  function ingToBase(word) {
    const w = word.toLowerCase();
    if (!/ing$/.test(w)) return w;
    if (/^(being|having|doing|going|seeing|saying|getting|lying|dying|tying)$/.test(w)) return { being: 'be', having: 'have', doing: 'do', going: 'go', seeing: 'see', saying: 'say', getting: 'get', lying: 'lie', dying: 'die', tying: 'tie' }[w];
    return toBase(w.slice(0, -3) + 'ed');
  }
  function thirdPerson(base) {
    if (base === 'be') return 'is';
    if (base === 'have') return 'has';
    if (/^(do|go)$/.test(base)) return base + 'es';
    if (/(s|sh|ch|x|z|o)$/.test(base)) return base + 'es';
    if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ies';
    return base + 's';
  }
  function regularPast(base) {
    if (/e$/.test(base)) return base + 'd';
    if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ied';
    if (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(base) && base.length <= 4) return base + base[base.length - 1] + 'ed';
    if (/^(admit|commit|permit|omit|submit|regret|prefer|refer|occur|control|patrol|compel|expel|propel|rebel|equip|transfer|deter|upset)$/.test(base)) return base + base[base.length - 1] + 'ed';
    return base + 'ed';
  }
  function pastOf(base) { return BASE_TO_PAST[base] || regularPast(base); }
  function participleOf(base) { return BASE_TO_PP[base] || BASE_TO_PAST[base] || regularPast(base); }
  function ingOf(base) {
    if (base === 'be') return 'being';
    if (/ie$/.test(base)) return base.slice(0, -2) + 'ying';
    if (/[^e]e$/.test(base) && base !== 'be') return base.slice(0, -1) + 'ing';
    if (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(base) && base.length <= 4) return base + base[base.length - 1] + 'ing';
    return base + 'ing';
  }
  function participleToPast(pp) {
    const w = pp.toLowerCase();
    if (IRREGULAR[w]) return IRREGULAR[w][1];
    return w; // regular: past == participle
  }

  const SUBJ_TO_OBJ = { i: 'me', he: 'him', she: 'her', we: 'us', they: 'them', who: 'whom' };
  const OBJ_TO_SUBJ = { me: 'I', him: 'he', her: 'she', us: 'we', them: 'they', whom: 'who' };
  function isPluralNP(np) {
    const w = np.trim().toLowerCase();
    if (/\band\b/.test(w)) return true;
    if (/^(we|they|you|i|these|those|both|many|several|all|some)\b/.test(w)) return /^(i)$/.test(w) ? 'I' : true;
    const head = w.split(/\s+/).pop();
    if (/^(people|children|men|women|police|staff|data|media|cattle|teeth|feet|mice|geese)$/.test(head)) return true;
    return /[^s]s$/.test(head) && !/(ss|us|is|news|series|species)$/.test(head);
  }
  root.Morph = { toBase, ingToBase, thirdPerson, pastOf, participleOf, ingOf, participleToPast, irregularBase, isPluralNP, SUBJ_TO_OBJ, OBJ_TO_SUBJ, IRREGULAR };
})(typeof globalThis !== 'undefined' ? globalThis : this);
