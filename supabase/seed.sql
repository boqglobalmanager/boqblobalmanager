-- Seed standard customer roles, permissions, and starter global procurement categories
INSERT INTO public.roles (id, organization_id, slug, name, description, is_system)
VALUES
  ('11111111-1111-4111-8111-000000000001', NULL, 'organization_owner', 'Organisation Owner', 'Full organisation ownership and billing authority', true),
  ('11111111-1111-4111-8111-000000000002', NULL, 'administrator', 'Administrator', 'Organisation administration, users, and settings', true),
  ('11111111-1111-4111-8111-000000000003', NULL, 'procurement_manager', 'Procurement Manager', 'Manages projects, BOQs, suppliers, RFQs, and approvals', true),
  ('11111111-1111-4111-8111-000000000004', NULL, 'procurement_officer', 'Procurement Officer', 'Prepares purchase requests, BOQs, supplier records, and RFQs', true),
  ('11111111-1111-4111-8111-000000000005', NULL, 'finance_manager', 'Finance Manager', 'Reviews landed costs, commercial terms, invoices, and payment approvals', true),
  ('11111111-1111-4111-8111-000000000006', NULL, 'technical_evaluator', 'Technical Evaluator', 'Performs technical specification and quotation evaluations', true),
  ('11111111-1111-4111-8111-000000000007', NULL, 'viewer', 'Viewer', 'Read-only access to authorised procurement records', true)
ON CONFLICT (organization_id, slug) DO NOTHING;

INSERT INTO public.permissions (code, description)
VALUES
  ('org.manage', 'Update organisation profile and settings'),
  ('team.manage', 'Invite or manage organisation members and roles'),
  ('procurement.write', 'Create or edit procurement projects, requests, BOQs, suppliers, and RFQs'),
  ('procurement.approve', 'Approve RFQs, external supplier emails, POs, or contracts'),
  ('finance.approve', 'Approve financial commitments and payments'),
  ('records.read', 'View authorised organisation procurement records')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.procurement_categories (organization_id, name, code, is_global)
VALUES
  (NULL, 'Construction Materials', 'CONST', true),
  (NULL, 'Industrial Machinery & Equipment', 'IND_MACH', true),
  (NULL, 'Electrical & Electronics', 'ELEC_TRON', true),
  (NULL, 'Medical Equipment & Healthcare Supplies', 'MED_HEALTH', true),
  (NULL, 'Oil & Gas Equipment', 'OIL_GAS', true),
  (NULL, 'Agriculture, Food & Beverages', 'AGRI_FOOD', true),
  (NULL, 'Packaging, Automotive & Trading', 'PKG_AUTO_TRD', true),
  (NULL, 'IT Products & Services', 'IT_SVC', true)
ON CONFLICT DO NOTHING;