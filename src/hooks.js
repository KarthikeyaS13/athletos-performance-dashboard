import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { enterDemo } from './store/slices/authSlice';
import { api } from './utils/api';

/** What the sign-in page can offer, or null while that is unknown. */
export const useSignInOptions = () => {
  const [options, setOptions] = useState(null);
  useEffect(() => {
    let current = true;
    api.get('/auth/options').then((found) => current && setOptions(found)).catch(() => {}); // email sign-in still works
    return () => { current = false; };
  }, []);
  return options;
};

const SLOW_START_MS = 4000;

/** Opens the demo. `slow` turns true when the server is taking a while to wake up. */
export const useDemo = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [state, setState] = useState({ busy: false, slow: false, error: '' });

  const open = async () => {
    setState({ busy: true, slow: false, error: '' });
    const timer = setTimeout(() => setState((s) => ({ ...s, slow: s.busy })), SLOW_START_MS);
    try {
      await dispatch(enterDemo()).unwrap();
      navigate('/', { replace: true });
    } catch (message) {
      setState({ busy: false, slow: false, error: message });
    } finally {
      clearTimeout(timer);
    }
  };
  return { ...state, open };
};
