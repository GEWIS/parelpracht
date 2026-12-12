import { useEffect, useRef } from 'react';
import { Modal, Segment } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Gender, Roles, User } from '../clients/server.generated';
import { RootState } from '../stores/store';
import UserProps from '../components/entities/user/UserProps';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { SingleEntities } from '../stores/single/single';
import { getSingle } from '../stores/single/selectors';
import { clearSingle } from '../stores/single/actionCreators';
import { useTitle } from '../components/TitleContext';

function UserCreatePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<User>(state, SingleEntities.User).status);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.User));
  }, [dispatch]);

  useEffect(() => {
    setTitle(t('pages.user.newUser'));
  }, [setTitle, t]);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      navigate('/users');
    }
    prevStatusRef.current = status;
  }, [status, navigate]);

  const close = () => {
    navigate('/users');
  };

  const user: User = {
    id: 0,
    firstName: '',
    lastNamePreposition: '',
    lastName: '',
    email: '',
    replyToEmail: '',
    gender: Gender.UNKNOWN,
    function: '',
    comment: '',
    roles: [],
  } as unknown as User;

  return (
    <Modal onClose={close} open dimmer="blurring" closeOnDimmerClick={false} size="tiny">
      <Segment>
        <AlertContainer />
        <UserProps user={user} create onCancel={close} canEdit={[Roles.GENERAL]} />
      </Segment>
    </Modal>
  );
}

export default UserCreatePage;
