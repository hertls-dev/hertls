-- Which card the account currently holds.
--
-- `entitlement_until` alone cannot answer it: a monthly and an annual customer both look like a
-- date, and they are different people to write to. The tier climbs while the entitlement is
-- unbroken and starts over once it has lapsed — see applyPlan in src/lib/auth/entitlement.ts,
-- which is the one implementation of that rule and is shared with the client.
ALTER TABLE accounts ADD COLUMN current_plan TEXT;

-- Backfilled from what each account was actually granted, so existing customers are not
-- reported as having no card at all.
UPDATE accounts SET current_plan = 'lifetime' WHERE is_lifetime = 1;
UPDATE accounts
   SET current_plan = (
     SELECT r.plan FROM redemptions r
      WHERE r.account_id = accounts.id AND r.result = 'ok'
      ORDER BY CASE r.plan WHEN 'lifetime' THEN 3 WHEN 'year' THEN 2 ELSE 1 END DESC
      LIMIT 1
   )
 WHERE current_plan IS NULL;
