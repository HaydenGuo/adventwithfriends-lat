export const BLOG_POSTS = [
  {
    slug: 'what-is-a-friends-online-advent-calendar',
    title: 'What Is a Friends Online Advent Calendar (and Why People Love It)?',
    description:
      'Learn how a collaborative online advent calendar works, why friends fill 24 winter windows with notes instead of chocolate, and the best ways to use one.',
    publishedAt: '2026-12-02',
    readTime: '4 min read',
    summary:
      'Why turning 24 winter house windows into a shared space for short friend notes beats generic gift exchanges—and how groups use it from December 1 to 24.',
    bodyHtml: `
      <p>
        Most countdown calendars come from a grocery shelf: twenty-four cardboard flaps hiding identical squares of chocolate for one person.
        A <strong>friends online advent calendar</strong> flips that idea around. Instead of opening treats picked by a factory, you build a digital house with 24 winter windows, share one link, and invite the people you care about to tuck short surprise notes behind the doors for you to open each day from December 1 through December 24.
      </p>

      <h2>The Cozy Winter Windows Metaphor</h2>
      <p>
        At Advent With Friends, every calendar starts as a quiet dusk house—heritage brick, pine cabin, or frosted stone—with twenty-four darkened arched windows numbered 1 through 24.
        As soon as a friend opens your link and leaves a note behind an empty door, that window lights up with a warm amber glow.
      </p>
      <p>
        You can see which windows are lit and who left a note on the outside, while the message itself stays tucked behind the glass until that calendar day arrives.
        Each morning in December feels like walking up to a neighborhood house where another window has come alive with something written just for you.
      </p>

      <h2>How It Differs From Store-Bought Calendars and Solo Apps</h2>
      <ul>
        <li><strong>Personal over generic:</strong> A two-sentence memory or inside joke from someone you actually know lands far harder than another piece of foil-wrapped chocolate.</li>
        <li><strong>Built for groups, not solo tracking:</strong> Solo countdown apps expect one creator to fill all 24 slots alone. A collaborative calendar spreads the fun across your whole circle so nobody has to write twenty-four entries by themselves.</li>
        <li><strong>Lightweight for contributors:</strong> Friends do not need to install an app, create an account, or learn a complicated editor. They pick an open window, write up to 200 characters, sign their name, and light the glass in under thirty seconds.</li>
      </ul>

      <h2>Best Ways Groups Use a Shared Advent Calendar</h2>
      <p>
        Because each note is short and date-locked, groups use shared winter calendars in plenty of creative ways:
      </p>
      <ul>
        <li><strong>Long-distance friends:</strong> When everyone lives in different cities or time zones, waking up to a new unlocked window keeps everyone connected through the busy holiday stretch.</li>
        <li><strong>College roommates &amp; old dorm crews:</strong> Fill doors with shared throwback lines, dining-hall legends, and end-of-semester encouragement.</li>
        <li><strong>Active group chats:</strong> Drop one link in the chat so everyone claims a couple of windows and tries to make the owner laugh on their assigned morning.</li>
        <li><strong>Partners or siblings:</strong> Pair big holiday plans with twenty-four small daily reasons you appreciate each other.</li>
      </ul>

      <h2>Ready to Start Your Own?</h2>
      <p>
        You can <a href="/">make your winter house</a> in less than a minute—no sign-up required—and if your friends want inspiration for what to write behind a door, send them over to our <a href="/advent-calendar-messages">24 copy-ready messages</a> collection for memories, inside jokes, gratitude, and cozy holiday wishes.
      </p>
    `,
  },
  {
    slug: 'how-our-online-advent-calendar-works',
    title: 'How Our Online Advent Calendar Works: No Sign-Up, Time Zones, and Privacy',
    description:
      'A behind-the-scenes look at how we keep your calendar private before each December day arrives, how 10-character codes beat blocked links, and how owner recovery works.',
    publishedAt: '2026-12-02',
    readTime: '5 min read',
    summary:
      'Zero accounts, unambiguous 10-character codes for social apps, server-enforced December timezone locks, and separate private recovery codes explained.',
    bodyHtml: `
      <p>
        When you ask friends to fill an online advent calendar, two things matter immediately: it should take almost zero friction for anyone to join, and nobody should be able to peek behind locked December doors early.
        Here is how Advent With Friends handles sessions, codes, privacy, and time zones behind the scenes—all in a 100% free tool with no account wall.
      </p>

      <h2>Why Zero Sign-Up Works (and How Owner Recovery Stays Safe)</h2>
      <p>
        Requiring logins kills group participation. Most friends clicking a link from a group chat will close the tab if they hit a registration screen.
        Instead, when you create a winter house on <a href="/">our home page</a>, your browser receives an owner session automatically, along with a <strong>separate private recovery code</strong>.
      </p>
      <p>
        That recovery code is never placed on your public share link or inside open-graph previews. Friends who visit your share URL can fill open windows, and writers can edit or remove their own note from their browser session, while only you—via your browser session or the <a href="/recover">owner recovery page</a>—can manage calendar-wide settings, close submissions, or remove a calendar.
      </p>

      <h2>Why 10-Character Codes Beat Broken In-App Links</h2>
      <p>
        Anyone who has ever pasted a URL into an Instagram bio, TikTok caption, or Snapchat story knows that mobile apps frequently block, strip, or trap external links inside restricted webviews.
        To solve that, every winter house gets a short, human-friendly 10-character share code alongside its direct link.
      </p>
      <p>
        Our code alphabet uses only unambiguous characters (<code>2-9</code> and <code>A-Z</code> without <code>0</code>, <code>O</code>, <code>1</code>, or <code>I</code>), and our <a href="/code">code lookup page</a> automatically ignores spaces, dashes, and letter case. Friends can type a code like <code>7K4M 9P2X QW</code> on any browser and jump straight to your house.
      </p>

      <h2>Server-Side Timezone Locking and Late-Fill Rules</h2>
      <p>
        Hiding locked messages with CSS alone is not real privacy—anyone opening browser developer tools could still read the text.
        On Advent With Friends, door locking is enforced on the server against the calendar's chosen IANA timezone:
      </p>
      <ul>
        <li><strong>True midnight unlocks:</strong> Door <code>n</code> opens at <strong>00:00 on December <code>n</code></strong> in the calendar's configured timezone.</li>
        <li><strong>Zero early leaks:</strong> Before a door unlocks, the server never sends its note body to the browser—only the door number, lit status, and optional sender name.</li>
        <li><strong>Late-fill friendly through December 24:</strong> If a friend shows up on December 10 and fills an empty door from December 4, they still can—friends may fill any empty window through the end of <strong>December 24</strong>. Notes left on already-unlocked doors open right away.</li>
      </ul>

      <h2>100% Free With No Account Wall</h2>
      <p>
        There are no paywalls, gated doors, or forced upgrades. You get all 24 winter windows, full timezone protection, unambiguous share codes, and owner recovery completely free.
        Need a quick refresher on finding your link or opening doors? Check our <a href="/help">help guide</a> or <a href="/">create your winter house</a> now.
      </p>
    `,
  },
];
