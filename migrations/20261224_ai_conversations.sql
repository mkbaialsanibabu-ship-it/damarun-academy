-- DAMARUN AI cloud conversation history.
-- The API accesses this table through the server-only DATABASE_URL.
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  conversation_id text NOT NULL,
  title text NOT NULL DEFAULT 'New conversation',
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, conversation_id),
  CONSTRAINT ai_conversations_messages_array CHECK (jsonb_typeof(messages) = 'array')
);
CREATE INDEX IF NOT EXISTS ai_conversations_user_updated_idx
  ON public.ai_conversations(user_id, updated_at DESC);
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_conversations FROM PUBLIC, anonymous, authenticated;
