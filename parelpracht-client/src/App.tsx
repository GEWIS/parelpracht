import { ErrorInfo } from 'react';
import { ReduxRouter, ReduxRouterSelector } from '@lagunovsky/redux-react-router';
import './App.scss';
import './Form.scss';

import store, { history, RootState } from './stores/store';
import Routes from './Routes';
import { showAlert } from './stores/alerts/actionCreators';
import AlertContainer from './components/alerts/AlertContainer';
import ErrorBoundary from './components/ErrorBoundary';

const routerSelector: ReduxRouterSelector<RootState> = (state) => state.router;

const handleError = (error: Error, info: ErrorInfo) => {
  console.error(error, error.stack, info.componentStack);
  store.dispatch(
    showAlert({
      message: 'An unexpected error occured!',
      title: 'Error',
      type: 'error',
    }),
  );
};

function App() {
  return (
    <ErrorBoundary fallback={<AlertContainer />} onError={handleError}>
      <ReduxRouter history={history} routerSelector={routerSelector}>
        <Routes />
      </ReduxRouter>
    </ErrorBoundary>
  );
}

export default App;
