import tempfile
import unittest
from pathlib import Path
from storage import exchange


class StorageTest(unittest.TestCase):
    def test_reopen_and_reject_stale_tab(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'test.db'
            self.assertEqual(exchange(path), (0, None))
            data = {'active': 'HOT BUY LIST', 'lists': [{'name': 'HOT BUY LIST'}]}
            self.assertEqual(exchange(path, 0, data), (1, None))
            self.assertRaises(FileExistsError, exchange, path, 0, {})
            self.assertEqual(exchange(path), (1, data))
