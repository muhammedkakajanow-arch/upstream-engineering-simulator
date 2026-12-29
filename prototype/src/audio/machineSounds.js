// What a machine lets one hear when something happens in a training lesson (ROADMAP 1h.7a): the message of the lesson
// model leads to a kind of sound, src/audio/ambience.js makes it. Synthesised, no recording of a real machine and no
// noise level. ILLUSTRATIVE (Class C).
export const MACHINE_SOUND = {
  hoist: {
    brakeOn: 'air', brakeOff: 'air', hardStop: 'strike', limitCrown: 'air', limitFloor: 'air', landsOnPipe: 'seat', restsInSlips: 'seat',
    slipsSet: 'slips', slipsPulled: 'slips', connects: 'motor', disconnects: 'motor',
  },
  connection: {
    linksOut: 'air', linksIn: 'air', standThere: 'seat', closesOnStand: 'latch', closesOnString: 'latch', closesEmpty: 'latch', elevatorOpens: 'latch',
    stabbed: 'seat', stabHard: 'strike', wrenchComes: 'motor', wrenchGoes: 'motor', spinning: 'rollers', tightening: 'pull', tight: 'latch',
    elevatorStops: 'air', wrenchStops: 'air', shutStops: 'air', standStops: 'strike',
  },
  solids: {
    desanderStarts: 'motor', desilterStarts: 'motor', opensWider: 'latch', opensLess: 'latch', conesCleaned: 'wash', plugs: 'air', sandPlugs: 'air',
    bowlStarts: 'windUp', bowlStops: 'windDown', feedStarts: 'latch', feedStops: 'latch', trips: 'strike', packs: 'strike', flushed: 'wash',
  },
  manifold: { narrower: 'latch', wider: 'latch', handTakes: 'seat', farTakes: 'seat', lineShut: 'seat', middleShut: 'seat', noWay: 'strike', toTheEnd: 'strike', plugs: 'air', toFlare: 'air' },
  hopper: {
    maskOn: 'latch', pumpStarts: 'windUp', pumpStops: 'windDown', gateOpens: 'latch', gateWide: 'latch', gateLess: 'latch', gateShuts: 'seat', bariteIn: 'pour', clayIn: 'pour', shakes: 'rollers', loosens: 'rollers',
    waterRuns: 'wash', waterStops: 'latch', cupTaken: 'wash', blocks: 'strike', paste: 'strike', clears: 'wash', runsOver: 'wash',
  },
  separator: {
    inletOpens: 'latch', inletCloses: 'seat', wellOpens: 'latch', wellCloses: 'seat', chokeWider: 'latch', chokeNarrower: 'latch', stops: 'strike', released: 'latch',
    tripPressure: 'strike', tripLevel: 'strike', tripOil: 'strike', tripWater: 'strike', pressureHigh: 'air', ready: 'latch', runsOver: 'wash', testDone: 'latch',
  },
  export: {
    suctionOpens: 'latch', suctionShuts: 'seat', ventOpens: 'air', ventShuts: 'latch', airGone: 'wash', starts: 'windUp', stops: 'windDown', noGrip: 'air', outWider: 'latch', outNarrower: 'latch', outShut: 'seat',
    checkHolds: 'seat', turnsBack: 'rollers', starves: 'rollers', shakes: 'rollers', tripDry: 'strike', tripHot: 'strike', breaks: 'air', toFirst: 'latch', toSecond: 'latch', compares: 'latch',
  },
  wells: {
    pumpRuns: 'motor', pumpStops: 'latch', oilReady: 'latch', oilLow: 'buzzer', deepOpens: 'latch', deepShuts: 'seat', deepFollows: 'seat', masterOpens: 'latch', masterShuts: 'seat', masterFollows: 'seat', wingOpens: 'latch', wingShuts: 'seat',
    chokeWider: 'latch', chokeNarrower: 'latch', chokeShut: 'seat', mainOpens: 'latch', mainShuts: 'seat', testOpens: 'latch', testShuts: 'seat', flowStarts: 'wash', flowStops: 'latch', closesUp: 'rollers', clears: 'wash', injectStarts: 'motor', injectStops: 'latch',
    pressureHigh: 'buzzer', pressureLow: 'buzzer', tripHigh: 'strike', tripLow: 'strike', springsShut: 'strike', stops: 'strike', released: 'latch', ready: 'latch',
  },
  compressor: {
    oilStarts: 'motor', oilStops: 'latch', inletOpens: 'latch', inletShuts: 'seat', outletOpens: 'latch', outletShuts: 'seat', wider: 'latch', narrower: 'latch', backShut: 'seat', starts: 'windUp', stops: 'windDown', passes: 'rollers',
    fanStarts: 'motor', fanStops: 'latch', drainsItself: 'wash', drainOpens: 'wash', drainShuts: 'latch', blowsThrough: 'air', swings: 'strike', flares: 'air', calms: 'latch', seen: 'latch', released: 'latch',
    levelHigh: 'buzzer', getsHot: 'buzzer', oilLow: 'buzzer', bearingWarm: 'buzzer', flowLow: 'buzzer', tripLevel: 'strike', tripHot: 'strike', tripOil: 'strike', tripBearing: 'strike', tripFlow: 'strike',
  },
  power: {
    starts: 'windUp', stops: 'windDown', joins: 'seat', firstOn: 'seat', leaves: 'latch', quicker: 'latch', slower: 'latch', tripOver: 'strike', tripBack: 'strike', tripHot: 'strike', goesDark: 'windDown',
    pumpsUp: 'motor', pumpsDown: 'latch', topOn: 'motor', topOff: 'latch', lightsOn: 'latch', lightsOff: 'latch', driveStops: 'strike', holds: 'air',
  },
  safety: {
    warns: 'buzzer', confirms: 'siren', fireSeen: 'siren', sirenOn: 'siren', sirenOff: 'latch', quiets: 'latch', resets: 'latch', starts: 'air', plantStops: 'windDown', ventOpens: 'air', ventShuts: 'seat',
    waterItself: 'wash', waterOpens: 'wash', waterShuts: 'seat', pumpItself: 'windUp', pumpStarts: 'windUp', pumpStops: 'windDown', burnsOut: 'wash',
  },
  muster: {
    alarm: 'siren', tagTurned: 'latch', reported: 'latch', searching: 'latch', visitorKnown: 'latch', gripeOff: 'strike', boatFree: 'strike', gripeOn: 'latch', boatHeld: 'latch', engineStarts: 'windUp', engineStops: 'windDown',
    hatchShuts: 'seat', hatchOpens: 'seat', lowers: 'rollers', holds: 'seat', brakeRests: 'latch', swims: 'wash', hoists: 'motor', atTop: 'seat', hoistStops: 'latch', hooksOpen: 'strike', hooksShut: 'latch', sails: 'wash',
  },
  helideck: {
    calls: 'latch', craneStops: 'windDown', craneAgain: 'motor', foamOpens: 'wash', foamShuts: 'seat', redLights: 'latch', redDark: 'latch', windTold: 'latch', lands: 'latch', staysAway: 'latch', calledOff: 'buzzer', pilotTurns: 'buzzer', windFelt: 'buzzer', blownAway: 'wash',
    onDeck: 'seat', signGiven: 'latch', wedgesLie: 'strike', comeOut: 'rollers', allIn: 'rollers', takesOff: 'windUp',
  },
  closing: {
    pumpStarts: 'motor', airHelps: 'air', annularGoes: 'air', annularBack: 'air', pipeGoes: 'air', pipeBack: 'air', blindGoes: 'air', blindBack: 'air',
    annularShut: 'seat', pipeShut: 'seat', blindShut: 'seat', pumpsStop: 'latch',
  },
};
/** Kind of sound for a message of a lesson, or null. `from`: modules whose messages this one shares (its `textFrom`). */
export function soundOf(moduleId, key, from = []) {
  for (const id of [moduleId, ...from]) if (MACHINE_SOUND[id] && MACHINE_SOUND[id][key]) return MACHINE_SOUND[id][key];
  return null;
}
/** The sounds of the messages since the last look, oldest first, each kind once. comments: newest first, as in the view of a lesson. */
export function soundsSince(lastId, comments, moduleId, from) {
  const out = [];
  for (const c of [...comments].reverse()) { const s = c.id > lastId ? soundOf(moduleId, c.key, from) : null; if (s && !out.includes(s)) out.push(s); }
  return out;
}
