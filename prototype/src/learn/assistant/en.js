// English request rules of the offline helper: matchers only, no texts for the screen.
// assistant.js explains the interface and holds the flow that both languages share.
// The line arrives in lowercase without apostrophes ("what's" → "whats", "driller's" → "drillers").
// English words are short and have many meanings, so most rules look at phrases, not at single words.

const words = (s) => s.split(/\s+/).filter(Boolean);

// Words of a request that do not name equipment.
const COMMANDS = new Set(words(`
  what whats which who whos whose whom where wheres when how hows why is isnt are was were be been being am do does doesnt doing did done can cant could will would shall should may might must
  dont not no yes the a an this that these those it its he she him his her they them their theirs there theres here i im ive id ill me my mine myself you your youre yourself we us our lets
  to of in on at by for from with without into onto inside about as and or but so if then than too also just only really actually exactly please ok okay now today sure
  some any all every each more most much many kind sort type thing things stuff something anything everything
  show find see look looking locate located location point take bring go goes going gone get gets got getting lead leads guide open display view navigate visit reach zoom jump
  tell say explain describe talk teach learn know understand remind mean means meaning call called name named define definition info information detail details description card page story question
  work works working worked used use uses using purpose function role reason need needed needs needing want wanted wanna like try trying let give have has having had make makes made making
  build built consist consists contain contains part parts component components piece pieces anatomy structure constructed assembled
  connected connect connects attached linked joined hooked come comes coming run runs running move moves moving movement travel travels happen happens happening
  start starts started starting begin stop stops turn turns turned switch switches shut close closes closed put set sit change raise raises lower lowers lift lifts rotate rotates spin activate engage
  train training trains trained practice practise practicing practising exercise exercises operate operates operating operated mode handson hands simulate simulation simulator handle
  after before next back previous last again still down up over under behind near beside between above below through out off away around across along other
  big small little large tall short long high low heavy huge red blue green yellow white black gray orange
  main help hi hello hey stored keep keeps kept english russian language languages app application program assistant helper actual actually
  responsible charge care job jobs person check checks checked inspect inspects watch watches monitor monitors maintain maintains`));

// Words that are too general to name something by themselves ("the control ROOM" does, "the room" does not).
const VAGUE = new Set(words(`rig rigs drilling site location area place wellsite man men guy guys people crew worker workers way hand room rooms number line lines end ends head side top bottom
  system systems level volume light lights speed fast weight safety machine machines equipment device unit units building company book day night time control table chair truck work center first second one two`));

const RIG = new Set(['rig', 'rigs', 'drilling', 'site', 'location', 'wellsite', 'area', 'whole', 'entire', 'complete']);

// The last word of the subject names a person: "the mud engineer", but not "the driller's cabin".
const ROLE = /^(drillers?|derrickhands?|derrickm[ae]n|floorhands?|floorm[ae]n|roughnecks?|toolpushers?|pushers?|mechanics?|electricians?|engineers?|welders?|guards?|geologists?|motorm[ae]n|riggers?|storekeepers?|operators?|loggers?|supervisors?|man|hand)$/;

// Words that a question about the way of the mud may contain and still be about the whole loop.
const MUD_LOOP = new Set(words('mud fluid fluids drilling flow flows flowing circulate circulates circulation circulating path route way loop cycle circuit journey surface return returns follow sea'));
const OIL_WAY = new Set(words('oil gas path route way flow flows flowing journey return returns follow platform shore pipeline'));

// Phrases in which a word does not mean what it means elsewhere.
const CLEAN = [
  [/^(well|um|uh|er|so|alright|right|now|ok|okay|hey|and|but) (?=\w)/, ''],
  [/\b(this|that|which|the|another|other) one\b/g, '$1'],
  [/\b(next|previous|last|first|this|tour) stop\b/g, '$1'],
  [/\b(who|what) (controls|drives|powers|handles|operates|runs|checks|watches|inspects|maintains|repairs|fixes|services)\b/g, '$1'],
  [/\bhow (?:do|does|can) (?:the |a )?(?:driller|crew|floorhands?|derrickhand|mechanic) \w+/g, 'who'],
  [/^(where do(?:es)? .*) stand$/, '$1'],
  [/^exit\b/, 'quit'],
  [/\b(i|you|we|they|me|to) (drive|control)\b|^(drive|control)(?= the\b)/g, '$1 operate'],
  [/\b(they|you|we) store\b/g, '$1 keep'],
  [/\b(this|that|these) (piece of )?(equipment|machine|device|unit)$/, '$1'],
  [/\bhands on\b/g, 'handson'],
  [/\bassistant driller/g, 'assistantdriller'],
  [/\bchange (room|house)\b/g, 'changing room'],
  [/\bstands? of (drill )?pipe\b/g, 'stands'],
];

