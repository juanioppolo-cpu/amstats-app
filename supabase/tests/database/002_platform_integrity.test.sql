begin;
select plan(6);

select has_table('public', 'organization_memberships');
select has_table('public', 'player_accounts');
select has_pk('public', 'players');
select col_is_pk('public', 'profiles', array['id']);
select has_index('public', 'organization_memberships', 'organization_memberships_org_user_key');
select has_index('public', 'team_players', 'team_players_pkey');

select * from finish();
rollback;
