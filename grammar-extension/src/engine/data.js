/* Word lists used by the rule engine. Plain data, no logic. */
(function (root) {
  const D = {};

  // ---------- Spelling ----------
  D.misspellings = {
    teh: 'the', adn: 'and', recieve: 'receive', recieved: 'received', recieving: 'receiving',
    seperate: 'separate', seperately: 'separately', definately: 'definitely', definatly: 'definitely',
    occured: 'occurred', occuring: 'occurring', occurence: 'occurrence', untill: 'until', wich: 'which',
    becuase: 'because', beacuse: 'because', beleive: 'believe', beleived: 'believed', acheive: 'achieve',
    acheived: 'achieved', adress: 'address', accomodate: 'accommodate', accomodation: 'accommodation',
    arguement: 'argument', begining: 'beginning', beggining: 'beginning', calender: 'calendar',
    commited: 'committed', concious: 'conscious', embarass: 'embarrass', embarassed: 'embarrassed',
    enviroment: 'environment', existance: 'existence', goverment: 'government', grammer: 'grammar',
    harrass: 'harass', independant: 'independent', knowlege: 'knowledge', liason: 'liaison',
    millenium: 'millennium', neccessary: 'necessary', necesary: 'necessary', noticable: 'noticeable',
    occassion: 'occasion', persistant: 'persistent', posession: 'possession', prefered: 'preferred',
    publically: 'publicly', recomend: 'recommend', reccomend: 'recommend', reccommend: 'recommend',
    refered: 'referred', relevent: 'relevant', succesful: 'successful', successfull: 'successful',
    tommorow: 'tomorrow', tomorow: 'tomorrow', tommorrow: 'tomorrow', truely: 'truly', wierd: 'weird',
    thier: 'their', freind: 'friend', freinds: 'friends', beautifull: 'beautiful', writting: 'writing',
    wether: 'whether', completly: 'completely', finaly: 'finally', basicly: 'basically', realy: 'really',
    usualy: 'usually', sucess: 'success', probaly: 'probably', diffrent: 'different', intrested: 'interested',
    foward: 'forward', tounge: 'tongue', rythm: 'rhythm', maintainance: 'maintenance', mispell: 'misspell',
    pronounciation: 'pronunciation', questionaire: 'questionnaire', resturant: 'restaurant',
    supercede: 'supersede', threshhold: 'threshold', vaccuum: 'vacuum', bussiness: 'business',
    buisness: 'business', comming: 'coming', dissapoint: 'disappoint', dissapointed: 'disappointed',
    excercise: 'exercise', familar: 'familiar', gaurd: 'guard', happend: 'happened', immediatly: 'immediately',
    lenght: 'length', libary: 'library', managment: 'management', mischievious: 'mischievous', peice: 'piece',
    potatos: 'potatoes', tomatos: 'tomatoes', agressive: 'aggressive', apparantly: 'apparently',
    appearence: 'appearance', assasination: 'assassination', athiest: 'atheist', belive: 'believe',
    bizzare: 'bizarre', catagory: 'category', cemetary: 'cemetery', changable: 'changeable',
    collegue: 'colleague', comittee: 'committee', committe: 'committee', concensus: 'consensus',
    curiousity: 'curiosity', decieve: 'deceive', dilema: 'dilemma', disapear: 'disappear',
    ecstacy: 'ecstasy', equiptment: 'equipment', exagerate: 'exaggerate', facinating: 'fascinating',
    flourescent: 'fluorescent', foriegn: 'foreign', fourty: 'forty', gratefull: 'grateful',
    guage: 'gauge', hieght: 'height', heirarchy: 'hierarchy', humourous: 'humorous', hygene: 'hygiene',
    ignorence: 'ignorance', imediately: 'immediately', inteligent: 'intelligent', jewelery: 'jewelry',
    judgment: null, lisence: 'license', lightening: null, medeval: 'medieval', minature: 'miniature',
    mispelled: 'misspelled', neice: 'niece', ocurred: 'occurred', paralell: 'parallel', parliment: 'parliament',
    perseverence: 'perseverance', playwrite: 'playwright', posible: 'possible', presance: 'presence',
    privelege: 'privilege', priviledge: 'privilege', propoganda: 'propaganda', recieps: 'receipts',
    reciept: 'receipt', refrence: 'reference', religous: 'religious', remeber: 'remember',
    repitition: 'repetition', rediculous: 'ridiculous', sargent: 'sergeant', sentance: 'sentence',
    shedule: 'schedule', speach: 'speech', strenght: 'strength', suprise: 'surprise', suprised: 'surprised',
    tatoo: 'tattoo', tendancy: 'tendency', therefor: 'therefore', thru: 'through', tomarrow: 'tomorrow',
    tyrany: 'tyranny', underate: 'underrate', unforseen: 'unforeseen', unfortunatly: 'unfortunately',
    vegtable: 'vegetable', vehical: 'vehicle', visable: 'visible', wellcome: 'welcome', whereever: 'wherever',
    wonderfull: 'wonderful', yeild: 'yield', alot: 'a lot', aswell: 'as well', infact: 'in fact',
    everytime: 'every time', eachother: 'each other', incase: 'in case', noone: 'no one',
    alittle: 'a little', atleast: 'at least', inspite: 'in spite', ofcourse: 'of course',
    irregardless: 'regardless', supposably: 'supposedly', expresso: 'espresso', momento: 'memento',
    excetera: 'et cetera', heighth: 'height', libery: 'liberty', nucular: 'nuclear', probly: 'probably',
    acknowlege: 'acknowledge', anual: 'annual', arguemnt: 'argument', basicaly: 'basically',
    carribean: 'Caribbean', coleague: 'colleague', definitly: 'definitely', developement: 'development',
    dependant: null, enviromental: 'environmental', excellant: 'excellent', experiance: 'experience',
    goverments: 'governments', helpfull: 'helpful', hopefuly: 'hopefully', importent: 'important',
    langauge: 'language', languge: 'language', occurance: 'occurrence', oppurtunity: 'opportunity',
    oportunity: 'opportunity', peopel: 'people', poeple: 'people', resposible: 'responsible',
    responsable: 'responsible', similiar: 'similar', simliar: 'similar', studnet: 'student',
    techinque: 'technique', thougth: 'thought', throught: 'through', togehter: 'together',
    tommorrows: "tomorrow's", truley: 'truly', usefull: 'useful', wnat: 'want', whcih: 'which',
    woudl: 'would', youself: 'yourself', yuo: 'you', jsut: 'just', taht: 'that', hte: 'the',
    waht: 'what', thnak: 'thank', thanx: 'thanks', becasue: 'because', becouse: 'because',
    knwo: 'know', konw: 'know', abotu: 'about', aboutt: 'about', recived: 'received',
    hisself: 'himself', theirself: 'themselves', theirselves: 'themselves', themself: 'themselves'
  };

  // Contractions typed without an apostrophe. Words that are also real words (were, well, ill, hell, shed, wed, its, lets, cant) are excluded or handled separately.
  D.missingApostrophe = {
    dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", wasnt: "wasn't", werent: "weren't",
    couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", havent: "haven't", hasnt: "hasn't",
    hadnt: "hadn't", arent: "aren't", mustnt: "mustn't", neednt: "needn't", aint: "ain't",
    im: "I'm", ive: "I've", youre: "you're", youve: "you've", youll: "you'll", youd: "you'd",
    theyre: "they're", theyve: "they've", theyll: "they'll", theyd: "they'd", thats: "that's",
    whats: "what's", wheres: "where's", whos: "who's", hows: "how's", theres: "there's",
    heres: "here's", shes: "she's", hes: "he's", weve: "we've", wouldve: "would've",
    couldve: "could've", shouldve: "should've", mightve: "might've", lets_: null, cant: "can't", wont: "won't"
  };

  D.wrongPossessives = { "its'": 'its', "your's": 'yours', "their's": 'theirs', "her's": 'hers', "our's": 'ours', "it's'": 'its' };

  // ---------- Verbs ----------
  // simple past -> past participle (for "have went")
  D.pastToParticiple = {
    went: 'gone', came: 'come', ran: 'run', saw: 'seen', did: 'done', ate: 'eaten', wrote: 'written',
    took: 'taken', gave: 'given', began: 'begun', drank: 'drunk', swam: 'swum', broke: 'broken',
    spoke: 'spoken', chose: 'chosen', forgot: 'forgotten', knew: 'known', threw: 'thrown', drove: 'driven',
    rode: 'ridden', sang: 'sung', stole: 'stolen', fell: 'fallen', grew: 'grown', flew: 'flown',
    hid: 'hidden', shook: 'shaken', woke: 'woken', wore: 'worn', tore: 'torn', froze: 'frozen',
    rang: 'rung', sank: 'sunk', shrank: 'shrunk', blew: 'blown', bit: 'bitten', mistook: 'mistaken',
    undertook: 'undertaken', became: 'become', overcame: 'overcome', forgave: 'forgiven', withdrew: 'withdrawn',
    drew: 'drawn', beat: null, showed: 'shown', sprang: 'sprung'
  };
  D.participleToPast = { seen: 'saw', done: 'did', gone: 'went', begun: 'began', drunk: 'drank', sung: 'sang', swum: 'swam', rung: 'rang', run: null, come: null };

  // past tense -> base form (for "didn't went", "to went")
  D.pastToBase = {
    went: 'go', came: 'come', took: 'take', gave: 'give', ate: 'eat', wrote: 'write', knew: 'know',
    made: 'make', told: 'tell', said: 'say', thought: 'think', bought: 'buy', brought: 'bring', found: 'find',
    began: 'begin', drove: 'drive', spoke: 'speak', broke: 'break', chose: 'choose', forgot: 'forget',
    felt: 'feel', kept: 'keep', sent: 'send', taught: 'teach', caught: 'catch', sold: 'sell',
    understood: 'understand', ran: 'run', swam: 'swim', drank: 'drink', sang: 'sing', wore: 'wear',
    flew: 'fly', grew: 'grow', threw: 'throw', paid: 'pay', heard: 'hear', meant: 'mean', met: null,
    stood: 'stand', sat: 'sit', slept: 'sleep', spent: 'spend', won: 'win', lost: 'lose', became: 'become',
    wanted: 'want', needed: 'need', liked: 'like', tried: 'try', played: 'play', worked: 'work',
    looked: 'look', asked: 'ask', called: 'call', decided: 'decide', finished: 'finish', started: 'start',
    helped: 'help', loved: 'love', moved: 'move', lived: 'live', watched: 'watch', walked: 'walk',
    talked: 'talk', seemed: 'seem', happened: 'happen', passed: 'pass', changed: 'change', studied: 'study',
    cried: 'cry', stopped: 'stop', planned: 'plan', enjoyed: 'enjoy', listened: 'listen', arrived: 'arrive',
    received: 'receive', remembered: 'remember', explained: 'explain', noticed: 'notice', realized: 'realize'
  };

  // base verb -> third-person singular
  D.baseToThird = {
    go: 'goes', do: 'does', want: 'wants', need: 'needs', like: 'likes', make: 'makes', take: 'takes',
    say: 'says', know: 'knows', think: 'thinks', come: 'comes', see: 'sees', look: 'looks', find: 'finds',
    give: 'gives', tell: 'tells', work: 'works', seem: 'seems', feel: 'feels', try: 'tries', leave: 'leaves',
    call: 'calls', run: 'runs', play: 'plays', live: 'lives', believe: 'believes', love: 'loves',
    hate: 'hates', eat: 'eats', write: 'writes', walk: 'walks', talk: 'talks', ask: 'asks', get: 'gets',
    watch: 'watches', study: 'studies', enjoy: 'enjoys', understand: 'understands', mean: 'means',
    keep: 'keeps', start: 'starts', help: 'helps', show: 'shows', hear: 'hears', move: 'moves',
    sleep: 'sleeps', drink: 'drinks', teach: 'teaches', buy: 'buys', speak: 'speaks', agree: 'agrees',
    remember: 'remembers', prefer: 'prefers', wish: 'wishes', hope: 'hopes', expect: 'expects',
    plan: 'plans', learn: 'learns', drive: 'drives', cook: 'cooks', sing: 'sings', read: null, cut: null, put: null
  };

  // ---------- Nouns ----------
  D.uncountablePlurals = {
    informations: 'information', advices: 'advice', furnitures: 'furniture', equipments: 'equipment',
    knowledges: 'knowledge', homeworks: 'homework', luggages: 'luggage', baggages: 'baggage',
    evidences: 'evidence', feedbacks: 'feedback', researches: null, softwares: 'software',
    musics: 'music', trafics: 'traffic', traffics: 'traffic', sceneries: 'scenery', jewelries: 'jewelry'
  };
  D.irregularPlurals = { childs: 'children', tooths: 'teeth', sheeps: 'sheep', fishs: 'fish', mouses: 'mice', deers: 'deer', gooses: 'geese', womans: 'women', mens: 'men', persons: null, foots: 'feet', mans: null };

  // countable plurals that pair with "fewer", not "less"
  D.countablePlurals = ['people', 'things', 'items', 'cars', 'books', 'calories', 'mistakes', 'errors', 'options', 'words', 'days', 'hours', 'minutes', 'years', 'students', 'employees', 'questions', 'problems', 'times', 'ideas', 'choices', 'jobs', 'members', 'users', 'customers', 'cases', 'issues', 'steps', 'pages', 'dollars', 'friends', 'children', 'kids', 'chances', 'opportunities', 'resources', 'tasks', 'meetings', 'emails', 'features', 'bugs', 'points', 'votes', 'sales', 'cookies', 'pieces', 'reasons', 'examples', 'apples', 'servings'];

  // ---------- Adjectives & adverbs ----------
  D.comparatives = ['better', 'worse', 'bigger', 'smaller', 'easier', 'harder', 'faster', 'slower', 'happier', 'sadder', 'larger', 'greater', 'higher', 'lower', 'older', 'younger', 'stronger', 'weaker', 'cheaper', 'smarter', 'nicer', 'longer', 'shorter', 'taller', 'richer', 'poorer', 'busier', 'earlier', 'later', 'simpler', 'safer', 'quicker', 'louder', 'quieter', 'warmer', 'colder', 'hotter', 'closer', 'further', 'farther', 'healthier', 'prettier', 'funnier'];
  D.superlatives = ['best', 'worst', 'biggest', 'smallest', 'easiest', 'hardest', 'fastest', 'slowest', 'happiest', 'largest', 'greatest', 'highest', 'lowest', 'oldest', 'youngest', 'strongest', 'weakest', 'cheapest', 'smartest', 'nicest', 'longest', 'shortest', 'tallest', 'richest', 'simplest', 'safest', 'quickest', 'loudest', 'healthiest', 'prettiest', 'funniest', 'closest'];
  D.badComparatives = { badder: 'worse', baddest: 'worst', gooder: 'better', goodest: 'best', bestest: 'best', funner: 'more fun', funnest: 'most fun', worser: 'worse', worsest: 'worst', littler: 'smaller' };
  D.adjToAdverb = { careful: 'carefully', quiet: 'quietly', quick: 'quickly', slow: 'slowly', safe: 'safely', serious: 'seriously', nervous: 'nervously', honest: 'honestly', bad: 'badly', easy: 'easily', calm: 'calmly', clear: 'clearly', loud: 'loudly', perfect: 'perfectly', proper: 'properly', correct: 'correctly', polite: 'politely', patient: 'patiently', smooth: 'smoothly', efficient: 'efficiently', confident: 'confidently', different: 'differently', regular: 'regularly', terrible: 'terribly', awful: 'awfully', strange: 'strangely' };
  D.adverbVerbs = ['drive', 'drives', 'drove', 'driving', 'speak', 'speaks', 'spoke', 'speaking', 'talk', 'talks', 'talked', 'talking', 'work', 'works', 'worked', 'working', 'act', 'acts', 'acted', 'acting', 'move', 'moves', 'moved', 'moving', 'walk', 'walks', 'walked', 'walking', 'behave', 'behaves', 'behaved', 'behaving', 'answer', 'answered', 'answers', 'think', 'thinks', 'react', 'reacted', 'responded', 'respond', 'wait', 'waited', 'waiting', 'run', 'runs', 'ran', 'running', 'perform', 'performs', 'performed', 'treat', 'treated', 'treats', 'listen', 'listened', 'listens', 'write', 'writes', 'wrote', 'writing', 'eat', 'ate', 'eats', 'sleep', 'slept'];

  // ---------- Word choice ----------
  D.wordy = {
    'in order to': ['to'], 'due to the fact that': ['because'], 'owing to the fact that': ['because'],
    'in light of the fact that': ['because'], 'despite the fact that': ['although'], 'in spite of the fact that': ['although'],
    'at this point in time': ['now', 'currently'], 'at the present time': ['now', 'currently'],
    'at this moment in time': ['now'], 'in the event that': ['if'], 'for the purpose of': ['to', 'for'],
    'in the near future': ['soon'], 'has the ability to': ['can'], 'have the ability to': ['can'],
    'is able to': ['can'], 'are able to': ['can'], 'in close proximity to': ['near'], 'a large number of': ['many'],
    'a majority of': ['most'], 'the majority of': ['most'], 'a sufficient number of': ['enough'],
    'on a daily basis': ['daily'], 'on a weekly basis': ['weekly'], 'on a regular basis': ['regularly'],
    'with regard to': ['about', 'regarding'], 'with respect to': ['about', 'regarding'], 'in regards to': ['about', 'regarding'],
    'in regard to': ['about', 'regarding'], 'in reference to': ['about'], 'in the process of': [''],
    'it is important to note that': [''], 'it should be noted that': [''], 'it is worth noting that': [''],
    'the fact that': ['that'], 'until such time as': ['until'], 'prior to': ['before'], 'subsequent to': ['after'],
    'make a decision': ['decide'], 'made a decision': ['decided'], 'come to a conclusion': ['conclude'],
    'give consideration to': ['consider'], 'take into consideration': ['consider'], 'conduct an investigation': ['investigate'],
    'is in need of': ['needs'], 'are in need of': ['need'], 'in spite of': ['despite'], 'each and every': ['each', 'every'],
    'first and foremost': ['first'], 'whether or not': ['whether'], 'as a matter of fact': ['in fact'],
    'by means of': ['by'], 'in an effort to': ['to'], 'with the exception of': ['except'], 'along the lines of': ['like'],
    'in terms of': ['regarding', 'for'], 'at all times': ['always'], 'in many cases': ['often'],
    'there is no doubt that': ['clearly', 'certainly'], 'the reason why is because': ['because'],
    'the reason is because': ['because'], 'all of the': ['all the'], 'off of': ['off'], 'inside of': ['inside'],
    'outside of': ['outside'], 'could possibly': ['could'], 'might possibly': ['might']
  };
  D.redundant = {
    'absolutely essential': 'essential', 'absolutely necessary': 'necessary', 'past history': 'history',
    'free gift': 'gift', 'end result': 'result', 'final outcome': 'outcome', 'basic fundamentals': 'fundamentals',
    'completely finished': 'finished', 'completely eliminate': 'eliminate', 'advance planning': 'planning',
    'added bonus': 'bonus', 'close proximity': 'proximity', 'future plans': 'plans', 'unexpected surprise': 'surprise',
    'true facts': 'facts', 'join together': 'join', 'repeat again': 'repeat', 'return back': 'return',
    'revert back': 'revert', 'each individual': 'each', 'new innovation': 'innovation', 'past experience': 'experience',
    'personal opinion': 'opinion', 'brief summary': 'summary', 'collaborate together': 'collaborate',
    'combine together': 'combine', 'merge together': 'merge', 'mix together': 'mix', 'still remains': 'remains',
    'sum total': 'total', 'over exaggerate': 'exaggerate', 'exact same': 'same', 'very unique': 'unique',
    'most unique': 'unique', 'ATM machine': 'ATM', 'PIN number': 'PIN', 'reason why': 'reason',
    'plan ahead': 'plan', 'postpone until later': 'postpone', 'small in size': 'small', 'large in size': 'large',
    'red in color': 'red', 'blue in color': 'blue', 'period of time': 'period', 'general consensus': 'consensus',
    'actual fact': 'fact', 'continue on': 'continue', 'empty space': 'space', 'first began': 'began',
    'first started': 'started', 'forward planning': 'planning', 'oral conversation': 'conversation',
    'ask a question': 'ask', 'raise up': 'raise', 'refer back': 'refer', 'circle around': 'circle'
  };
  D.misused = {
    'could care less': "couldn't care less", 'for all intensive purposes': 'for all intents and purposes',
    'nip it in the butt': 'nip it in the bud', 'one in the same': 'one and the same', 'on accident': 'by accident',
    'escape goat': 'scapegoat', 'tow the line': 'toe the line', 'case and point': 'case in point',
    'deep-seeded': 'deep-seated', 'deep seeded': 'deep-seated', 'mute point': 'moot point',
    'statue of limitations': 'statute of limitations', 'peak my interest': 'pique my interest',
    'peaked my interest': 'piqued my interest', 'sneak peak': 'sneak peek', 'baited breath': 'bated breath',
    'free reign': 'free rein', 'hone in on': 'home in on', 'irregardless': 'regardless',
    'wet your appetite': 'whet your appetite', 'make due': 'make do', 'by in large': 'by and large',
    'card shark': null, 'damp squid': 'damp squib', 'extract revenge': 'exact revenge', 'shoe-in': 'shoo-in',
    'shoe in': 'shoo-in', 'butt naked': null
  };
  D.cliches = {
    'at the end of the day': ['ultimately', 'in the end'], 'think outside the box': ['think creatively'],
    'low-hanging fruit': ['easy wins', 'quick wins'], 'in this day and age': ['today', 'now'],
    'last but not least': ['finally', 'lastly'], 'needless to say': [''], 'it goes without saying': [''],
    'avoid it like the plague': ['avoid it at all costs'], 'at the drop of a hat': ['immediately'],
    'better late than never': ['still worthwhile'], 'only time will tell': ['we will see'],
    'easier said than done': ['difficult'], 'a perfect storm': ['a crisis'], 'move the needle': ['make a difference'],
    'touch base': ['talk', 'check in'], 'circle back': ['follow up', 'return to'], 'when all is said and done': ['ultimately'],
    'in a nutshell': ['in short', 'briefly'], 'the bottom line': ['the key point'], 'all walks of life': ['all backgrounds']
  };

  // "very + adjective" -> stronger single word (synonyms)
  D.veryAdj = {
    good: ['excellent', 'great', 'superb'], bad: ['terrible', 'awful', 'dreadful'], big: ['huge', 'enormous', 'massive'],
    large: ['huge', 'massive', 'vast'], small: ['tiny', 'minuscule'], little: ['tiny'], happy: ['delighted', 'thrilled', 'overjoyed'],
    sad: ['miserable', 'heartbroken', 'sorrowful'], tired: ['exhausted', 'drained'], important: ['crucial', 'essential', 'vital'],
    hungry: ['starving', 'ravenous'], cold: ['freezing', 'frigid'], hot: ['scorching', 'sweltering'], scared: ['terrified', 'petrified'],
    afraid: ['terrified', 'fearful'], angry: ['furious', 'livid'], fast: ['rapid', 'swift'], quick: ['rapid', 'swift'],
    slow: ['sluggish'], old: ['ancient', 'aged'], smart: ['brilliant', 'intelligent'], clever: ['brilliant', 'ingenious'],
    beautiful: ['gorgeous', 'stunning'], pretty: ['lovely', 'gorgeous'], ugly: ['hideous'], difficult: ['challenging', 'arduous'],
    hard: ['challenging', 'grueling'], easy: ['effortless', 'simple'], clean: ['spotless', 'immaculate'], dirty: ['filthy'],
    funny: ['hilarious'], quiet: ['silent', 'hushed'], loud: ['deafening', 'thunderous'], rich: ['wealthy', 'affluent'],
    poor: ['destitute', 'impoverished'], sure: ['certain', 'confident'], interesting: ['fascinating', 'compelling'],
    boring: ['tedious', 'dull'], excited: ['thrilled', 'eager'], often: ['frequently'], nice: ['pleasant', 'kind', 'lovely'],
    tasty: ['delicious'], wet: ['soaked', 'drenched'], dry: ['parched', 'arid'], strong: ['powerful', 'robust'],
    weak: ['feeble', 'frail'], busy: ['swamped', 'hectic'], worried: ['anxious', 'distressed'], surprised: ['astonished', 'amazed'],
    bright: ['brilliant', 'dazzling'], dark: ['pitch-black'], short: ['brief'], long: ['lengthy', 'extensive'],
    serious: ['grave', 'severe'], careful: ['cautious', 'meticulous'], different: ['distinct', 'dissimilar'],
    clear: ['obvious', 'evident'], simple: ['basic', 'straightforward'], certain: ['positive'], open: ['transparent'],
    complex: ['intricate'], necessary: ['essential', 'vital'], accurate: ['precise', 'exact'], large_: null
  };

  // "not + adjective" -> antonym
  D.notAntonym = {
    good: ['poor', 'bad'], happy: ['unhappy'], possible: ['impossible'], able: ['unable'], likely: ['unlikely'],
    important: ['unimportant', 'trivial'], clear: ['unclear'], necessary: ['unnecessary'], interested: ['uninterested'],
    honest: ['dishonest'], significant: ['insignificant'], common: ['uncommon', 'rare'], certain: ['uncertain'],
    correct: ['incorrect'], complete: ['incomplete'], relevant: ['irrelevant'], safe: ['unsafe'], many: ['few'],
    often: ['rarely', 'seldom'], fair: ['unfair'], accurate: ['inaccurate'], available: ['unavailable'],
    comfortable: ['uncomfortable'], aware: ['unaware'], legal: ['illegal'], logical: ['illogical'],
    responsible: ['irresponsible'], sufficient: ['insufficient'], visible: ['invisible'], usual: ['unusual'],
    effective: ['ineffective'], efficient: ['inefficient'], consistent: ['inconsistent'], appropriate: ['inappropriate'],
    the_same: null
  };

  // Overused words -> synonyms (for repetition)
  D.thesaurus = {
    good: ['great', 'excellent', 'solid', 'strong'], bad: ['poor', 'weak', 'harmful'], big: ['large', 'major', 'significant'],
    small: ['minor', 'modest', 'little'], important: ['key', 'crucial', 'essential', 'significant'],
    interesting: ['compelling', 'intriguing', 'engaging'], nice: ['pleasant', 'kind', 'enjoyable'],
    great: ['excellent', 'outstanding', 'remarkable'], show: ['demonstrate', 'reveal', 'illustrate'],
    shows: ['demonstrates', 'reveals', 'illustrates'], use: ['employ', 'apply', 'rely on'],
    help: ['assist', 'support', 'aid'], helps: ['assists', 'supports', 'aids'], make: ['create', 'build', 'produce'],
    get: ['obtain', 'receive', 'gain'], think: ['believe', 'consider', 'feel'], problem: ['issue', 'challenge', 'difficulty'],
    problems: ['issues', 'challenges', 'difficulties'], idea: ['concept', 'notion', 'proposal'],
    ideas: ['concepts', 'notions', 'proposals'], change: ['shift', 'adjustment', 'transformation'],
    increase: ['rise', 'growth', 'boost'], improve: ['enhance', 'strengthen', 'refine'],
    different: ['distinct', 'varied', 'diverse'], difficult: ['challenging', 'demanding', 'tough'],
    easy: ['simple', 'straightforward', 'effortless'], happy: ['glad', 'pleased', 'cheerful'], sad: ['unhappy', 'downcast'],
    beautiful: ['lovely', 'stunning', 'attractive'], fast: ['quick', 'rapid', 'swift'], need: ['require'],
    needs: ['requires'], start: ['begin', 'launch'], started: ['began', 'launched'], end: ['finish', 'conclude'],
    said: ['stated', 'explained', 'noted', 'remarked'], says: ['states', 'explains', 'notes'],
    really: ['truly', 'genuinely'], thing: ['item', 'aspect', 'element'], things: ['items', 'aspects', 'elements'],
    many: ['numerous', 'several', 'countless'], believe: ['think', 'feel', 'hold'], amazing: ['remarkable', 'astonishing'],
    awesome: ['impressive', 'excellent'], new: ['fresh', 'recent', 'novel'], way: ['method', 'approach', 'manner'],
    ways: ['methods', 'approaches'], people: ['individuals', 'everyone', 'folks'], very: ['extremely', 'highly'],
    also: ['additionally', 'moreover', 'too'], however: ['but', 'yet', 'still'], get_: null, work: ['effort', 'job', 'task'],
    look: ['appear', 'seem'], looks: ['appears', 'seems'], want: ['wish', 'hope', 'would like'], wants: ['wishes', 'hopes'],
    huge: ['massive', 'enormous'], clear: ['obvious', 'evident'], main: ['primary', 'central', 'chief'], effective: ['useful', 'successful']
  };

  // Plain-language swaps (always on)
  D.plainLanguage = { utilize: 'use', utilizes: 'uses', utilized: 'used', utilizing: 'using', utilization: 'use', facilitate: 'help', facilitates: 'helps', endeavor: 'try', endeavour: 'try' };

  // Formal -> friendly swaps (friendly tone only)
  D.formalWords = {
    commence: 'start', commenced: 'started', ascertain: 'find out', purchase: 'buy', purchased: 'bought',
    assist: 'help', assistance: 'help', inquire: 'ask', enquire: 'ask', subsequently: 'later', henceforth: 'from now on',
    aforementioned: 'this', regarding: 'about', approximately: 'about', demonstrate: 'show', sufficient: 'enough',
    terminate: 'end', obtain: 'get', numerous: 'many', additionally: 'also', furthermore: 'also', moreover: 'also',
    nevertheless: 'still', therefore: 'so', hence: 'so', thus: 'so', require: 'need', requires: 'needs', inform: 'tell',
    individuals: 'people', reside: 'live', attempt: 'try', pertaining: 'about', whilst: 'while', amongst: 'among',
    notwithstanding: 'despite', heretofore: 'until now', kindly: 'please'
  };

  // Informal -> formal swaps (formal tone only)
  D.informalWords = {
    gonna: 'going to', wanna: 'want to', gotta: 'have to', kinda: 'somewhat', sorta: 'somewhat', yeah: 'yes',
    yep: 'yes', nope: 'no', ok: 'acceptable', okay: 'acceptable', stuff: 'material', kids: 'children', guys: 'everyone',
    awesome: 'excellent', cool: 'impressive', super: 'very', totally: 'entirely', pretty: null, lots: 'many',
    'a lot of': 'many', 'lots of': 'many', 'tons of': 'many', 'a bunch of': 'several', 'get rid of': 'eliminate',
    'find out': 'discover', 'figure out': 'determine', 'come up with': 'develop', 'look into': 'investigate',
    'check out': 'examine', 'set up': 'establish', 'go up': 'increase', 'go down': 'decrease', 'put off': 'postpone',
    'deal with': 'address', 'big deal': 'significant issue', 'no worries': 'not a problem', 'thanks': 'thank you',
    'anyways': 'anyway', 'cuz': 'because', 'cos': 'because', 'gimme': 'give me', 'dunno': 'do not know', 'lol': '', 'btw': 'by the way',
    'asap': 'as soon as possible', 'fyi': 'for your information', 'tbh': 'to be honest', 'imo': 'in my opinion'
  };

  D.contractions = {
    "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not',
    "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "haven't": 'have not',
    "hasn't": 'has not', "hadn't": 'had not', "couldn't": 'could not', "wouldn't": 'would not', "shouldn't": 'should not',
    "I'm": 'I am', "I've": 'I have', "I'll": 'I will', "I'd": 'I would', "you're": 'you are', "you've": 'you have',
    "you'll": 'you will', "we're": 'we are', "we've": 'we have', "we'll": 'we will', "they're": 'they are',
    "they've": 'they have', "they'll": 'they will', "it's": 'it is', "that's": 'that is', "there's": 'there is',
    "what's": 'what is', "let's": 'let us', "he's": 'he is', "she's": 'she is', "here's": 'here is', "who's": 'who is'
  };

  // Hedges that weaken persuasive writing
  D.hedges = ['i think that', 'i think', 'i believe that', 'i believe', 'i feel like', 'i feel that', 'in my opinion,', 'in my opinion', 'it seems that', 'it seems like', 'maybe', 'perhaps', 'sort of', 'kind of', 'somewhat', 'probably', 'hopefully', 'i guess', 'i suppose', 'might be able to', 'try to', 'arguably'];
  D.fillers = ['basically', 'actually', 'literally', 'really', 'totally', 'just', 'quite', 'simply', 'definitely', 'honestly', 'seriously', 'certainly'];

  D.days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  D.months = ['january', 'february', 'april', 'june', 'july', 'september', 'october', 'november', 'december'];
  D.properAdjectives = ['english', 'spanish', 'french', 'german', 'italian', 'chinese', 'japanese', 'korean', 'american', 'british', 'canadian', 'mexican', 'european', 'african', 'asian', 'australian', 'indian', 'russian', 'portuguese', 'arabic', 'christmas', 'easter', 'thanksgiving', 'halloween', 'christian', 'muslim', 'jewish', 'buddhist', 'hindu', 'internet'];

  D.stopwords = new Set(('a an the and or but if then than so of to in on at by for with from as is are was were be been being am do does did have has had i me my mine you your yours he him his she her hers it its we us our they them their this that these those there here what which who whom whose when where why how not no nor all any each every some such only own same too very can will just should would could may might must shall also into over under again further once about above below up down out off more most other both few nor s t don now while because until against between through during before after says said one two get got make made like well even much many said').split(' '));

  // Adjectival participles that shouldn't be reported as passive voice
  D.statePastParticiples = new Set(['tired', 'interested', 'excited', 'married', 'located', 'based', 'supposed', 'used', 'concerned', 'involved', 'related', 'scared', 'worried', 'bored', 'pleased', 'surprised', 'confused', 'satisfied', 'disappointed', 'annoyed', 'embarrassed', 'amazed', 'prepared', 'finished', 'done', 'gone', 'closed', 'opened', 'qualified', 'experienced', 'determined', 'dedicated', 'committed', 'convinced', 'allowed', 'required', 'expected', 'known', 'named', 'called', 'born', 'aged', 'advanced', 'detailed', 'complicated', 'crowded', 'limited', 'talented', 'focused', 'motivated', 'organized', 'connected', 'blessed', 'stressed', 'exhausted', 'thrilled', 'shocked', 'frightened', 'overwhelmed', 'impressed', 'inspired', 'relieved', 'excited', 'engaged', 'divorced', 'retired', 'employed', 'unemployed', 'educated', 'skilled', 'licensed', 'certified', 'equipped', 'dressed', 'lost', 'stuck', 'broken', 'drunk', 'sold', 'hurt', 'set', 'given', 'situated', 'devoted', 'entitled', 'obliged', 'acquainted', 'accustomed', 'fed', 'gifted', 'mixed', 'tied', 'covered', 'filled', 'made']);
  D.irregularParticiples = ['written', 'taken', 'given', 'seen', 'done', 'made', 'known', 'shown', 'chosen', 'driven', 'eaten', 'broken', 'spoken', 'stolen', 'forgotten', 'built', 'sent', 'paid', 'held', 'told', 'found', 'brought', 'bought', 'caught', 'taught', 'thought', 'kept', 'left', 'lost', 'meant', 'met', 'read', 'run', 'said', 'sold', 'spent', 'won', 'put', 'cut', 'hit', 'set', 'shut', 'hurt', 'begun', 'drawn', 'thrown', 'grown', 'blown', 'hidden', 'beaten', 'bitten', 'frozen', 'woken', 'worn', 'torn', 'sung', 'understood', 'undertaken', 'overlooked', 'led', 'fed', 'fought', 'heard', 'laid', 'hung'];

  D.subordinators = ['because', 'although', 'though', 'since', 'while', 'whereas', 'unless', 'whenever', 'wherever', 'if', 'when', 'after', 'before', 'until', 'as soon as', 'even though', 'so that', 'in order that'];
  D.introWords = ['however', 'therefore', 'moreover', 'furthermore', 'consequently', 'nevertheless', 'nonetheless', 'meanwhile', 'additionally', 'unfortunately', 'fortunately', 'honestly', 'instead', 'otherwise', 'overall', 'in addition', 'in conclusion', 'for example', 'for instance', 'as a result', 'on the other hand', 'in fact', 'of course', 'in other words', 'in contrast', 'similarly', 'finally', 'firstly', 'secondly', 'thirdly', 'lastly', 'ultimately', 'afterward', 'afterwards', 'luckily', 'sadly', 'surprisingly', 'interestingly', 'personally', 'generally', 'typically', 'clearly', 'obviously'];
  D.conjunctiveAdverbs = ['however', 'therefore', 'moreover', 'furthermore', 'consequently', 'nevertheless', 'nonetheless', 'otherwise', 'meanwhile', 'thus', 'hence', 'instead', 'besides', 'accordingly', 'still'];
  D.subjects = ['i', 'we', 'he', 'she', 'it', 'they', 'you', 'there', 'this', 'that', 'the', 'my', 'our', 'his', 'her', 'their', 'your'];
  D.auxiliaries = new Set(['do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'shall', 'may', 'might', 'must', 'to', 'let', 'make', 'made', 'help', 'helped', 'watch', 'watched', 'saw', 'see', 'hear', 'heard', 'have', 'had', 'feel', 'felt', 'and', 'or', 'nor', "didn't", "doesn't", "don't", "won't", "can't", "couldn't", "wouldn't", "shouldn't", 'not']);
  D.speechVerbs = ['said', 'asked', 'replied', 'shouted', 'whispered', 'yelled', 'exclaimed', 'answered', 'added', 'explained', 'cried', 'called', 'muttered', 'responded', 'continued', 'insisted', 'announced', 'remarked', 'says', 'asks', 'replies', 'told', 'screamed', 'laughed', 'sighed', 'admitted', 'argued', 'suggested'];

  root.GrammarData = D;
})(typeof globalThis !== 'undefined' ? globalThis : this);
