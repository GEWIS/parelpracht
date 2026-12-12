import { splitLinks } from '../helpers/links';

interface Props {
  text: string;
}

function LinkifiedText({ text }: Props) {
  return (
    <>
      {splitLinks(text).map((part, index) =>
        part.isLink ? (
          <a
            key={index}
            href={part.text}
            target="_blank"
            rel="noopener noreferrer"
            style={{ overflowWrap: 'anywhere' }}
          >
            {part.text}
          </a>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

export default LinkifiedText;
