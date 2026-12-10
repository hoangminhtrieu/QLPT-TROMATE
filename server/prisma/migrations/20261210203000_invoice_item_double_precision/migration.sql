-- invoice_items.quantity / amount were MySQL FLOAT (single precision, 24-bit mantissa).
-- Whole-VND amounts above 16,777,216 are not all representable: CAST(123456789 AS FLOAT) reads back as 123456790
-- (stored float32 value 123456792). Rent of 20M+ VND per month is realistic, so widen to DOUBLE (exact up to 2^53).
-- Widening is non-destructive. NOTE: payments.amount is still FLOAT and must be widened before Sprint 08 payments.
ALTER TABLE `invoice_items`
    MODIFY `quantity` DOUBLE NOT NULL,
    MODIFY `amount` DOUBLE NOT NULL;
