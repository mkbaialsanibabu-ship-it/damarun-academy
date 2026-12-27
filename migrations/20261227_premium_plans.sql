-- DAMARUN Premium monthly/yearly plans. Existing one-time ₦3,000 payments remain legacy records.
ALTER TABLE public.premium_payments DROP CONSTRAINT IF EXISTS premium_payments_amount_check;
ALTER TABLE public.premium_payments ADD COLUMN IF NOT EXISTS plan text;
UPDATE public.premium_payments SET plan = 'legacy' WHERE plan IS NULL;
ALTER TABLE public.premium_payments ALTER COLUMN plan SET NOT NULL;
ALTER TABLE public.premium_payments ALTER COLUMN plan SET DEFAULT 'monthly';
ALTER TABLE public.premium_payments ADD CONSTRAINT premium_payments_plan_amount_check
  CHECK ((plan = 'monthly' AND amount = 5000) OR (plan = 'yearly' AND amount = 50000) OR (plan = 'legacy' AND amount = 3000));
ALTER TABLE public.student_entitlements ADD COLUMN IF NOT EXISTS premium_expires_at timestamptz;
