import { useEffect, useState } from 'react';
import { Segment } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Client, RecentContract } from '../../clients/server.generated';
import DashboardContractsRow from './DashboardContractsRow';

function DashboardContracts() {
  const { t } = useTranslation();
  const [contracts, setContracts] = useState<RecentContract[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const client = new Client();
    setLoading(true);
    client
      .getRecentContracts()
      .then((result) => {
        if (!cancelled) {
          setContracts(result);
          setLoading(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Segment loading={loading}>
      <h3>{t('dashboard.recentContracts.header')}</h3>
      {contracts.map((c) => (
        <DashboardContractsRow contract={c} key={c.id} />
      ))}
      <div style={{ marginTop: '1em' }}>
        <NavLink to="/contract/">{t('dashboard.recentContracts.allContracts')}</NavLink>
      </div>
    </Segment>
  );
}

export default DashboardContracts;
