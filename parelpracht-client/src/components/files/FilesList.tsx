import { ReactNode, useState } from 'react';
import { Button, Icon, Table } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { SingleEntities } from '../../stores/single/single';
import { ContractFile, Roles } from '../../clients/server.generated';
import ResourceStatus from '../../stores/resourceStatus';
import AuthorizationComponent from '../AuthorizationComponent';
import { GeneralFile } from './GeneralFile';
import SingleFile from './SingleFile';
import './FilesList.scss';

interface Props {
  files: GeneralFile[];
  entityId: number;
  entity: SingleEntities;
  status: ResourceStatus;

  fetchEntity: (entityId: number) => void;
  generateModal?: ReactNode;
}

function FilesList({ files, entityId, entity, generateModal, status, fetchEntity }: Props) {
  const { t } = useTranslation();
  const [creating, setCreating] = useState<boolean>(false);

  const cancelCreate = (shouldUpdate: boolean) => {
    setCreating(false);
    if (shouldUpdate) {
      fetchEntity(entityId);
    }
  };

  let createRow;

  if (creating) {
    const file = {
      name: '',
      location: '',
      downloadName: '',
      id: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 0,
    } as ContractFile;
    createRow = (
      <SingleFile
        key={0}
        file={file}
        create
        closeCreate={cancelCreate}
        entity={entity}
        entityId={entityId}
        status={status}
      />
    );
  }

  const noFilesHeader = <h4>{t('entities.product.noFiles')}</h4>;
  const filesList = (
    <Table compact fixed singleLine unstackable className="files">
      <Table.Body>
        {createRow}
        {[...files]
          .sort((a, b) => {
            return b.createdAt.getTime() - a.createdAt.getTime();
          })
          .map((file) => (
            <SingleFile key={file.id} file={file} create={false} entity={entity} entityId={entityId} status={status} />
          ))}
      </Table.Body>
    </Table>
  );

  return (
    <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN, Roles.AUDIT, Roles.FINANCIAL]} notFound={false}>
      <h3>
        {t('entity.files')}
        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound={false}>
          <Button
            icon
            labelPosition="left"
            floated="right"
            style={{ marginTop: '-0.5em' }}
            basic
            onClick={() => setCreating(true)}
          >
            <Icon name="plus" />
            {t('buttons.files.upload')}
          </Button>
        </AuthorizationComponent>
        {generateModal}
      </h3>
      {files.length === 0 ? noFilesHeader : undefined}
      {files.length > 0 || createRow ? filesList : undefined}
    </AuthorizationComponent>
  );
}

export default FilesList;