const ACT = '(start|stop|close|open|shut|turn|switch|operate|run|control|drive|repair|fix|replace|change|adjust|set|mix|drill|kill|trip|pull|lower|raise|lift|hoist|assemble|disassemble'
  + '|install|connect|disconnect|make|break|prepare|calculate|handle|use|test|maintain|service|extinguish|put|circulate|pump|cement|activate)';
const QUANTITY = '(pressure|weight|height|depth|length|diameter|size|capacity|speed|temperature|density|rate|load|torque|power|volume|thickness|width)';
const PROCEDURE = new RegExp(`\\bhow (do|can|should|would|must) (i|you|we) ${ACT}\\b|\\bhow to ${ACT}\\b|\\bwhat ((should|must|do) (i|we)|should you|to) do (if|when|in|during|after|before|with|about|to|for|on)\\b`
  + '|\\b(procedures?|instructions?|step by step|steps (to|for|of)|safety rules|emergency)\\b');
const NUMBERS = new RegExp('\\bhow (much|many|heavy|tall|high|deep|long|big|fast|wide|thick|large|powerful|strong|hot|loud|old|far)\\b'
  + '|\\b(specs?|specifications?|characteristics|ratings?|rated|horsepower|psi|gpm|dimensions)\\b'
  + `|\\bwhat(s| is| are)? (the|its|their) (\\w+ ){0,3}${QUANTITY}\\b(?! (gauges?|lines?|relief|sensors?|valves?|end|plant|supply|drives?|control))|\\b(what|which) ${QUANTITY}\\b`);

// At sea: the names of the two installations, and what may stand in a wish to dive or to come up.
const AT_SEA = /^(rigs?|jack|jackups?|up|drilling|production|platforms?|oil|gas|whole|entire|complete|offshore|other|installation)$/;
const UNDER = new Set(['water', 'underwater', 'under', 'below', 'beneath', 'sea', 'surface', 'dive', 'diving', 'waves', 'above', 'up', 'back', 'down', 'out', 'come']);

