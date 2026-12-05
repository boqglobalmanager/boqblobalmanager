-- Phase 2 Migration 2: Procurement, BOQ, suppliers, RFQs, quotations, approvals, comms & AI tables
CREATE TABLE IF NOT EXISTS public.procurement_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.procurement_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  code text NOT NULL,
  is_global boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.procurement_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.procurement_categories(id) ON DELETE SET NULL,
  title text NOT NULL,
  reference_code text NOT NULL,
  destination_country text NOT NULL,
  destination_city text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'on_hold', 'completed', 'cancelled')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, reference_code)
);

CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.procurement_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text,
  target_currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'closed')),
  requested_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.procurement_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  purchase_request_id uuid NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  specification_text text NOT NULL,
  standards_required text,
  delivery_terms text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.boq_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.procurement_projects(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  extraction_status text NOT NULL DEFAULT 'uploaded'
    CHECK (extraction_status IN ('uploaded', 'queued', 'processing', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.boq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  boq_document_id uuid REFERENCES public.boq_documents(id) ON DELETE CASCADE,
  item_number text NOT NULL,
  description text NOT NULL,
  technical_specification text,
  quantity numeric(18, 4) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  estimated_unit_price numeric(18, 4),
  source_type text NOT NULL DEFAULT 'source_extracted'
    CHECK (source_type IN ('source_extracted', 'ai_derived', 'manual_entry')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  country text NOT NULL,
  city text,
  website text,
  industry text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN (
      'unverified', 'research_completed', 'verification_pending',
      'verified', 'rejected', 'suspended'
    )),
  notes text,
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supplier_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  contact_name text,
  role_title text,
  email text,
  phone text,
  source_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supplier_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  source_url text NOT NULL,
  evidence_summary text NOT NULL,
  confidence_level text NOT NULL DEFAULT 'public_source'
    CHECK (confidence_level IN ('verified_fact', 'public_source', 'ai_suggestion', 'unverified')),
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supplier_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  status text NOT NULL,
  reviewer_id uuid REFERENCES public.profiles(id),
  rationale text,
  verified_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supplier_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  certification_name text NOT NULL,
  issuer text,
  certificate_number text,
  valid_until date,
  source_url text
);

CREATE TABLE IF NOT EXISTS public.rfqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.procurement_projects(id) ON DELETE SET NULL,
  rfq_number text NOT NULL,
  title text NOT NULL,
  language_code text NOT NULL DEFAULT 'en',
  delivery_destination text NOT NULL,
  payment_terms text,
  quote_deadline timestamptz,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft', 'pending_approval', 'approved', 'sending',
      'sent', 'responses_received', 'evaluation', 'completed', 'cancelled'
    )),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, rfq_number)
);

CREATE TABLE IF NOT EXISTS public.rfq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  boq_item_id uuid REFERENCES public.boq_items(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric(18, 4) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  technical_notes text
);

CREATE TABLE IF NOT EXISTS public.rfq_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  dispatch_status text NOT NULL DEFAULT 'pending'
    CHECK (dispatch_status IN ('pending', 'approved', 'sent', 'failed', 'responded')),
  sent_at timestamptz,
  UNIQUE (rfq_id, supplier_id)
);

CREATE TABLE IF NOT EXISTS public.supplier_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  received_at timestamptz NOT NULL DEFAULT now(),
  raw_notes text,
  source_document_id uuid
);

CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  supplier_response_id uuid REFERENCES public.supplier_responses(id) ON DELETE SET NULL,
  currency text NOT NULL DEFAULT 'USD',
  total_amount numeric(18, 4),
  validity_days integer,
  delivery_lead_time_days integer,
  status text NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'under_review', 'shortlisted', 'awarded', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  rfq_item_id uuid REFERENCES public.rfq_items(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric(18, 4) NOT NULL CHECK (quantity > 0),
  unit_price numeric(18, 4) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(18, 4) NOT NULL CHECK (line_total >= 0),
  source_citation text
);

CREATE TABLE IF NOT EXISTS public.quotation_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  incoterms text,
  payment_terms text,
  warranty_terms text,
  risk_notes text
);

