import type { AbilityId, EndingId, SaveDataV2 } from '../core/Types';

export interface DialogueChoice {
  label: string;
  nextId?: string;
  effect?: (save: SaveDataV2) => void;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  title: string;
  lines: string[];
  voiceLineIds?: string[];
  choices?: DialogueChoice[];
}

export const OPENING_CUTSCENE_LINES: Array<{ speaker: string; text: string; voiceId: string }> = [
  { speaker: 'THE LANTERN', text: '“THE BELL HAS FORGOTTEN ITS MASTER.”', voiceId: 'open_01_lantern' },
  {
    speaker: 'MARA VENN',
    text: 'Rain drums against the drowned quay. Beneath my coat, Wakeshard hums against an old foundry ledger.',
    voiceId: 'open_02_mara',
  },
  {
    speaker: 'THE LEDGER',
    text: 'Every name in the Quiet Quay has been scraped from memory—save one half-erased line: ELIAN.',
    voiceId: 'open_03_ledger',
  },
  {
    speaker: 'MARA VENN',
    text: 'Nobody in Lorn Vale remembers my sister. I will carry her echo back to the Hollow Belfry.',
    voiceId: 'open_04_mara',
  },
];

export const ABILITY_DISCOVERY_TEXT: Record<AbilityId, { name: string; subtitle: string; desc: string; voiceId: string }> = {
  cinderstep: {
    name: 'CINDERSTEP',
    subtitle: 'Ashen Air-Dash Unlocked',
    desc: 'Press Dodge (Shift) or [1] mid-air to burst horizontally across wide chasms and pass through strikes.',
    voiceId: 'mara_ab_cinderstep',
  },
  tidegrip: {
    name: 'TIDEGRIP',
    subtitle: 'Foundry Grapple Hook Unlocked',
    desc: 'Press [2] or Interact (E) near glowing brass anchor rings to zip up to high ledges and rafters.',
    voiceId: 'mara_ab_tidegrip',
  },
  echo_sight: {
    name: 'ECHO SIGHT',
    subtitle: 'Resonance Lens Unlocked',
    desc: 'Press [3] to spend Echo-Salt resonance and reveal hidden spectral bridges, walls, and veiled truths.',
    voiceId: 'mara_ab_echosight',
  },
  bellfall: {
    name: 'BELLFALL',
    subtitle: 'Seismic Bell-Slam Unlocked',
    desc: 'Hold Down + Heavy Attack (S + K) in mid-air to plunge earthward, shattering cracked Bell-Seal floors.',
    voiceId: 'mara_ab_bellfall',
  },
};

export const TUTORIAL_PROMPTS: Record<string, { title: string; body: string }> = {
  movement: {
    title: 'I. Awakening on the Quay',
    body: 'A — MOVE LEFT   D — MOVE RIGHT • Jump with [Space] • Examine the ledger with [E].',
  },
  combat: {
    title: 'II. The Cracked Bell-Blade',
    body: 'Strike 3-hit combos with [J] • Heavy shield-break with [K] (hold to charge Resonance Wave) • Dodge with [Shift].',
  },
  parry: {
    title: 'III. Resonance & Parry',
    body: 'Brace Wakeshard with [F] just before a blow lands to Parry & open a Counter-Strike • Mend wounds with [Q].',
  },
};

