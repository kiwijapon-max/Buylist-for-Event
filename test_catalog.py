import unittest
from build_catalog import supplement


class CatalogTest(unittest.TestCase):
    def test_versions_and_existing_print(self):
        entries = {'JA_IAR159-MV': {'name': '既存'}}
        supplement(entries, {}, [
            'IAR159【JP】『CF』【Shadow】凶兆の終焉、バルゴール / Baalghor',
            'IAR005【JP】『RF』【Shadow Brute】血の収穫/Blood Harvest',
            'MPA002【JP】『MV』【Assassin】博士 / Doctor',
            'MPA001【JP】【Assassin】アラクニ/Arakni'])
        self.assertEqual(len(entries), 4)
        self.assertEqual(entries['JA_IAR159-MV']['name'], '既存')
        self.assertEqual(entries['JA_IAR005-RF']['alias'], 'Blood Harvest')
        self.assertEqual(entries['JA_MPA002-MV']['version'], '日 MV')
        self.assertEqual(entries['JA_MPA001']['name'], 'アラクニ')
