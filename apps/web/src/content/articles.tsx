import type { ReactNode } from 'react';

export interface ArticleLinkProps {
  children: ReactNode;
  articleId?: string;
  href?: string;
}
export type ArticleLink = (props: ArticleLinkProps) => ReactNode;

export interface Article {
  id: string;
  kicker: string;
  title: string;
  dek: string;
  minutes: number;
  Body: (props: { Link: ArticleLink }) => ReactNode;
}

export const ARTICLES: Article[] = [
  {
    id: 'quiet-channel',
    kicker: 'Essay',
    title: 'The quiet channel',
    dek: 'Your breath is the most underused input on your computer.',
    minutes: 3,
    Body: ({ Link }) => (
      <>
        <p>
          Every interface asks for your hands. A keyboard wants ten fingers. A mouse wants a wrist, a shoulder, a
          steady elbow. Even the touchscreen, which was supposed to feel direct, wants a fingertip and the small
          intention behind it.
        </p>
        <p>
          But you are already sending a signal the whole time you sit there. It is slow, continuous, and impossible
          to fake: your breathing. It changes when you lean in, when you relax, when a sentence lands. It is the one
          channel that keeps working when your hands do not.
        </p>
        <h2>Why breath is different</h2>
        <p>
          A switch is binary. Press or do not press. Assistive switch access has to scan the screen one target at a
          time, waiting for you to say <em>now</em>, and that scan is the reason a single sentence can take minutes.
          Eye tracking is precise, but dedicated hardware is expensive, calibration is fussy, and holding a gaze still
          is its own kind of work.
        </p>
        <p>
          Breath is analog. Inhale, exhale, hold - a whole joystick you already own. A camera can see the rise and
          fall of your chest well enough to follow it, and a blink is a natural way to say <em>yes, this one</em>. The
          combination is the point: a continuous channel for movement, a discrete one for commitment.
        </p>
        <blockquote>The best input is the one you already know how to do.</blockquote>
        <p>
          That is the whole idea behind Tideline. You read. Your breath moves the page. When a link drifts under the
          ring, a blink opens it. A smile goes back, if you turn undo gestures on. Nothing to hold, nothing to wear, nothing to charge.
        </p>
        <h2>Quiet matters</h2>
        <p>
          Voice control is powerful, and for many people it is the right answer. It is also public. It fails in a
          shared office, a library, a bedroom at midnight, or for anyone whose speech is not easily understood. Breath
          is private by nature. It makes no sound and leaves no transcript.
        </p>
        <p>
          The trade-off is honesty: breath is a low-bandwidth signal, and any app that pretends otherwise is a magic
          trick. Good hands-free software should show you when it is unsure, stop when it loses you, and always keep a
          way out. You will find that here: a pause you can always reach, a quality light that dims instead of lying,
          and a keyboard that still works.
        </p>
        <p>
          If you want the mechanics, read <Link articleId="field-guide">a field guide to your own tide</Link>. If you
          want to know what the ring is telling you, <Link articleId="ring">what the ring means</Link> is one minute
          long.
        </p>
      </>
    ),
  },
  {
    id: 'field-guide',
    kicker: 'Guide',
    title: 'A field guide to your own tide',
    dek: 'How Tideline hears a breath, and how to give it a clean signal.',
    minutes: 4,
    Body: ({ Link }) => (
      <>
        <p>
          SmartSpectra watches the small movements of your chest and abdomen through an ordinary camera and turns
          them into a breathing waveform. It also tracks face landmarks, blinks, expressions, and - if the light is
          kind - your pulse. Tideline uses the waveform for motion, the blink for selection, and the expression for
          undo.
        </p>
        <h2>Setting up for a good signal</h2>
        <ul>
          <li>Sit one arm's length from the camera, with your chest in frame. A laptop on a desk is ideal.</li>
          <li>Face a window or a lamp. Backlight is the enemy: if the camera sees a bright wall behind you, it sees a silhouette.</li>
          <li>Keep your shoulders still, but do not hold your breath. The app is looking for the breath you already have.</li>
          <li>Blink normally between actions. One slow blink is a click; two quick ones are back.</li>
        </ul>
        <p>
          Calibration is short on purpose: a full inhale, a full exhale, two blinks. That is enough to map
          your range, and you can skip it - Tideline will simply auto-range for the first minute.
        </p>
        <h2>What it does with doubt</h2>
        <p>
          If your face leaves the frame, scrolling stops and the page waits. If the light drops, the quality light
          turns amber and clicks are ignored rather than guessed. If you talk while reading, the page holds still until
          you are done. These are not edge cases; they are the normal texture of a camera-based interface, and
          pretending otherwise is how assistive tech loses trust.
        </p>
        <p>
          Tideline never records video and never stores your vitals. The frames live in memory for as long as it takes
          to decode them. End the session and there is nothing left to delete.
        </p>
        <p>
          Curious where the idea came from? Start with <Link articleId="quiet-channel">the quiet channel</Link>. New
          to the ring? <Link articleId="ring">What the ring means</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'tide-rises',
    kicker: 'Poem · public domain',
    title: 'The Tide Rises, the Tide Falls',
    dek: 'Henry Wadsworth Longfellow, 1880. Verse is a good test of line-locked reading.',
    minutes: 1,
    Body: () => (
      <>
        <p className="verse">
          The tide rises, the tide falls,
          <br />
          The twilight darkens, the curlew calls;
          <br />
          Along the sea-sands damp and brown
          <br />
          The traveller hastens toward the town,
          <br />
          And the tide rises, the tide falls.
        </p>
        <p className="verse">
          Darkness settles on roofs and walls,
          <br />
          But the sea, the sea in the darkness calls;
          <br />
          The little waves, with their soft, white hands,
          <br />
          Efface the footprints in the sands,
          <br />
          And the tide rises, the tide falls.
        </p>
        <p className="verse">
          The morning breaks; the steeds in their stalls
          <br />
          Stamp and neigh, as the hostler calls;
          <br />
          The day returns, but nevermore
          <br />
          Returns the traveller to the shore,
          <br />
          And the tide rises, the tide falls.
        </p>
        <p className="fine">Henry Wadsworth Longfellow, 1880. Public domain.</p>
      </>
    ),
  },
  {
    id: 'ring',
    kicker: 'One minute',
    title: 'What the ring means',
    dek: 'The whole interface, in four gestures and one light.',
    minutes: 1,
    Body: ({ Link }) => (
      <>
        <p>
          The thin ring is the next thing you can act on. It moves down the page in reading order as you scroll, and
          it only ever sits on something that can actually be opened. When it lands, the ring draws itself once -
          the ring has to fill for about a second before a blink counts, so an ordinary blink cannot fire a link by accident.
        </p>
        <ul>
          <li><strong>Breathe out</strong> to move forward. A deeper exhale moves faster. <strong>Breathe in</strong> to slow down, or pull back a little at the end of a deep inhale.</li>
          <li><strong>One blink</strong> opens the ringed target.</li>
          <li><strong>Two quick blinks</strong> go back.</li>
          <li><strong>A smile</strong> does the same when undo gestures are on, for when blinking is tiring.</li>
          <li><strong>Look away</strong> and everything pauses. Come back and it waits half a second before resuming.</li>
        </ul>
        <p>
          No camera? The arrow keys simulate breath, <kbd>Space</kbd> is a blink, <kbd>B</kbd> is a double blink,{' '}
          <kbd>S</kbd> is a smile, and <kbd>P</kbd> pauses. It is the same reader.
        </p>
        <p>
          More detail in <Link articleId="field-guide">the field guide</Link> or <Link articleId="quiet-channel">the
          essay</Link>. Want something that is not about this app? Read <Link articleId="tide-rises">Longfellow's
          tide</Link>.
        </p>
      </>
    ),
  },
];

export const articleById = (id: string): Article | undefined => ARTICLES.find((a) => a.id === id);
