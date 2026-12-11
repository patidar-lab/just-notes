(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.JustNotesStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'just-notes:v1';
  const INIT_KEY = 'just-notes:initialized';
  const THEME_KEY = 'just-notes:theme';
  const ACTIVE_KEY = 'just-notes:active';

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'note-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function createNote(options) {
    const opts = options || {};
    const now = typeof opts.now === 'number' ? opts.now : Date.now();
    return {
      id: opts.id || generateId(),
      title: typeof opts.title === 'string' ? opts.title : '',
      body: typeof opts.body === 'string' ? opts.body : '',
      pinned: Boolean(opts.pinned),
      createdAt: typeof opts.createdAt === 'number' ? opts.createdAt : now,
      updatedAt: typeof opts.updatedAt === 'number' ? opts.updatedAt : now,
    };
  }

  function sortNotes(notes) {
    return [...notes].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      if (b.updatedAt !== a.updatedAt) {
        return b.updatedAt - a.updatedAt;
      }
      return b.createdAt - a.createdAt;
    });
  }

  function filterNotes(notes, query) {
    const q = (query || '').trim().toLowerCase();
    const sorted = sortNotes(notes);
    if (!q) {
      return sorted;
    }
    return sorted.filter((note) => {
      const title = (note.title || '').toLowerCase();
      const body = (note.body || '').toLowerCase();
      return title.includes(q) || body.includes(q);
    });
  }

  function getNoteDisplayTitle(note) {
    const explicit = (note.title || '').trim();
    if (explicit) {
      return explicit;
    }
    const firstLine = (note.body || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean);
    if (firstLine) {
      return firstLine.length > 60 ? firstLine.slice(0, 60) + '…' : firstLine;
    }
    return 'Untitled note';
  }

  function getNotePreview(note) {
    const explicit = (note.title || '').trim();
    const cleanBody = (note.body || '').trim();
    if (!cleanBody) {
      return 'Empty note';
    }
    if (!explicit) {
      const lines = cleanBody
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length <= 1) {
        return 'No additional text';
      }
      const rest = lines.slice(1).join(' ');
      return rest.length > 90 ? rest.slice(0, 90) + '…' : rest;
    }
    const collapsed = cleanBody.replace(/\s+/g, ' ');
    return collapsed.length > 90 ? collapsed.slice(0, 90) + '…' : collapsed;
  }

  function getTextStats(text) {
    const value = text || '';
    const trimmed = value.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return {
      words,
      chars: value.length,
    };
  }

  function sanitizeFilename(title) {
    const base = (title || 'untitled-note')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-_ ]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 50);
    return (base || 'untitled-note') + '.md';
  }

  function loadNotes(storage) {
    if (!storage) {
      return [];
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item) => createNote(item));
    } catch {
      return [];
    }
  }

  function saveNotes(storage, notes) {
    if (!storage) {
      return false;
    }
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(notes));
      return true;
    } catch {
      return false;
    }
  }

  function loadInitialNotes(storage) {
    const existing = loadNotes(storage);
    let initialized = false;
    try {
      initialized = Boolean(storage && storage.getItem(INIT_KEY));
    } catch {
      initialized = false;
    }

    if (existing.length > 0 || initialized) {
      return sortNotes(existing);
    }

    const welcome = createNote({
      title: 'Welcome to Just Notes',
      body: [
        'A quiet place to write things down.',
        '',
        '• Everything is saved automatically in your browser.',
        '• Press Alt+N to start a new note.',
        '• Press Ctrl+K (or Cmd+K) to search.',
        '• Pin important notes or export any note as Markdown.',
      ].join('\n'),
      pinned: true,
    });

    const initial = [welcome];
    if (storage) {
      saveNotes(storage, initial);
      try {
        storage.setItem(INIT_KEY, '1');
      } catch {
        // Ignore storage write errors in restricted environments.
      }
    }
    return initial;
  }

  return {
    STORAGE_KEY,
    INIT_KEY,
    THEME_KEY,
    ACTIVE_KEY,
    createNote,
    sortNotes,
    filterNotes,
    getNoteDisplayTitle,
    getNotePreview,
    getTextStats,
    sanitizeFilename,
    loadNotes,
    saveNotes,
    loadInitialNotes,
  };
});
