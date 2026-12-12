import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Button, Input } from 'semantic-ui-react';
import * as validator from 'validator';
import { useTranslation } from 'react-i18next';
import ResourceStatus from '../../stores/resourceStatus';
import { SingleEntities } from '../../stores/single/single';
import { createSingleComment } from '../../stores/single/actionCreators';
import { ActivityParams } from '../../clients/server.generated';
import { createInstanceCommentSingle } from '../../stores/productinstance/actionCreator';
import { showTransientAlert } from '../../stores/alerts/actionCreators';

interface Props {
  create: boolean;
  resourceStatus: ResourceStatus;
  componentId: number;
  componentType: SingleEntities;
  // If the document is a ProductInstance, the parentId is the contract ID
  parentId?: number;

  close: () => void;
}

function CreateCommentRow({ create, componentId, componentType, parentId, close }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [comment, setComment] = useState<string>('');

  const cancel = () => {
    close();
  };

  const toComponentParams = () => {
    return new ActivityParams({
      description: comment,
    });
  };

  const addComment = () => {
    if (componentType === SingleEntities.ProductInstance) {
      dispatch(createInstanceCommentSingle(parentId!, componentId, toComponentParams()));
    } else {
      dispatch(createSingleComment(componentType, componentId, toComponentParams()));
    }
    dispatch(
      showTransientAlert({
        title: 'Success',
        message: `Posted comment ${comment} successfully.`,
        type: 'success',
        displayTimeInMs: 3000,
      }),
    );
    cancel();
  };

  return (
    <>
      <h4>{create ? t('activities.button.postComment') : t('activities.button.details')}</h4>

      <Button floated="right" icon="save" positive onClick={() => addComment()} disabled={validator.isEmpty(comment)} />
      <Button floated="right" icon="close" negative onClick={() => cancel()} />

      <Input
        fluid
        id="form-input-comment"
        placeholder={t('activities.newComment')}
        onChange={(e) => setComment(e.target.value)}
      />
    </>
  );
}

export default CreateCommentRow;
