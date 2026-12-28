import type { ChatbotPersona } from '@/content/models';

/** Leo — the lion-cub guide (the cub of the crowned-lion brand mark). */
export const chatbot: ChatbotPersona = {
  name: 'Leo',
  intros: [
    "Rrr-oar! I'm Leo, UV Interactives' guide. Ask me about our free learning packages or the games in the works!",
    "Hey! I'm Leo. Ask me anything about UV Interactives. What do you want to know?",
  ],
  facts: [
    {
      text: 'The Dev Lab has free Unity and C# packages you can install straight from GitHub.',
      route: '/lab',
      routeLabel: 'Open Dev Lab',
    },
    {
      text: 'New to Unity? Start with Unity Fundamentals, then take Coin Rush apart.',
      route: '/lab',
      routeLabel: 'See the packages',
    },
    {
      text: 'UEFN and Verse lessons are on the way. The Unity and C# ones are ready now.',
      route: '/lab',
      routeLabel: 'Dev Lab',
    },
    {
      text: "The studio's first original game is still grey boxes. You can already play the dive on the home page.",
      route: '/games',
      routeLabel: 'See Games',
    },
    {
      text: 'UV Interactives looks after Skillmatics’ Guess In 10, with 50K+ downloads on Android and iOS.',
      route: '/games',
      routeLabel: 'See the work',
    },
    {
      text: 'Every learning package is free and open source. No paywalls, no sign-ups.',
      route: null,
      routeLabel: null,
    },
  ],
};
