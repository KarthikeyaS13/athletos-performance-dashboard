import { useDispatch } from 'react-redux';
import { Card } from '../components/UI/Card';
import { PageHeader } from '../components/UI/PageHeader';
import { WorkoutForm } from '../components/Workouts/WorkoutForm';
import { addWorkout } from '../store/slices/workoutsSlice';

const LogWorkout = () => {
  const dispatch = useDispatch();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Log Workout">Training load is worked out for you.</PageHeader>
      <Card>
        <WorkoutForm submitLabel="Save workout" onSave={(workout) => dispatch(addWorkout(workout)).unwrap()} />
      </Card>
    </div>
  );
};

export default LogWorkout;
