import { ReactNode, useState } from 'react';
import { Button, Icon, Image, Input, Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FilesClient } from '../../clients/filesClient';
import { Client } from '../../clients/server.generated';
import { SingleEntities } from '../../stores/single/single';
import { RootState } from '../../stores/store';
import { authFetchProfile } from '../../stores/auth/actionCreators';
import UserBackground from '../entities/user/UserBackground';

interface Props {
  entity: SingleEntities;
  entityId: number;
  entityName: string;
  fileName: string;
  fetchEntity: (entityId: number) => void;
  adminView: boolean;
}

function UserBackgroundModal({ entity, entityId, entityName, fileName, fetchEntity, adminView }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loggedInUser = useSelector((state: RootState) => state.auth.profile);
  const [open, setOpen] = useState<boolean>(false);

  const updateAuthedUser = () => {
    if (entity === SingleEntities.User && entityId === loggedInUser!.id) {
      dispatch(authFetchProfile());
    }
  };

  const openModal = () => {
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
  };

  const updateImage = async (fileData: Blob) => {
    const client = new FilesClient();
    const formData = new FormData();
    formData.append('file', fileData);
    const result = await client.uploadBackground(entityId, formData, entity);
    if (result) {
      fetchEntity(entityId);
    }

    updateAuthedUser();
    closeModal();
  };

  const removeImage = async () => {
    const client = new Client();
    const result = await client.deleteUserBackground(entityId);
    if (result) {
      fetchEntity(entityId);
    }

    updateAuthedUser();
    closeModal();
  };

  const renderUserBackground = (): ReactNode => {
    const image =
      fileName === '' ? (
        <Button primary disabled={adminView}>
          <Icon name="picture" />
          {t('pages.user.background.addPersonalBackground')}
        </Button>
      ) : (
        <div>
          <UserBackground fileName={fileName} clickable />
        </div>
      );

    const imageModal =
      fileName === '' ? (
        <Image>
          <Icon name="picture" size="huge" />
        </Image>
      ) : (
        <Image src={`/static/backgrounds/${fileName}`} size="medium" wrapped />
      );

    const deleteButton =
      fileName === '' ? (
        ''
      ) : (
        <Button
          color="red"
          floated="left"
          onClick={() => {
            removeImage().catch(console.error);
          }}
        >
          <Icon name="trash" />
          {t('pages.user.background.deleteUsersBackground', { name: entityName })}
        </Button>
      );

    const uploadButton = adminView ? (
      <h4> Uploading not possible as admin</h4>
    ) : (
      <Modal.Description>
        <h4>{t('pages.user.background.uploadUsersBackground', { name: entityName })}</h4>
        <Input
          type="file"
          id={`form-file-${entityId}-file`}
          onChange={(e) => {
            updateImage(e.target.files![0]).catch(console.error);
          }}
          style={{ width: '80%' }}
        />
      </Modal.Description>
    );

    return (
      <Modal onClose={() => closeModal()} onOpen={() => openModal()} open={open} size="small" trigger={image}>
        <Modal.Header>{t('pages.user.background.modalHeader', { name: entityName })}</Modal.Header>
        <Modal.Content image>
          {imageModal}
          {uploadButton}
        </Modal.Content>
        <Modal.Actions>
          {deleteButton}
          <Button onClick={() => closeModal()}>{t('pages.user.background.cancel')}</Button>
        </Modal.Actions>
      </Modal>
    );
  };

  switch (entity) {
    case SingleEntities.User:
      return renderUserBackground();
    default:
      throw new Error(`Entity ${entity} does not support backgrounds`);
  }
}

export default UserBackgroundModal;
