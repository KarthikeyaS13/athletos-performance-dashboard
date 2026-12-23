import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/UI/States';

const NotFound = () => (
  <EmptyState
    icon={Compass}
    title="Page not found"
    action={<Link to="/" className="font-semibold text-accent hover:underline">Go to the dashboard</Link>}
  >
    This address does not exist. It may have been moved or mistyped.
  </EmptyState>
);

export default NotFound;
