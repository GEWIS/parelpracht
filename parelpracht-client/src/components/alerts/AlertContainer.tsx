import { useSelector } from 'react-redux';
import { Rail } from 'semantic-ui-react';
import { RootState } from '../../stores/store';
import AlertItem from './AlertItem';
import './AlertContainer.scss';

interface AlertsProps {
  internal?: boolean;
}

function AlertContainer({ internal }: AlertsProps) {
  const alerts = useSelector((state: RootState) => state.alerts);

  return (
    <Rail
      internal={internal}
      position="right"
      style={{ marginTop: internal ? '2em' : undefined, height: 'auto', maxHeight: 'calc(100% - 2em)' }}
    >
      {alerts.map((alert) => (
        <AlertItem key={alert.id} alert={alert} />
      ))}
    </Rail>
  );
}

export default AlertContainer;
