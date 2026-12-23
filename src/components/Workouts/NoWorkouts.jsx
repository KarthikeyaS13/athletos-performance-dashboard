import { Activity } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClass } from '../UI/buttonClass';
import { EmptyState } from '../UI/States';

export const NoWorkouts = ({ title = 'No workouts yet', children }) => (
  <EmptyState icon={Activity} title={title} action={<Link to="/log" className={buttonClass()}>Log a workout</Link>}>
    {children}
  </EmptyState>
);
