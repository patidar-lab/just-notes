(function () {
  const Store = window.JustNotesStore;
  if (!Store) {
    return;
  }

  const els = {
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    themeToggle: document.getElementById('theme-toggle'),
    newNoteBtn: document.getElementById('new-note-btn'),
    emptyNewBtn: document.getElementById('empty-new-btn'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    notesList: document.getElementById('notes-list'),
    sidebarEmpty: document.getElementById('sidebar-empty'),
    sidebarEmptyText: document.getElementById('sidebar-empty-text'),
    notesCount: document.getElementById('notes-count'),
    saveStatus: document.getElementById('save-status'),
    editorActions: document.getElementById('editor-actions'),
    pinBtn: document.getElementById('pin-btn'),
    copyBtn: document.getElementById('copy-btn'),
    exportBtn: document.getElementById('export-btn'),
    deleteBtn: document.getElementById('delete-btn'),
    editorContainer: document.getElementById('editor-container'),
    emptyState: document.getElementById('empty-state'),
    noteTitle: document.getElementById('note-title'),
    noteMeta: document.getElementById('note-meta'),
    noteBody: document.getElementById('note-body'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message'),
    toastUndoBtn: document.getElementById('toast-undo-btn'),
  };

  let notes = [];
  let activeId = null;
  let searchQuery = '';
  let saveTimer = null;
  let toastTimer = null;
  let lastDeleted = null;

  function safeStorage() {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  function applyTheme(theme) {
    const resolved =
      theme ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light');
    document.documentElement.setAttribute('data-theme', resolved);
  }

  function initTheme() {
    const storage = safeStorage();
    let saved = null;
    try {
      saved = storage ? storage.getItem(Store.THEME_KEY) : null;
    } catch {
      saved = null;
    }
    applyTheme(saved);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    const storage = safeStorage();
    try {
      if (storage) {
        storage.setItem(Store.THEME_KEY, next);
      }
    } catch {
      // Ignore storage write errors.
    }
  }

  function formatRelativeTime(timestamp) {
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 10) return 'Just now';
    if (diffSec < 60) return diffSec + 's ago';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }

  function formatFullTimestamp(timestamp) {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function getActiveNote() {
    return notes.find((n) => n.id === activeId) || null;
  }

  function setActiveId(id) {
    activeId = id;
    const storage = safeStorage();
    if (!storage) return;
    try {
      if (id) {
        storage.setItem(Store.ACTIVE_KEY, id);
      } else {
        storage.removeItem(Store.ACTIVE_KEY);
      }
    } catch {
      // Ignore storage write errors.
    }
  }

  function getSavedActiveId() {
    const storage = safeStorage();
    if (!storage) return null;
    try {
      return storage.getItem(Store.ACTIVE_KEY);
    } catch {
      return null;
    }
  }

  function persistNow() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const ok = Store.saveNotes(safeStorage(), notes);
    els.saveStatus.textContent = ok ? 'Saved' : 'Storage unavailable';
  }

  function schedulePersist() {
    els.saveStatus.textContent = 'Saving…';
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(() => {
      persistNow();
    }, 220);
  }

  function showToast(message, options) {
    const opts = options || {};
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    els.toastMessage.textContent = message;
    els.toastUndoBtn.hidden = !opts.canUndo;
    els.toast.hidden = false;
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
      lastDeleted = null;
    }, opts.duration || 4500);
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove('is-open');
    els.sidebarBackdrop.hidden = true;
    els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function openMobileSidebar() {
    if (!window.matchMedia('(max-width: 768px)').matches) {
      return;
    }
    els.sidebar.classList.add('is-open');
    els.sidebarBackdrop.hidden = false;
    els.mobileMenuBtn.setAttribute('aria-expanded', 'true');
  }

  function renderMeta(note) {
    const stats = Store.getTextStats(note.body);
    const wordLabel = stats.words === 1 ? 'word' : 'words';
    const charLabel = stats.chars === 1 ? 'char' : 'chars';
    els.noteMeta.textContent =
      'Edited ' +
      formatFullTimestamp(note.updatedAt) +
      ' · ' +
      stats.words +
      ' ' +
      wordLabel +
      ' · ' +
      stats.chars +
      ' ' +
      charLabel;
  }

  function renderSidebar() {
    const filtered = Store.filterNotes(notes, searchQuery);
    els.notesList.innerHTML = '';

    const total = notes.length;
    if (searchQuery.trim()) {
      els.notesCount.textContent =
        filtered.length + ' of ' + total + (total === 1 ? ' note' : ' notes');
    } else {
      els.notesCount.textContent = total === 1 ? '1 note' : total + ' notes';
    }
    els.clearSearchBtn.hidden = searchQuery.length === 0;

    if (filtered.length === 0) {
      els.sidebarEmpty.hidden = false;
      els.sidebarEmptyText.textContent = searchQuery.trim()
        ? 'No matching notes'
        : 'No notes yet';
      return;
    }

    els.sidebarEmpty.hidden = true;
    const fragment = document.createDocumentFragment();

    filtered.forEach((note) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'note-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', note.id === activeId ? 'true' : 'false');
      btn.dataset.noteId = note.id;

      const top = document.createElement('div');
      top.className = 'note-item-top';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'note-item-title';
      titleSpan.textContent = Store.getNoteDisplayTitle(note);
      top.appendChild(titleSpan);

      if (note.pinned) {
        const pinSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        pinSvg.setAttribute('viewBox', '0 0 24 24');
        pinSvg.setAttribute('fill', 'none');
        pinSvg.setAttribute('stroke', 'currentColor');
        pinSvg.setAttribute('stroke-width', '2');
        pinSvg.setAttribute('stroke-linecap', 'round');
        pinSvg.setAttribute('stroke-linejoin', 'round');
        pinSvg.setAttribute('aria-label', 'Pinned');
        pinSvg.classList.add('note-item-pin');
        const p1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p1.setAttribute('d', 'M12 17v5');
        const p2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p2.setAttribute(
          'd',
          'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z'
        );
        pinSvg.appendChild(p1);
        pinSvg.appendChild(p2);
        top.appendChild(pinSvg);
      }

      const preview = document.createElement('div');
      preview.className = 'note-item-preview';
      preview.textContent = Store.getNotePreview(note);

      const time = document.createElement('div');
      time.className = 'note-item-time';
      time.textContent = formatRelativeTime(note.updatedAt);

      btn.appendChild(top);
      btn.appendChild(preview);
      btn.appendChild(time);
      li.appendChild(btn);
      fragment.appendChild(li);
    });

    els.notesList.appendChild(fragment);
  }

  function renderEditor() {
    const active = getActiveNote();
    if (!active) {
      els.editorContainer.hidden = true;
      els.editorActions.hidden = true;
      els.emptyState.hidden = false;
      els.saveStatus.textContent = '';
      return;
    }

    els.editorContainer.hidden = false;
    els.editorActions.hidden = false;
    els.emptyState.hidden = true;

    if (els.noteTitle.value !== active.title) {
      els.noteTitle.value = active.title;
    }
    if (els.noteBody.value !== active.body) {
      els.noteBody.value = active.body;
    }

    els.pinBtn.setAttribute('aria-pressed', active.pinned ? 'true' : 'false');
    els.pinBtn.setAttribute('aria-label', active.pinned ? 'Unpin note' : 'Pin note');
    els.pinBtn.title = active.pinned ? 'Unpin note' : 'Pin note';
    renderMeta(active);
  }

  function renderAll() {
    renderSidebar();
    renderEditor();
  }

  function selectNote(id) {
    setActiveId(id);
    renderAll();
    closeMobileSidebar();
  }

  function createNewNote() {
    persistNow();
    if (searchQuery) {
      searchQuery = '';
      els.searchInput.value = '';
    }
    const created = Store.createNote();
    notes = Store.sortNotes([created, ...notes]);
    setActiveId(created.id);
    persistNow();
    renderAll();
    closeMobileSidebar();
    els.noteTitle.focus();
  }

  function handleEditorInput() {
    const active = getActiveNote();
    if (!active) return;

    active.title = els.noteTitle.value;
    active.body = els.noteBody.value;
    active.updatedAt = Date.now();

    notes = Store.sortNotes(notes);
    renderMeta(active);
    renderSidebar();
    schedulePersist();
  }

  function togglePinActive() {
    const active = getActiveNote();
    if (!active) return;
    active.pinned = !active.pinned;
    notes = Store.sortNotes(notes);
    persistNow();
    renderAll();
  }

  function deleteActiveNote() {
    const idx = notes.findIndex((n) => n.id === activeId);
    if (idx === -1) return;

    const removed = notes[idx];
    lastDeleted = removed;
    notes = notes.filter((n) => n.id !== removed.id);

    const visible = Store.filterNotes(notes, searchQuery);
    setActiveId(visible.length > 0 ? visible[0].id : notes.length > 0 ? notes[0].id : null);

    persistNow();
    renderAll();
    showToast('Deleted "' + Store.getNoteDisplayTitle(removed) + '"', { canUndo: true });
  }

  function undoDelete() {
    if (!lastDeleted) return;
    const restored = lastDeleted;
    lastDeleted = null;
    notes = Store.sortNotes([restored, ...notes]);
    setActiveId(restored.id);
    els.toast.hidden = true;
    persistNow();
    renderAll();
  }

  async function copyActiveNote() {
    const active = getActiveNote();
    if (!active) return;
    const content = active.title.trim()
      ? active.title.trim() + '\n\n' + active.body
      : active.body;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not copy automatically');
    }
  }

  function exportActiveNote() {
    const active = getActiveNote();
    if (!active) return;
    const title = Store.getNoteDisplayTitle(active);
    const content = active.title.trim()
      ? '# ' + active.title.trim() + '\n\n' + active.body
      : active.body;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = Store.sanitizeFilename(title);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Downloaded ' + link.download);
  }

  function bindEvents() {
    els.themeToggle.addEventListener('click', toggleTheme);
    els.newNoteBtn.addEventListener('click', createNewNote);
    els.emptyNewBtn.addEventListener('click', createNewNote);

    els.mobileMenuBtn.addEventListener('click', () => {
      if (els.sidebar.classList.contains('is-open')) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    });
    els.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    els.searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderSidebar();
    });

    els.clearSearchBtn.addEventListener('click', () => {
      searchQuery = '';
      els.searchInput.value = '';
      renderSidebar();
      els.searchInput.focus();
    });

    els.notesList.addEventListener('click', (e) => {
      const btn = e.target.closest('.note-item');
      if (!btn || !btn.dataset.noteId) return;
      selectNote(btn.dataset.noteId);
    });

    els.noteTitle.addEventListener('input', handleEditorInput);
    els.noteBody.addEventListener('input', handleEditorInput);

    // Support Tab key indentation inside the note body without leaving the textarea.
    els.noteBody.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        const start = els.noteBody.selectionStart;
        const end = els.noteBody.selectionEnd;
        const value = els.noteBody.value;
        els.noteBody.value = value.slice(0, start) + '  ' + value.slice(end);
        els.noteBody.selectionStart = els.noteBody.selectionEnd = start + 2;
        handleEditorInput();
      }
    });

    els.noteTitle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.noteBody.focus();
      }
    });

    els.pinBtn.addEventListener('click', togglePinActive);
    els.copyBtn.addEventListener('click', copyActiveNote);
    els.exportBtn.addEventListener('click', exportActiveNote);
    els.deleteBtn.addEventListener('click', deleteActiveNote);
    els.toastUndoBtn.addEventListener('click', undoDelete);

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openMobileSidebar();
        els.searchInput.focus();
        els.searchInput.select();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        persistNow();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewNote();
        return;
      }
      if (e.key === 'Escape') {
        if (document.activeElement === els.searchInput && searchQuery) {
          searchQuery = '';
          els.searchInput.value = '';
          renderSidebar();
        } else {
          closeMobileSidebar();
        }
      }
    });

    window.addEventListener('beforeunload', persistNow);

    window.addEventListener('storage', (e) => {
      if (e.key === Store.STORAGE_KEY) {
        notes = Store.sortNotes(Store.loadNotes(safeStorage()));
        if (!notes.some((n) => n.id === activeId)) {
          setActiveId(notes.length > 0 ? notes[0].id : null);
        }
        renderAll();
      } else if (e.key === Store.THEME_KEY) {
        applyTheme(e.newValue);
      }
    });
  }

  function init() {
    initTheme();
    notes = Store.loadInitialNotes(safeStorage());
    const savedActive = getSavedActiveId();
    if (savedActive && notes.some((n) => n.id === savedActive)) {
      setActiveId(savedActive);
    } else {
      setActiveId(notes.length > 0 ? notes[0].id : null);
    }
    bindEvents();
    renderAll();
  }

  init();
})();
