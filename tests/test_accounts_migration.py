import sqlite3, unittest
from pathlib import Path
class AccountsMigration(unittest.TestCase):
 def test_existing_admin_and_owners_keep_identity_and_data(self):
  db=sqlite3.connect(':memory:')
  db.executescript(Path('drizzle/0000_polite_thunderbird.sql').read_text())
  db.executescript(Path('drizzle/0001_conscious_swordsman.sql').read_text())
  db.execute("INSERT INTO members VALUES ('original-admin','original-id','admin@example.test','Admin','owner',1,'date')")
  db.execute("INSERT INTO members VALUES ('owner-two','owner-two','other@example.test','Other','owner',2,'date')")
  db.commit()
  db.executescript(Path('drizzle/0002_mature_betty_brant.sql').read_text())
  db.executescript(Path('drizzle/0003_cynical_mimic.sql').read_text())
  self.assertEqual(db.execute("SELECT user_id,role,owner_slot FROM members WHERE id='original-admin'").fetchone(),('original-id','admin',None))
  self.assertEqual(db.execute("SELECT role,owner_slot FROM members WHERE id='owner-two'").fetchone(),('owner',2))
  self.assertEqual(db.execute("SELECT role,owner_slot FROM members WHERE email='enzo'").fetchone(),('owner',1))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO members VALUES ('another-admin','id','x','x','admin',NULL,'date')")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO members VALUES ('third','third','third','x','owner',3,'date')")
