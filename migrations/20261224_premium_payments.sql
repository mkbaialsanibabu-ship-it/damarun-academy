-- DAMARUN ACADEMY one-time Premium payment ledger.
-- Apply once to the production Neon database.
CREATE TABLE IF NOT EXISTS public.premium_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  tx_ref text NOT NULL UNIQUE,
  transaction_id text UNIQUE,
  amount integer NOT NULL CHECK (amount = 3000),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'successful', 'failed')),
  checkout_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS premium_payments_user_created_idx
  ON public.premium_payments(user_id, created_at DESC);
ALTER TABLE public.premium_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.premium_payments FROM PUBLIC, anonymous, authenticated;
