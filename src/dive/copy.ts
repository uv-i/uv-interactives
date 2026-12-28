/** What the note in the bottle says. Visitors get them in order, so nobody reads the same one twice until they have found them all. */
export const NOTES = [
  'Make the jump feel good first. Levels can wait.',
  'If two players miss it, it’s not the players.',
  'Grey boxes lie less than pretty ones.',
  'Change one number at a time, then play.',
  'Test it with someone who won’t be polite.',
  'Small and shipped beats big and someday.',
  'Take out your favourite feature. If nobody asks for it back, it was only for you.',
  'A good sound can save a simple animation.',
];

/** A small thing to play with at each light: one slider, in the middle when it is right. The sixth light's toys are the ending's switches and the arcade machine. */
export const TOYS = [
  { name: 'Gravity', from: 'Up', to: 'Heavy' },
  { name: 'Paint', from: 'Colder', to: 'Warmer' },
  { name: 'Call the whale', from: 'Low', to: 'High' },
  { name: 'Lamp', from: 'Off', to: 'Floodlit' },
  { name: 'Juice', from: 'None', to: 'Too much' },
] as const;

/** Words and links for each stop, in pickup order. */
export const STOPS = [
  { name: 'Physics', place: 'The Shallows', line: 'Weight. Clay sinks, wood floats, and you glide. Go bump something.', href: '/lab/unity/unity-fundamentals-06-2d', learn: 'The feel of a good jump' },
  { name: 'Art', place: 'The Reef', line: 'Colour tells players what matters before they read a word.', href: '/lab/unity/ember-hollow-05-shader-vfx-graph', learn: 'Shader basics' },
  { name: 'Sound', place: 'The Dark', line: 'It was silent until now. Did you notice?', href: '/lab/unity/unity-fundamentals-09-audio', learn: 'Game audio' },
  { name: 'Light', place: 'The Deep', line: 'Light decides where you look, and how you feel about it.', href: '/lab/unity/ember-hollow-10-post-processing-finale', learn: 'Post-processing' },
  { name: 'Juice', place: 'The Trench', line: 'Same game, more joy: dash, bubbles, a trail of pearls.', href: '/lab/unity/unity-fundamentals-08-animation', learn: 'Animation and juice' },
  { name: 'Ship it', place: 'The Treasure', line: 'The last light goes in the machine. Look up.', href: '/games', learn: 'Games' },
] as const;
