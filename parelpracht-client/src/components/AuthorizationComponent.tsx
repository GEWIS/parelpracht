import { PropsWithChildren } from 'react';
import { useSelector } from 'react-redux';
import { Roles } from '../clients/server.generated';
import NoRights from '../pages/NoRights';
import { authedUserHasRole } from '../stores/auth/selectors';
import { RootState } from '../stores/store';

interface Props extends PropsWithChildren {
  roles: Roles[];
  notFound: boolean;
}

function AuthorizationComponent({ roles, notFound, children }: Props) {
  const isAuthorized = useSelector((state: RootState) => roles.some((role) => authedUserHasRole(state, role)));

  if (isAuthorized) {
    return children;
  }

  if (notFound) {
    return <NoRights />;
  }

  return null;
}

export default AuthorizationComponent;
