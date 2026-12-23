import { useId, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Form, Formik } from 'formik';
import * as Yup from 'yup';
import { Calendar, Edit2, Flag, PlusCircle, Timer, Trash2 } from 'lucide-react';
import { Button } from '../components/UI/Button';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { ConfirmDialog, Dialog } from '../components/UI/Dialog';
import { DurationField, FormField } from '../components/UI/FormFields';
import { IconButton } from '../components/UI/IconButton';
import { PageHeader } from '../components/UI/PageHeader';
import { EmptyState } from '../components/UI/States';
import { addRace, deleteRace, updateRace } from '../store/slices/racesSlice';
import { formatDay, formatDuration } from '../utils/format';
import { durationRule } from '../utils/workoutSchema';

const TYPES = ['Marathon', 'Half Marathon', '10K', '5K', 'Triathlon', 'Cycling Race', 'Other'];
const NEW_RACE = { name: '', date: '', type: 'Marathon', distance: '', targetTime: '' };

const RaceSchema = Yup.object({
  name: Yup.string().trim().required('Enter a race name'),
  date: Yup.string().required('Enter a date'),
  distance: Yup.number().moreThan(0, 'Enter a distance above zero').required('Enter a distance'),
  targetTime: durationRule('Enter the time you are aiming for'),
});

const RaceDialog = ({ race, onClose }) => {
  const dispatch = useDispatch();
  const [error, setError] = useState('');

  const save = async (values) => {
    setError('');
    try {
      await dispatch(race ? updateRace(values) : addRace(values)).unwrap();
      onClose();
    } catch (message) {
      setError(message);
    }
  };

  return (
    <Dialog title={race ? 'Edit race' : 'Add a race'} onClose={onClose} className="max-w-xl">
      <Formik initialValues={race ?? NEW_RACE} validationSchema={RaceSchema} onSubmit={save}>
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <FormField name="name" label="Race name" maxLength={255} />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField name="date" label="Date" type="date" />
              <FormField name="type" label="Race type" as="select">
                {TYPES.map((type) => <option key={type}>{type}</option>)}
              </FormField>
              <FormField name="distance" label="Distance (km)" type="number" inputMode="decimal" min="0" step="any" />
              <DurationField name="targetTime" label="Target time" />
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{race ? 'Save changes' : 'Add race'}</Button>
            </div>
          </Form>
        )}
      </Formik>
    </Dialog>
  );
};

const Countdown = ({ days }) => {
  if (days < 0) return <p className="font-semibold text-muted">Past</p>;
  if (days === 0) return <p className="text-2xl font-bold text-accent">Today</p>;
  return <p className="text-muted"><span className="text-3xl font-bold text-accent">{days}</span> {days === 1 ? 'day' : 'days'} left</p>;
};

const RaceItem = ({ race, days, isNext, onEdit, onDelete }) => {
  const titleId = useId();
  return (
    <li aria-labelledby={titleId}>
      <Card className={`flex flex-wrap items-center justify-between gap-4 ${isNext ? '!border-accent' : ''}`}>
        <div className="min-w-0 flex-1 basis-60">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
            <span>{race.type}, {race.distance} km</span>
            {isNext && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-accent">Next up</span>}
          </div>
          <h2 id={titleId} className="break-words text-lg font-bold text-ink">{race.name}</h2>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <span className="flex items-center gap-1.5"><Calendar size={14} aria-hidden="true" /> {formatDay(race.date)}</span>
            <span className="flex items-center gap-1.5"><Timer size={14} aria-hidden="true" /> Target {formatDuration(race.targetTime)}</span>
          </p>
        </div>
        <Countdown days={days} />
        <div className="flex">
          <IconButton icon={Edit2} label={`Edit ${race.name}`} onClick={onEdit} />
          <IconButton icon={Trash2} danger label={`Delete ${race.name}`} onClick={onDelete} />
        </div>
      </Card>
    </li>
  );
};

const RacePlanner = () => {
  const dispatch = useDispatch();
  const [form, setForm] = useState(null); // { race } while the form is open, without a race when adding
  const [deleting, setDeleting] = useState(null);
  const races = useSelector((state) => state.races.data).map((race) => ({
    race,
    days: differenceInCalendarDays(parseISO(race.date), new Date()),
  }));
  // Upcoming races first, nearest on top, then past ones, latest on top
  const sorted = [...races.filter((r) => r.days >= 0).sort((a, b) => a.days - b.days), ...races.filter((r) => r.days < 0).sort((a, b) => b.days - a.days)];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Race Planner"
        action={races.length > 0 && <Button onClick={() => setForm({})}><PlusCircle size={18} aria-hidden="true" /> Add race</Button>}
      >
        Your races, target times and the days left.
      </PageHeader>

      <DataGate needs={['races']} label="your races">
        {races.length === 0 ? (
          <EmptyState icon={Flag} title="No races planned yet" action={<Button onClick={() => setForm({})}>Add your first race</Button>}>
            Add a race with its date and target time to start the countdown.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {sorted.map(({ race, days }, i) => (
              <RaceItem
                key={race.id} race={race} days={days} isNext={i === 0 && days >= 0}
                onEdit={() => setForm({ race })} onDelete={() => setDeleting(race)}
              />
            ))}
          </ul>
        )}
      </DataGate>

      {form && <RaceDialog race={form.race} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete this race?"
          confirmLabel="Delete"
          onConfirm={() => dispatch(deleteRace(deleting.id)).unwrap()}
          onClose={() => setDeleting(null)}
        >
          {deleting.name}, {formatDay(deleting.date)}. This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
};

export default RacePlanner;
