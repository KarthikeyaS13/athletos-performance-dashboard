import { Link } from 'react-router-dom';

const SECTIONS = [
  ['What is stored', 'Your email address, what you enter in your profile, and the workouts, records, meals, water and races you log. Passwords are stored only as a one-way hash.'],
  ['Signing in with Google', 'Google shares your name, email address and an account ID. They are used only to create your account and sign you in. AthleteOS never sees your Google password and cannot read your email or files.'],
  ['Strava', 'If you connect Strava, your recent activities are copied so that only you can see them. Copies are deleted when you disconnect or when they have not been refreshed for seven days. They are not used for insights or the leaderboard.'],
  ['Who can see your data', 'Other athletes see nothing unless you join the leaderboard, which shows the name you choose and your totals. The people who run AthleteOS can see accounts and workouts in order to run the service.'],
  ['Services that process data', 'Hosting, database and email providers store or deliver data for AthleteOS. Food searches are sent to a nutrition service without your name or email address.'],
  ['Cookies', 'One cookie keeps you signed in for up to seven days, and a short-lived one protects Google sign-in. Your light or dark choice is kept in your browser. There are no advertising or tracking cookies.'],
  ['Your choices', 'In Settings you can download everything stored about you, leave the leaderboard, disconnect Strava, or delete your account and all its data.'],
];

const Privacy = () => (
  <main className="mx-auto min-h-screen max-w-2xl bg-background px-4 py-10 text-ink">
    <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline">AthleteOS home</Link>
    <h1 className="mt-4 text-3xl font-bold">Privacy</h1>
    {SECTIONS.map(([title, text]) => (
      <section key={title} className="mt-6">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-muted">{text}</p>
      </section>
    ))}
  </main>
);

export default Privacy;
