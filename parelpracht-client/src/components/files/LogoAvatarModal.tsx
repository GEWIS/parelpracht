import { ReactNode, useState } from 'react';
import { Button, Icon, Image, Input, Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FilesClient } from '../../clients/filesClient';
import { Client } from '../../clients/server.generated';
import { SingleEntities } from '../../stores/single/single';
import UserAvatar from '../entities/user/UserAvatar';
import { RootState } from '../../stores/store';
import { authFetchProfile } from '../../stores/auth/actionCreators';

interface Props {
  entity: SingleEntities;
  entityId: number;
  entityName: string;
  fileName: string;
  fetchEntity: (entityId: number) => void;
}

function LogoAvatarModal({ entity, entityId, entityName, fileName, fetchEntity }: Props) {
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
    const result = await client.uploadLogo(entityId, formData, entity);
    if (result) {
      fetchEntity(entityId);
    }

    if (entity === SingleEntities.User) updateAuthedUser();
  };

  const removeImage = async () => {
    const client = new Client();
    let result;
    if (entity === SingleEntities.Company) {
      result = await client.deleteCompanyLogo(entityId);
    } else if (entity === SingleEntities.User) {
      result = await client.deleteUserAvatar(entityId);
    }
    if (result) {
      fetchEntity(entityId);
    }

    if (entity === SingleEntities.User) updateAuthedUser();
  };

  const renderUserAvatar = (): ReactNode => {
    const image =
      fileName === '' ? (
        <Button
          floated="right"
          primary
          style={{
            marginTop: '10px',
            whiteSpace: 'nowrap',
          }}
        >
          <Icon name="user circle" />
          {t('pages.user.avatar.addButton')}
        </Button>
      ) : (
        <div>
          <UserAvatar fileName={fileName} size="4rem" clickable imageCss={{ float: 'right' }} />
        </div>
      );

    const imageModal =
      fileName === '' ? (
        <Image>
          <Icon name="user circle" size="huge" />
        </Image>
      ) : (
        <Image src={`/static/logos/${fileName}`} size="medium" wrapped />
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
          {t('pages.user.avatar.deleteUsersAvatar', { name: entityName })}
        </Button>
      );

    return (
      <Modal onClose={() => closeModal()} onOpen={() => openModal()} open={open} size="small" trigger={image}>
        <Modal.Header>{t('pages.user.avatar.modalHeader', { name: entityName })}</Modal.Header>
        <Modal.Content image>
          {imageModal}
          <Modal.Description>
            <h4>{t('pages.user.avatar.uploadUsersAvatar', { name: entityName })}</h4>
            <Input
              type="file"
              id={`form-file-${entityId}-file`}
              onChange={(e) => {
                updateImage(e.target.files![0]).catch(console.error);
              }}
              style={{ width: '80%' }}
            />
          </Modal.Description>
        </Modal.Content>
        <Modal.Actions>
          {deleteButton}
          <Button onClick={() => closeModal()}>{t('buttons.cancel')}</Button>
        </Modal.Actions>
      </Modal>
    );
  };

  const renderCompanyLogo = (): ReactNode => {
    const image =
      fileName === '' ? (
        <Button
          floated="right"
          primary
          style={{
            marginTop: '10px',
            whiteSpace: 'nowrap',
          }}
        >
          <Icon name="building" />
          Add company logo
        </Button>
      ) : (
        <div>
          <Image
            floated="right"
            src={`/static/logos/${fileName}`}
            style={{ cursor: 'pointer', maxHeight: '4rem', width: 'auto' }}
            title="Click to upload a new image"
          />
        </div>
      );

    const imageModal =
      fileName === '' ? (
        <Image>
          <Icon name="building" size="huge" />
        </Image>
      ) : (
        <Image src={`/static/logos/${fileName}`} size="medium" wrapped />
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
          Delete {entityName} logo
        </Button>
      );

    return (
      <Modal onClose={() => closeModal()} onOpen={() => openModal()} open={open} size="small" trigger={image}>
        <Modal.Header>{entityName} Logo</Modal.Header>
        <Modal.Content image>
          {imageModal}
          <Modal.Description>
            <h4>Upload {entityName} logo</h4>
            <Input
              type="file"
              id={`form-file-${entityId}-file`}
              onChange={(e) => {
                updateImage(e.target.files![0]).catch(console.error);
              }}
              style={{ width: '80%' }}
            />
          </Modal.Description>
        </Modal.Content>
        <Modal.Actions>
          {deleteButton}
          <Button onClick={() => closeModal()}>Cancel</Button>
        </Modal.Actions>
      </Modal>
    );
  };

  switch (entity) {
    case SingleEntities.Company:
      return renderCompanyLogo();
    case SingleEntities.User:
      return renderUserAvatar();
    default:
      throw new Error(`Entity ${entity} does not support logos or avatars`);
  }
}

export default LogoAvatarModal;
