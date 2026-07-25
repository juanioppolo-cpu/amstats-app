begin;

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  '00000000-0000-0000-0000-000000000000',
  fixture.id,
  'authenticated',
  'authenticated',
  fixture.email,
  crypt('Local-Test-Only-2026!', gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', fixture.display_name),
  now(),
  now()
from (
  values
    ('20000000-0000-4000-8000-000000000001'::uuid, 'owner@example.test', 'Owner Local'),
    ('20000000-0000-4000-8000-000000000002'::uuid, 'coach@example.test', 'Coach Local'),
    ('20000000-0000-4000-8000-000000000003'::uuid, 'medical@example.test', 'Medical Local'),
    ('20000000-0000-4000-8000-000000000004'::uuid, 'nutritionist@example.test', 'Nutrition Local'),
    ('20000000-0000-4000-8000-000000000005'::uuid, 'analyst@example.test', 'Analyst Local'),
    ('20000000-0000-4000-8000-000000000006'::uuid, 'player@example.test', 'Player Local'),
    ('20000000-0000-4000-8000-000000000007'::uuid, 'unaffiliated@example.test', 'Unaffiliated Local'),
    ('20000000-0000-4000-8000-000000000008'::uuid, 'suspended@example.test', 'Suspended Local'),
    ('20000000-0000-4000-8000-000000000009'::uuid, 'second-owner@example.test', 'Second Owner Local')
) as fixture(id, email, display_name);

insert into public.profiles (id, display_name)
values
  ('20000000-0000-4000-8000-000000000001', 'Owner Local'),
  ('20000000-0000-4000-8000-000000000002', 'Coach Local'),
  ('20000000-0000-4000-8000-000000000003', 'Medical Local'),
  ('20000000-0000-4000-8000-000000000004', 'Nutrition Local'),
  ('20000000-0000-4000-8000-000000000005', 'Analyst Local'),
  ('20000000-0000-4000-8000-000000000006', 'Player Local'),
  ('20000000-0000-4000-8000-000000000007', 'Unaffiliated Local'),
  ('20000000-0000-4000-8000-000000000008', 'Suspended Local'),
  ('20000000-0000-4000-8000-000000000009', 'Second Owner Local')
on conflict (id)
do update set display_name = excluded.display_name;

insert into public.organizations (id, name, slug)
values
  ('10000000-0000-4000-8000-000000000001', 'Organization One', 'organization-one'),
  ('10000000-0000-4000-8000-000000000002', 'Organization Two', 'organization-two');

insert into public.organization_memberships (
  id,
  organization_id,
  user_id,
  status
)
values
  (
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000003',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000004',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000005',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000006',
    'active'
  ),
  (
    '50000000-0000-4000-8000-000000000008',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000008',
    'suspended'
  ),
  (
    '50000000-0000-4000-8000-000000000009',
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000009',
    'active'
  );

insert into public.membership_roles (
  organization_id,
  membership_id,
  role
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    'owner'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002',
    'coach'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000003',
    'medical'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000004',
    'nutritionist'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000005',
    'analyst'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000006',
    'player'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000008',
    'coach'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000009',
    'owner'
  );

insert into public.teams (
  id,
  organization_id,
  name,
  sport,
  category
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Organization One Rugby',
    'rugby',
    'Senior'
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'Organization Two Hockey',
    'hockey',
    'Senior'
  );

insert into public.players (
  id,
  organization_id,
  full_name,
  sport,
  position
)
values
  (
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Player One Local',
    'rugby',
    'Forward'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'Player Two Local',
    'hockey',
    'Midfielder'
  );

insert into public.player_accounts (
  organization_id,
  player_id,
  user_id
)
values (
  '10000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000006'
);

insert into public.team_players (
  organization_id,
  team_id,
  player_id
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000002'
  );

insert into public.team_staff (
  organization_id,
  team_id,
  membership_id
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000009'
  );

commit;
