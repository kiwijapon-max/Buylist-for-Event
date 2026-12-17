"""Store the local editor state atomically across launcher restarts."""
from contextlib import closing
import json
import sqlite3


def exchange(path, expected=None, state=None):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS editor (revision INTEGER, body TEXT)')
        if expected is not None:
            db.execute('BEGIN IMMEDIATE')
        revision, body = db.execute('SELECT revision, body FROM editor').fetchone() or (0, 'null')
        if expected is None:
            return revision, json.loads(body)
        if expected != revision:
            raise FileExistsError('Newer revision')
        db.execute('DELETE FROM editor')
        db.execute('INSERT INTO editor VALUES (?, ?)', (revision + 1, json.dumps(state, ensure_ascii=False)))
        return revision + 1, None
