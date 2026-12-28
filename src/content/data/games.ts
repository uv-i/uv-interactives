import type { Game, StudioCredit } from '@/content/models';

/**
 * Only shipped/partner titles UV is authorised to show, plus originals
 * flagged as in-development. Games made at other studios go in `credits` below.
 */
export const games: Game[] = [
  {
    id: 'guess-in-10',
    title: 'Guess In 10',
    genre: 'Mobile · Educational Trivia',
    engine: 'Unity',
    status: 'live',
    year: '2020 to now',
    summary:
      '10+ themes. 500+ question cards. Countless family game nights. Skillmatics\' trivia game, built by Bhuvanesh and team at Hornbillfx, and maintained by Bhuvanesh ever since: content updates, store releases and fixes.',
    highlights: ['100K+ downloads on Google Play', 'Live content updates & store ops'],
    tags: ['Unity', 'C#', 'Firebase', 'Android', 'iOS'],
    ownership: 'partner',
    screenshots: ['/games/guess-in-10.webp'],
    role: 'Live ops & maintenance',
    partnerName: 'Skillmatics',
    attribution: 'IP © Skillmatics',
    links: {
      video: 'https://youtu.be/vu9Pp7upYeo',
      android: 'https://play.google.com/store/apps/details?id=com.skillmatics.guessin10',
      ios: 'https://apps.apple.com/in/app/guess-in-10-by-skillmatics/id1532193910',
      partnerUrl: 'https://www.skillmatics.in/collections/guess-in-10',
    },
  },
  {
    id: 'mergeverse',
    title: 'MergeVerse',
    genre: 'Mobile · Merge puzzle',
    engine: 'Unity',
    status: 'in-development',
    summary:
      'A merge puzzle for phones. Drop two of the same animal together and they become a bigger one, from a mouse up to an elephant. The 60-second round here is a small version made for this site.',
    ownership: 'original',
    screenshots: ['/games/mergeverse.webp'],
    playableUrl: '/arcade',
  },
  {
    id: 'uv-original-01',
    title: 'UV Original — in development',
    genre: 'To be revealed',
    engine: 'Unreal',
    status: 'in-development',
    summary:
      'An original game growing out of the Unreal and Fortnite work. It has no name to show yet.',
    ownership: 'original',
  },
];

/** Team games from Bhuvanesh's studio jobs. Always name the studio, and never call them solo or UV's own. */
export const credits: StudioCredit[] = [
  {
    studio: 'With Visceral Technology',
    note: 'Fortnite games and instant-play browser games, 2025 to 2026.',
    games: [
      {
        title: 'Break The Egg',
        video: 'https://youtu.be/y-kKN8Ozy4g',
        image: '/games/break-the-egg.webp',
        about: 'A four-player egg-hatching tycoon in Fortnite.',
        part: 'Gameplay, game design and releases',
        link: { label: 'See it on Fortnite', href: 'https://www.fortnite.com/@playpalrealms/9101-4167-9416' },
      },
      {
        title: 'YouTube Tycoon',
        video: 'https://youtu.be/3ksC3IW5kXU',
        image: '/games/youtube-tycoon.webp',
        about: 'A Fortnite tycoon about growing a channel, one sponsor at a time.',
        part: 'Live leaderboard, shop, Battle Pass and economy',
        link: { label: 'See it on Fortnite', href: 'https://www.fortnite.com/@playpalrealms/5872-1683-6309' },
      },
    ],
  },
  {
    studio: 'While at Hornbillfx',
    note: 'Unity developer from 2018, then lead of a team of more than ten from 2023 to 2025: sprint planning in Jira, interviews and hiring, code reviews and mentoring, while still writing code.',
    games: [
      {
        title: 'Harmony: Heroes of Elephantia',
        video: 'https://youtu.be/IqlS6iGr1wQ',
        image: '/games/harmony.webp',
        about: 'A dungeon puzzle made with the Cincinnati Zoo, about protecting the elephants of Northeast India.',
        part: 'Lead developer',
        link: { label: 'Google Play', href: 'https://play.google.com/store/apps/details?id=com.CincinnatiZoo.Harmony' },
      },
      {
        title: 'Makkalin Mudhalvar',
        video: 'https://youtu.be/KRy2pu9woNI',
        image: '/games/makkalin.webp',
        about: 'A turn-based strategy game about running a state, where every decision has a cost.',
        part: 'Team lead and interface design',
        link: { label: 'App Store', href: 'https://apps.apple.com/in/app/makkalin-mudhalvar/id6504998018' },
      },
      {
        title: 'GrameenGuru',
        image: '/games/grameen-guru.webp',
        about: 'An augmented reality app that taught villagers to use ATMs and digital payments, in their own dialects. No longer in the stores.',
        part: 'Lead developer, AR lessons and online content',
        link: { label: 'Watch on YouTube', href: 'https://youtu.be/Su36oe8dOrk' },
      },
    ],
  },
];
