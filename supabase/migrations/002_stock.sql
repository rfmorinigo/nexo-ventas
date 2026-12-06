SET search_path TO nexo, public;

-- The caller locks and versions the parent before editing its physical units.
CREATE FUNCTION record_unit_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE old_available integer := 0; new_available integer; delta integer;
BEGIN
 IF TG_OP='UPDATE' THEN
   IF NEW.product_id<>OLD.product_id OR NEW.id<>OLD.id THEN RAISE EXCEPTION 'invalid_unit'; END IF;
   IF NEW.state=OLD.state THEN RETURN NEW; END IF;
   old_available := (OLD.state='available')::int;
 END IF;
 new_available := (NEW.state='available')::int;
 delta := new_available-old_available;
 UPDATE products SET quantity=quantity+delta WHERE id=NEW.product_id AND tracking='serial';
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_unit'; END IF;
 INSERT INTO stock_movements(product_id,unit_id,asset_tag,order_id,reason,delta)
 VALUES(NEW.product_id,NEW.id,NEW.asset_tag,nullif(current_setting('nexo.order_id',true),''),NEW.state,delta);
 RETURN NEW;
END $$;
CREATE TRIGGER unit_stock AFTER INSERT OR UPDATE ON inventory_units FOR EACH ROW EXECUTE FUNCTION record_unit_change();

CREATE FUNCTION record_bulk_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE previous_quantity integer := 0;
BEGIN
 IF NEW.tracking='bulk' THEN
   IF TG_OP='UPDATE' THEN previous_quantity:=OLD.quantity; END IF;
   IF NEW.quantity<>previous_quantity THEN
     INSERT INTO stock_movements(product_id,order_id,reason,delta) VALUES(NEW.id,
       nullif(current_setting('nexo.order_id',true),''),COALESCE(nullif(current_setting('nexo.reason',true),''),'adjust'),NEW.quantity-previous_quantity);
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bulk_stock AFTER INSERT OR UPDATE OF quantity ON products FOR EACH ROW EXECUTE FUNCTION record_bulk_change();

CREATE FUNCTION confirm_order_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE line order_items%ROWTYPE; product products%ROWTYPE; assigned integer;
BEGIN
 IF NEW.status=OLD.status THEN RETURN NEW; END IF;
 IF OLD.status<>'pending' OR NEW.status NOT IN ('confirmed','cancelled') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
 IF NEW.status='cancelled' THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM order_items WHERE order_id=NEW.id) OR EXISTS(SELECT 1 FROM order_meta WHERE order_id=NEW.id AND fulfillment='cancelled')
 THEN RAISE EXCEPTION 'invalid_transition'; END IF;
 PERFORM set_config('nexo.order_id',NEW.id,true),set_config('nexo.reason','allocated',true);
 FOR line IN SELECT * FROM order_items WHERE order_id=NEW.id ORDER BY product_id LOOP
   SELECT * INTO STRICT product FROM products WHERE id=line.product_id FOR UPDATE;
   IF product.status<>'available' OR product.quantity<line.quantity THEN RAISE EXCEPTION 'insufficient_stock'; END IF;
   IF product.tracking='serial' THEN
     INSERT INTO unit_assignments(order_id,product_id,unit_id,cost_cents)
       SELECT NEW.id,product.id,u.id,u.cost_cents FROM inventory_units u WHERE u.product_id=product.id AND u.state='available'
       ORDER BY u.created_at,u.asset_tag LIMIT line.quantity FOR UPDATE;
     GET DIAGNOSTICS assigned = ROW_COUNT;
     IF assigned<>line.quantity THEN RAISE EXCEPTION 'insufficient_stock'; END IF;
     UPDATE inventory_units SET state='allocated' WHERE id IN (SELECT unit_id FROM unit_assignments WHERE order_id=NEW.id AND product_id=product.id);
   ELSE
     UPDATE products SET quantity=quantity-line.quantity WHERE id=product.id;
     UPDATE order_items SET cost_cents=product.cost_cents WHERE id=line.id;
   END IF;
   UPDATE products SET version=version+1,updated_at=NEW.updated_at WHERE id=product.id;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER confirm_stock BEFORE UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION confirm_order_stock();

CREATE FUNCTION complete_stock_step(order_key text, target text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE line order_items%ROWTYPE; mode text;
BEGIN
 PERFORM set_config('nexo.order_id',order_key,true),set_config('nexo.reason',target,true);
 FOR line IN SELECT * FROM order_items WHERE order_id=order_key ORDER BY product_id LOOP
   SELECT tracking INTO mode FROM products WHERE id=line.product_id FOR UPDATE;
   IF mode='serial' THEN
     UPDATE inventory_units SET state=target WHERE id IN (SELECT unit_id FROM unit_assignments WHERE order_id=order_key AND product_id=line.product_id)
       AND state=CASE WHEN target='service' THEN 'sold' ELSE 'allocated' END;
   ELSIF target<>'sold' THEN
     UPDATE products SET quantity=quantity+line.quantity, status=CASE WHEN target='service' THEN 'service' ELSE status END WHERE id=line.product_id;
   END IF;
   UPDATE products SET version=version+1,updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') WHERE id=line.product_id;
 END LOOP;
END $$;

CREATE FUNCTION fulfill_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.fulfillment=OLD.fulfillment THEN RETURN NEW; END IF;
 IF NEW.fulfillment='cancelled' THEN
   IF OLD.fulfillment<>'pending' OR OLD.payment_status<>'unpaid' OR OLD.payment_link IS NOT NULL THEN RAISE EXCEPTION 'cannot_cancel_paid'; END IF;
   IF EXISTS(SELECT 1 FROM orders WHERE id=NEW.order_id AND status='confirmed') THEN PERFORM complete_stock_step(NEW.order_id,'available'); END IF;
 ELSIF NEW.fulfillment='delivered' THEN
   IF OLD.fulfillment<>'pending' OR NEW.payment_status<>'paid' THEN RAISE EXCEPTION 'invalid_transition'; END IF;
   PERFORM complete_stock_step(NEW.order_id,'sold');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fulfillment BEFORE UPDATE OF fulfillment ON order_meta FOR EACH ROW EXECUTE FUNCTION fulfill_stock();
CREATE FUNCTION receive_return() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status='approved' AND NEW.status='received' THEN PERFORM complete_stock_step(NEW.order_id,'service'); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER return_stock AFTER UPDATE OF status ON return_requests FOR EACH ROW EXECUTE FUNCTION receive_return();
-- Functions run with the privileges of the backend connection. Keep routines private as well.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA nexo FROM PUBLIC;