CREATE TABLE IF NOT EXISTS public.comparison_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  title text NOT NULL,
  recommendation_summary text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  doc_type text NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'procurement-docs',
  storage_path text NOT NULL,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  storage_path text NOT NULL,
  change_note text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  action_type text NOT NULL
    CHECK (action_type IN ('send_email', 'send_rfq', 'issue_po', 'sign_contract', 'approve_payment')),
  target_entity_type text NOT NULL,
  target_entity_id uuid NOT NULL,
  payload_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'invalidated', 'executed')),
  requested_by uuid REFERENCES public.profiles(id),
  decided_by uuid REFERENCES public.profiles(id),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  approval_request_id uuid NOT NULL REFERENCES public.approval_requests(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_user_id uuid REFERENCES public.profiles(id),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.external_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('gmail', 'google_workspace', 'microsoft_365', 'ironcrest_mail')),
  account_email text NOT NULL,
  status text NOT NULL DEFAULT 'disconnected'
    CHECK (status IN ('connected', 'disconnected', 'token_expired', 'error')),
  token_vault_ref text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  rfq_id uuid REFERENCES public.rfqs(id) ON DELETE SET NULL,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  direction text NOT NULL CHECK (direction IN ('outbound', 'inbound')),
  channel text NOT NULL CHECK (channel IN ('customer_email', 'ironcrest_email', 'combined')),
  subject text NOT NULL,
  body_text text NOT NULL,
  sender_address text NOT NULL,
  recipient_address text NOT NULL,
  approval_request_id uuid REFERENCES public.approval_requests(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  job_type text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  progress_pct integer NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  error_message text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  ai_job_id uuid REFERENCES public.ai_jobs(id) ON DELETE SET NULL,
  model_name text NOT NULL,
  prompt_summary text NOT NULL,
  output_summary text,
  data_classification text NOT NULL DEFAULT 'ai_suggestion',
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  ai_agent_run_id uuid REFERENCES public.ai_agent_runs(id) ON DELETE SET NULL,
  credits_consumed integer NOT NULL DEFAULT 0 CHECK (credits_consumed >= 0),
  tokens_input integer NOT NULL DEFAULT 0 CHECK (tokens_input >= 0),
  tokens_output integer NOT NULL DEFAULT 0 CHECK (tokens_output >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tenant indexes
CREATE INDEX IF NOT EXISTS idx_projects_org ON public.procurement_projects(organization_id);
CREATE INDEX IF NOT EXISTS idx_boq_items_org_doc ON public.boq_items(organization_id, boq_document_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_org_status ON public.suppliers(organization_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_rfqs_org_status ON public.rfqs(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_quotations_org_rfq ON public.quotations(organization_id, rfq_id);
CREATE INDEX IF NOT EXISTS idx_approvals_org_status ON public.approval_requests(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_emails_org_rfq ON public.email_messages(organization_id, rfq_id);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_org_status ON public.ai_jobs(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(recipient_user_id, is_read);

-- Enable RLS across all tenant tables
DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'procurement_projects', 'purchase_requests', 'procurement_requirements',
    'boq_documents', 'boq_items', 'suppliers', 'supplier_contacts',
    'supplier_sources', 'supplier_verifications', 'supplier_certifications',
    'rfqs', 'rfq_items', 'rfq_suppliers', 'supplier_responses',
    'quotations', 'quotation_items', 'quotation_terms', 'comparison_sheets',
    'documents', 'document_versions', 'approval_requests', 'approval_events',
    'external_integrations', 'email_messages', 'ai_jobs', 'ai_agent_runs',
    'ai_usage', 'notifications'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format(
      'CREATE POLICY %I_org_isolation ON public.%I
       FOR ALL USING (public.is_org_member(organization_id))
       WITH CHECK (public.is_org_member(organization_id));',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Categories policy: global categories readable by authenticated users; org categories isolated by org
ALTER TABLE public.procurement_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY categories_select_global_or_org ON public.procurement_categories
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (is_global = true OR public.is_org_member(organization_id))
  );

CREATE POLICY categories_manage_org_admin ON public.procurement_categories
  FOR ALL USING (
    organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator'])
  )
  WITH CHECK (
    organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['organization_owner', 'administrator'])
  );