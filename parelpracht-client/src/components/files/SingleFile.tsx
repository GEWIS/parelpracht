import { useState } from 'react';
import { Button, Icon, Input, Popup, Table } from 'semantic-ui-react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Partial_FileParams_, Roles } from '../../clients/server.generated';
import { FilesClient } from '../../clients/filesClient';
import { formatLastUpdate } from '../../helpers/timestamp';
import { deleteFileSingle, saveSingleFile } from '../../stores/single/actionCreators';
import { SingleEntities } from '../../stores/single/single';
import ResourceStatus from '../../stores/resourceStatus';
import AuthorizationComponent from '../AuthorizationComponent';
import { GeneralFile } from './GeneralFile';

interface Props {
  file: GeneralFile;
  create: boolean;
  closeCreate?: (shouldUpdate: boolean) => void;

  entity: SingleEntities;
  entityId: number;

  status: ResourceStatus;
}

const getFileIcon = (fileName: string) => {
  const fileExtension = fileName.split('.').pop();
  if (fileExtension == null) {
    return 'file alternate';
  }
  if (fileExtension.match(/(jpg|jpeg|png|bmp|gif|ico|svg|eps|ps|psd|xcf|ai|cdr|tif|tiff)$/i)) {
    return 'file image';
  }
  if (
    fileExtension.match(
      /(mp4|mkv|avi|mov|flv|f4v|f4p|f4a|f4b|wmv|webm|mpg|mp2|mpeg|mpe|mpv|ogg|ogv|vob|gifv|mng|m4p|m4v|qt|swf|3gp|3g2|h264|rm)$/i,
    )
  ) {
    return 'file video';
  }
  if (
    fileExtension.match(
      /(aa|aac|aax|act|aif|aiff|alac|amr|ape|au|awb|dss|dvf|flac|gsm|iklax|ivs|m4a|m4b|m4p|mid|midi|mmf|mpc|msv|nmf|ogg|oga|mogg|org|opus|ra|rf64|sln|tta|voc|vox|wav|wma|wv|8svx|cda|wpl)$/i,
    )
  ) {
    return 'file audio';
  }
  if (fileExtension.match(/(pdf)$/i)) {
    return 'file pdf';
  }
  if (fileExtension.match(/(zip|rar|7z|tar|arj|deb|pkg|rpm|gz|tar.gz|z)$/i)) {
    return 'file archive';
  }
  if (fileExtension.match(/(docx|doc|odt|docm|dot|dotm|dotx|wps|wpd)$/i)) {
    return 'file word';
  }
  if (fileExtension.match(/(bin|dmg|iso|toast|vcd)$/i)) {
    return 'folder';
  }
  if (fileExtension.match(/(ppt|pptx|odp|pps|key)$/i)) {
    return 'file powerpoint';
  }
  if (fileExtension.match(/(xls|xlsx|xlsm|ods)$/i)) {
    return 'file excel';
  }
  if (fileExtension.match(/(csv|dat|db|dbf|log|mdb|sav|sql|tar|xml)$/i)) {
    return 'database';
  }
  if (fileExtension.match(/(txt|rtf)$/i)) {
    return 'file';
  }
  if (fileExtension.match(/(php)$/i)) {
    return 'php';
  }
  if (fileExtension.match(/(css|asp|aspx|cer|cgi|pl|cfm|part|rss|c|class|cpp|cs|h|java|sh|swift|vb)$/i)) {
    return 'file code';
  }
  if (fileExtension.match(/(js|jsp|ts|tsx)$/i)) {
    return 'js';
  }
  if (fileExtension.match(/(fnt|fon|otf|ttf)$/i)) {
    return 'font';
  }
  if (fileExtension.match(/(py)$/i)) {
    return 'python';
  }
  if (fileExtension.match(/(xhtml|html|htm)$/i)) {
    return 'internet explorer';
  }
  if (fileExtension.match(/(email|eml|emlx|msg|oft|ost|pst|vcf)$/i)) {
    return 'mail';
  }
  return 'file alternate';
};