// Prepared questions (src/learn/questions.js): the first pattern that fits wins. The line is lowercase, without punctuation.
const QUESTIONS = [
  ['mudWeight', /\b(why|what)\b.*\bmud\b.*\b(right|correct|weight|heavy|heavier|light|dense|density)\b|\b(why|what)\b.*\b(weight|density) of the mud\b|\bmud weight\b/],
  ['losses', /\b(mud loss(es)?|lost (mud|circulation)|circulation loss(es)?|losing mud|los(e|ing) (circulation|returns))\b/],
  ['mudWhy', /^(what|whats)( is| does)?( the)?( drilling)? (mud|fluid) (for|do|used for|needed for)$|^why( do| does| is)?( we| you| they| the rig| the crew| it)?( need| use)?( the)?( drilling)? (mud|fluid)( needed| used| important)?$|\b(purpose|function|role) of( the)?( drilling)? (mud|fluid)$/],
  ['drillingRate', /\bwhat\b.*\b(drilling (rate|speed)|rate of penetration)\b.*\b(depends?|mean|means)\b|\bwhat is (the )?rate of penetration\b|\bwhat makes the bit (go )?(faster|slower)\b/],
  ['drilling', /^how (does|do|is|are) (the )?(drilling|wells?|a well|an oil well|you|they|we)( rig)?( being)? (work|works|done|drilled|drill|drill a well|made)$|^how (do|does) (you|they|we|the rig|a rig) drill( a| the)?( well| hole)?$|^what is drilling$/],
  ['cuttings', /^(what are|whats|what is|explain|tell me about)( the)?( drill| rock)? cuttings$/],
  ['kick', /\b(a|well|gas|the) kicks?\b|^(what is |what are |explain )?kicks?$/],
  ['blowout', /\bblow ?outs?\b(?! prevent)/],
  ['cement', /\bcement(ed|ing|s)?\b/],
  ['casing', /^(what|whats|why)\b.*\bcasing\b.*\b(for|needed|do|used)$|^why\b.*\bcasing$|^what is (the )?casing$/],
  ['trip', /\b(a|round) trip\b|\btripping\b|\btrips\b/],
  ['connection', /^(what|whats|explain|tell me about)( is| about)?( a| the)?( pipe)? connections?$|\bmak(e|ing) a connection\b/],
  ['weightOnBit', /\bweight on( the)? bit\b/],
  ['pressureDrop', /\bpressure\b.*\b(falls?|falling|drops?|dropping|decreas\w+|goes down|low)\b|\b(falling|dropping|decreasing|low|loss of)\b.*\bpressure\b/],
  ['pumpPressure', /\bwhy\b.*\bpressure\b|\bpressure\b.*\b(matter|important|tell us|mean)\b/],
  ['tankLevel', /\b(why|what)\b.*\b(tank|pit|mud) levels?\b|\blevels? (in|of) the (mud )?(tanks?|pits?)\b/],
  ['holeCleaning', /\b(hole cleaning|clean(ing|s)? the (hole|well)|clean hole)\b/],
  ['stuckPipe', /\bstuck\b.*\b(pipe|string|bit)\b|\b(pipe|string|bit)\b.*\bstuck\b/],
  ['oilOrigin', /\b(how|where)\b.*\b(oil|gas|petroleum)\b.*\b(form|forms|formed|made|created|originate|come from|comes from)\b|\borigin of (the )?(oil|gas)\b/],
  ['oilLake', /\b(oil|gas)\b.*\b(lakes?|pools?|caves?|caverns?|sponge)\b|\b(lakes?|pools?|caves?|caverns?)\b.*\b(oil|gas)\b/],
  ['directional', /\b(directional|horizontal|deviated|slanted|inclined|curved|sidetrack\w*)\b/],
  ['afterDrilling', /\bafter (the )?(drilling|well is (finished|drilled|ready))\b|\bwhen the well is (finished|ready|done)\b/],
  ['landAndSea', /\b(drilling|rigs?)\b.*\b(at sea|offshore)\b.*\b(different|differ|differs|difference|special)\b|\bdifference between\b.*\b(onshore|offshore|land|sea)\b|\bhow (is|does)\b.*\b(offshore|at sea)\b.*\b(different|differ)\b/],
  ['airGap', /\bwhy\b.*\b(above|out of|over) the (water|waves|sea)\b|\bair gap\b/],
  ['underLoad', /\b(under|below|beneath)\b.*\b(a |the |hanging |suspended )?(loads?|crane|hook)\b.*|\bhanging loads?\b/, /\b(why|stand|walk|nobody|allowed)\b/],
  ['protection', /\b(helmets?|hard ?hats?|protective|ppe|gloves|safety glasses)\b/],
  ['dayAndNight', /\bwhy\b.*\b(at night|night and day|day and night|around the clock|nonstop|non stop)\b|\bwork(ing)? (at night|around the clock|day and night)\b/, /\bwhy\b/],
  ['testing', /\b(test|tests|tested|testing|check|checked)\b.*\b(bops?|preventers?)\b|\b(bops?|preventers?)\b.*\b(tested|testing|checked)\b/, /\bwhy\b/],
  ['realism', /\b(real|realistic|really|accurate|true)\b.*\b(simulator|numbers|values|models?|app|program|thing)\b|\b(simulator|numbers|values|models?|app|program)\b.*\b(real|realistic|accurate|true|correct)\b/],
  ['certificate', /\b(certificates?|diplomas?|certified|licen[cs]es?)\b/],
];

