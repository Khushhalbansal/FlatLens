-- FlatLens Postgres Schema & Row-Level Security Policies (Supabase + Clerk JWT)
-- Matches live migrations on Supabase project gpmcfuejmkhaenvlzpst.

CREATE TABLE IF NOT EXISTS public.flatlens_societies (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  society_name text NOT NULL,
  locality text NOT NULL,
  city text NOT NULL,
  mold_reports integer NOT NULL DEFAULT 0,
  pest_severity text NOT NULL DEFAULT 'Low',
  water_tanker_months_per_year numeric NOT NULL DEFAULT 0,
  water_tanker_window text NOT NULL DEFAULT 'Minimal',
  avg_deposit_return_pct integer NOT NULL DEFAULT 90,
  avg_deposit_return_days integer NOT NULL DEFAULT 21,
  noise_level text NOT NULL DEFAULT 'Moderate',
  power_backup text NOT NULL DEFAULT 'Tenant Reported',
  report_count integer NOT NULL DEFAULT 0,
  verified_submissions integer NOT NULL DEFAULT 0,
  data_origin text NOT NULL DEFAULT 'Community Verified',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flatlens_society_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  society_id bigint NOT NULL REFERENCES public.flatlens_societies(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  author_tag text NOT NULL,
  mold_issue boolean NOT NULL DEFAULT false,
  pest_issue boolean NOT NULL DEFAULT false,
  electrical_issue boolean NOT NULL DEFAULT false,
  plumbing_issue boolean NOT NULL DEFAULT false,
  tanker_months numeric NOT NULL DEFAULT 0,
  deposit_returned_pct integer NOT NULL DEFAULT 90,
  noise_level text NOT NULL DEFAULT 'Moderate',
  record_type text NOT NULL DEFAULT 'ex_tenant_review',
  deduction_reason text NOT NULL DEFAULT 'Unspecified',
  verification_tier text NOT NULL DEFAULT 'Account Verified',
  flag_count integer NOT NULL DEFAULT 0,
  is_hidden boolean NOT NULL DEFAULT false,
  comment text NOT NULL,
  evidence_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One report per Clerk user per society (upserts own report cleanly, preventing review flooding)
CREATE UNIQUE INDEX IF NOT EXISTS flatlens_society_reports_unique_user_soc
  ON public.flatlens_society_reports (society_id, user_id);

CREATE INDEX IF NOT EXISTS flatlens_society_reports_soc_visible_idx
  ON public.flatlens_society_reports (society_id, created_at DESC)
  WHERE is_hidden = false;

CREATE TABLE IF NOT EXISTS public.flatlens_report_flags (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_id bigint NOT NULL REFERENCES public.flatlens_society_reports(id) ON DELETE CASCADE,
  reporter_user_id text NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, reporter_user_id)
);

CREATE TABLE IF NOT EXISTS public.flatlens_saved_audits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL,
  property_title text NOT NULL,
  city text NOT NULL,
  truth_score integer NOT NULL,
  report_json jsonb NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, property_title)
);

-- Enable RLS on all public tables
ALTER TABLE public.flatlens_societies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flatlens_society_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flatlens_report_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flatlens_saved_audits ENABLE ROW LEVEL SECURITY;

-- Societies: public read; signed-in insert starting at 0; aggregate totals updated ONLY by Postgres triggers
CREATE POLICY "Public can read societies"
  ON public.flatlens_societies FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Authenticated users can insert societies"
  ON public.flatlens_societies FOR INSERT TO authenticated
  WITH CHECK (
    ((SELECT auth.jwt()) ->> 'sub') IS NOT NULL
    AND report_count = 0
    AND verified_submissions = 0
  );

-- Reports: public read; signed-in users manage only their own rows
CREATE POLICY "Public can read society reports"
  ON public.flatlens_society_reports FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Authenticated users can insert own society reports"
  ON public.flatlens_society_reports FOR INSERT TO authenticated
  WITH CHECK (user_id = ((SELECT auth.jwt()) ->> 'sub'));

CREATE POLICY "Authenticated users can update own society reports"
  ON public.flatlens_society_reports FOR UPDATE TO authenticated
  USING (user_id = ((SELECT auth.jwt()) ->> 'sub'))
  WITH CHECK (user_id = ((SELECT auth.jwt()) ->> 'sub'));

-- Flags: users insert/view own flags
CREATE POLICY "Authenticated users can flag reports"
  ON public.flatlens_report_flags FOR INSERT TO authenticated
  WITH CHECK (reporter_user_id = ((SELECT auth.jwt()) ->> 'sub'));

CREATE POLICY "Users can view own flags"
  ON public.flatlens_report_flags FOR SELECT TO authenticated
  USING (reporter_user_id = ((SELECT auth.jwt()) ->> 'sub'));

-- Saved audits: strict per-user isolation via Clerk sub claim
CREATE POLICY "Users select own saved audits"
  ON public.flatlens_saved_audits FOR SELECT TO authenticated
  USING (user_id = ((SELECT auth.jwt()) ->> 'sub'));

CREATE POLICY "Users insert own saved audits"
  ON public.flatlens_saved_audits FOR INSERT TO authenticated
  WITH CHECK (user_id = ((SELECT auth.jwt()) ->> 'sub'));

CREATE POLICY "Users update own saved audits"
  ON public.flatlens_saved_audits FOR UPDATE TO authenticated
  USING (user_id = ((SELECT auth.jwt()) ->> 'sub'))
  WITH CHECK (user_id = ((SELECT auth.jwt()) ->> 'sub'));

CREATE POLICY "Users delete own saved audits"
  ON public.flatlens_saved_audits FOR DELETE TO authenticated
  USING (user_id = ((SELECT auth.jwt()) ->> 'sub'));
