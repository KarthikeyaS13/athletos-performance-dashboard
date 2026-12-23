import { Lightbulb } from 'lucide-react';
import { Card } from '../UI/Card';
import { getInsights, whyNoInsights } from '../../utils/insights';

const WITHHELD = {
  history: 'Insights start once you have four weeks of workouts, because before that there is no usual week to compare with.',
  strava: 'Some of your last four weeks came from Strava. Its rules do not allow using that data for insights, and leaving those workouts out would give wrong answers, so none are shown. Your charts still include them.',
};

const Insight = ({ title, finding, evidence, method, confidence, limits }) => (
  <Card>
    <h3 className="text-sm font-semibold text-muted">{title}</h3>
    <p className="mt-1 font-semibold text-ink">{finding}</p>
    <dl className="mt-3 space-y-1 text-sm">
      {evidence.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-muted">{label}</dt>
          <dd className="font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
    <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
      <span className="font-semibold text-ink">{confidence.level} confidence.</span> {confidence.reason}
    </p>
    <details className="mt-1 text-sm text-muted">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-accent">How it works and what it misses</summary>
      <p>{method}</p>
      <p className="mt-2">{limits}</p>
    </details>
  </Card>
);

export const Insights = ({ workouts, today }) => {
  const withheld = whyNoInsights(workouts, today);
  return (
    <section id="insights" aria-labelledby="insights-title">
      <h2 id="insights-title" className="text-xl font-bold text-ink">Insights</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Worked out by fixed rules from workouts you logged here, not by AI. Suggestions, not facts about your body.</p>
      {withheld ? (
        <Card className="flex items-start gap-3 text-sm text-muted">
          <Lightbulb size={20} className="flex-shrink-0 text-accent" aria-hidden="true" /> <p>{WITHHELD[withheld]}</p>
        </Card>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {getInsights(workouts, today).map((insight) => <Insight key={insight.id} {...insight} />)}
        </div>
      )}
    </section>
  );
};
