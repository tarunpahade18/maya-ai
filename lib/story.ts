import AsyncStorage from '@react-native-async-storage/async-storage';

export interface StoryCastMember {
  id: string;
  name: string;
  role: string;
  color: string;
  initials: string;
}

export interface StoryLine {
  from: string;
  text: string;
  kind?: 'message' | 'narration';
}

export interface StoryChoice {
  text: string;
  next: string;
}

export interface StoryScene {
  id: string;
  lines: StoryLine[];
  choices?: StoryChoice[];
  reactions?: StoryLine[];
  ending?: { title: string; note: string };
}

export interface StoryScenario {
  id: string;
  title: string;
  groupName: string;
  tagline: string;
  description: string;
  emoji: string;
  accent: string;
  time: string;
  cast: StoryCastMember[];
  start: string;
  scenes: Record<string, StoryScene>;
  reactions: StoryLine[];
}

export interface StorySession {
  scenarioId: string;
  sceneId: string;
  log: StoryLine[];
  updatedAt: number;
  ended?: boolean;
}

export const NARRATOR: StoryCastMember = {
  id: 'narrator',
  name: 'Narrator',
  role: 'Voice of the story',
  color: '#B9B4A0',
  initials: 'N',
};

const n = (text: string): StoryLine => ({ from: 'narrator', text, kind: 'narration' });
const say = (from: string, text: string): StoryLine => ({ from, text });

