import { Modal } from 'semantic-ui-react';
import { marked } from 'marked';
import releaseNotes from '../changelog.md?raw';

const changeLog = marked.parse(releaseNotes, { async: false });

function VersionModal() {
  const getVersion = () => {
    const { shortHash, lastTag, lastCommitTags } = __LAST_COMMIT_INFO;
    if (lastCommitTags && lastCommitTags.length > 0) {
      return lastCommitTags.join('-');
    }
    return `${lastTag}-dev-${shortHash}`;
  };

  return (
    <Modal trigger={<span style={{ cursor: 'pointer' }}>ParelPracht {getVersion()}</span>} closeIcon>
      <Modal.Content scrolling style={{ maxHeight: '80vh' }} dangerouslySetInnerHTML={{ __html: changeLog }} />
    </Modal>
  );
}

export default VersionModal;