export default {
  clean: (line) => CLEAN.reduce((s, [from, to]) => s.replace(from, to), line).trim(),
  /** Greetings and thanks, wherever they stand. */
  politeness: { greets: /\b(hello|hi|hey|howdy|greetings|good (morning|afternoon|evening|day))( there)?\b/g, thanks: /\b(thanks|thank you|thx)( (very|so) much| a lot)?\b/g },
  isCommand: (t) => COMMANDS.has(t),
  isRig: (t) => RIG.has(t),
  isVague: (t) => VAGUE.has(t) || RIG.has(t),
  isMud: (t) => t === 'mud' || t === 'fluid' || t === 'drilling' || t === 'circulation',
  stationWords: (t) => AT_SEA.test(t),
  stationOf: (tokens) => (tokens.some((t) => /^platform/.test(t)) && !tokens.some((t) => t === 'drilling' || t === 'wellhead') ? 'platform' : tokens.some((t) => /^(rigs?|jack|jackups?|platforms?)$/.test(t)) ? 'rig' : null),
  isPerson: (subject) => ROLE.test(subject[subject.length - 1]) && subject[subject.length - 2] !== 'iron', // the iron roughneck is a machine

  questions: QUESTIONS,

  signs({ line, subject, named }) {
    const is = (re) => re.test(line);
    const asks = is(/^(is|are|was|does|do|did|has|have)\b|\b(what|whats|which|who|whos|whose|where|wheres|when|how|hows|why)\b/);
    const aboutApp = is(/\b(app|application|simulator|program|assistant|helper)\b/);
    const notHere = is(/\b(dont|do not|cant|cannot|not)\b/);
    const english = is(/\benglish\b|английск/);
    const russian = is(/\brussian\b|русск/);
    const tour = is(/\btours?\b|\bexcursion\b|\bwalk me through\b|\bshow me around\b|\bfollow the (mud|fluid|oil|gas)\b|\bget to know the (rig|site|offshore field)\b/);
    const game = is(/\bgames?\b/) || (!asks && is(/\b(play|playing)\b/)) || (is(/\b(find|search)\b/) && subject.length > 0 && subject.every((t) => t === 'equipment'));
    const quiz = is(/\bquiz(zes)?\b|\bexam(s|ination)?\b|\b(test|check|ask|quiz|examine|assess) (me|my|myself)\b|\b(a|the) test\b(?! separator)|^tests?$|\bknowledge (check|test)\b|\bself (check|test|assessment)\b/);
    const wantsStory = is(/\b(what|whats|tell|explain|describe|about|teach|learn|understand|more|details?|information|info|remind)\b|\bhow (does|do|is|are)\b.*\b(work|works|used|function|operate|do)\b/);
    const mud = is(/\b(mud|fluid|circulat\w+)\b/);
    const moves = is(/\b(path|route|way|flows?|flowing|circulat\w+|moves?|moving|travels?|loop|cycle|circuit|journey|gets?|go|goes|going|comes?|returns?)\b/);
    const training = is(/\b(training|practi[cs]e|practi[cs]ing|exercises?|train|handson|operate)\b/);
    const wishes = is(/\b(i want|i would like|id like|let me|can i|could i|may i|i wanna|lets|im ready|i am ready|teach me|i need|(learn|want|like)( how)?) (to )?(operate|run|control|drive|use|try|handle|start|work|play with)\b/);
    const learns = is(/\b(learn|teach me|show me)( how)? to\b/);
    const muffles = is(/\b(quiet|quieter|silence|mute|down)\b/);
    return {
      asks,
      language: named || is(/\brigs?\b/) ? null : english !== russian ? (english !== notHere ? 'en' : 'ru') : is(/\b(change|switch|other|another|different)\b.*\blanguages?\b/) ? 'other' : null,
      repeats: !tour && !game && !quiz && is(/\b(repeat|pardon)\b|\bsay (it |that |this )?again\b|\b(one more time|once more|once again)\b|^again$|\b(did not|didnt) (hear|catch|get) (you|that|it)\b|\b(dont|didnt|do not|did not) understand( that| you)?$|\bwhat did you say\b|\bcome again\b/),
      off: is(/\b(off|mute|stop|disable|without|no|dont|shut|quiet|silence|end|cancel)\b/),
      voice: is(/\b(voice|narrat\w+|aloud|out loud|(stop|start) (talking|speaking|reading)|(dont|do not) (talk|speak|read)|shut up|be quiet|read (it|this|that|to me|the card|the text))\b|^(speak|talk)( to me)?$/),
      sound: !is(/\b(what|whats|why|where)\b/) && is(/\b(sounds?|audio|music|noise|mute|unmute|quiet|quieter|silence|louder)\b|\b(turn it|volume) (up|down)\b|\b(turn|lower|raise)( up| down)? the volume\b/),
      quieter: muffles,
      quits: is(/\b(stop|quit|cancel|enough|finish|finished|abort|never mind|nevermind)\b|\b(im|i am|were|we are) done\b|^(end|close|leave|done)( it| this| that| now| please)*$|\b(end|close|leave|exit) (the |this |my )?(\w+ ){0,3}(tour|game|walk|card|page|window|quiz|exercise|training)\b/),
      slower: is(/\b(slower|slowly|slow down|too fast)\b/) && is(/\b(speak|talk|read|voice|speech|slower|slowly|slow down)\b/) && !named,
      faster: is(/\b(faster|quicker|speed up|too slow)\b/) && is(/\b(speak|talk|read|voice|speech|faster|quicker|speed up)\b/) && !named && !asks,
      // only during an exercise, or about what is on the screen
      screen: is(/\b(on|about) (the|this|my) (screen|page|view|picture)\b|\bwhat am i (looking at|seeing)\b|\bwhat do i see\b|\b(explain|describe|read) (the|this|my) (screen|page|view|picture)\b/),
      now: is(/\bwhat (should|do|must|can|shall|am) i( supposed to)? do( now| next| here| first| then)*$|^(and )?(what|whats) (now|next)$|\bhints?\b|\bi( a)?m (stuck|lost)\b|\bi (do not|dont) know what to do\b|\b(explain|describe|repeat|read|what is|whats)( me)?( again)? (the|this|my) (next )?(step|task|exercise|lesson|goal)\b|\bhelp( me)?$/),
      why: is(/^why( not)?$|\bwhy (did|does|is|was|cant|didnt|doesnt|isnt)( not)? (it|that|this|i)( not)?\b|\bwhat (did i do|have i done|was|is|went|did go) wrong\b|\b(explain|what (is|was)|whats) (the|my) (mistakes?|errors?)\b|\bwas that (right|wrong|correct)\b/),
      exercises: is(/\bexercises?\b/),
      card: is(/\b(card|page|window)\b/),
      // the geological views; which one is named first in the list wins
      rocks: ([['bit', /\b(bit|drill|drilling|cut|cuts|cutting)\b.*\b(rocks?|formations?)\b/], ['hole', /\bwell ?bores?\b|\bopen hole\b|\b(inside|cutaway of|into) the (well|hole)\b|\b(well|hole) from (the )?inside\b|\bcasing shoe\b/], ['anticline', /\banticlines?\b/], ['syncline', /\bsynclines?\b/], ['fault', /\b(normal|geological) faults?\b|\bfault plane\b/],
        ['unconformity', /\bunconformit(y|ies)\b/], ['trap', /\b(oil|gas|petroleum) (and gas )?traps?\b|\breservoirs?\b/], ['core', /\bcores?\b(?! business)|\brock samples?\b/], ['well', /\b(well (path|trajectory|logs?)|logs|trajectory)\b/],
        ['block', /\b(geolog(y|ical)|formations?|rocks?|rock layers|strata|subsurface|underground|cross section|sandstone|limestone|shale|granite)\b|\b(under|below|beneath) the (seabed|seafloor|sea floor|sea bottom)\b/]].find(([, re]) => is(re)) || [null])[0],
      geology: is(/\bgeolog(y|ical)\b|\bunconformit(y|ies)\b|\b(anti|syn)clines?\b|\b(oil|gas) (and gas )?traps?\b|\bformations?\b|\bstrata\b|\bwell (path|trajectory|logs?)\b|\brocks? (under|below|beneath)\b|\brocks?\b.*\b(under|below|beneath) the (rig|surface|ground)\b/),
      tour,
      introduces: false,
      game,
      level: is(/\b(easy|easier|simple|beginner)\b/) ? 'easy' : is(/\b(normal|hard|harder|difficult|medium)\b/) ? 'normal' : undefined,
      walk: !named && is(/\b(walk|walking|stroll|wander|first person|on foot)\b/) && !is(/\bwalk me (to|through)\b/),
      dive: subject.every((t) => UNDER.has(t)) ? (is(/\b(surface|above( the)? (water|waves)|come up|go up|back up|out of the water)\b/) ? 'up' : is(/\b(dive|diving|under ?water|(under|below|beneath) the (water|sea|surface|waves))\b/) ? 'down' : null) : null,
      sets: is(/\b(switch|turn|change|set|make)\b/),
      night: is(/\b(night|nighttime|dark|darker)\b/) && !is(/\b(too dark|good night)\b/),
      day: is(/\b(day|daytime|daylight|morning|sunlight|too dark)\b/),
      quiz,
      mud,
      oil: is(/\b(oil|gas)\b/),
      oilWay: moves && subject.length > 0 && subject.every((t) => OIL_WAY.has(t)) && is(/\b(oil|gas)\b/),
      mudLoop: mud && moves && subject.every((t) => MUD_LOOP.has(t)),
      numbers: is(NUMBERS),
      procedure: is(PROCEDURE) && !learns && !aboutApp,
      training,
      trains: (training && !asks) || is(/\bhow (do|can) i (train|practi[cs]e)\b|\bhave a go (at|with|on)\b/) || (learns && training) || (wishes && !aboutApp && (Boolean(named) || is(/\b(it|this|that|them)\b/))),
      pointsAt: is(/\b(it|this|that|them)\b(?! (training|exercise|practice|mode))/),
      controls: !asks && is(/^((please|can you|could you|will you|would you|just|go ahead and) )*(start|stop|turn|switch(?! to)|shut|close|raise|lower|lift|activate|engage|run|rotate|spin|kill)\b/),
      opens: !asks && is(/\bopen\b/),
      console: !asks && is(/\b(sit|sitting|seat|get|go)( me)?( down)? (at|behind|to|in) the (drillers )?(console|controls|chair|panel)\b|\b(at|behind) the (drillers )?(console|controls)\b|\btake (over )?the (controls|console)\b/),
      inside: !asks && is(/\b(inside|into|enter|step in|go in)\b/),
      whole: !named && is(/\boverview\b|\b(whole|entire|complete) (drilling )?(rig|site|location|place|thing)\b|\bbig picture\b|\bfrom (above|the top|the air|afar|far away)\b|\bbirds eye\b|\b(top|general|aerial) view\b|\bzoom (all the way )?out\b|\b(show|see) (me )?everything\b|^explore\b|\bwhere am i\b|\bwhat(s| is) this place\b/),
      shows: is(/\b(show|see|view|look at)\b/),
      next: is(/\b(next(?! to)|skip|continue|forward|onwards?|proceed)\b|\b(go|move|moving|carry|keep) (on|going|moving)\b|^(lets go|go|ready|im ready)( now| please)?$/),
      back: is(/\b(back|previous|return|backwards?)\b/),
      help: is(/\bhelp\b|\bwhat can (i|you|we) (do|ask|say|tell|show|practi[cs]e|operate|train|learn)\b|\bwhat should i (say|ask)\b|\bwhat (should|do|can) i do( now| next| first| here)*$|\bwhat do you (do|know)\b|\bwho are you\b|\b(whats|what is) your name\b|\bwho made you\b|\bwhat are you\b|\bcommands\b/) || (aboutApp && asks),
      wantsShow: is(/\bwhich way\b|\b(show|find|where|wheres|locate|take|bring|lead|open|point (to|out|at)|navigate|visit|look (at|for|like)|looking (at|for)|go to|get to|walk me to|walk to|guide me|jump to|display|view|zoom in)\b|\bsee (the|a|it|that|this|where|how)\b/),
      wantsStory,
      who: is(/\b(who|whos|whose|whom)\b/),
      connects: is(/\b(connected|connects?|attached|linked|joined|hooked up|leads? to|feeds?)\b/) || (is(/\bwhere\b/) && is(/\b(go|goes|going|come|comes|flow|flows|lead|leads|run|runs|end up)\b/)) || (is(/\bwhats?\b/) && is(/\b(after|before)\b/)),
      purpose: is(/\bwhy\b|\bwhats?\b.* for\b|\b(purpose|function|role|reason|point) of\b|\b(its|the) (purpose|function|role|reason)\b|\bused for\b|\bneeded\b|\bdo(es)? (we|you|they|i|it|the rig) need\b/),
      parts: is(/\b(components|made (of|up|from)|consists? of|(what is|whats) inside|inside (of )?(it|this|the)|built|constructed|assembled|structure|anatomy)\b/),
      partWord: is(/\bparts?\b/),
    };
  },
};
