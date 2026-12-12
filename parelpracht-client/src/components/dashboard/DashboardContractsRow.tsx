import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button, Header, Icon, Segment, Image, Table } from 'semantic-ui-react';
import { RecentContract } from '../../clients/server.generated';
import { RootState } from '../../stores/store';
import { formatActivityDate } from '../../helpers/activity';
import { getUserName } from '../../stores/user/selectors';
import { getCompanyLogo, getCompanyName } from '../../stores/company/selectors';

interface Props {
  contract: RecentContract;
}

function DashboardContractsRow({ contract }: Props) {
  const navigate = useNavigate();
  const company = useSelector((state: RootState) => getCompanyName(state, contract.companyId));
  const user = useSelector((state: RootState) => getUserName(state, contract.createdById));
  const logoFilename = useSelector((state: RootState) => getCompanyLogo(state, contract.companyId));

  const logo =
    logoFilename !== '' ? (
      <Image
        fluid
        width={2}
        verticalAlign="middle"
        src={`/static/logos/${logoFilename}`}
        style={{
          margin: '0px',
          padding: '0px',
        }}
      />
    ) : (
      <Icon name="briefcase" size="big" style={{ marginLeft: '0.3em' }} />
    );

  return (
    <Segment.Group
      horizontal
      style={{ margin: 0, marginTop: '0.2em' }}
      onClick={() => {
        navigate(`./contract/${contract.id}`);
      }}
    >
      <Segment as={Button} textAlign="left" style={{ paddingLeft: '10px', paddingTop: '5px', paddingBottom: '5px' }}>
        <Table basic="very" style={{ padding: '0px', margin: '0px' }} unstackable>
          <Table.Body>
            <Table.Row>
              <Table.Cell width={2} style={{ padding: '0px', margin: '0px' }}>
                {logo}
              </Table.Cell>
              <Table.Cell>
                <Header>
                  <Header.Content>
                    {company}
                    {' - '}
                    {contract.title}
                    <Header.Subheader>{formatActivityDate(contract.updatedAt, user)}</Header.Subheader>
                  </Header.Content>
                </Header>
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
      </Segment>
    </Segment.Group>
  );
}

export default DashboardContractsRow;
