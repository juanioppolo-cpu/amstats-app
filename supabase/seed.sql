-- =========================================================
-- SEED DATA: Sports Performance SaaS
-- Populates clubs, teams, players, and auth users for local dev
-- =========================================================

-- 1. Organizations (Clubs)
INSERT INTO public.organizations (id, name, slug, sports) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Club Champagnat', 'champagnat', '{rugby, hockey}'),
  ('22222222-2222-2222-2222-222222222222', 'San Isidro Club', 'sic', '{rugby, hockey}')
ON CONFLICT (slug) DO NOTHING;

-- 2. Auth Users (for local development)
-- We insert directly into Supabase's auth.users schema
-- Note: password is 'password123' (encrypted)
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, role, aud) VALUES
  (
    'a1111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'owner@champa.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Martín Owner"}',
    now(), now(),
    'authenticated', 'authenticated'
  ),
  (
    'b2222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'coach@champa.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Bautista Coach"}',
    now(), now(),
    'authenticated', 'authenticated'
  ),
  (
    'c3333333-3333-3333-3333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'medical@champa.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Dr. Juan Medical"}',
    now(), now(),
    'authenticated', 'authenticated'
  ),
  (
    'd4444444-4444-4444-4444-444444444444',
    '00000000-0000-0000-0000-000000000000',
    'player@champa.com',
    crypt('password123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Tomás Player"}',
    now(), now(),
    'authenticated', 'authenticated'
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Update Profiles with Org & Roles
-- (The auth user trigger automatically creates profiles, but we need to assign organization_id and role)
UPDATE public.profiles
SET organization_id = '11111111-1111-1111-1111-111111111111', role = 'owner'
WHERE id = 'a1111111-1111-1111-1111-111111111111';

UPDATE public.profiles
SET organization_id = '11111111-1111-1111-1111-111111111111', role = 'coach'
WHERE id = 'b2222222-2222-2222-2222-222222222222';

UPDATE public.profiles
SET organization_id = '11111111-1111-1111-1111-111111111111', role = 'medical'
WHERE id = 'c3333333-3333-3333-3333-333333333333';

UPDATE public.profiles
SET organization_id = '11111111-1111-1111-1111-111111111111', role = 'player'
WHERE id = 'd4444444-4444-4444-4444-444444444444';

-- 4. Teams (Categories)
INSERT INTO public.teams (id, organization_id, name, sport, category) VALUES
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Plantel Superior Rugby', 'rugby', 'Primera'),
  ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'M19 Rugby', 'rugby', 'M19'),
  ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'Primera Damas Hockey', 'hockey', 'Primera'),
  ('66666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', 'M17 Hockey', 'hockey', 'M17')
ON CONFLICT (id) DO NOTHING;

-- 5. Players
INSERT INTO public.players (id, organization_id, full_name, date_of_birth, sport, position, active) VALUES
  ('55555555-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'John Doe', '2001-05-15', 'rugby', 'Apertura', true),
  ('66666666-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Jane Smith', '2003-08-20', 'hockey', 'Delantera', true),
  ('77777777-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Santiago Gomez', '2002-12-01', 'rugby', 'Pilar', true),
  ('88888888-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Delfina Ortiz', '2004-03-10', 'hockey', 'Volante', true)
ON CONFLICT (id) DO NOTHING;

-- 6. Player Team memberships
INSERT INTO public.player_teams (player_id, team_id) VALUES
  ('55555555-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'), -- John Doe -> Plantel Superior Rugby
  ('66666666-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555'), -- Jane Smith -> Primera Damas Hockey
  ('77777777-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'), -- Santiago Gomez -> Plantel Superior
  ('77777777-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444'), -- Santiago Gomez -> M19 Rugby (double category player)
  ('88888888-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666666') -- Delfina Ortiz -> M17 Hockey
ON CONFLICT (player_id, team_id) DO NOTHING;
