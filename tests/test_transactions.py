import sqlite3, unittest
from pathlib import Path
SCHEMA=Path('drizzle/0000_polite_thunderbird.sql').read_text()
class Transactions(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.execute('PRAGMA foreign_keys=ON');self.db.executescript(SCHEMA)
  self.db.execute("INSERT INTO products (id,sku,name,category,brand,specs,condition,location,price_cents,quantity,created_at,updated_at) VALUES ('p','SKU1','Laptop','Notebooks','Brand','','Usado','A',10000,2,'now','now')")
  self.db.commit()
 def order(self,key,qty=1):
  n=self.db.execute('SELECT COUNT(*)+1 FROM orders').fetchone()[0]
  self.db.execute("INSERT INTO orders (id,number,user_id,customer,contact,notes,total_cents,idempotency_key,created_at,updated_at) VALUES (?,?,'u','C','123','',?,?,'now','now')",(key,n,qty*10000,key))
  self.db.execute("INSERT INTO order_items (id,order_id,product_id,name,sku,quantity,price_cents) VALUES (?,?,'p','Laptop','SKU1',?,10000)",(key+'i',key,qty));self.db.commit()
 def stock(self):return self.db.execute("SELECT quantity FROM products WHERE id='p'").fetchone()[0]
 def confirm(self,key):self.db.execute("UPDATE orders SET status='confirmed' WHERE id=?",(key,))
 def test_creation_does_not_reserve(self):self.order('a',2);self.assertEqual(self.stock(),2)
 def test_confirmation_decrements_once(self):
  self.order('a');self.confirm('a');self.confirm('a');self.assertEqual(self.stock(),1)
 def test_two_orders_cannot_sell_the_same_last_units(self):
  self.order('a',2);self.order('b',2);self.confirm('a');self.db.commit()
  with self.assertRaisesRegex(sqlite3.IntegrityError,'insufficient_stock'):self.confirm('b')
  self.assertEqual(self.stock(),0);self.assertEqual(self.db.execute("SELECT status FROM orders WHERE id='b'").fetchone()[0],'pending')
 def test_multiline_failure_is_atomic(self):
  self.order('a',1)
  self.db.execute("INSERT INTO products (id,sku,name,category,brand,specs,condition,location,price_cents,quantity,created_at,updated_at) VALUES ('p2','SKU2','SSD','Componentes','Brand','','Nuevo','B',1000,0,'now','now')")
  self.db.execute("INSERT INTO order_items VALUES ('i2','a','p2','SSD','SKU2',1,1000)");self.db.commit()
  with self.assertRaisesRegex(sqlite3.IntegrityError,'insufficient_stock'):self.confirm('a')
  self.assertEqual(self.stock(),2)
 def test_in_service_product_cannot_be_confirmed(self):
  self.order('a');self.db.execute("UPDATE products SET status='service' WHERE id='p'")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'insufficient_stock'):self.confirm('a')
 def test_cancel_does_not_change_stock(self):self.order('a');self.db.execute("UPDATE orders SET status='cancelled' WHERE id='a'");self.assertEqual(self.stock(),2)
 def test_confirmed_and_cancelled_are_final(self):
  self.order('a');self.confirm('a')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'invalid_transition'):self.db.execute("UPDATE orders SET status='pending' WHERE id='a'")
 def test_price_snapshot_survives_inventory_change(self):
  self.order('a');self.db.execute("UPDATE products SET price_cents=99999 WHERE id='p'");self.assertEqual(self.db.execute('SELECT price_cents FROM order_items').fetchone()[0],10000)
 def test_stock_change_invalidates_stale_product_version(self):
  self.order('a');self.confirm('a');self.assertEqual(self.db.execute("UPDATE products SET quantity=100 WHERE id='p' AND version=1").rowcount,0)
 def test_only_two_owners_can_exist(self):
  for n in [1,2]:self.db.execute("INSERT INTO members VALUES (?,?,?,?,'owner',?,'now')",(str(n),str(n),str(n)+'@x.com','Owner',n))
  with self.assertRaises(sqlite3.IntegrityError):self.db.execute("INSERT INTO members VALUES ('3','3','3@x.com','Owner','owner',3,'now')")
 def test_request_key_prevents_duplicate_orders(self):
  self.order('a')
  with self.assertRaises(sqlite3.IntegrityError):self.db.execute("INSERT INTO orders (id,number,user_id,customer,contact,notes,total_cents,idempotency_key,created_at,updated_at) VALUES ('b',2,'u','C','123','',10000,'a','now','now')")
if __name__=='__main__':unittest.main()
