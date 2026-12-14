import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import { getErrorMessage } from '../stores/errorHandling';

/**
 * Returns a function that waits for a request and shows a toast with the result.
 * That function returns whether the request succeeded.
 */
export function useAlertedRequest() {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  return useCallback(
    async (request: Promise<unknown>, successMessage: string): Promise<boolean> => {
      try {
        await request;
      } catch (e) {
        dispatch(showTransientAlert({ title: t('other.alerts.error'), message: getErrorMessage(e), type: 'error' }));
        return false;
      }
      dispatch(
        showTransientAlert({
          title: t('other.alerts.success'),
          message: successMessage,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
      return true;
    },
    [dispatch, t],
  );
}
