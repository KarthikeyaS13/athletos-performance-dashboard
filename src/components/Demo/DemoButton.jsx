import { Play } from 'lucide-react';
import { Button } from '../UI/Button';
import { useDemo } from '../../hooks';

export const DemoStatus = ({ slow, error }) => (
  <>
    <p role="status" className="text-sm text-muted">
      {slow && 'The demo server is waking up. This can take up to a minute.'}
    </p>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
  </>
);

export const DemoButton = ({ size = 'lg', variant = 'primary', className = '' }) => {
  const { busy, slow, error, open } = useDemo();
  return (
    <div className={className}>
      <Button size={size} variant={variant} onClick={open} disabled={busy} className="w-full">
        <Play size={18} aria-hidden="true" /> {busy ? 'Opening the demo…' : 'Open the live demo'}
      </Button>
      {(slow || error) && <div className="mt-2"><DemoStatus slow={slow} error={error} /></div>}
    </div>
  );
};
