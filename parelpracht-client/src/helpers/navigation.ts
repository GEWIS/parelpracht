import { NavigateFunction } from 'react-router-dom';

export function closeModal(navigate: NavigateFunction, parentPath: string) {
  // The history package keeps the entry's position in idx; at 0 there is no page of ours to go back to.
  const { idx } = (window.history.state ?? { idx: 0 }) as { idx: number };
  if (idx > 0) {
    navigate(-1);
  } else {
    navigate(parentPath, { replace: true });
  }
}
