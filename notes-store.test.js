const test = require('node:test');
const assert = require('node:assert/strict');
const Store = require('./notes-store.js');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('createNote sets defaults and timestamps', () => {
  const note = Store.createNote({ title: 'Groceries', body: 'Apples', now: 1000 });
  assert.ok(note.id);
  assert.equal(note.title, 'Groceries');
  assert.equal(note.body, 'Apples');
  assert.equal(note.pinned, false);
  assert.equal(note.createdAt, 1000);
  assert.equal(note.updatedAt, 1000);
});

test('sortNotes puts pinned notes first, then sorts by updatedAt descending', () => {
  const a = Store.createNote({ id: 'a', updatedAt: 100, pinned: false });
  const b = Store.createNote({ id: 'b', updatedAt: 300, pinned: false });
  const c = Store.createNote({ id: 'c', updatedAt: 50, pinned: true });
  const d = Store.createNote({ id: 'd', updatedAt: 200, pinned: true });

  const sorted = Store.sortNotes([a, b, c, d]).map((n) => n.id);
  assert.deepEqual(sorted, ['d', 'c', 'b', 'a']);
});

test('filterNotes matches title and body case-insensitively', () => {
  const notes = [
    Store.createNote({ id: '1', title: 'Meeting Notes', body: 'Discuss roadmap', updatedAt: 10 }),
    Store.createNote({ id: '2', title: 'Shopping', body: 'Oat milk and coffee', updatedAt: 20 }),
  ];

  assert.deepEqual(
    Store.filterNotes(notes, 'ROADMAP').map((n) => n.id),
    ['1']
  );
  assert.deepEqual(
    Store.filterNotes(notes, 'shopping').map((n) => n.id),
    ['2']
  );
  assert.deepEqual(
    Store.filterNotes(notes, '   ').map((n) => n.id),
    ['2', '1']
  );
});

test('display title and preview handle empty titles and multi-line bodies', () => {
  const untitled = Store.createNote({ title: '', body: '\nFirst line here\nSecond line' });
  assert.equal(Store.getNoteDisplayTitle(untitled), 'First line here');
  assert.equal(Store.getNotePreview(untitled), 'Second line');

  const completelyEmpty = Store.createNote({ title: '', body: '' });
  assert.equal(Store.getNoteDisplayTitle(completelyEmpty), 'Untitled note');
  assert.equal(Store.getNotePreview(completelyEmpty), 'Empty note');
});

test('getTextStats counts words and characters accurately', () => {
  assert.deepEqual(Store.getTextStats(''), { words: 0, chars: 0 });
  assert.deepEqual(Store.getTextStats('  hello   world \n'), { words: 2, chars: 17 });
});

test('sanitizeFilename produces safe markdown filenames', () => {
  assert.equal(Store.sanitizeFilename('Project: Alpha / v2!'), 'project-alpha-v2.md');
  assert.equal(Store.sanitizeFilename('   '), 'untitled-note.md');
});

test('loadInitialNotes seeds welcome note once and respects empty state afterward', () => {
  const storage = createMemoryStorage();

  const firstLoad = Store.loadInitialNotes(storage);
  assert.equal(firstLoad.length, 1);
  assert.equal(firstLoad[0].title, 'Welcome to Just Notes');

  // Simulate user deleting all notes
  Store.saveNotes(storage, []);
  const secondLoad = Store.loadInitialNotes(storage);
  assert.equal(secondLoad.length, 0);
});
