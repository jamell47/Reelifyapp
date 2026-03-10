import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef();
  const navigate = useNavigate();

  const commands = [
    { id: 'home', name: 'Go to Home', action: () => navigate('/home') },
    { id: 'create', name: 'Create Post', action: () => document.querySelector('.composer-input')?.focus() },
    { id: 'messages', name: 'Open Messages', action: () => navigate('/message') },
    { id: 'notifications', name: 'Open Notifications', action: () => navigate('/notification') },
    { id: 'account', name: 'Open Account', action: () => navigate('/account') },
  ];

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === '/') {
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);

    // Allow opening via custom event (so a header button can open the palette)
    const onOpenEvent = () => setOpen(true);
    window.addEventListener('openCommandPalette', onOpenEvent);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('openCommandPalette', onOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
    setQuery('');
    setSelected(0);
  }, [open]);

  const filtered = commands.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));

  const exec = (cmd) => {
    cmd.action();
    setOpen(false);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (!open) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, filtered.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selected]) exec(filtered[selected]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selected]);

  if (!open) return null;

  return (
    <div className="cmd-palette-backdrop" onClick={() => setOpen(false)}>
      <div className="cmd-palette" onClick={(e) => e.stopPropagation()}>
        <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a command... (Ctrl/Cmd+K)" className="cmd-input" />
        <ul className="cmd-list">
          {filtered.map((c, idx) => (
            <li key={c.id} className={idx === selected ? 'selected' : ''} onMouseEnter={() => setSelected(idx)} onClick={() => exec(c)}>
              {c.name}
            </li>
          ))}
          {filtered.length === 0 && <li className="no-results">No commands found</li>}
        </ul>
      </div>
    </div>
  );
}
