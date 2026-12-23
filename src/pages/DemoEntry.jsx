import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell } from '../components/Auth/AuthShell';
import { DemoStatus } from '../components/Demo/DemoButton';
import { Button } from '../components/UI/Button';
import { LoadingState } from '../components/UI/States';
import { useDemo } from '../hooks';

/** The address to share with recruiters: it opens the demo without another click. */
const DemoEntry = () => {
  const { slow, error, open } = useDemo();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    open();
  });

  return (
    <AuthShell subtitle="Live demo with sample data" footer={<Link to="/" className="text-accent hover:underline font-bold">Back to the home page</Link>}>
      {!error && <LoadingState>Opening the demo…</LoadingState>}
      <div className="text-center space-y-4">
        <DemoStatus slow={slow} error={error} />
        {error && <Button onClick={open}>Try again</Button>}
      </div>
    </AuthShell>
  );
};

export default DemoEntry;
