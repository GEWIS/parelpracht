import { useState } from 'react';
import { Button, Feed, Icon, Loader } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { SingleEntities } from '../../stores/single/single';
import ResourceStatus from '../../stores/resourceStatus';
import AuthorizationComponent from '../AuthorizationComponent';
import { Roles } from '../../clients/server.generated';
import CreateCommentRow from './CreateCommentRow';
import { GeneralActivity } from './GeneralActivity';
import ActivityComponent from './ActivityComponent';

interface Props {
  activities: GeneralActivity[];
  componentId: number;
  componentType: SingleEntities;
  // If the document is a ProductInstance, the parentId is the contract ID
  parentId?: number;

  resourceStatus: ResourceStatus;
}

function ActivitiesList({ activities, componentId, componentType, resourceStatus, parentId }: Props) {
  const { t } = useTranslation();
  const [creating, setCreating] = useState<boolean>(false);

  const cancelCreate = () => {
    setCreating(false);
  };

  if (activities === undefined) {
    return <Loader content="Loading" active />;
  }

  let activitiesComponent;
  if (activities.length === 0) {
    activitiesComponent = <h4>{t('entities.product.noActivities')}</h4>;
  } else {
    activitiesComponent = (
      <Feed>
        {[...activities]
          .sort((a, b) => {
            return b.createdAt.getTime() - a.createdAt.getTime();
          })
          .map((activity) => (
            <ActivityComponent
              key={activity.id}
              activity={activity}
              componentId={componentId}
              componentType={componentType}
              parentId={parentId}
            />
          ))}
      </Feed>
    );
  }

  let createRow;

  if (creating) {
    createRow = (
      <>
        <CreateCommentRow
          key={-1}
          create
          close={cancelCreate}
          componentId={componentId}
          componentType={componentType}
          resourceStatus={resourceStatus}
          parentId={parentId}
        />
      </>
    );
  }

  return (
    <>
      <h3>
        {t('entity.activities')}
        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN, Roles.FINANCIAL]} notFound={false}>
          <Button
            icon
            labelPosition="left"
            floated="right"
            style={{ marginTop: '-0.5em' }}
            basic
            onClick={() => setCreating(true)}
          >
            <Icon name="pencil" />
            {t('activities.button.writeComment')}
          </Button>
        </AuthorizationComponent>
      </h3>
      {createRow}
      {activitiesComponent}
    </>
  );
}

export default ActivitiesList;