function SingleFile({ file, create, closeCreate, entity, entityId, status }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [editing, setEditing] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>(file.name);
  const [fileData, setFileData] = useState<Blob | undefined>(undefined);
  const [saveLoading, setSaveLoading] = useState<boolean>(false);

  if (create && (closeCreate === undefined || closeCreate === null)) {
    throw new Error('A "create" SingleFile should also have a closeCreate function');
  }

  const getFile = async () => {
    const client = new FilesClient();
    await client.getFile(entityId, file.id, entity);
  };

  const toFormDataParams = (): FormData => {
    const formData = new FormData();
    formData.append('name', fileName);
    if (fileData) {
      formData.append('file', fileData);
    }
    return formData;
  };

  const toPOSTParams = (): Partial_FileParams_ => {
    return new Partial_FileParams_({
      name: fileName,
    });
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFileName(file.name);
      setFileData(undefined);
    } else if (closeCreate) {
      closeCreate(false);
    }
  };

  const save = async () => {
    if (fileData === undefined) return;

    setSaveLoading(true);

    if (create) {
      const client = new FilesClient();
      const result = await client.uploadFile(entityId, toFormDataParams(), entity);
      if (result) {
        if (closeCreate) closeCreate(true);
      }
    } else {
      dispatch(saveSingleFile(entity, entityId, file.id, toPOSTParams()));
      setEditing(false);
    }

    setSaveLoading(false);
  };

  const remove = () => {
    if (!create && !editing) {
      dispatch(deleteFileSingle(entity, entityId, file.id));
    }
  };

  if (create) {
    return (
      <Table.Row>
        <Table.Cell>
          <Input
            fluid={false}
            id={`form-file-${file.id}-name`}
            placeholder="Name"
            onChange={(e) => setFileName(e.target.value)}
          />
        </Table.Cell>
        <Table.Cell>
          <Input type="file" id={`form-file-${file.id}-file`} onChange={(e) => setFileData(e.target.files![0])} />
        </Table.Cell>
        <Table.Cell>
          <Button icon="x" negative onClick={() => cancel()} title={t('buttons.files.cancel')} />
          <Button
            icon="save"
            positive
            onClick={() => {
              save().catch(console.error);
            }}
            loading={saveLoading}
            title={t('buttons.files.save')}
            disabled={fileData === undefined}
          />
        </Table.Cell>
      </Table.Row>
    );
  }

  if (editing) {
    return (
      <Table.Row>
        {/* <Table.Cell> */}
        {/*  <Icon name={getFileIcon(fileName)} /> */}
        {/*  {file!.downloadName} */}
        {/* </Table.Cell> */}
        <Table.Cell>
          <Input
            id={`form-file-${file.id}-name`}
            value={fileName}
            fluid={false}
            placeholder="Name"
            onChange={(e) => setFileName(e.target.value)}
          />
        </Table.Cell>
        <Table.Cell>{formatLastUpdate(file.updatedAt)}</Table.Cell>
        <Table.Cell>
          <Button icon="x" negative onClick={() => cancel()} title={t('buttons.files.cancel')} />
          <Button
            icon="save"
            positive
            onClick={() => {
              save().catch(console.error);
            }}
            loading={saveLoading}
            title={t('buttons.files.save')}
            disabled={fileData === undefined}
          />
          <Button
            icon="download"
            primary
            onClick={() => {
              getFile().catch(console.error);
            }}
            title={t('buttons.files.download')}
          />
        </Table.Cell>
      </Table.Row>
    );
  }

  const fileHasLabel = file.name !== undefined && file.name !== '';

  return (
    <Table.Row>
      <Table.Cell>
        <Icon name={getFileIcon(file.downloadName)} />
        <span title={file.downloadName}>{file.downloadName}</span>
        {fileHasLabel ? (
          <>
            <br />
            <span className="label" title={file.name}>
              {file.name}
            </span>
          </>
        ) : undefined}
      </Table.Cell>
      <Table.Cell>{formatLastUpdate(file.createdAt)}</Table.Cell>
      <Table.Cell>
        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound={false}>
          <Popup
            trigger={
              <Button
                icon="trash"
                negative
                loading={status === ResourceStatus.DELETING}
                title={t('buttons.files.delete')}
              />
            }
            on="click"
            hideOnScroll
            content={
              <Button
                color="red"
                onClick={() => remove()}
                loading={status === ResourceStatus.DELETING}
                style={{ marginTop: '0.5em' }}
              >
                Delete file
              </Button>
            }
            header="Are you sure you want to delete this file?"
          />
          <Button icon="pencil" primary onClick={() => setEditing(true)} title={t('buttons.files.edit')} />
        </AuthorizationComponent>
        <Button
          icon="download"
          primary
          onClick={() => {
            getFile().catch(console.error);
          }}
          title={t('buttons.files.download')}
        />
      </Table.Cell>
    </Table.Row>
  );
}

export default SingleFile;
