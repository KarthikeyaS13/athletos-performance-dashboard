import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Form, Formik } from 'formik';
import { Download, Trash2 } from 'lucide-react';
import AccountCard from '../components/Settings/AccountCard';
import LeaderboardPrivacy from '../components/Settings/LeaderboardPrivacy';
import StravaCard from '../components/Strava/StravaCard';
import { Button } from '../components/UI/Button';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { ConfirmDialog } from '../components/UI/Dialog';
import { FormField } from '../components/UI/FormFields';
import { PageHeader } from '../components/UI/PageHeader';
import { updateProfile, updateTargets } from '../store/slices/settingsSlice';
import { api } from '../utils/api';

const number = (max) => ({ type: 'number', inputMode: 'decimal', min: 0, max, step: 'any' });

const PROFILE = [
  { name: 'name', label: 'Name', autoComplete: 'name', maxLength: 100 },
  { name: 'age', label: 'Age', ...number(120) },
  { name: 'weight', label: 'Weight (kg)', ...number(500) },
  { name: 'maxHR', label: 'Max heart rate (bpm)', ...number(250) },
];

const TARGETS = [
  { name: 'weeklyRunKm', label: 'Running a week (km)', ...number(1000) },
  { name: 'weeklyCycleKm', label: 'Cycling a week (km)', ...number(3000) },
  { name: 'dailyCalories', label: 'Energy a day (kcal)', ...number(20000) },
  { name: 'dailyProtein', label: 'Protein a day (g)', ...number(1000) },
  { name: 'dailyCarbs', label: 'Carbs a day (g)', ...number(2000) },
  { name: 'dailyFat', label: 'Fat a day (g)', ...number(1000) },
  { name: 'dailyWater', label: 'Water a day (glasses)', ...number(50), step: 1 },
];

const SettingsForm = ({ title, text, fields, values, save, submitLabel }) => {
  const dispatch = useDispatch();
  const [result, setResult] = useState(null); // { ok, message }

  const submit = async (changed) => {
    setResult(null);
    try {
      await dispatch(save(changed)).unwrap();
      setResult({ ok: true, message: 'Saved.' });
    } catch (message) {
      setResult({ ok: false, message });
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-muted">{text}</p>
      <Formik initialValues={values} enableReinitialize onSubmit={submit}>
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => <FormField key={field.name} {...field} />)}
            </div>
            {result && <p role={result.ok ? 'status' : 'alert'} className={`text-sm font-medium ${result.ok ? 'text-success' : 'text-danger'}`}>{result.message}</p>}
            <Button type="submit" size="sm" disabled={isSubmitting}>{submitLabel}</Button>
          </Form>
        )}
      </Formik>
    </Card>
  );
};

const DataCard = ({ settings }) => {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    setError('');
    try {
      const { downloadProfilePdf } = await import('../utils/reports');
      downloadProfilePdf(settings, new Date());
    } catch {
      setError('Could not create the report. Please try again.');
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink">Training data</h2>
      <p className="mb-4 mt-1 text-sm text-muted">The report is a PDF with your profile and targets.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={download}><Download size={16} aria-hidden="true" /> Download report</Button>
        <Button size="sm" variant="danger" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden="true" /> Clear all data</Button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {confirming && (
        <ConfirmDialog
          title="Clear all data?"
          confirmLabel="Clear all data"
          onConfirm={async () => {
            await api.post('/settings/clear-data');
            window.location.reload();
          }}
          onClose={() => setConfirming(false)}
        >
          This permanently deletes your workouts, records, meals, races and targets. Your account stays.
        </ConfirmDialog>
      )}
    </Card>
  );
};

const Settings = () => {
  const settings = useSelector((state) => state.settings);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="Settings">Your profile, targets, connections and account.</PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <DataGate needs={['settings']} label="your settings">
            <SettingsForm title="Profile" text="Only you can see this." fields={PROFILE} values={settings.profile} save={updateProfile} submitLabel="Save profile" />
            <SettingsForm title="Targets" text="These start with common defaults. Change them to fit you." fields={TARGETS} values={settings.targets} save={updateTargets} submitLabel="Save targets" />
          </DataGate>
        </div>
        <div className="space-y-4">
          <StravaCard />
          <Card>
            <h2 className="mb-1 text-lg font-semibold text-ink">Leaderboard</h2>
            <LeaderboardPrivacy />
          </Card>
          <DataCard settings={settings} />
          <AccountCard />
        </div>
      </div>
    </div>
  );
};

export default Settings;
