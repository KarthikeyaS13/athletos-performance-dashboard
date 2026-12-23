import { configureStore } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { rootReducer } from '../store';

/** Renders UI with a real store, optionally preloaded with slice state. Data counts as loaded unless a test says otherwise. */
export const renderApp = (ui, { route = '/', state } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test' });
  const preloadedState = Object.fromEntries(
    Object.entries(initial).map(([key, slice]) => [key, { ...slice, ...('loaded' in slice && { loaded: true }), ...state?.[key] }])
  );
  const store = configureStore({ reducer: rootReducer, preloadedState });
  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </Provider>
    ),
  };
};
