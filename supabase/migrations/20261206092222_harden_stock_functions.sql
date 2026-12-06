ALTER FUNCTION nexo.record_unit_change() SET search_path = pg_catalog, nexo, pg_temp;
ALTER FUNCTION nexo.record_bulk_change() SET search_path = pg_catalog, nexo, pg_temp;
ALTER FUNCTION nexo.confirm_order_stock() SET search_path = pg_catalog, nexo, pg_temp;
ALTER FUNCTION nexo.complete_stock_step(text,text) SET search_path = pg_catalog, nexo, pg_temp;
ALTER FUNCTION nexo.fulfill_stock() SET search_path = pg_catalog, nexo, pg_temp;
ALTER FUNCTION nexo.receive_return() SET search_path = pg_catalog, nexo, pg_temp;
