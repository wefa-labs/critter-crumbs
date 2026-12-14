-- Keep expired and unpaid coverage so a burrow cannot fall back to free opening.
create table opening_coverage (
  burrow_id uuid not null references burrows(id),
  coverage_id uuid not null,
  kind text not null check (kind in ('plan', 'credit', 'unpaid')),
  starts_at timestamptz,
  ends_at timestamptz,
  primary key (burrow_id, coverage_id),
  check (case when kind = 'plan' then
    starts_at is not null and ends_at is not null and starts_at < ends_at
    else starts_at is null and ends_at is null end)
);
create unique index opening_credit_once on opening_coverage(coverage_id) where kind = 'credit';

-- Trusted provisioning must invalidate outstanding snapshots just like an API write.
create rule coverage_insert as on insert to opening_coverage do also
  update burrows set revision = revision + 1 where id = new.burrow_id;
create rule coverage_update as on update to opening_coverage do also
  update burrows set revision = revision + 1 where id in (old.burrow_id, new.burrow_id);
create rule coverage_delete as on delete to opening_coverage do also
  update burrows set revision = revision + 1 where id = old.burrow_id;

-- A draft holds a credit with its Shutter token. Setting opened_at spends it permanently.
alter table feasts
  add column opening_credit_id uuid,
  add foreign key (burrow_id, opening_credit_id) references opening_coverage(burrow_id, coverage_id),
  add unique (burrow_id, opening_credit_id) deferrable initially deferred,
  add check (opening_credit_id is null or opened_at is not null or shutter_registration_token is not null);