export const STORY_SCENARIOS: StoryScenario[] = [
  {
    id: 'midnight-train',
    title: 'The Midnight Train',
    groupName: 'the last train',
    tagline: "You boarded the last train. The doors won't open.",
    description:
      'Two strangers know more about this line than they should. The 12:07 only runs once a night — and this time, it stopped for you.',
    emoji: '\u{1F319}',
    accent: '#F2EE9B',
    time: '12:07 AM',
    cast: [
      { id: 'aiko', name: 'Aiko', role: 'The regular', color: '#7FB3D5', initials: 'A' },
      { id: 'ren', name: 'Ren', role: 'The one who warned you', color: '#C8A2C8', initials: 'R' },
    ],
    start: 'start',
    reactions: [
      say('aiko', 'wait — say that again? the signal ate half of it.'),
      say('ren', 'Keep your voice down. The conductor listens.'),
      say('aiko', "ok but that's actually kind of a good point."),
      say('ren', "We don't have time for this. But fine. Continue."),
      say('aiko', 'saving that message. no reason. just saving it.'),
      say('ren', 'The train does not care what you meant. Only what you said.'),
    ],
    scenes: {
      start: {
        id: 'start',
        lines: [
          n('The last train doors slide shut with a soft, final click. Your phone buzzes — an unknown group chat pulls you in.'),
          say('aiko', "oh thank god. another person. you're on the 12:07, aren't you?"),
          say('ren', "Don't answer that. First — don't look out the window."),
        ],
        choices: [
          { text: 'Where is this train going?', next: 'where' },
          { text: 'Who are you people?', next: 'who' },
          { text: "I'm looking out the window.", next: 'window' },
        ],
      },
      where: {
        id: 'where',
        lines: [
          say('aiko', "Nobody knows. It only shows up at 12:07. I've checked the timetable a thousand times."),
          say('ren', "It goes where you're needed. That's the problem."),
          n('The carriage lights flicker. For a heartbeat, every seat looks occupied.'),
        ],
        choices: [
          { text: "I didn't ask to be needed.", next: 'needed' },
          { text: 'How do I get off this thing?', next: 'exit' },
        ],
      },
      who: {
        id: 'who',
        lines: [
          say('aiko', "Aiko. I've been riding for three months. My stop never came."),
          say('ren', 'Ren. Longer than her. I keep people from doing something stupid.'),
          n("Aiko's typing bubble appears, disappears, appears again."),
          say('aiko', 'Ren, tell them about the mirrors.'),
        ],
        choices: [
          { text: 'Three months? What do you eat?', next: 'needed' },
          { text: 'What mirrors?', next: 'mirror' },
        ],
      },
      window: {
        id: 'window',
        lines: [
          n('You lean toward the glass. The reflection shows the carriage behind you — completely empty. Then someone in that reflection turns its head.'),
          say('ren', 'I told you not to look.'),
          say('aiko', "ren. they're new. be nice."),
        ],
        choices: [
          { text: 'Who is standing behind me?', next: 'behind' },
          { text: "I'm pulling the emergency handle.", next: 'exit' },
        ],
      },
      needed: {
        id: 'needed',
        lines: [
          say('aiko', "There's a vending machine that makes the best melon soda. You learn to survive."),
          say('ren', "The train doesn't take passengers. It takes unfinished things. Regrets. People about to give up."),
          n('A chime rings. The announcement board flickers to life: YOMIBASHI — NEXT STOP.'),
        ],
        choices: [
          { text: 'Show me the rest of the train.', next: 'carriage' },
          { text: 'Get me off at the next stop.', next: 'threshold' },
        ],
      },
      mirror: {
        id: 'mirror',
        lines: [
          say('ren', "The windows don't show this carriage. They show the one you left behind. Or the one you're heading toward."),
          say('aiko', "Mine shows my old apartment. The light's still on. My little sister still waits up."),
          n('The announcement chimes. YOMIBASHI — NEXT STOP.'),
        ],
        choices: [
          { text: 'What does my window show?', next: 'behind' },
          { text: 'Tell me about your sister.', next: 'aiko_home' },
        ],
      },
      behind: {
        id: 'behind',
        lines: [
          n("You turn. There's nothing behind you. In the glass, though, a figure in a grey coat raises one hand — a wave, or a warning."),
          say('ren', "That's the conductor. He only appears when someone's about to choose."),
          say('aiko', "choose fast. the stop's coming up."),
        ],
        choices: [
          { text: 'I want to meet the conductor.', next: 'conductor' },
          { text: 'Then I choose to get off.', next: 'threshold' },
        ],
      },
      exit: {
        id: 'exit',
        lines: [
          say('aiko', 'The emergency handle opens the doors between carriages. Not the outside. There is no outside yet.'),
          say('ren', "There will be, in about two minutes. Yomibashi. Your stop, whether you want it or not."),
          n('The train begins to slow. Outside, a platform assembles itself out of darkness.'),
        ],
        choices: [
          { text: 'Wait. Show me what else is on this train.', next: 'carriage' },
          { text: 'Get me to the doors.', next: 'threshold' },
        ],
      },
      carriage: {
        id: 'carriage',
        lines: [
          n('You push through to the first carriage. It smells of rain and old paper. Every seat is occupied by someone asleep with their eyes open.'),
          say('aiko', "don't wake them. they're remembering."),
          say('ren', 'The conductor keeps a ledger at the front. Names, stops, reasons.'),
        ],
        choices: [
          { text: "Let's read the ledger.", next: 'ledger' },
          { text: "Aiko, what's your reason?", next: 'aiko_home' },
        ],
      },
      ledger: {
        id: 'ledger',
        lines: [
          n('The ledger is warm. Rows of names, each with a single word beside it: LONELY. GUILTY. TIRED. AFRAID.'),
          say('aiko', "please don't look at mine."),
          say('ren', 'Yours is near the bottom of tonight\u2019s page. Written in fresh ink.'),
        ],
        choices: [
          { text: "What's beside my name?", next: 'ticket' },
          { text: 'Aiko, show me yours.', next: 'aiko_home' },
        ],
      },
      aiko_home: {
        id: 'aiko_home',
        lines: [
          say('aiko', "my sister waits up. i take the 12:07 every night because the last normal train is too early for my shift. one night it didn't stop at my station."),
          say('ren', 'The train mistook her for someone who wanted to disappear.'),
          say('aiko', "i don't. i really don't. i just want to go home."),
        ],
        choices: [
          { text: "We'll get you home.", next: 'promise' },
          { text: 'Tell me about Ren.', next: 'ren_story' },
        ],
      },
      ren_story: {
        id: 'ren_story',
        lines: [
          say('ren', "I had a brother on this line. He got off at a stop that doesn't exist. I've been riding to find it ever since."),
          say('aiko', 'he keeps people from doing something stupid because he did.'),
          say('ren', "That's one way to put it."),
        ],
        choices: [
          { text: "We'll find your stop.", next: 'promise' },
          { text: "Then let's ask the conductor.", next: 'conductor' },
        ],
      },
      promise: {
        id: 'promise',
        lines: [
          n('The three of you sit in the flickering carriage. Somewhere, a vending machine hums the tune to a lullaby.'),
          say('aiko', "promise we don't leave each other on this train."),
          say('ren', 'Promises are how the conductor finds you.'),
          say('aiko', 'then say it quietly.'),
        ],
        choices: [
          { text: 'I promise.', next: 'conductor' },
          { text: 'Promises are just words.', next: 'threshold' },
        ],
      },
      conductor: {
        id: 'conductor',
        lines: [
          n('The conductor is waiting between carriages: grey coat, no face to speak of, a ticket punch shaped like a crescent moon.'),
          n('He speaks without moving his mouth. ONE SEAT OPENS AT THE NEXT STOP. ONE PASSENGER MAY LEAVE.'),
          say('ren', "That's new. It's never been generous before."),
        ],
        choices: [
          { text: 'Who gets the seat?', next: 'bargain' },
          { text: 'I want to see the ledger.', next: 'ticket' },
          { text: 'No one leaves. We find another way.', next: 'threshold' },
        ],
      },
      bargain: {
        id: 'bargain',
        lines: [
          n('The conductor holds up a single brass ticket. It bears your name.'),
          say('aiko', "don't you dare."),
          say('ren', 'Choose fast. The train hates indecision.'),
        ],
        choices: [
          { text: 'Take Aiko home.', next: 'ending_aiko' },
          { text: "Take Ren to his brother's stop.", next: 'ending_ren' },
          { text: "Take both. I'll stay in their place.", next: 'ending_sacrifice' },
        ],
      },
      ticket: {
        id: 'ticket',
        lines: [
          n('The ledger page shows your name, and beside it: UNDECIDED. The conductor watches you with no eyes at all.'),
          n('In the margin, in handwriting that looks like yours: I DO NOT HAVE TO RIDE FOREVER.'),
          say('aiko', 'did you write that?'),
          say('ren', 'The train shows you what you already know.'),
        ],
        choices: [
          { text: 'Tear out my page.', next: 'threshold' },
          { text: "Give me the conductor's coat.", next: 'ending_conductor' },
        ],
      },
      threshold: {
        id: 'threshold',
        lines: [
          n('The platform of Yomibashi assembles out of the dark, one lamp at a time. The doors sigh open.'),
          say('aiko', 'Whatever you choose — thank you for talking. It gets quiet in here.'),
          say('ren', "Clock's running. Decide."),
        ],
        choices: [
          { text: 'Both of you — come with me.', next: 'ending_dawn' },
          { text: "I'll stay one more stop.", next: 'ending_ride' },
          { text: "Conductor. I'll take the job.", next: 'ending_conductor' },
        ],
      },
      ending_aiko: {
        id: 'ending_aiko',
        lines: [
          n("You press the ticket into Aiko's hand. She's still apologising as the doors close on her."),
          say('aiko', "i'll leave the porch light on. for whenever you get back."),
          say('ren', "She'll wait up. She's good at that."),
          n('The train moves on. Your name stays on the ledger, but the page feels lighter.'),
        ],
        ending: {
          title: 'Porch Light',
          note: "You gave your seat away. Somewhere behind you, a sister stops waiting alone — and a light stays on for you.",
        },
      },
      ending_ren: {
        id: 'ending_ren',
        lines: [
          n('Ren takes the ticket like it might burn him. The train slows at a station with no name and a boy on the platform who looks exactly like him.'),
          say('ren', "I've been looking for you for six years."),
          say('aiko', "go. we'll cover the fare."),
          n("The doors close. Aiko is crying. You realise you're smiling."),
        ],
        ending: {
          title: 'The Missing Stop',
          note: 'You gave a stranger his brother back. The ledger will remember that longer than it remembers your name.',
        },
      },
      ending_sacrifice: {
        id: 'ending_sacrifice',
        lines: [
          n('You tear the ticket in half and give one half to each of them. The conductor tilts his head — the first surprise he has ever shown.'),
          say('aiko', 'no. no, take it back.'),
          say('ren', "We don't leave people. That's the whole point."),
          n("But the doors are already open, the platform is warm, and they're holding each other's hands, and you're waving."),
        ],
        ending: {
          title: 'Fare Paid',
          note: 'They got home. You became the reason the train keeps running. Some stories end with a wave.',
        },
      },
      ending_conductor: {
        id: 'ending_conductor',
        lines: [
          n('The grey coat fits better than it should. The ticket punch is warm in your pocket.'),
          say('aiko', "you're really staying?"),
          say('ren', 'Then we ride with you. One more night.'),
          n('The 12:07 hums awake. Somewhere down the line, someone lonely is about to hear a chime.'),
        ],
        ending: {
          title: 'The New Conductor',
          note: 'You took the coat and gave the dark a schedule. Riders will remember your voice, even if they never learn your name.',
        },
      },
      ending_dawn: {
        id: 'ending_dawn',
        lines: [
          n("You step onto the platform and hold the door. Aiko hesitates — then laughs, and jumps. Ren follows, hands in his pockets, pretending he wasn't scared."),
          say('aiko', 'Morning. Real morning. I can smell the bakery on the corner!'),
          say('ren', "Two months from now, we're going to argue about who gets the good bed."),
          n('The 12:07 leaves without you. For the first time, its windows show only dark, empty seats — no one waiting to be saved.'),
        ],
        ending: {
          title: 'The Dawn Stop',
          note: "You got off the midnight train, and you didn't get off alone. Some routes only run once.",
        },
      },
      ending_ride: {
        id: 'ending_ride',
        lines: [
          n('The doors close. Aiko whoops. Ren actually smiles.'),
          say('aiko', "Next stop: anywhere. I'll make snacks."),
          say('ren', 'For the record, I voted for the platform.'),
          n("The train dives back into the dark. Your phone's map gives up and displays a single word: ONWARD."),
        ],
        ending: {
          title: 'Ride On',
          note: 'You stayed. The night is long, but you have company now. The 12:07 hums a tune you almost remember.',
        },
      },
    },
  },
  {
    id: 'star-festival',
    title: 'Festival of Falling Stars',
    groupName: 'fireworks squad',
    tagline: 'Seven minutes until the last firework. Make a wish that counts.',
    description:
      'You lost your friends in the festival crowd. Luna says the stars are arguing over which wish to grant — and words will be taken literally tonight.',
    emoji: '\u{1F386}',
    accent: '#FF6B9D',
    time: '8:42 PM',
    cast: [
      { id: 'sakura', name: 'Sakura', role: 'The one who lost her charm', color: '#FF6B9D', initials: 'S' },
      { id: 'kaito', name: 'Kaito', role: 'The calm in the crowd', color: '#4ECDC4', initials: 'K' },
      { id: 'luna', name: 'Luna', role: 'The one who hears stars', color: '#9B59B6', initials: 'L' },
    ],
    start: 'start',
    reactions: [
      say('sakura', 'wait type that again, the crowd is SO loud.'),
      say('kaito', "I'm reading between the lines and I don't like it. Keep going."),
      say('luna', "The stars are listening. Don't waste words."),
      say('sakura', 'hold on hold on. okay. continue.'),
      say('kaito', 'That is either the smartest or the loudest thing you have said tonight.'),
      say('luna', 'The sky just shifted. It heard that.'),
    ],
    scenes: {
      start: {
        id: 'start',
        lines: [
          n('The summer festival is loud and golden. You got separated at the takoyaki stand. Your phone lights up: FIREWORKS SQUAD.'),
          say('sakura', 'WHERE ARE YOU. the last firework is in 7 minutes and I lost my lucky charm.'),
          say('kaito', 'She means the glass fox. It fell off her wrist somewhere between the goldfish stall and the bridge.'),
          say('luna', "I can hear the stars arguing. They're deciding which wish to grant."),
        ],
        choices: [
          { text: "I'll help find the charm.", next: 'charm' },
          { text: 'Where exactly are you all?', next: 'bridge' },
          { text: 'Luna… the stars are arguing?', next: 'stars' },
          { text: "I'll check the goldfish stall.", next: 'goldfish' },
        ],
      },
      goldfish: {
        id: 'goldfish',
        lines: [
          n('The goldfish stall is a wall of orange light. A boy with a paper scoop is losing badly. Something glass glints in the water.'),
          say('sakura', 'WAIT. is that my fox? in the tank?'),
          say('kaito', "Sakura, it's a goldfish. It just looks smug."),
          say('luna', 'The fox is not in the water. But the water is listening.'),
        ],
        choices: [
          { text: 'Reach in and grab it.', next: 'charm' },
          { text: 'Follow the lanterns instead.', next: 'procession' },
        ],
      },
      charm: {
        id: 'charm',
        lines: [
          say('sakura', "you're the best. it's a tiny fox, orange, it squeaks when you shake it."),
          say('kaito', 'Meet at the bridge. We can retrace from there.'),
          n("Somewhere behind the crowd, a glass fox squeaks faintly. Then a fortune-teller's stall goes quiet."),
        ],
        choices: [
          { text: 'I heard it — near the fortune stall.', next: 'procession' },
          { text: 'Go straight to the stall.', next: 'stall' },
        ],
      },
      bridge: {
        id: 'bridge',
        lines: [
          say('kaito', 'North bridge, under the red lanterns. I\'m holding spots at the railing.'),
          say('sakura', 'bring your wishes. luna says the last firework is the one that carries them.'),
          n('The bridge is packed. Kaito waves both arms. Luna is staring straight up, frowning.'),
        ],
        choices: [
          { text: "I'm coming, don't leave without me.", next: 'procession' },
          { text: "What's Luna staring at?", next: 'stars' },
        ],
      },
      stars: {
        id: 'stars',
        lines: [
          say('luna', "The stars are not constellations tonight. They're listeners. They lean in close before the last firework."),
          say('sakura', "that's either beautiful or terrifying. kaito, which is it?"),
          say('kaito', "Both. That's why we're making wishes carefully."),
        ],
        choices: [
          { text: 'What are you, Luna?', next: 'sky' },
          { text: "Let's find that charm first.", next: 'stall' },
        ],
      },
      procession: {
        id: 'procession',
        lines: [
          n('The crowd carries you past goldfish scoopers and steam. A paper lantern bumps your shoulder. On it, someone has written: DO NOT LOOK UP ALONE.'),
          say('sakura', "that's not creepy at all. kaito, did you write that?"),
          say('kaito', "I wish. My handwriting isn't that good."),
          say('luna', 'the lantern knows your name. that is rare.'),
        ],
        choices: [
          { text: 'Find the fortune stall.', next: 'stall' },
          { text: 'Look up.', next: 'sky' },
        ],
      },
      stall: {
        id: 'stall',
        lines: [
          n("The fortune-teller's stall is lit by candles that don't flicker. Sakura squeezes the glass fox. Its tiny eyes track you."),
          say('sakura', "she says the charm didn't fall. it left. it wants a wish attached."),
          say('kaito', 'Then we give it one. All four of us, before the last firework.'),
          say('luna', 'But first, ask the right questions. Words are literal tonight.'),
        ],
        choices: [
          { text: 'Three questions. Go.', next: 'lanterns' },
          { text: 'Skip the questions — we wish now.', next: 'final_wish' },
        ],
      },
      lanterns: {
        id: 'lanterns',
        lines: [
          n('The fortune-teller sets three paper slips between you. Each one holds a question. You may read all of them, but answer only one.'),
          say('sakura', 'what does the fox want?'),
          say('kaito', 'what is Luna, really?'),
          say('luna', 'what happens when the last firework falls?'),
        ],
        choices: [
          { text: 'What does the fox want?', next: 'charm_truth' },
          { text: 'What is Luna, really?', next: 'sky' },
          { text: 'What happens at the last firework?', next: 'final_wish' },
        ],
      },
      sky: {
        id: 'sky',
        lines: [
          say('luna', 'The stars sent me down to listen. I was the last one who volunteered. I have until the last firework to decide whether to go back.'),
          say('sakura', "what? you're a star? like a whole star? that's why you never get cold!"),
          say('kaito', "And why the streetlights dim when you're sad. I thought that was a coincidence."),
          say('luna', "I didn't want you to make me stay. Or to make me leave."),
        ],
        choices: [
          { text: 'Then stay. Choose us.', next: 'promise_star' },
          { text: "We'll help you decide.", next: 'charm_truth' },
        ],
      },
      charm_truth: {
        id: 'charm_truth',
        lines: [
          n('The slip reads: TO KEEP WHAT STAYS, GIVE IT SOMETHING TO RETURN TO.'),
          say('sakura', "when i was little i wished for friends who wouldn't leave. the fox is that wish. it's been waiting for me to mean it."),
          say('kaito', "You do mean it. We all do. That's why it's glowing."),
          say('luna', 'The fox wants a home. Not a charm. A home.'),
        ],
        choices: [
          { text: 'Sakura, tell them the truth.', next: 'confession' },
          { text: "Then let's give it one.", next: 'final_wish' },
        ],
      },
      confession: {
        id: 'confession',
        lines: [
          say('sakura', "after graduation i thought we'd drift apart. so i made a wish at every festival. the fox kept them all. i'm scared that if tonight ends, it will have been for nothing."),
          say('kaito', 'You could have said something.'),
          say('sakura', "i'm saying it now. to all of you. i don't want to drift."),
          say('luna', "Then we won't. That's a wish worth lighting something for."),
        ],
        choices: [
          { text: 'We stay. All four of us.', next: 'promise_star' },
          { text: "Let's make it official.", next: 'final_wish' },
        ],
      },
      promise_star: {
        id: 'promise_star',
        lines: [
          n("You all write one word on the fox's paper tag: STAY. The stall's candles flare gold."),
          say('luna', 'The stars are listening. They want one voice to speak the wish.'),
          say('sakura', "you do it. you're the one who found us all."),
          say('kaito', 'No pressure. Only everything.'),
        ],
        choices: [
          { text: 'Speak the wish.', next: 'final_wish' },
        ],
      },
      final_wish: {
        id: 'final_wish',
        lines: [
          n('The last firework waits in the sky like a held breath. The glass fox is warm against your palm.'),
          say('luna', 'Say it now. It will be taken literally.'),
          say('sakura', 'whatever happens — thank you for tonight.'),
        ],
        choices: [
          { text: 'I wish we never lose each other.', next: 'ending_forever' },
          { text: 'I wish Sakura gets her charm back.', next: 'ending_charm' },
          { text: 'I wish the night never ends.', next: 'ending_night' },
          { text: 'I wish Luna does not have to choose.', next: 'ending_luna' },
          { text: 'I wish we all get home safely, even apart.', next: 'ending_farewell' },
        ],
      },
      ending_forever: {
        id: 'ending_forever',
        lines: [
          n("The first firework bursts. Sakura ties the glass fox around your wrist and doesn't let go until the sky is quiet."),
          say('sakura', 'weird wish. dumb wish. …thank you.'),
          say('kaito', "Filed under: things we don't say out loud."),
          say('luna', 'The stars have reached an agreement. You will be very hard to lose now.'),
        ],
        ending: {
          title: 'Never Lost',
          note: "The wish took. Every festival from now on, you'll find each other without looking.",
        },
      },
      ending_charm: {
        id: 'ending_charm',
        lines: [
          n('The charm glows once, warm as a held hand. Sakura gasps as the glass fox leaps — a real fox, small and bright — straight into the last firework.'),
          say('sakura', 'IT WAS ALIVE THIS WHOLE TIME?'),
          say('kaito', "That's going to be a story we tell wrong forever."),
          say('luna', 'A wish was granted. Just not the one you aimed at.'),
        ],
        ending: {
          title: 'The Fox Went Home',
          note: 'You got the charm back by letting it go. Some wishes only work that way.',
        },
      },
      ending_night: {
        id: 'ending_night',
        lines: [
          n('The sky holds the last firework in place, frozen gold. Around you, everyone stops — mid-laugh, mid-bite, mid-breath. Only the four of you are still moving.'),
          say('kaito', '…Kaito, be honest. Is this my fault?'),
          say('sakura', 'if tonight never ends, we never have to say goodbye. i hate how much i want that.'),
          say('luna', 'You have until the firework falls. Make it count.'),
        ],
        ending: {
          title: 'Longest Night',
          note: 'Forever is only generous at first. Use it well — the night is watching.',
        },
      },
      ending_luna: {
        id: 'ending_luna',
        lines: [
          n("The firework bursts, and in its light Luna's shadow stretches into the shape of a constellation. The stars let out a sound like a sigh."),
          say('luna', "You wished me free. I didn't know that was an option."),
          say('kaito', 'It was always an option. You just had to ask.'),
          say('sakura', "so… you're staying? forever?"),
          say('luna', "For as long as you'll have me. That's not forever. It's better."),
        ],
        ending: {
          title: 'A Star, Staying',
          note: 'You gave Luna a choice and she chose a park bench, cheap ice cream, and four names she can finally say out loud.',
        },
      },
      ending_farewell: {
        id: 'ending_farewell',
        lines: [
          n('The firework falls slowly, gold turning to ash. Everyone gets home. The group chat stays quiet until morning, then fills with photos of the sky from four different windows.'),
          say('sakura', 'same sky. told you.'),
          say('kaito', 'Same sky.'),
          say('luna', "Write to me. I'll answer from wherever I am."),
        ],
        ending: {
          title: 'Same Sky',
          note: 'Not every wish keeps people together. Some just make the distance kind. That counts.',
        },
      },
    },
  },
  {
    id: 'neon-city',
    title: 'Neon City, 3 A.M.',
    groupName: 'neon runners',
    tagline: 'You woke on a rooftop with a stolen memory chip in your fist.',
    description:
      'A hacker, a dealer and a cop are all typing at once. The chip in your hand can clear twelve names — or bury yours.',
    emoji: '\u{1F303}',
    accent: '#4ECDC4',
    time: '03:12 AM',
    cast: [
      { id: 'kaito', name: 'Kaito', role: 'The dealer', color: '#4ECDC4', initials: 'K' },
      { id: 'luna', name: 'Luna', role: 'The hacker', color: '#9B59B6', initials: 'L' },
      { id: 'ryu', name: 'Ryu', role: 'The cop', color: '#E74C3C', initials: 'R' },
    ],
    start: 'start',
    reactions: [
      say('kaito', "huh. that's either brave or a very specific kind of stupid. keep going."),
      say('luna', 'hold on. let me check the signal. okay. no tails. say that again.'),
      say('ryu', 'Choose carefully. The city is listening, and it never blinks.'),
      say('kaito', "Sure. Let's add that to the list of things that will get us killed."),
      say('luna', 'the drone outside just changed direction. talk faster.'),
      say('ryu', 'I can work with that. I cannot work with silence.'),
    ],
    scenes: {
      start: {
        id: 'start',
        lines: [
          n('Rain on corrugated metal. Your palm is closed around a warm chip. The group chat named NEON RUNNERS has 41 unread messages.'),
          say('luna', "they're awake. okay. do NOT move, do NOT call anyone, and whatever you do don't let ryu see your hands."),
          say('ryu', "I'm literally in the chat, Luna."),
          say('kaito', 'great. family meeting on the roof. so, about the thing you\u2019re holding—'),
        ],
        choices: [
          { text: 'What is this chip?', next: 'chip' },
          { text: 'Why is a cop in this chat?', next: 'cop' },
          { text: "I'm leaving. Don't follow.", next: 'leaving' },
        ],
      },
      chip: {
        id: 'chip',
        lines: [
          say('luna', "it's a memory. someone else's. it's worth more than the building you're standing on."),
          say('kaito', 'and half the city wants it back. Most of them are less polite than us.'),
          say('ryu', 'Give it to me and I can make it disappear. Officially.'),
        ],
        choices: [
          { text: 'Whose memory is it?', next: 'whose' },
          { text: "What if I don't hand it over?", next: 'roof' },
        ],
      },
      cop: {
        id: 'cop',
        lines: [
          say('ryu', 'A cop is in this chat because a cop wants everyone alive by sunrise.'),
          say('kaito', "He's also mildly corrupt. It's charming."),
          say('luna', 'the chip on your hand could clear twelve names. including mine.'),
        ],
        choices: [
          { text: 'Whose memory is it?', next: 'whose' },
          { text: 'Then tell me the plan.', next: 'roof' },
        ],
      },
      whose: {
        id: 'whose',
        lines: [
          say('luna', 'a whistleblower named Iris. before she vanished, she pulled her entire memory of the night out and hid it.'),
          say('ryu', "The department says she left town. I've read the file. Files don't shake when you hold them."),
          n("Sirens below. Three cars. They're not passing."),
        ],
        choices: [
          { text: "Then we need somewhere safe.", next: 'safehouse' },
          { text: 'What if we sell it?', next: 'sell' },
        ],
      },
      leaving: {
        id: 'leaving',
        lines: [
          say('kaito', 'no stairs. no elevator. just this chat and a six-story drop.'),
          say('ryu', 'If you run, the city reads it as a confession.'),
          say('luna', "stay. we've already lost one person tonight. i'd rather not lose two."),
        ],
        choices: [
          { text: 'Fine. Tell me everything.', next: 'chip' },
          { text: "Then I'm trusting Luna.", next: 'safehouse' },
        ],
      },
      roof: {
        id: 'roof',
        lines: [
          n('Rain needles the rooftop. A drone hovers at the edge of its floodlight, pretending to be interested in something else.'),
          say('kaito', "that's a tail. don't look at it. look at me."),
          say('ryu', 'Two more on the west stairwell. We have maybe ninety seconds.'),
          say('luna', 'then someone decide where we are going.'),
        ],
        choices: [
          { text: "Luna's safehouse.", next: 'safehouse' },
          { text: 'Lose the drones first.', next: 'drones' },
        ],
      },
      drones: {
        id: 'drones',
        lines: [
          n('Kaito takes your hand and runs. Rooftop gravel, a fire escape, three flights of rust. The drone loses you twice, finds you once, loses you for good behind a neon sign shaped like a fish.'),
          say('kaito', "Okay. Now you're officially one of us."),
          say('ryu', 'That was reckless.'),
          say('luna', 'that was necessary. keep moving.'),
        ],
        choices: [
          { text: 'Into the safehouse.', next: 'safehouse' },
          { text: 'Who exactly is chasing us?', next: 'iris' },
        ],
      },
      safehouse: {
        id: 'safehouse',
        lines: [
          n('The safehouse is a laundromat after midnight. Luna keys a code into a dryer. The back wall opens on a room full of humming monitors.'),
          say('luna', 'welcome to my entire life savings.'),
          say('kaito', "She's lying. This is her subscriptions."),
          say('ryu', 'The chip. Put it on the reader.'),
        ],
        choices: [
          { text: 'Plug it in.', next: 'iris' },
          { text: "What's the plan if this goes wrong?", next: 'grid' },
        ],
      },
      iris: {
        id: 'iris',
        lines: [
          n('Iris appears in the monitors — not a recording, but close. She looks tired and certain, like someone who already forgave you.'),
          say('luna', "...If you're seeing this, I trusted the wrong people and then I trusted you."),
          say('ryu', "She hid her memory in a chip so the department couldn't edit it. Twelve names. Twelve people who talked and then vanished."),
          say('ryu', "One of those names is mine."),
        ],
        choices: [
          { text: 'Give the memory back to Iris.', next: 'ending_iris' },
          { text: "Let's put this on every screen.", next: 'grid' },
        ],
      },
      grid: {
        id: 'grid',
        lines: [
          n('Luna drags three cables across the floor. A city map blooms across the wall, one district at a time.'),
          say('luna', 'Four minutes to broadcast. The power grid will knock on our door in five.'),
          say('kaito', "I've got the buyer on hold. Just saying. Options."),
          say('ryu', 'No more options. Just decide what kind of people we are.'),
        ],
        choices: [
          { text: 'Broadcast it.', next: 'truth' },
          { text: "Take the buyer's deal.", next: 'sell' },
          { text: 'Burn the chip and disappear.', next: 'ending_wipe' },
        ],
      },
      truth: {
        id: 'truth',
        lines: [
          n("The countdown sits at ten seconds. The city's windows glow like a thousand open eyes."),
          say('luna', 'Whatever you say next, say it like you mean it.'),
          say('ryu', "I'm ready."),
          say('kaito', "I'm not. Do it anyway."),
        ],
        choices: [
          { text: 'Broadcast it all.', next: 'ending_truth' },
          { text: "Wait — what's actually on it?", next: 'ending_doubt' },
          { text: "Cut the feed. We're not ready.", next: 'ending_wipe' },
        ],
      },
      sell: {
        id: 'sell',
        lines: [
          n('The buyer\u2019s voice comes through the monitor, smooth as a closed door: A COURIER IS ON THE WAY. DO NOT LOOK AT HIM.'),
          say('kaito', 'I hate that I know exactly what he means.'),
          say('ryu', "If you do this, I can't protect you. I'll still try."),
          say('luna', 'The memory wants to be seen. I can hear it.'),
        ],
        choices: [
          { text: 'Make the deal.', next: 'ending_deal' },
          { text: 'No. Broadcast it.', next: 'ending_truth' },
        ],
      },
      ending_truth: {
        id: 'ending_truth',
        lines: [
          n("Every ad board in the district blinks — and Iris's face appears, calm and certain. The sirens stop. Then, one by one, they turn away."),
          say('luna', 'twelve names clear. mine first. thank you.'),
          say('ryu', "I'm going to lose my badge for this. Worth it."),
          say('kaito', "Text me when you're famous. I'm collecting autographs from all of you."),
        ],
        ending: {
          title: 'Signal Boost',
          note: "You didn't just survive the city. For one night, you made it honest.",
        },
      },
      ending_doubt: {
        id: 'ending_doubt',
        lines: [
          n('Your finger hovers. In the pause, the chip unlocks on its own — and plays a voice you recognise. Your own.'),
          say('luna', 'wait. no. that\u2019s not iris\u2019s memory.'),
          say('ryu', 'That\u2019s tonight. That\u2019s you making it.'),
        ],
        ending: {
          title: 'The Memory Was Yours',
          note: "Someone planted the chip on you to see what you'd do. You did the honest thing. That's the only reason you're still breathing.",
        },
      },
      ending_deal: {
        id: 'ending_deal',
        lines: [
          n('The buyer is waiting on the fire escape, wearing a smile and a coat that never gets wet. The chip changes hands. The rain stops mid-air.'),
          say('kaito', "Okay. Pay attention. We're about to see what a bad idea looks like."),
          say('ryu', "For the record — I'm not arresting you. I'm standing next to you."),
        ],
        ending: {
          title: 'Undisclosed Buyer',
          note: "You got paid. The city, in return, remembers you. That's a debt with no invoice date.",
        },
      },
      ending_wipe: {
        id: 'ending_wipe',
        lines: [
          n('Luna pulls the chip. The monitors go dark. Outside, the city keeps advertising, keeps arresting, keeps forgetting.'),
          say('kaito', 'We could leave. Actually leave. New district, new names.'),
          say('ryu', "I can't. But I won't stop you."),
          say('luna', 'the memory will find another way to be seen. it always does.'),
          n('The three of you walk out into the rain with nothing in your hands. It feels like a kind of freedom. It feels like a kind of loss.'),
        ],
        ending: {
          title: 'Clean Slate',
          note: 'You chose quiet over proof. The city stays corrupt and you stay breathing. Some nights, that\u2019s the whole victory.',
        },
      },
      ending_iris: {
        id: 'ending_iris',
        lines: [
          n('You slot the chip back into the reader and press RETURN. Iris\u2019s eyes focus, for real this time.'),
          say('luna', "Oh. You actually gave it back."),
          say('luna', "she's crying. on a monitor. that's new."),
          say('ryu', 'Twelve names are safer in her head than in ours.'),
          n('Iris smiles, and the monitors switch off one by one, like a city going to sleep.'),
        ],
        ending: {
          title: 'Return to Sender',
          note: 'You gave a stolen memory back to the person it belonged to. Nobody got rich. Everybody got to keep themselves.',
        },
      },
    },
  },
  {
    id: 'clubroom-404',
    title: 'The Locked Clubroom',
    groupName: 'clubroom 404',
    tagline: 'The clubroom was locked from the inside. The whiteboard says: "I know what you did."',
    description:
      'Three friends, four chairs, and a message in fresh marker. The mystery is not who wrote it — it is who is missing from the photo.',
    emoji: '\u{1F50D}',
    accent: '#9B59B6',
    time: '4:44 PM',
    cast: [
      { id: 'sakura', name: 'Sakura', role: 'The one keeping it together', color: '#FF6B9D', initials: 'S' },
      { id: 'ryu', name: 'Ryu', role: 'The one taking notes', color: '#E74C3C', initials: 'R' },
      { id: 'luna', name: 'Luna', role: 'The one with no pockets', color: '#9B59B6', initials: 'L' },
    ],
    start: 'start',
    reactions: [
      say('sakura', 'okay wait. that changes things. say it again slower?'),
      say('ryu', "Noted. Keep talking — I'm building a timeline."),
      say('luna', 'Interesting. The room just got quieter. Continue.'),
      say('sakura', 'typing that into the evidence doc. don\u2019t ask why we have one.'),
      say('ryu', 'The rain stopped. That means someone is listening.'),
      say('luna', 'The marker just twitched. I am not joking.'),
    ],
    scenes: {
      start: {
        id: 'start',
        lines: [
          n('Rain taps the windows of Clubroom 404. The door is locked from the inside. On the whiteboard, fresh black marker: I KNOW WHAT YOU DID.'),
          say('sakura', "okay. nobody panic. i'm panicking, but the rest of you don't have to."),
          say('ryu', 'Whoever wrote that is in this room. There are four of us.'),
          say('luna', 'there are three of us. four chairs. two wet umbrellas. do the math.'),
        ],
        choices: [
          { text: 'Whose umbrella is the second one?', next: 'umbrella' },
          { text: 'Check the whiteboard for fingerprints.', next: 'board' },
          { text: 'Everyone show their pockets.', next: 'pockets' },
        ],
      },
      umbrella: {
        id: 'umbrella',
        lines: [
          say('sakura', "mine's the pink one. the black one… i've seen it before. it belongs to senpai michi."),
          say('ryu', 'Michi left the school two weeks ago. I helped carry her boxes.'),
          say('luna', "she left a letter in the folds. 'don't clean the board until you're all together.'"),
        ],
        choices: [
          { text: 'Read it out loud.', next: 'letter' },
          { text: 'Look outside first.', next: 'rain' },
        ],
      },
      rain: {
        id: 'rain',
        lines: [
          n('You check the window. Rain runs sideways. Across the courtyard, a black umbrella stands open on the roof — perfectly still, though the wind is wild.'),
          say('sakura', "umbrellas don't do that."),
          say('ryu', "That's the roof. That's where you go to smoke and confess things."),
          say('luna', 'or where someone lets you see them leaving.'),
        ],
        choices: [
          { text: 'Look closer at the roof.', next: 'window' },
          { text: 'Read the letter instead.', next: 'letter' },
        ],
      },
      window: {
        id: 'window',
        lines: [
          n('You press close to the glass. The umbrella tilts. Under it, a girl in a school coat waves — Michi, or someone wearing her face.'),
          say('sakura', "she's waving us out."),
          say('ryu', "The door's still locked. Don't get distracted by a ghost."),
        ],
        choices: [
          { text: 'Find the photo in the cabinet.', next: 'photo' },
          { text: 'There must be a key in here.', next: 'cabinet' },
        ],
      },
      letter: {
        id: 'letter',
        lines: [
          n("Dear 404. By now you've noticed the door. I locked it from inside three weeks ago and let the school forget the room. I needed you to solve something together again."),
          say('sakura', "that's so— so like her. dramatic and gentle at the same time."),
          say('ryu', "The lock mechanism. It's academic if the door never had a key. Someone removed the handle."),
        ],
        choices: [
          { text: 'Check the trophy cabinet.', next: 'cabinet' },
          { text: 'Read the rest of the letter.', next: 'note' },
        ],
      },
      board: {
        id: 'board',
        lines: [
          n("On close inspection, the 'I' in 'I KNOW' isn't an I — it's a fountain pen mark closing a loop. A signature. Michi's."),
          say('sakura', 'she used to do that. little loops on everything. she made us a crossword once.'),
          say('ryu', "So this isn't a threat. It's a puzzle."),
        ],
        choices: [
          { text: 'Look at the back of the board.', next: 'backboard' },
          { text: 'Check the clubroom log.', next: 'logbook' },
        ],
      },
      cabinet: {
        id: 'cabinet',
        lines: [
          n('The trophy cabinet is dusty, but the lock turns. Inside: four yearbooks, one for each of you, and a fifth with no name on the spine.'),
          say('sakura', "there were only four of us. who's the fifth?"),
          say('ryu', 'Open it.'),
          say('luna', "don't."),
        ],
        choices: [
          { text: 'Open the fifth yearbook.', next: 'photo' },
          { text: 'Look behind the cabinet.', next: 'backboard' },
        ],
      },
      backboard: {
        id: 'backboard',
        lines: [
          n('Behind the whiteboard, taped flat: a key for the old trophy cabinet, and a photograph face down.'),
          say('sakura', "the photo's from last summer. there are four of us in it and one of them is… nobody."),
          say('ryu', "That's not nobody. That's someone whose face was scratched out and reprinted."),
          say('luna', "look closer. that's me. from before. i don't remember that day."),
        ],
        choices: [
          { text: 'Look at the photo.', next: 'photo' },
          { text: 'Ask Luna what she means.', next: 'confrontation' },
        ],
      },
      photo: {
        id: 'photo',
        lines: [
          n("The fourth person in the photo is Luna — but older, with Michi's same crooked smile. On the back, two words: SISTERS. FIRST TRY."),
          say('sakura', "you're michi's sister?"),
          say('luna', 'i think i asked her to take the memory out. i think it hurt too much to keep.'),
          say('ryu', "That's why the room locked. It was never keeping us in. It was keeping you long enough to tell us."),
        ],
        choices: [
          { text: "Luna, remember for us.", next: 'luna_memory' },
          { text: "Let's not push her.", next: 'confrontation' },
        ],
      },
      logbook: {
        id: 'logbook',
        lines: [
          n("The clubroom logbook has a page for every meeting. Two weeks ago, in Michi's handwriting: 'They'll forget the room. They won't forget each other.'"),
          say('sakura', 'she always did talk like a fortune cookie.'),
          say('ryu', "The last entry is today. It says: 'They're here.'"),
          say('luna', 'she knew we would come back.'),
        ],
        choices: [
          { text: 'Check the trophy cabinet.', next: 'cabinet' },
          { text: 'Ask Luna what she knows.', next: 'confrontation' },
        ],
      },
      pockets: {
        id: 'pockets',
        lines: [
          n("Sakura's pockets: candy wrappers, one die, a feather. Ryu's: badge, keys, a folded note. Luna's: nothing at all."),
          say('sakura', 'why do you have nothing? not even a phone?'),
          say('luna', 'because the whiteboard wrote itself while i was looking at it. i came back to you hiding it.'),
        ],
        choices: [
          { text: 'Luna… what did you do?', next: 'confrontation' },
          { text: "Check Ryu's folded note.", next: 'note' },
        ],
      },
      luna_memory: {
        id: 'luna_memory',
        lines: [
          n('Luna sits down hard on the fourth chair. For a second, the room flickers — school desks, a hospital corridor, Michi laughing, Michi fading.'),
          say('luna', "I remember. She didn't leave. She was sick. She asked me to make everyone forget the worst year."),
          say('sakura', 'so you made us forget her? all of us?'),
          say('luna', 'only the parts that hurt. which meant all the parts.'),
        ],
        choices: [
          { text: "Then tell us all of it.", next: 'confession' },
          { text: 'You can tell us later. The door is open.', next: 'note' },
        ],
      },
      confrontation: {
        id: 'confrontation',
        lines: [
          n("The whiteboard marker rolls off the tray and stops at Luna's feet. She picks it up."),
          say('luna', "i'm michi's sister. i asked her to take my memory of the last year so i could come back to school without falling apart."),
          say('sakura', 'Luna…'),
          say('ryu', "You don't have to explain. Not tonight."),
        ],
        choices: [
          { text: 'Tell us everything anyway.', next: 'confession' },
          { text: 'The door is opening. Let\u2019s go.', next: 'hallway' },
        ],
      },
      confession: {
        id: 'confession',
        lines: [
          n('One by one, you admit the small things. Ryu cries. Sakura laughs at the wrong moment. Luna writes all of it on the whiteboard, in small neat letters: WE WERE SCARED. WE STAYED.'),
          say('ryu', "That's not a confession. That's a summary."),
          say('luna', "it's the truest thing on this board."),
        ],
        choices: [
          { text: 'Open the door.', next: 'hallway' },
          { text: 'Write it all down first.', next: 'ending_board' },
        ],
      },
      note: {
        id: 'note',
        lines: [
          say('ryu', "It's from Michi. 'If you're reading this, you've already trusted each other enough to ask. The door is open. The rest is up to you.'"),
          n('The handle turns from the outside. The hallway beyond is brighter than it should be.'),
          say('sakura', "so… we're not in trouble?"),
          say('luna', "no. we're being asked to remember."),
        ],
        choices: [
          { text: 'Step into the hall.', next: 'hallway' },
        ],
      },
      hallway: {
        id: 'hallway',
        lines: [
          n('The door opens onto a hallway brighter than it should be. Somewhere down the corridor, the rain has stopped.'),
          say('sakura', 'so… we are free to go?'),
          say('ryu', 'We were always free to go. That was never the trap.'),
          say('luna', 'The trap was leaving without saying any of it.'),
        ],
        choices: [
          { text: "Let's go out together.", next: 'ending_together' },
          { text: 'Luna — who are you, really?', next: 'ending_fourth' },
          { text: "Close the door. Let's stay a while.", next: 'ending_room' },
          { text: 'Write it all on the board first.', next: 'ending_board' },
        ],
      },
      ending_together: {
        id: 'ending_together',
        lines: [
          n('You walk into the hall shoulder to shoulder. Behind you, the whiteboard erases itself, marker lifting like a departing bird.'),
          say('sakura', 'same time next week? same locked door?'),
          say('ryu', 'You two are impossible. Yes.'),
          say('luna', "the room remembers us now. that's rare."),
        ],
        ending: {
          title: 'The Room Remembers',
          note: "Some locks aren't meant to keep you in. They're meant to keep you long enough to ask.",
        },
      },
      ending_fourth: {
        id: 'ending_fourth',
        lines: [
          n('Luna smiles, small and old and fond. Then she writes one more word on the board: SISTER. The room goes entirely quiet.'),
          say('sakura', "…michi's sister?"),
          say('ryu', 'Explains the umbrella.'),
          say('luna', "and the memory gap. i'm sorry. i wanted to meet you before i told you."),
        ],
        ending: {
          title: 'The Fourth Chair',
          note: 'The clubroom had four members all along. The mystery was never the message — it was the missing guest.',
        },
      },
      ending_room: {
        id: 'ending_room',
        lines: [
          n('You pull the door shut. The whiteboard marker lifts on its own and writes: GOOD. The four chairs arrange themselves around the table.'),
          say('sakura', 'we have class in the morning.'),
          say('ryu', "We'll skip it. Just this once."),
          say('luna', "the room remembers us now. it doesn't want to be empty."),
          n('Outside, the rain goes on. Inside, four friends keep the lights on.'),
        ],
        ending: {
          title: 'Room 404',
          note: 'Some clubs never disband. Some rooms are the point.',
        },
      },
      ending_board: {
        id: 'ending_board',
        lines: [
          n('You write everything — the truth, the fear, the year nobody remembered. When you finish, the marker drops from your hand.'),
          say('sakura', 'now everyone who finds this room knows.'),
          say('ryu', "And the next person who hides here won't have to pretend they're fine."),
          say('luna', 'Michi would have liked that.'),
          n('The door opens on its own. Outside, the sun is trying to come out. You leave the board as it is.'),
        ],
        ending: {
          title: 'Open Book',
          note: 'You turned a threat into a record. The room will keep it, and so will everyone who walks in after you.',
        },
      },
    },
  },
];

