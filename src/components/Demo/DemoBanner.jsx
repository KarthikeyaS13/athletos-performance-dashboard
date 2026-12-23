import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { logout } from '../../store/slices/authSlice';

/** Shown on every page of the demo, so sample data is never mistaken for a real athlete's. */
export const DemoBanner = () => {
  const isDemo = useSelector((state) => state.auth.user?.isDemo);
  const blocked = useSelector((state) => state.ui.demoBlocked);
  const error = useSelector((state) => state.auth.error);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  if (!isDemo) return null;

  const leaveTo = async (path) => {
    const { meta } = await dispatch(logout());
    if (meta.requestStatus === 'fulfilled') navigate(path, { replace: true });
  };
  const buttonClass = 'min-h-11 px-3 rounded-lg text-sm font-bold underline-offset-4 hover:underline';

  return (
    <section aria-label="Demo" className="sticky top-0 z-50 bg-accent text-white px-4 py-1 flex flex-wrap items-center justify-between gap-x-4">
      <p className="text-sm font-medium py-1">
        <strong>Demo.</strong> All of this is sample data, not a real athlete.{' '}
        <span role="status">{blocked && 'The demo is read-only, so nothing was changed.'}</span>
        {error && <span role="alert"> {error}</span>}
      </p>
      <div className="flex">
        <button type="button" className={buttonClass} onClick={() => leaveTo('/signup')}>Create account</button>
        <button type="button" className={buttonClass} onClick={() => leaveTo('/')}>Exit demo</button>
      </div>
    </section>
  );
};