export function buildNpcDialogue(npcId: string, save: SaveDataV2): DialogueNode[] {
  const q = save.questProgress;
  const markFlag = (flag: string) => {
    if (!save.storyFlags.includes(flag)) save.storyFlags.push(flag);
  };

  if (npcId === 'iven') {
    if (q.iven === 0 && save.collectedItems.includes('q_iven_mold')) {
      return [
        {
          id: 'iven_mold_turnin',
          speaker: 'IVEN, RETIRED BELLWRIGHT',
          title: 'Foundry Elder',
          lines: [
            'By the cold kiln... you found my apprentice mold in the Cinderworks! Those grooves were tuned for memory, not harvest.',
            'Listen carefully, Mara: the Keepers inverted the First Bell’s clapper. My true ledger was locked inside the Sunken Archive—bring it back, and I will teach you the Counter-Melody.',
          ],
          voiceLineIds: ['iven_mold_01', 'iven_mold_02'],
          choices: [
            {
              label: '“I will find your ledger, Iven.” (+150 Echo-Salt)',
              effect: (s) => {
                s.questProgress.iven = 1;
                s.echoSalt += 150;
              },
            },
          ],
        },
      ];
    }
    if (q.iven <= 1 && save.collectedItems.includes('q_iven_ledger')) {
      return [
        {
          id: 'iven_ledger_turnin',
          speaker: 'IVEN, RETIRED BELLWRIGHT',
          title: 'Foundry Elder',
          lines: [
            'My handwriting... and Elian’s name, written beside your own on the night of the final cast.',
            'Remember this when you reach the First Bell: in the Echo Cistern lies our original harmonic score—the Counter-Melody. Play it with Elian’s memories whole, and the dead need neither burn nor be forgotten.',
          ],
          voiceLineIds: ['iven_ledger_01', 'iven_ledger_02'],
          choices: [
            {
              label: '“We will unstrike the hour together.” (+250 Echo-Salt)',
              effect: (s) => {
                s.questProgress.iven = 2;
                s.echoSalt += 250;
                if (!s.storyFlags.includes('iven_complete')) s.storyFlags.push('iven_complete');
              },
            },
          ],
        },
      ];
    }
    if (q.iven >= 2) {
      return [
        {
          id: 'iven_done',
          speaker: 'IVEN, RETIRED BELLWRIGHT',
          title: 'Foundry Elder',
          lines: [
            'The First Bell was cast for mourning, never hoarding. Take my Counter-Melody truth to the Hollow Belfry.',
          ],
          voiceLineIds: ['iven_done_01'],
        },
      ];
    }
    if (save.defeatedBosses.includes('ferryman') && !save.storyFlags.includes('iven_reacted_ferryman')) {
      markFlag('iven_reacted_ferryman');
      return [
        {
          id: 'iven_after_ferryman',
          speaker: 'IVEN, RETIRED BELLWRIGHT',
          title: 'Foundry Elder',
          lines: [
            'So the Drowned Ferryman has crossed his own lock at last. He guarded the Cinderworks stairs lest another apprentice ask what burned inside the mold.',
          ],
          voiceLineIds: ['iven_after_ferryman'],
        },
      ];
    }
    if (save.storyFlags.includes('met_iven')) {
      return [
        {
          id: 'iven_revisit',
          speaker: 'IVEN, RETIRED BELLWRIGHT',
          title: 'Foundry Elder',
          lines: [
            'Hmph. Still breathing, and still carrying cold bronze toward the kilns. Try not to crack yourself in two before the Foundry.',
          ],
          voiceLineIds: ['iven_revisit_01'],
        },
      ];
    }
    markFlag('met_iven');
    return [
      {
        id: 'iven_intro',
        speaker: 'IVEN, RETIRED BELLWRIGHT',
        title: 'Foundry Elder',
        lines: [
          'That broken blade in your hand... Wakeshard! I hammered its bronze thirty winters ago.',
          'Everyone else on this quay stares at blank ledger pages, yet you still speak Elian’s name. Search the Cinderworks workshop if you seek how the First Bell was cast.',
        ],
        voiceLineIds: ['iven_intro_01', 'iven_intro_02'],
      },
    ];
  }

  if (npcId === 'orla') {
    if (q.orla === 0 && save.collectedItems.includes('q_orla_locket')) {
      return [
        {
          id: 'orla_locket',
          speaker: 'ORLA, THE BOATWRIGHT',
          title: 'Harbor Tender',
          lines: [
            'A braided lock... Wait—my chest aches when I look at this brass clasp. Maren. Her name was Maren!',
            'The bell took her face from my sleep, yet this locket kept a grain of Echo-Salt intact. Take my blessing and this harbor purse, Mara.',
          ],
          voiceLineIds: ['orla_locket_01', 'orla_locket_02'],
          choices: [
            {
              label: 'Return Maren’s locket (+200 Echo-Salt)',
              effect: (s) => {
                s.questProgress.orla = 1;
                s.echoSalt += 200;
                if (!s.storyFlags.includes('orla_complete')) s.storyFlags.push('orla_complete');
              },
            },
          ],
        },
      ];
    }
    if (q.orla >= 1) {
      return [
        {
          id: 'orla_done',
          speaker: 'ORLA, THE BOATWRIGHT',
          title: 'Harbor Tender',
          lines: [
            'Maren loved watching the harbor tide go out at dusk. Thank you for giving me back my grief—it hurts, yet it means I lived.',
          ],
          voiceLineIds: ['orla_done_01'],
        },
      ];
    }
    if (save.defeatedBosses.includes('brass_widow') && !save.storyFlags.includes('orla_reacted_widow')) {
      markFlag('orla_reacted_widow');
      return [
        {
          id: 'orla_after_widow',
          speaker: 'ORLA, THE BOATWRIGHT',
          title: 'Harbor Tender',
          lines: [
            'The Brass Widow’s smoke finally cleared from the ridge. Strange... I almost heard a child laughing near the Breakwater when the ash settled.',
          ],
          voiceLineIds: ['orla_after_widow'],
        },
      ];
    }
    if (save.storyFlags.includes('met_orla')) {
      return [
        {
          id: 'orla_revisit',
          speaker: 'ORLA, THE BOATWRIGHT',
          title: 'Harbor Tender',
          lines: [
            'I re-tarred the skiff seams twice today just to keep my hands busy. The fog doesn’t seem so thick when the lantern shrines burn near.',
          ],
          voiceLineIds: ['orla_revisit_01'],
        },
      ];
    }
    markFlag('met_orla');
    return [
      {
        id: 'orla_intro',
        speaker: 'ORLA, THE BOATWRIGHT',
        title: 'Harbor Tender',
        lines: [
          'Every morning I build a second bunk in my cabin and cannot remember who sleeps in it.',
          'Folks whispered some drowned cottages beyond the Pale Orchard held keepsakes spared from the toll. If you brave those trees, bring word of who I lost.',
        ],
        voiceLineIds: ['orla_intro_01', 'orla_intro_02'],
      },
    ];
  }

  if (npcId === 'nym') {
    if (q.nym < 2 && save.collectedItems.includes('q_nym_chart') && save.collectedItems.includes('q_nym_ink')) {
      return [
        {
          id: 'nym_complete',
          speaker: 'NYM, BLIND CARTOGRAPHER',
          title: 'Keeper of Hidden Paths',
          lines: [
            'The raised parchment grooves and resonant Archive ink—both in my hands at last!',
            'Look at your map, Mara. Every sealed crypt, cistern, and memory passage beneath Lorn Vale now burns clear.',
          ],
          voiceLineIds: ['nym_complete_01', 'nym_complete_02'],
          choices: [
            {
              label: 'Unveil all hidden chambers on Map (+200 Echo-Salt)',
              effect: (s) => {
                s.questProgress.nym = 2;
                s.revealedSecretRooms = true;
                s.echoSalt += 200;
                if (!s.storyFlags.includes('nym_complete')) s.storyFlags.push('nym_complete');
              },
            },
          ],
        },
      ];
    }
    if (q.nym >= 2) {
      return [
        {
          id: 'nym_done',
          speaker: 'NYM, BLIND CARTOGRAPHER',
          title: 'Keeper of Hidden Paths',
          lines: [
            'All blind paths are yours now. Walk carefully beneath the Archive cistern—an unnamed singer guards the oldest bell-score there.',
          ],
          voiceLineIds: ['nym_done_01'],
        },
      ];
    }
    if (save.storyFlags.includes('met_nym')) {
      return [
        {
          id: 'nym_revisit',
          speaker: 'NYM, BLIND CARTOGRAPHER',
          title: 'Keeper of Hidden Paths',
          lines: [
            'Your footsteps carry dry ash now. Every bell you quiet changes how Lorn Vale hums beneath our boots.',
          ],
          voiceLineIds: ['nym_revisit_01'],
        },
      ];
    }
    markFlag('met_nym');
    return [
      {
        id: 'nym_intro',
        speaker: 'NYM, BLIND CARTOGRAPHER',
        title: 'Keeper of Hidden Paths',
        lines: [
          'Sight is the first thing the Keepers’ fog deceives. Feel the stone—every bell-arch hides a sister passage.',
          'Bring me the Silent Cloister’s relief chart and the Archive’s resonant ink, and I will chart every secret chamber on your map.',
        ],
        voiceLineIds: ['nym_intro_01', 'nym_intro_02'],
      },
    ];
  }

  // The Ash Child
  if (save.currentRoom.startsWith('archive')) {
    return [
      {
        id: 'ash_child_archive',
        speaker: 'THE ASH CHILD',
        title: 'Echo of the Final Experiment',
        lines: [
          'You remember now, don’t you, sister? You did not merely survive the final ringing.',
          'When Elian grew cold, you placed her breath inside the First Bell’s crown so death could not take her. The Registrar sealed the door behind you—and named grief a sickness to cure.',
        ],
        voiceLineIds: ['ash_archive_01', 'ash_archive_02'],
        choices: [
          {
            label: '“I will set Elian free.”',
            effect: (s) => {
              s.questProgress.ash_child = Math.max(s.questProgress.ash_child ?? 0, 2);
              if (!s.storyFlags.includes('truth_revealed')) s.storyFlags.push('truth_revealed');
            },
          },
        ],
      },
    ];
  }

  if (save.storyFlags.includes('met_ash_orchard')) {
    return [
      {
        id: 'ash_child_orchard_revisit',
        speaker: 'THE ASH CHILD',
        title: 'Voice in the Mist',
        lines: [
          'Stone fruit does not rot, Mara. That is the only promise the First Bell knew how to keep.',
        ],
        voiceLineIds: ['ash_orchard_revisit'],
      },
    ];
  }

  markFlag('met_ash_orchard');
  return [
    {
      id: 'ash_child_orchard',
      speaker: 'THE ASH CHILD',
      title: 'Voice in the Mist',
      lines: [
        'Your lantern sounds like rain on bronze. Inside that glass burns the sliver of a voice that refused to fade.',
        'Climb down beneath the Sunken Archive, Mara Venn. Look at the forgotten portraits before you judge the Registrar.',
      ],
      voiceLineIds: ['ash_orchard_01', 'ash_orchard_02'],
      choices: [
        {
          label: 'Listen closely to the faint chime',
          effect: (s) => {
            s.questProgress.ash_child = Math.max(s.questProgress.ash_child ?? 0, 1);
          },
        },
      ],
    },
  ];
}

