/* Additional word lists: fluency, inclusive language, genre, dialect consistency, clarity. */
(function (root) {
  const D = root.GrammarData;

  // ---------- Clarity: nominalizations & tangled phrasing ----------
  D.nominalizations = {
    'conduct an analysis of': 'analyze', 'conducted an analysis of': 'analyzed', 'perform an analysis of': 'analyze', 'performed an analysis of': 'analyzed',
    'provide assistance to': 'help', 'provided assistance to': 'helped', 'is indicative of': 'indicates', 'are indicative of': 'indicate',
    'reach an agreement': 'agree', 'reached an agreement': 'agreed', 'give an explanation of': 'explain', 'gave an explanation of': 'explained',
    'perform an evaluation of': 'evaluate', 'performed an evaluation of': 'evaluated', 'have a discussion about': 'discuss', 'had a discussion about': 'discussed',
    'come to the realization that': 'realize that', 'came to the realization that': 'realized that', 'make an assumption': 'assume', 'made an assumption': 'assumed',
    'take action': 'act', 'make a recommendation': 'recommend', 'made a recommendation': 'recommended', 'make an improvement to': 'improve',
    'make a change to': 'change', 'made a change to': 'changed', 'give a presentation': 'present', 'gave a presentation': 'presented',
    'is dependent on': 'depends on', 'are dependent on': 'depend on', 'is in agreement with': 'agrees with', 'are in agreement with': 'agree with',
    'make reference to': 'refer to', 'made reference to': 'referred to', 'is reflective of': 'reflects', 'are reflective of': 'reflect',
    'has a tendency to': 'tends to', 'have a tendency to': 'tend to', 'had a tendency to': 'tended to', 'is supportive of': 'supports',
    'are supportive of': 'support', 'carry out an investigation': 'investigate', 'carried out an investigation': 'investigated',
    'put an emphasis on': 'emphasize', 'placed an emphasis on': 'emphasized', 'make an attempt to': 'try to', 'made an attempt to': 'tried to',
    'not uncommon': 'common', 'not unlike': 'like', 'not unimportant': 'important', 'not insignificant': 'significant', 'not unusual': 'common'
  };
  D.itIsAdj = { clear: 'Clearly,', obvious: 'Obviously,', evident: 'Evidently,', possible: 'Possibly,', likely: 'Probably,', apparent: 'Apparently,', true: 'Admittedly,', interesting: 'Interestingly,', unfortunate: 'Unfortunately,', fortunate: 'Fortunately,', certain: 'Certainly,', essential: 'Essentially,' };

  // ---------- Fluency: natural phrasing (common learner patterns) ----------
  const forms = {
    make: ['make', 'makes', 'made', 'making', 'made'], do: ['do', 'does', 'did', 'doing', 'done'], say: ['say', 'says', 'said', 'saying', 'said'],
    tell: ['tell', 'tells', 'told', 'telling', 'told'], take: ['take', 'takes', 'took', 'taking', 'taken'], have: ['have', 'has', 'had', 'having', 'had'],
    play: ['play', 'plays', 'played', 'playing', 'played'], open: ['open', 'opens', 'opened', 'opening', 'opened'], close: ['close', 'closes', 'closed', 'closing', 'closed'],
    'turn on': ['turn on', 'turns on', 'turned on', 'turning on', 'turned on'], 'turn off': ['turn off', 'turns off', 'turned off', 'turning off', 'turned off'],
    learn: ['learn', 'learns', 'learned', 'learning', 'learned'], teach: ['teach', 'teaches', 'taught', 'teaching', 'taught'],
    borrow: ['borrow', 'borrows', 'borrowed', 'borrowing', 'borrowed'], lend: ['lend', 'lends', 'lent', 'lending', 'lent'],
    throw: ['throw', 'throws', 'threw', 'throwing', 'thrown']
  };
  D.collocations = {};
  const coll = (from, to, objects, why) => {
    for (const obj of objects) forms[from].forEach((f, k) => { D.collocations[f + ' ' + obj] = { rep: forms[to][k] + ' ' + obj, why }; });
  };
  coll('make', 'do', ['homework', 'my homework', 'your homework', 'research', 'some research', 'exercise', 'the dishes', 'the laundry', 'a favor', 'me a favor', 'business', 'my best', 'your best', 'the shopping', 'a test'], 'English says "do" with tasks, chores and work.');
  coll('do', 'make', ['a mistake', 'mistakes', 'a decision', 'decisions', 'an effort', 'a promise', 'a phone call', 'a noise', 'noise', 'money', 'friends', 'progress', 'an appointment', 'a suggestion', 'a complaint', 'an offer', 'a plan', 'plans', 'a choice', 'an excuse', 'a wish'], 'English says "make" with decisions, mistakes, plans and sounds.');
  coll('say', 'tell', ['a lie', 'lies', 'the truth', 'a story', 'stories', 'a joke', 'jokes', 'me', 'him', 'her', 'them', 'us'], '"Tell" is used with stories, lies, jokes, the truth and a person as listener.');
  coll('make', 'take', ['a photo', 'photos', 'a picture', 'pictures', 'a shower', 'a break', 'a nap', 'an exam', 'a seat', 'a look', 'a walk', 'notes'], 'The natural verb here is "take".');
  coll('make', 'have', ['a party', 'a conversation', 'breakfast', 'lunch', 'dinner', 'a meal', 'fun'], 'The natural verb here is "have".');
  coll('make', 'play', ['sport', 'sports', 'football', 'tennis', 'basketball', 'soccer', 'a game'], 'You "play" sports and games.');
  coll('open', 'turn on', ['the light', 'the lights', 'the TV', 'the television', 'the computer', 'the radio', 'the air conditioner', 'the heater'], 'Devices and lights are "turned on", not opened.');
  coll('close', 'turn off', ['the light', 'the lights', 'the TV', 'the television', 'the computer', 'the radio', 'the air conditioner', 'the heater'], 'Devices and lights are "turned off", not closed.');
  coll('learn', 'teach', ['me', 'him', 'her', 'them', 'us', 'you'], '"Teach" is what someone does for another person; "learn" is what you do yourself.');
  coll('borrow', 'lend', ['me', 'him', 'her', 'them', 'us', 'you'], '"Lend" means to give temporarily; "borrow" means to take temporarily.');
  coll('make', 'throw', ['a surprise party'], 'You "throw" a party.');

  D.fluencyPhrases = {
    'discuss about': 'discuss', 'discussed about': 'discussed', 'discussing about': 'discussing', 'mention about': 'mention', 'mentioned about': 'mentioned',
    'emphasize on': 'emphasize', 'emphasized on': 'emphasized', 'describe about': 'describe', 'described about': 'described', 'enter into the room': 'enter the room',
    'entered into the room': 'entered the room', 'married with': 'married to', 'depend of': 'depend on', 'depends of': 'depends on', 'depended of': 'depended on',
    'depending of': 'depending on', 'interested about': 'interested in', 'interested for': 'interested in', 'afraid from': 'afraid of', 'arrive to': 'arrive at',
    'arrived to': 'arrived at', 'arriving to': 'arriving at', 'listen music': 'listen to music', 'listening music': 'listening to music', 'listened music': 'listened to music',
    'according to me': 'in my opinion', 'i am agree': 'I agree', "i'm agree": 'I agree', 'i am not agree': "I don't agree", 'i am disagree': 'I disagree',
    'despite of': 'despite', 'in the other hand': 'on the other hand', 'go to home': 'go home', 'went to home': 'went home', 'come to home': 'come home',
    'came to home': 'came home', 'going to home': 'going home', 'go to there': 'go there', 'went to there': 'went there', 'at the morning': 'in the morning',
    'at the afternoon': 'in the afternoon', 'at the evening': 'in the evening', 'in night': 'at night', 'in the weekend': 'on the weekend', 'at weekend': 'on the weekend',
    'in weekend': 'on the weekend', 'the most of': 'most of', 'can able to': 'can', 'could able to': 'could', 'will able to': 'will be able to',
    'since long time': 'for a long time', 'since a long time': 'for a long time', 'contact with me': 'contact me', 'contact with us': 'contact us',
    'join with us': 'join us', 'cope up with': 'cope with', 'do the needful': 'do what is necessary', 'prepone': 'move up', 'preponed': 'moved up',
    'out of station': 'out of town', 'discuss on': 'discuss', 'comprise of': 'consist of', 'comprises of': 'consists of', 'reply back': 'reply',
    'explain me': 'explain to me', 'explain him': 'explain to him', 'explain her': 'explain to her', 'explain them': 'explain to them', 'explain us': 'explain to us',
    'explained me': 'explained to me', 'explained him': 'explained to him', 'explained her': 'explained to her', 'explained them': 'explained to them', 'explained us': 'explained to us',
    'how it is called': 'what it is called', 'how is it called': 'what is it called', 'suggest me': 'suggest to me', 'make sport': 'exercise',
    'lack of': null, 'order for': null, 'strong rain': 'heavy rain', 'big rain': 'heavy rain', 'heavy wind': 'strong wind', 'fast food restaurant': null,
    'make crime': 'commit a crime', 'make a crime': 'commit a crime', 'win a goal': 'score a goal', 'say a prayer': null, 'take a decision': null,
    'informations': 'information', 'staffs': 'staff', 'furnitures': 'furniture', 'kindly revert': 'please reply', 'revert back': 'reply'
  };
  D.feelingAdj = { boring: 'bored', interesting: 'interested', exciting: 'excited', confusing: 'confused', tiring: 'tired', disappointing: 'disappointed', embarrassing: 'embarrassed', frightening: 'frightened', surprising: 'surprised', annoying: 'annoyed', amazing: 'amazed', worrying: 'worried', terrifying: 'terrified', satisfying: 'satisfied', relaxing: 'relaxed', exhausting: 'exhausted', depressing: 'depressed', shocking: 'shocked', overwhelming: 'overwhelmed', frustrating: 'frustrated' };
  D.toInfinitiveVerbs = ['go', 'come', 'see', 'have', 'ask', 'know', 'be', 'get', 'make', 'say', 'tell', 'visit', 'buy', 'eat', 'try', 'talk', 'thank', 'help', 'meet', 'apply', 'join', 'learn', 'speak', 'share', 'invite', 'order', 'book', 'introduce', 'discuss', 'schedule', 'request', 'confirm', 'follow', 'add', 'start', 'work'];
  D.uncountables = ['information', 'advice', 'furniture', 'equipment', 'homework', 'luggage', 'baggage', 'knowledge', 'news', 'research', 'evidence', 'feedback', 'software', 'traffic', 'progress', 'bread', 'money', 'music', 'weather', 'clothing', 'jewelry', 'machinery', 'scenery', 'vocabulary', 'grammar'];

  // ---------- Engagement: weak verb + adverb -> vivid verb ----------
  D.strongVerbs = {
    'ran quickly': ['sprinted', 'dashed', 'raced'], 'run quickly': ['sprint', 'dash', 'race'], 'runs quickly': ['sprints', 'dashes', 'races'],
    'walked slowly': ['strolled', 'ambled', 'trudged'], 'walk slowly': ['stroll', 'amble'], 'walked quickly': ['hurried', 'strode'], 'walk quickly': ['hurry', 'stride'],
    'said quietly': ['whispered', 'murmured'], 'said softly': ['whispered', 'murmured'], 'said loudly': ['shouted', 'exclaimed', 'bellowed'],
    'spoke quietly': ['whispered', 'murmured'], 'spoke softly': ['whispered', 'murmured'], 'spoke loudly': ['shouted'], 'said angrily': ['snapped', 'snarled'],
    'ate quickly': ['devoured', 'gulped down', 'wolfed down'], 'eat quickly': ['devour', 'gulp down'], 'looked quickly': ['glanced', 'peeked'],
    'looked carefully': ['examined', 'inspected', 'scrutinized'], 'look carefully': ['examine', 'inspect'], 'closed loudly': ['slammed'], 'shut loudly': ['slammed'],
    'cried loudly': ['wailed', 'sobbed'], 'laughed quietly': ['chuckled', 'giggled'], 'laughed loudly': ['roared', 'guffawed'], 'smiled widely': ['grinned', 'beamed'],
    'went quickly': ['rushed', 'hurried'], 'go quickly': ['rush', 'hurry'], 'moved slowly': ['crept', 'inched'], 'moved quickly': ['darted', 'rushed'],
    'held tightly': ['gripped', 'clutched'], 'hold tightly': ['grip', 'clutch'], 'drank quickly': ['gulped', 'guzzled'], 'asked angrily': ['demanded'],
    'wrote quickly': ['scribbled', 'jotted'], 'breathed heavily': ['panted', 'gasped'], 'sat down heavily': ['slumped', 'collapsed'], 'knocked loudly': ['pounded', 'banged'],
    'increased quickly': ['surged', 'soared'], 'decreased quickly': ['plummeted', 'plunged'], 'grew quickly': ['surged', 'boomed'], 'fell quickly': ['plunged', 'plummeted']
  };

  // ---------- Delivery: inclusive language ----------
  D.inclusive = {
    chairman: ['chair', 'chairperson'], chairmen: ['chairs', 'chairpersons'], mankind: ['humankind', 'humanity'], manpower: ['workforce', 'staff'],
    'man-made': ['artificial', 'synthetic'], 'man-hours': ['work hours', 'person-hours'], policeman: ['police officer'], policemen: ['police officers'],
    fireman: ['firefighter'], firemen: ['firefighters'], businessman: ['businessperson', 'executive'], businessmen: ['businesspeople', 'executives'],
    salesman: ['salesperson'], salesmen: ['salespeople'], mailman: ['mail carrier'], spokesman: ['spokesperson'], stewardess: ['flight attendant'],
    stewardesses: ['flight attendants'], cameraman: ['camera operator'], congressman: ['member of Congress', 'representative'], foreman: ['supervisor'],
    workmen: ['workers'], forefathers: ['ancestors'], freshman: ['first-year student'], freshmen: ['first-year students'], manned: ['staffed', 'crewed'],
    'he or she': ['they'], 'he/she': ['they'], 's/he': ['they'], 'his or her': ['their'], 'his/her': ['their'], 'him or her': ['them'],
    'ladies and gentlemen': ['everyone', 'friends', 'colleagues'], 'hey guys': ['hi everyone', 'hi all', 'hi team'], 'hi guys': ['hi everyone', 'hi all', 'hi team'],
    'you guys': ['you all', 'everyone'], 'the elderly': ['older adults', 'older people'], 'the disabled': ['disabled people', 'people with disabilities'],
    handicapped: ['disabled'], 'wheelchair-bound': ['who uses a wheelchair'], 'confined to a wheelchair': ['who uses a wheelchair'],
    crippled: ['hindered', 'hampered'], 'suffers from': ['has', 'lives with'], lame: ['weak', 'disappointing'], 'so OCD': ['so particular', 'so meticulous'],
    blacklist: ['blocklist', 'denylist'], whitelist: ['allowlist'], blacklisted: ['blocked', 'banned'], whitelisted: ['allowed', 'approved'],
    grandfathered: ['exempted', 'legacy'], 'sanity check': ['quick check', 'confidence check'], 'master bedroom': ['primary bedroom'],
    'illegal immigrant': ['undocumented immigrant'], 'illegal immigrants': ['undocumented immigrants'], 'third world': ['developing'],
    insane: ['incredible', 'astonishing'], crazy: ['wild', 'surprising', 'hectic']
  };

  // ---------- Delivery: business jargon ----------
  D.businessJargon = {
    leverage: 'use', leveraged: 'used', leveraging: 'using', synergy: 'collaboration', synergies: 'shared benefits', bandwidth: 'time', 'circle back': 'follow up',
    'touch base': 'check in', 'deep dive': 'close look', 'move the needle': 'make a difference', 'going forward': 'from now on', 'paradigm shift': 'major change',
    ideate: 'brainstorm', learnings: 'lessons', 'best-in-class': 'leading', 'game changer': 'breakthrough', 'game-changer': 'breakthrough', 'per our conversation': 'as we discussed',
    'as per': 'as', 'please find attached': "I've attached", 'please find enclosed': "I've enclosed", 'at your earliest convenience': 'when you can',
    'please do not hesitate to contact me': 'feel free to contact me', "please don't hesitate to contact me": 'feel free to contact me',
    'please do not hesitate to reach out': 'feel free to reach out', "please don't hesitate to reach out": 'feel free to reach out', 'i am writing to inform you that': '',
    "i'm writing to inform you that": '', 'i am writing to let you know that': '', 'i just wanted to': 'I wanted to', 'just wanted to': 'wanted to',
    'sorry to bother you, but': '', 'sorry to bother you': '', 'i hope this email finds you well': 'I hope you are well', 'kindly': 'please',
    'value-add': 'benefit', 'core competency': 'strength', 'boil the ocean': 'do too much', 'open the kimono': 'share details', 'win-win': 'mutual benefit',
    'take it offline': 'discuss it separately', 'drill down': 'look closer', 'action items': 'next steps', 'actionable': 'practical', 'onboarding': null
  };

  // ---------- Delivery: academic ----------
  D.academicInformal = {
    'a lot of': ['many', 'much', 'considerable'], 'lots of': ['many', 'much', 'numerous'], 'tons of': ['many', 'numerous'], huge: ['substantial', 'considerable'],
    big: ['significant', 'large', 'major'], 'pretty much': ['largely', 'nearly'], 'kind of': ['somewhat'], 'sort of': ['somewhat'], stuff: ['material', 'content'],
    things: ['factors', 'aspects', 'elements'], thing: ['factor', 'aspect', 'element'], really: [''], totally: ['entirely', 'completely'], get: ['obtain', 'receive'],
    gets: ['obtains', 'receives'], got: ['obtained', 'received'], 'find out': ['determine', 'discover'], 'figure out': ['determine', 'establish'],
    'look into': ['investigate', 'examine'], 'come up with': ['develop', 'propose'], 'go up': ['increase', 'rise'], 'went up': ['increased', 'rose'],
    'go down': ['decrease', 'decline'], 'went down': ['decreased', 'declined'], 'deal with': ['address', 'manage'], 'set up': ['establish'], okay: ['acceptable'],
    nowadays: ['currently', 'today'], 'these days': ['currently'], anyway: ['nevertheless'], 'a bit': ['slightly', 'somewhat'], cool: ['notable']
  };
  D.academicAbsolute = { always: ['often', 'usually', 'consistently'], never: ['rarely', 'seldom'], proves: ['suggests', 'indicates', 'demonstrates'], prove: ['suggest', 'demonstrate'], proved: ['showed', 'demonstrated'], everyone: ['most people'], everybody: ['most people'], nobody: ['few people'], 'all people': ['most people'], obviously: ['evidently', ''], undoubtedly: ['arguably', ''], certainly: ['likely', ''] };
  D.academicFirstPerson = { 'i think that': ['This suggests that', ''], 'i think': [''], 'i believe that': ['The evidence suggests that', ''], 'i believe': [''], 'i feel that': [''], 'in my opinion,': [''], 'in my opinion': [''], 'i guess': [''], 'it seems to me that': ['It appears that', ''] };

  // ---------- Consistency: US vs UK spelling ----------
  const US_UK = {};
  const pair = (us, uk) => { US_UK[us] = uk; };
  ['organ', 'real', 'recogn', 'apolog', 'emphas', 'critic', 'priorit', 'summar', 'minim', 'maxim', 'optim', 'util', 'special', 'standard', 'character', 'categor', 'author', 'final', 'modern', 'visual', 'memor', 'symbol', 'sympath', 'legal', 'normal', 'central', 'capital', 'global', 'revolution', 'custom', 'mobil', 'stabil', 'general', 'harmon', 'item', 'monet', 'energ', 'ideal', 'fertil', 'steril', 'civil', 'colon', 'scrutin', 'synchron', 'digit', 'personal', 'familiar', 'hospital', 'social', 'hypothes', 'theor', 'agon', 'patron', 'terror', 'vandal', 'random', 'decentral', 'commercial', 'industrial', 'rational', 'national', 'internal', 'external', 'material', 'privat', 'public', 'sanit', 'motor', 'computer', 'jeopard', 'subsid', 'speciali', 'prioriti'].forEach((stem) => {
    [['ize', 'ise'], ['ized', 'ised'], ['izes', 'ises'], ['izing', 'ising'], ['ization', 'isation'], ['izations', 'isations'], ['izer', 'iser']].forEach(([a, b]) => pair(stem + a, stem + b));
  });
  ['analy', 'paraly', 'cataly'].forEach((stem) => [['ze', 'se'], ['zed', 'sed'], ['zes', 'ses'], ['zing', 'sing']].forEach(([a, b]) => pair(stem + a, stem + b)));
  ['col', 'fav', 'hon', 'lab', 'behavi', 'neighb', 'hum', 'flav', 'harb', 'rum', 'vap', 'val', 'vig', 'arm', 'endeav', 'od', 'parl', 'tum', 'clam', 'cand', 'ranc', 'splend'].forEach((stem) => {
    ['or', 'ors', 'ored', 'oring', 'orful', 'orless', 'orable', 'orably', 'orite', 'orites', 'orhood', 'orhoods', 'orly'].forEach((suf) => pair(stem + suf, stem + suf.replace(/^or/, 'our')));
  });
  delete US_UK.oddor; delete US_UK.armor; pair('armor', 'armour'); delete US_UK.valor; pair('valor', 'valour'); delete US_UK.labors; pair('labors', 'labours');
  ['cent', 'theat', 'fib', 'lit', 'calib', 'somb', 'sab', 'spect', 'lust', 'meag'].forEach((stem) => [['er', 're'], ['ers', 'res']].forEach(([a, b]) => pair(stem + a, stem + b)));
  pair('centered', 'centred'); pair('maneuver', 'manoeuvre'); pair('maneuvers', 'manoeuvres');
  ['travel', 'cancel', 'label', 'model', 'level', 'signal', 'fuel', 'counsel', 'marvel', 'quarrel', 'total', 'dial', 'jewel'].forEach((stem) => {
    [['ed', 'led'], ['ing', 'ling'], ['er', 'ler'], ['ers', 'lers']].forEach(([a, b]) => pair(stem + a, stem + b));
  });
  delete US_UK.jeweled; delete US_UK.jeweling; delete US_UK.totaler; delete US_UK.totalers; delete US_UK.labeler; delete US_UK.labelers; delete US_UK.fueler; delete US_UK.fuelers; delete US_UK.dialer; delete US_UK.dialers; delete US_UK.leveler; delete US_UK.levelers; delete US_UK.signaler; delete US_UK.signalers;
  Object.entries({
    gray: 'grey', defense: 'defence', offense: 'offence', pretense: 'pretence', catalog: 'catalogue', analog: 'analogue', aluminum: 'aluminium',
    jewelry: 'jewellery', judgment: 'judgement', acknowledgment: 'acknowledgement', aging: 'ageing', plow: 'plough', mold: 'mould', cozy: 'cosy',
    pajamas: 'pyjamas', mustache: 'moustache', skeptical: 'sceptical', skeptic: 'sceptic', artifact: 'artefact', sulfur: 'sulphur', anesthesia: 'anaesthesia',
    pediatric: 'paediatric', fulfill: 'fulfil', enroll: 'enrol', enrollment: 'enrolment', fulfillment: 'fulfilment', skillful: 'skilful', installment: 'instalment',
    marvelous: 'marvellous', woolen: 'woollen', practicing: 'practising', counselor: 'counsellor', traveler: 'traveller', travelers: 'travellers', program: null,
    learned: null, spelled: null, mom: null, check: null, tire: null, favorite: 'favourite', favorites: 'favourites', color: 'colour', colors: 'colours'
  }).forEach(([a, b]) => { if (b) pair(a, b); });
  D.usToUk = US_UK;
  D.ukToUs = Object.fromEntries(Object.entries(US_UK).map(([a, b]) => [b, a]));
  // UK-only forms (no US twin needed to flag)
  Object.assign(D.ukToUs, { whilst: 'while', amongst: 'among', learnt: 'learned', spelt: 'spelled', dreamt: 'dreamed' });

  // spelling/hyphenation variants of the same term; the first is the default
  D.termVariants = [
    ['email', 'e-mail', 'Email', 'E-mail'], ['online', 'on-line'], ['website', 'web site'], ['ecommerce', 'e-commerce'], ['cooperate', 'co-operate'],
    ['coordinate', 'co-ordinate'], ['nonprofit', 'non-profit'], ['okay', 'OK', 'ok'], ['percent', 'per cent'], ['healthcare', 'health care'],
    ['startup', 'start-up'], ['login', 'log-in'], ['setup', 'set-up'], ['toward', 'towards'], ['afterward', 'afterwards'], ['decision-making', 'decision making'],
    ['long-term', 'long term'], ['full-time', 'full time'], ['part-time', 'part time'], ['follow-up', 'followup'], ['wifi', 'Wi-Fi', 'WiFi'], ['internet', 'Internet']
  ];

  D.numberWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  D.collectiveHeads = new Set(['lot', 'lots', 'number', 'majority', 'minority', 'couple', 'few', 'bunch', 'variety', 'range', 'group', 'set', 'series', 'percentage', 'half', 'rest', 'kind', 'sort', 'type', 'total', 'plenty', 'handful', 'pair', 'dozen', 'portion', 'part', 'all', 'some', 'most', 'none', 'any', 'both', 'team', 'family', 'crowd', 'staff', 'host', 'array', 'list', 'collection']);
  D.personNouns = ['people', 'person', 'someone', 'anyone', 'everyone', 'somebody', 'anybody', 'students', 'student', 'employees', 'employee', 'customers', 'customer', 'users', 'user', 'man', 'woman', 'men', 'women', 'children', 'child', 'kids', 'friends', 'friend', 'teachers', 'teacher', 'doctors', 'doctor', 'members', 'patients', 'parents', 'workers', 'candidates', 'applicants', 'players', 'volunteers', 'guy', 'guys', 'girl', 'boy'];
})(typeof globalThis !== 'undefined' ? globalThis : this);
