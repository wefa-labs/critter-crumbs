alter table burrows add column home text
  check (home in ('water', 'earth', 'fire', 'air'));
