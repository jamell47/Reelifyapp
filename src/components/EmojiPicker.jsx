import React, { useEffect, useRef } from 'react';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '👏', '🔥', '🎉'];

export default function EmojiPicker({ x = 0, y = 0, onSelect, onClose }) {
  const ref = useRef();

  useEffect(() => {
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
    };
  }, [onClose]);

  const style = {
    position: 'absolute',
    left: x,
    top: y,
    transform: 'translate(-50%, -100%)',
    zIndex: 1000
  };

  return (
    <div ref={ref} style={style} className="emoji-picker">
      {EMOJIS.map((e) => (
        <button key={e} className="emoji-btn" onClick={() => onSelect(e)}>{e}</button>
      ))}
    </div>
  );
}
