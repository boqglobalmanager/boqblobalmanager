-- Phase 2 Migration 1: Multi-tenant profiles, organizations, RBAC, subscriptions & audit logs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- User profiles linked 1:1 with Supabase Auth users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  preferred_locale text NOT NULL DEFAULT 'en',
  preferred_currency text NOT NULL DEFAULT 'USD',
  is_platform_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Customer organizations (multi-tenant boundary)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  legal_name text,
  country text NOT NULL,
  city text NOT NULL,
  business_email text NOT NULL,
  telephone text,
  industry text NOT NULL,
  website text,
  preferred_locale text NOT NULL DEFAULT 'en',
  preferred_currency text NOT NULL DEFAULT 'USD',
  email_mode text NOT NULL DEFAULT 'combined'
    CHECK (email_mode IN ('customer_email', 'ironcrest_email', 'combined')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Roles (global/system roles or org-scoped roles)
CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT true,
  UNIQUE (organization_id, slug)
);

-- Granular permissions
CREATE TABLE IF NOT EXISTS public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL
);

-- Role-to-permission mapping
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- Organization membership
CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('invited', 'active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- Subscriptions, invoices & payments
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan_code text NOT NULL,
  status text NOT NULL CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  ai_credits_monthly integer NOT NULL DEFAULT 0 CHECK (ai_credits_monthly >= 0),
  ai_credits_used integer NOT NULL DEFAULT 0 CHECK (ai_credits_used >= 0),
  current_period_start timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void')),
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  provider text NOT NULL,
  provider_reference text,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Immutable audit trail
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs records are immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_no_update
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(target_org_id uuid, allowed_slugs text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.roles r ON r.id = om.role_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND r.slug = ANY(allowed_slugs)
  );
$$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_org_members_org_user ON public.organization_members(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_org ON public.subscriptions(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON public.audit_logs(organization_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Organizations policies
CREATE POLICY orgs_select_member ON public.organizations
  FOR SELECT USING (public.is_org_member(id));

CREATE POLICY orgs_insert_authenticated ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

CREATE POLICY orgs_update_admin ON public.organizations
  FOR UPDATE USING (public.has_org_role(id, ARRAY['organization_owner', 'administrator']))
  WITH CHECK (public.has_org_role(id, ARRAY['organization_owner', 'administrator']));

-- Roles & permissions policies
CREATE POLICY roles_select_visible ON public.roles
  FOR SELECT USING (organization_id IS NULL OR public.is_org_member(organization_id));

CREATE POLICY permissions_select_authenticated ON public.permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY role_permissions_select_authenticated ON public.role_permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Organization members policies
CREATE POLICY members_select_same_org ON public.organization_members
  FOR SELECT USING (public.is_org_member(organization_id));

CREATE POLICY members_manage_admin ON public.organization_members
  FOR ALL USING (public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator']));

-- Billing & audit policies
CREATE POLICY subscriptions_select_member ON public.subscriptions
  FOR SELECT USING (public.is_org_member(organization_id));

CREATE POLICY invoices_select_finance ON public.invoices
  FOR SELECT USING (public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator', 'finance_manager']));

CREATE POLICY payments_select_finance ON public.payments
  FOR SELECT USING (public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator', 'finance_manager']));

CREATE POLICY audit_logs_select_member ON public.audit_logs
  FOR SELECT USING (organization_id IS NOT NULL AND public.is_org_member(organization_id));