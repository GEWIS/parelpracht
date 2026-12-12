import { useCallback, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Header, Loader, Segment } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Roles, User } from '../clients/server.generated';
import { fetchSingle, clearSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import UserProps from '../components/entities/user/UserProps';
import ResourceStatus from '../stores/resourceStatus';
import UserSummary from '../components/entities/user/UserSummary';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import { formatContactName } from '../helpers/contact';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import UserMoveAssignmentsButton from '../components/entities/user/UserMoveAssignmentsButton';
import { canViewUser } from '../stores/auth/selectors';
import { isProfile } from '../stores/user/selectors';
import UserApiKey from '../components/entities/user/UserApiKey';
import UserBackgroundModal from '../components/files/UserBackgroundModal';
import AuthorizationComponent from '../components/AuthorizationComponent';
import UserAuthSettings from '../components/entities/user/UserAuthSettings';
import { useTitle } from '../components/TitleContext';
import NotFound from './NotFound';
import NoRights from './NoRights';

function SingleUserPage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const user = useSelector((state: RootState) => getSingle<User>(state, SingleEntities.User).data);
  const status = useSelector((state: RootState) => getSingle<User>(state, SingleEntities.User).status);
  const isProfilePage = useSelector((state: RootState) => isProfile(state));

  const fetchUser = useCallback((id: number) => dispatch(fetchSingle(SingleEntities.User, id)), [dispatch]);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.User));
    if (params.userId) {
      dispatch(fetchSingle(SingleEntities.User, Number.parseInt(params.userId, 10)));
    }
  }, [params.userId, dispatch]);

  useEffect(() => {
    setTitle(
      user === undefined
        ? t('entity.user')
        : formatContactName(user.firstName, user.lastNamePreposition, user.lastName),
    );
  }, [user, setTitle, t]);

  const prevStatusRef = useRef(status);
  const prevUserRef = useRef(user);

  useEffect(() => {
    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      navigate('/users');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `User ${prevUserRef.current?.firstName} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
    prevUserRef.current = user;
  }, [status, user, navigate, dispatch]);

  if (status === ResourceStatus.NOTFOUND) {
    return <NotFound />;
  }

  if (user === undefined) {
    return (
      <Container style={{ paddingTop: '1em' }}>
        <Loader content="Loading" active />
      </Container>
    );
  }

  return (
    <>
      <Segment style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }} vertical basic>
        <Container>
          <Breadcrumb
            icon="right angle"
            sections={[
              { key: 'Users', content: <NavLink to="/users">Users</NavLink> },
              {
                key: 'User',
                content: formatContactName(user.firstName, user.lastNamePreposition, user.lastName),
                active: true,
              },
            ]}
          />
        </Container>
      </Segment>
      <Container style={{ marginTop: '1.25em' }}>
        <UserSummary />
        <Grid columns={2} stackable>
          <Grid.Column>
            <Segment>
              <UserProps user={user} canEdit={[Roles.ADMIN]} />
            </Segment>
          </Grid.Column>
          <Grid.Column>
            <Segment>
              <h3>{t('pages.user.responsibilities.header')}</h3>
              <p>{t('pages.user.responsibilities.description')}</p>
              <UserMoveAssignmentsButton userId={user.id} />
            </Segment>
            {isProfilePage ? (
              <Segment>
                <Header as="h3">{t('pages.user.apiKey.header')}</Header>
                <p>
                  {t('pages.user.apiKey.description1')} <code>Authentication</code>{' '}
                  {t('pages.user.apiKey.description2')}
                  <br />
                  <b>{t('pages.user.apiKey.warning')}</b>
                </p>
                <UserApiKey />
              </Segment>
            ) : null}
            {isProfilePage ? (
              <Segment>
                <Header as="h3">{t('pages.user.background.header')}</Header>
                <UserBackgroundModal
                  entity={SingleEntities.User}
                  entityId={user.id}
                  entityName={user.firstName}
                  fileName={user.backgroundFilename}
                  fetchEntity={fetchUser}
                  adminView={false}
                />
              </Segment>
            ) : (
              <AuthorizationComponent roles={[Roles.ADMIN]} notFound={false}>
                <Segment>
                  <Header as="h3">{t('pages.user.background.header')}</Header>
                  <UserBackgroundModal
                    entity={SingleEntities.User}
                    entityId={user.id}
                    entityName={user.firstName}
                    fileName={user.backgroundFilename}
                    fetchEntity={fetchUser}
                    adminView
                  />
                </Segment>
              </AuthorizationComponent>
            )}
            <AuthorizationComponent roles={[Roles.ADMIN]} notFound={false}>
              <UserAuthSettings user={user} />
            </AuthorizationComponent>
          </Grid.Column>
        </Grid>
      </Container>
    </>
  );
}

function AuthorizedSingleUserPage() {
  const { userId } = useParams();
  const canView = useSelector((state: RootState) => canViewUser(state, Number(userId)));

  return canView ? <SingleUserPage /> : <NoRights />;
}

export default AuthorizedSingleUserPage;
