export const MESSAGE_GROUPS = [
  {
    id: 'memories',
    slug: 'memories',
    title: 'Memories',
    description: 'Warm throwbacks to shared nights, trips, and favorite moments from the year.',
    messages: [
      'Still thinking about our late-night drive with the heater broken and the music way too loud. Best night of the year.',
      'Remember when we got caught in that sudden rainstorm and laughed all the way back? I still smile every time it pours.',
      'One of my favorite memories with you is just sitting on the floor eating takeout and talking until 2 a.m. about nothing.',
      'That chaotic weekend trip where every plan fell apart—and somehow it turned into the story we still tell everyone.',
      'Looking back at our old photos from this year, I realized how many of my happiest days had you right there in them.',
      'I still remember the first time we met and how quickly it felt like we had already been friends for years.',
    ],
  },
  {
    id: 'inside-jokes',
    slug: 'inside-jokes',
    title: 'Inside Jokes',
    description: 'Playful callbacks and lighthearted notes only your group chat will fully understand.',
    messages: [
      'Wishing you a December with zero mysterious calendar invites, at least three good snacks, and no repeat of Tuesday.',
      'Here is your official reminder that I was right about the shortcut, even if we never speak of the parking lot again.',
      'May your coffee be hot, your Wi-Fi stay steady, and nobody bring up what happened at karaoke last spring.',
      'Saving you the last good seat and pretending I have no idea why we always end up laughing at the worst possible moment.',
      'Adding one tiny note here before you accuse me of only sending memes instead of actual heartfelt holiday messages.',
      'If anyone asks why this window is glowing, tell them it is classified under the same rule as our group chat name.',
    ],
  },
  {
    id: 'gratitude',
    slug: 'gratitude',
    title: 'Gratitude',
    description: 'Honest thank-you notes for the friends who showed up when it mattered.',
    messages: [
      'Thank you for being the person I can text at a weird hour with half a thought and somehow always feel understood.',
      'This year was a lot sometimes, and having you in my corner made the heavy weeks feel twice as easy to carry.',
      'Grateful for every quiet check-in, every honest piece of advice, and every time you showed up without being asked.',
      'Thank you for always listening without rushing to fix things—you have no idea how much peace that brings me.',
      'I do not say it enough, so here it is in writing: my life is genuinely steadier and brighter because you are in it.',
      'Thank you for celebrating my small wins like they were huge milestones. Everyone deserves a friend like you.',
    ],
  },
  {
    id: 'holiday-wishes',
    slug: 'holiday-wishes',
    title: 'Holiday Wishes',
    description: 'Cozy December wishes for slow mornings, good rest, and a bright new year.',
    messages: [
      'Hope this December gives you slow mornings, warm blankets, and at least a few days with nowhere you need to rush.',
      'Wishing you a peaceful end to the year, good food with people you love, and a fresh start that feels kind to you.',
      'May the lights stay warm, the group chat stay active, and every small thing you have been hoping for find its way.',
      'Sending you a quiet winter wish: rest well, laugh often, and step into the new year knowing how much you are loved.',
      'Hope your mug stays full, your inbox stays quiet, and your favorite winter song comes on right when you need it.',
      'Here is to cozy evenings, good company, and a new year filled with moments worth writing down behind doors like this.',
    ],
  },
];

export const ALL_MESSAGES = MESSAGE_GROUPS.flatMap((group) =>
  group.messages.map((text, index) => ({
    id: `${group.id}-${index + 1}`,
    groupId: group.id,
    groupTitle: group.title,
    category: group.title,
    text,
  })),
);
