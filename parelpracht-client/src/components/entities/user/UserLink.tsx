import { connect } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { Icon } from 'semantic-ui-react';
import { canViewUser } from '../../../stores/auth/selectors';
import { getUserAvatar, getUserName } from '../../../stores/user/selectors';
import { RootState } from '../../../stores/store';
import UserAvatar from './UserAvatar';

interface Props {
  id: number;

  userName: string;
  avatarUrl: string;
  canView: boolean;
}

function UserLink(props: Props) {
  const { id, userName, avatarUrl, canView } = props;
  // the avatarUrl is an empty string if the user does not have an avatar
  const content = (
    <>
      {avatarUrl === '' ? (
        <Icon name="user" />
      ) : (
        <UserAvatar
          size="1.5em"
          fileName={avatarUrl}
          clickable={false}
          imageCss={{ float: 'left', marginRight: '0.3em' }}
        />
      )}
      {userName}
    </>
  );

  return canView ? <NavLink to={`/user/${id}`}>{content}</NavLink> : <span>{content}</span>;
}
const mapStateToProps = (state: RootState, props: { id: number }) => {
  return {
    userName: getUserName(state, props.id),
    avatarUrl: getUserAvatar(state, props.id),
    canView: canViewUser(state, props.id),
  };
};

export default connect(mapStateToProps)(UserLink);
