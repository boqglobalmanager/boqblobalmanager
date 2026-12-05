-- Supabase needs explicit table privileges in addition to RLS policies.
-- Grant authenticated users access to application tables through RLS.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Allow anonymous authentication and public key REST checks only as needed.
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON public.roles, public.permissions, public.role_permissions TO anon;

-- Supabase Auth users should receive a profile automatically.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    preferred_locale,
    preferred_currency
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'preferred_locale', 'en'),
    COALESCE(NEW.raw_user_meta_data->>'preferred_currency', 'USD')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    preferred_locale = EXCLUDED.preferred_locale,
    preferred_currency = EXCLUDED.preferred_currency,
    updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

-- Initial membership bootstrap: a signed-in creator may add only themselves
-- to an organization they just created.
DROP POLICY IF EXISTS members_insert_self_bootstrap ON public.organization_members;
CREATE POLICY members_insert_self_bootstrap ON public.organization_members
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'active'
    AND EXISTS (
      SELECT 1
      FROM public.organizations o
      WHERE o.id = organization_id
        AND o.created_by = auth.uid()
    )
  );

-- Standard roles required by the registration flow.
INSERT INTO public.roles (id, organization_id, slug, name, description, is_system)
VALUES
  ('11111111-1111-4111-8111-000000000001', NULL, 'organization_owner', 'Organisation Owner', 'Full organisation ownership and billing authority', true),
  ('11111111-1111-4111-8111-000000000002', NULL, 'administrator', 'Administrator', 'Organisation administration, users, and settings', true),
  ('11111111-1111-4111-8111-000000000003', NULL, 'procurement_manager', 'Procurement Manager', 'Manages procurement projects and approvals', true),
  ('11111111-1111-4111-8111-000000000004', NULL, 'procurement_officer', 'Procurement Officer', 'Prepares procurement records and RFQs', true),
  ('11111111-1111-4111-8111-000000000005', NULL, 'finance_manager', 'Finance Manager', 'Reviews commercial terms and financial approvals', true),
  ('11111111-1111-4111-8111-000000000006', NULL, 'technical_evaluator', 'Technical Evaluator', 'Evaluates technical specifications and quotations', true),
  ('11111111-1111-4111-8111-000000000007', NULL, 'viewer', 'Viewer', 'Read-only access to authorised records', true)
ON CONFLICT (organization_id, slug) DO NOTHING;
