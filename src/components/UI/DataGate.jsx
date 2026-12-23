import { useDispatch, useSelector, useStore } from 'react-redux';
import { LOADERS } from '../../store/loaders';
import { ErrorState, LoadingState } from './States';

/** Shows its content only once the data it needs is really there, so nothing looks empty or zero by mistake. */
export const DataGate = ({ needs, label, children }) => {
  const dispatch = useDispatch();
  const store = useStore();
  const error = useSelector((state) => needs.map((key) => state[key].error).find(Boolean));
  const ready = useSelector((state) => needs.every((key) => state[key].loaded));

  const retry = () => {
    const state = store.getState();
    for (const key of needs) if (state[key].error || !state[key].loaded) dispatch(LOADERS[key]());
  };

  return (
    <>
      {error && <ErrorState message={error} onRetry={retry} />}
      {!ready && !error && <LoadingState>Loading {label}…</LoadingState>}
      {ready && children}
    </>
  );
};