export const ENDING_TEXTS: Record<
  EndingId,
  { title: string; subtitle: string; voiceId: string; paragraphs: string[] }
> = {
  severance: {
    title: 'ENDING I — THE SEVERANCE',
    subtitle: '“Let sorrow return to those who bled for it.”',
    voiceId: 'end_severance',
    paragraphs: [
      'Mara drives Wakeshard cleanly into the ancient fracture of the First Bell. Bronze splits like winter ice.',
      'A tidal roar sweeps Lorn Vale as stolen recollections flood back into sleeping houses—names spoken aloud through tears for the first time in decades.',
      'Elian’s echo inside the glass lantern warms Mara’s cheek once, then scatters with the ash. Above the Quiet Quay, pale gold breaks through storm clouds—the kingdom’s first natural sunrise in generations.',
    ],
  },
  refrain: {
    title: 'ENDING II — THE REFRAIN',
    subtitle: '“Someone must hold the toll so others may forget.”',
    voiceId: 'end_refrain',
    paragraphs: [
      'Refusing to let Elian’s voice vanish into thin air, Mara steps into the Registrar’s vacant cradle and binds Wakeshard as the bell’s new clapper.',
      'The First Bell resumes its gentle original chime—returning Elian’s laughter to the seawall wind while everyone in Lorn Vale remembers the lost sister once more.',
      'Only one entry fades silently from the foundry ledger. By dawn, the Quiet Quay speaks gratefully of Elian Venn, never knowing the apprentice who gave up her own name.',
    ],
  },
  unstruck_hour: {
    title: 'TRUE ENDING — THE UNSTRUCK HOUR',
    subtitle: '“Neither broken in anger, nor chained by grief.”',
    voiceId: 'end_unstruck',
    paragraphs: [
      'Guided by Iven’s ledger, the Forgotten Gallery, and the Bellwright’s Counter-Melody, Mara strikes the three harmonic bands around the First Bell’s crown.',
      'The extraction mechanism unspools peacefully without shattering a single stone. Trapped voices drift skyward like luminous salt-moths—released at last from forced preservation.',
      'Across Lorn Vale, the living awaken whole, remembering both their dead and how to let them rest. As Elian’s final melody dissolves into the dawn wind, Mara lays down her lantern beside the quiet sea.',
    ],
  },
};
