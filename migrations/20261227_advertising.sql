-- DAMARUN advertiser campaigns and verified payments.
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 advertiser_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 100),
 description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 500),
 image_url text NOT NULL,
 target_url text NOT NULL,
 placement text NOT NULL CHECK (placement IN ('standard','homepage')),
 duration_days integer NOT NULL CHECK (duration_days IN (7,14,30)),
 amount integer NOT NULL CHECK (amount IN (5000,9000,15000,25000)),
 status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','pending_review','approved','rejected','expired')),
 created_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz,
 starts_at timestamptz,
 ends_at timestamptz,
 reviewed_at timestamptz,
 reviewed_by text
);
CREATE TABLE IF NOT EXISTS public.ad_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL UNIQUE REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
 advertiser_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
 tx_ref text NOT NULL UNIQUE,
 transaction_id text UNIQUE,
 amount integer NOT NULL,
 currency text NOT NULL DEFAULT 'NGN' CHECK (currency='NGN'),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','successful','failed')),
 checkout_url text,
 created_at timestamptz NOT NULL DEFAULT now(),
 paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS ad_campaigns_status_created_idx ON public.ad_campaigns(status,created_at DESC);
CREATE INDEX IF NOT EXISTS ad_campaigns_live_idx ON public.ad_campaigns(status,starts_at,ends_at);
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ad_campaigns FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON TABLE public.ad_payments FROM PUBLIC, anonymous, authenticated;