export function getStoryScenario(id?: string): StoryScenario | undefined {
  return STORY_SCENARIOS.find((s) => s.id === id);
}

export function getStoryMember(scenario: StoryScenario, id: string): StoryCastMember {
  if (id === NARRATOR.id) return NARRATOR;
  return scenario.cast.find((c) => c.id === id) || NARRATOR;
}

export function groupMembersLine(scenario: StoryScenario): string {
  const names = scenario.cast.map((c) => c.name);
  if (names.length <= 1) return `Narrator, ${names[0] || 'you'} & you`;
  return `Narrator, ${names.slice(0, -1).join(', ')} & ${names[names.length - 1]} + you`;
}

export function countStoryEndings(scenario: StoryScenario): number {
  return Object.values(scenario.scenes).filter((scene) => Boolean(scene.ending)).length;
}

const SESSION_KEY = 'daydream.story.sessions.v1';

export async function loadStorySessions(): Promise<Record<string, StorySession>> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveStorySession(session: StorySession): Promise<void> {
  try {
    const all = await loadStorySessions();
    all[session.scenarioId] = session;
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(all));
  } catch {}
}

export async function resetStorySession(scenarioId: string): Promise<void> {
  try {
    const all = await loadStorySessions();
    delete all[scenarioId];
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(all));
  } catch {}
}
