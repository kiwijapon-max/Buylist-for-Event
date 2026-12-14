import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from image_server import save_image, PUBLIC, local_path

class ImageTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.row = dict(id="JA_HNT001-RF", remote=PUBLIC+"normal/JA_HNT001-RF.webp")
        self.data = b'RIFF\x10\x00\x00\x00WEBPVP8 '+bytes(8)

    def test_reuse_offline(self):
        fetch = Mock(return_value=self.data)
        self.assertEqual(save_image(self.folder, self.row, fetch), self.data)
        self.assertEqual((self.folder/'JA_HNT001-RF.webp').read_bytes(), self.data)
        self.assertEqual(save_image(self.folder, self.row, fetch), self.data)
        fetch.assert_called_once_with(self.row['remote'])

    def test_invalid_download(self):
        for data in [b'<html>', self.data[:-1]]:
            with self.assertRaises(ValueError):
                save_image(self.folder, self.row, lambda url: data)
        self.assertFalse(list(self.folder.iterdir()))

    def test_restrict(self):
        for key, value in [('id','../test'), ('remote','https://example.org/file.webp')]:
            with self.assertRaises(ValueError):
                save_image(self.folder, dict(self.row, **{key:value}), lambda url: self.data)

    def test_path(self):
        self.assertEqual(str(local_path('file:///C:/my%20folder/a.jpg')), '/mnt/c/my folder/a.jpg')
