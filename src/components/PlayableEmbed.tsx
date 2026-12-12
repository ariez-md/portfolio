import { useEffect, useState } from 'react';

/* Renders nothing until you click. A third-party player that loads on page load
   would write cookies and make the "no tracking" claim false. */
export default function PlayableEmbed({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <div className="spacer">
      {open ? (
        <iframe
          title={`Play ${title}`}
          src={`https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(title)}&origin=${encodeURIComponent(origin)}`}
          loading="lazy"
          className="embed-frame"
          allow="clipboard-write; encrypted-media; picture-in-picture"
        />
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="embed-button">
          play …
        </button>
      )}
    </div>
  );
}
