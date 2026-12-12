import { connect } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { canViewUser } from '../../../stores/auth/selectors';
import { getUserName } from '../../../stores/user/selectors';
import { RootState } from '../../../stores/store';

interface Props {
  id: number;

  userName: string;
  canView: boolean;
}

function UserLinkWithoutImage(props: Props) {
  const { id, userName, canView } = props;
  if (!canView) return <span>{userName}</span>;
  return <NavLink to={`/user/${id}`}>{userName}</NavLink>;
}

const mapStateToProps = (state: RootState, props: { id: number }) => {
  return {
    userName: getUserName(state, props.id),
    canView: canViewUser(state, props.id),
  };
};

export default connect(mapStateToProps)(UserLinkWithoutImage);
