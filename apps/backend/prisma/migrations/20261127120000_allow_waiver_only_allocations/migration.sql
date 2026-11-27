-- A payment with a small-balance waiver can exhaust its cash amount on older entries and
-- spread only the waiver onto later entries, so an allocation may carry amount = 0.
ALTER TABLE "payment_allocations" DROP CONSTRAINT "payment_allocations_amount_check";

ALTER TABLE "payment_allocations"
  ADD CONSTRAINT "payment_allocations_amount_check"
  CHECK ("amount" >= 0 AND "waived_amount" >= 0 AND ("amount" > 0 OR "waived_amount" > 0));
