import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Activity, Flag, HeartPulse, ShieldCheck, Trophy, Utensils, Zap } from 'lucide-react';
import { DemoButton } from '../components/Demo/DemoButton';
import { ThemeToggle } from '../components/UI/ThemeToggle';

const PREVIEWS = [
  { file: 'analytics', title: 'See how hard you are training', text: 'Fitness, fatigue and weekly distance, worked out from the workouts you log.' },
  { file: 'history', title: 'Find any workout', text: 'Runs, rides, swims and strength sessions with distance, time, effort and load.' },
  { file: 'records', title: 'Keep your best times', text: 'Records update by themselves when a workout beats one, and you can add older ones.' },
  { file: 'races', title: 'Count down to race day', text: 'Upcoming races with target times and the days you have left.' },
];

const FEATURES = [
  { icon: Activity, title: 'Training load', text: 'Distance or time multiplied by how hard it felt. The formula is shown in the app.' },
  { icon: HeartPulse, title: 'Recovery you can check', text: 'Every insight lists the numbers behind it and what it cannot know.' },
  { icon: Utensils, title: 'Nutrition and water', text: 'Meals, macros and glasses against your own daily targets.' },
  { icon: Flag, title: 'Race planning', text: 'Dates, distances and target times in one place.' },
  { icon: Trophy, title: 'Optional leaderboard', text: 'Hidden until you choose to join, under a name you pick.' },
  { icon: ShieldCheck, title: 'Your data stays yours', text: 'Download everything or delete your account at any time.' },
];

const STACK = [
  ['Interface', 'React, Redux Toolkit, Tailwind CSS, Recharts'],
  ['Server', 'Node.js, Express, PostgreSQL'],
  ['Sign-in', 'HttpOnly session cookies, hashed passwords, Google OpenID Connect'],
  ['Quality', 'Vitest against a real database, Playwright browser tests, accessibility checks'],
];

const Preview = ({ file, alt, eager }) => {
  const theme = useSelector((state) => state.ui.theme);
  return (
    <img
      src={`/screenshots/${file}-${theme}.webp`}
      alt={`${alt} Sample data.`}
      width="1280"
      height="800"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      className="w-full h-auto rounded-2xl border border-line shadow-xl"
    />
  );
};

const linkClass = 'inline-flex min-h-11 items-center px-3 text-sm font-semibold text-ink hover:text-accent';

const Landing = () => (
  <div className="min-h-screen bg-background text-ink">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
      <span className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
        <span className="rounded-xl bg-accent p-2 text-white"><Zap size={20} aria-hidden="true" /></span> AthleteOS
      </span>
      <nav aria-label="Account" className="flex items-center">
        <ThemeToggle />
        <Link to="/login" className={linkClass}>Sign in</Link>
      </nav>
    </header>

    <main>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:pt-16">
        <div className="max-w-2xl">
          <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Know when to push and when to rest
          </h1>
          <p className="mt-4 text-lg text-muted">
            AthleteOS keeps your running, cycling, swimming, strength, meals and races together, and shows how your training load is changing.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-start">
            <DemoButton className="sm:w-60" />
            <Link to="/signup" className="inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border border-line bg-surface px-7 font-semibold hover:bg-raised">
              Create an account
            </Link>
          </div>
          <p className="mt-3 text-sm text-muted">The demo needs no sign-up. It uses sample data and cannot be changed.</p>
        </div>
        <figure className="mt-12">
          <Preview file="dashboard" alt="The AthleteOS dashboard with training load, distance, nutrition and recovery." eager />
          <figcaption className="mt-3 text-center text-sm text-muted">The real dashboard, showing sample data from the demo.</figcaption>
        </figure>
      </section>

      <section aria-labelledby="preview-title" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 id="preview-title" className="font-display text-3xl font-bold">Look inside</h2>
          <p className="mt-2 text-muted">These are screenshots of the product with sample data.</p>
          <div className="mt-8 grid gap-10 md:grid-cols-2">
            {PREVIEWS.map(({ file, title, text }) => (
              <figure key={file}>
                <Preview file={file} alt={`${title}.`} />
                <figcaption className="mt-4">
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-4 py-16">
        <h2 id="features-title" className="font-display text-3xl font-bold">What it does</h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-5">
              <Icon size={22} className="text-accent" aria-hidden="true" />
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="stack-title" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 id="stack-title" className="font-display text-3xl font-bold">How it is built</h2>
          <dl className="mt-8 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {STACK.map(([name, text]) => (
              <div key={name}>
                <dt className="font-bold">{name}</dt>
                <dd className="mt-1 text-sm text-muted">{text}</dd>
              </div>
            ))}
          </dl>
          <DemoButton className="mt-10 sm:w-60" />
        </div>
      </section>
    </main>

    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted">
      <p>AthleteOS gives training information, not medical advice.</p>
      <Link to="/privacy" className={linkClass}>Privacy</Link>
    </footer>
  </div>
);

export default Landing;
