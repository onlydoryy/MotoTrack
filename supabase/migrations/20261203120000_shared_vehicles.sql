-- Shared vehicles: several accounts can hold the same vehicle record with equal rights.
-- Every member can view and edit everything, invite other accounts and send copies.
-- Removing a shared vehicle only removes it from your garage; the record is deleted
-- when its last member removes it.

-- Membership -----------------------------------------------------------------

create table public.vehicle_members (
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  favorite boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (vehicle_id, user_id)
);
create index vehicle_members_user_idx on public.vehicle_members (user_id);
alter table public.vehicle_members enable row level security;
grant select, delete on public.vehicle_members to authenticated;
grant update (favorite) on public.vehicle_members to authenticated;

-- Favourites become personal, so each existing owner keeps their own.
insert into public.vehicle_members (vehicle_id, user_id, favorite, joined_at)
select v.id, v.user_id, v.favorite, v.date_added from public.vehicles v
where v.user_id is not null
on conflict do nothing;

-- user_id now records who first added the vehicle. Deleting that account must not
-- delete a vehicle that other members still use.
do $$
declare
  existing record;
begin
  for existing in
    select c.conname from pg_constraint c
    where c.conrelid = 'public.vehicles'::regclass and c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.vehicles drop constraint %I', existing.conname);
  end loop;
end;
$$;
alter table public.vehicles
  alter column user_id drop not null,
  add constraint vehicles_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;
comment on column public.vehicles.user_id is
  'Account that first added the vehicle. Access is granted by public.vehicle_members.';
comment on column public.vehicles.favorite is
  'Unused. Favourites are stored per member in public.vehicle_members.';

create function mototrack_private.is_vehicle_member(vehicle uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.vehicle_members m
    where m.vehicle_id = vehicle and m.user_id = (select auth.uid())
  );
$$;

-- Storage paths are {uploader}/vehicles/{vehicle id}/..., so files are matched by the vehicle id.
create function mototrack_private.can_reach_vehicle_files(vehicle_path_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.vehicles v where v.id::text = vehicle_path_id)
    or exists (
      select 1 from public.vehicle_members m
      where m.vehicle_id::text = vehicle_path_id and m.user_id = (select auth.uid())
    );
$$;

create function mototrack_private.is_vehicle_file_member(vehicle_path_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.vehicle_members m
    where m.vehicle_id::text = vehicle_path_id and m.user_id = (select auth.uid())
  );
$$;

create function mototrack_private.vehicle_exists(vehicle uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.vehicles v where v.id = vehicle); $$;

revoke all on function mototrack_private.vehicle_exists(uuid) from public, anon;
grant execute on function mototrack_private.vehicle_exists(uuid) to authenticated;
revoke all on function mototrack_private.is_vehicle_member(uuid) from public, anon;
revoke all on function mototrack_private.can_reach_vehicle_files(text) from public, anon;
revoke all on function mototrack_private.is_vehicle_file_member(text) from public, anon;
grant execute on function mototrack_private.is_vehicle_member(uuid) to authenticated;
grant execute on function mototrack_private.can_reach_vehicle_files(text) to authenticated;
grant execute on function mototrack_private.is_vehicle_file_member(text) to authenticated;

-- The account that adds a vehicle becomes its first member.
create function mototrack_private.add_vehicle_creator()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null then
    insert into public.vehicle_members (vehicle_id, user_id) values (new.id, new.user_id)
    on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger vehicles_add_creator after insert on public.vehicles
  for each row execute function mototrack_private.add_vehicle_creator();

-- A vehicle with no members left is deleted, with its history and documents.
create function mototrack_private.remove_unowned_vehicle()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.vehicles v
  where v.id = old.vehicle_id
    and not exists (select 1 from public.vehicle_members m where m.vehicle_id = old.vehicle_id);
  return null;
end;
$$;
create trigger vehicle_members_remove_unowned after delete on public.vehicle_members
  for each row execute function mototrack_private.remove_unowned_vehicle();

-- Access rules -----------------------------------------------------------------

drop policy if exists "Users manage their own vehicles" on public.vehicles;
drop policy if exists "Users manage service history on their vehicles" on public.service_records;
drop policy if exists "Users manage documents on their vehicles" on public.vehicle_documents;
drop policy if exists "Users manage receipts on their service records" on public.service_receipts;
drop policy if exists "Users manage folders on their own vehicles" on public.vehicle_document_folders;

-- There is no delete policy: vehicles are deleted only when their last member leaves.
create policy "Members read their vehicles" on public.vehicles for select to authenticated
  using (mototrack_private.is_vehicle_member(id));
create policy "Users add vehicles for themselves" on public.vehicles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Members edit their vehicles" on public.vehicles for update to authenticated
  using (mototrack_private.is_vehicle_member(id))
  with check (mototrack_private.is_vehicle_member(id));

create policy "Members manage service history" on public.service_records for all to authenticated
  using (mototrack_private.is_vehicle_member(vehicle_id))
  with check (mototrack_private.is_vehicle_member(vehicle_id));
create policy "Members manage vehicle documents" on public.vehicle_documents for all to authenticated
  using (mototrack_private.is_vehicle_member(vehicle_id))
  with check (mototrack_private.is_vehicle_member(vehicle_id));
create policy "Members manage document folders" on public.vehicle_document_folders for all to authenticated
  using (mototrack_private.is_vehicle_member(vehicle_id))
  with check (mototrack_private.is_vehicle_member(vehicle_id));
create policy "Members manage service receipts" on public.service_receipts for all to authenticated
  using (exists (select 1 from public.service_records s
    where s.id = service_receipts.service_record_id and mototrack_private.is_vehicle_member(s.vehicle_id)))
  with check (exists (select 1 from public.service_records s
    where s.id = service_receipts.service_record_id and mototrack_private.is_vehicle_member(s.vehicle_id)));

create policy "Members see who shares their vehicles" on public.vehicle_members for select to authenticated
  using (mototrack_private.is_vehicle_member(vehicle_id));
create policy "Members set their own favourite" on public.vehicle_members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Members leave vehicles" on public.vehicle_members for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members manage files of their vehicles" on storage.objects for all to authenticated
  using (bucket_id = 'mototrack-files' and (storage.foldername(name))[2] = 'vehicles'
    and mototrack_private.is_vehicle_file_member((storage.foldername(name))[3]))
  with check (bucket_id = 'mototrack-files' and (storage.foldername(name))[2] = 'vehicles'
    and mototrack_private.is_vehicle_file_member((storage.foldername(name))[3]));

-- Someone who has left a vehicle loses access to its files, even those in their own folder.
create policy "Keep vehicle files to current members" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'mototrack-files' or (storage.foldername(name))[2] is distinct from 'vehicles'
    or mototrack_private.can_reach_vehicle_files((storage.foldername(name))[3]))
  with check (bucket_id <> 'mototrack-files' or (storage.foldername(name))[2] is distinct from 'vehicles'
    or mototrack_private.can_reach_vehicle_files((storage.foldername(name))[3]));

-- Leaving --------------------------------------------------------------------

-- Returns true when the vehicle was deleted because nobody else has it.
create function mototrack_private.leave_vehicle(vehicle uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  -- Locking the vehicle stops two members leaving at once from both keeping it alive.
  perform 1 from public.vehicles v where v.id = vehicle for update;
  delete from public.vehicle_members m where m.vehicle_id = vehicle and m.user_id = (select auth.uid());
  if not found then
    raise exception 'This vehicle is no longer in your garage.' using errcode = '42501';
  end if;
  return not exists (select 1 from public.vehicles v where v.id = vehicle);
end;
$$;
revoke all on function mototrack_private.leave_vehicle(uuid) from public, anon;
grant execute on function mototrack_private.leave_vehicle(uuid) to authenticated;

create function public.leave_mototrack_vehicle(vehicle uuid)
returns boolean language sql security invoker set search_path = ''
as $$ select mototrack_private.leave_vehicle(vehicle); $$;
revoke all on function public.leave_mototrack_vehicle(uuid) from public, anon;
grant execute on function public.leave_mototrack_vehicle(uuid) to authenticated;

-- Invitations ----------------------------------------------------------------

create table mototrack_private.vehicle_invites (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  sender_label text not null,
  created_at timestamptz not null default now(),
  unique (vehicle_id, recipient_id)
);
alter table mototrack_private.vehicle_invites enable row level security;
create index vehicle_invites_recipient_idx on mototrack_private.vehicle_invites (recipient_id);

-- Returns 'invited', 'pending' (already invited) or 'member' (already shares the vehicle).
create function mototrack_private.invite_vehicle_member(vehicle uuid, recipient_email text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
begin
  if sender is null or not exists (
    select 1 from auth.users u where u.id = sender and u.email_confirmed_at is not null
  ) then
    raise exception 'Sign in with a verified MotoTrack account.' using errcode = '42501';
  end if;
  perform 1 from public.vehicles v where v.id = vehicle for share;
  if not found or not mototrack_private.is_vehicle_member(vehicle) then
    raise exception 'This vehicle is unavailable to share.' using errcode = '42501';
  end if;

  recipient := case when length(recipient_email) <= 254
    then mototrack_private.verified_recipient(recipient_email) end;
  if recipient is null or recipient = sender then
    raise exception 'Use the email address of another verified MotoTrack account.' using errcode = '22023';
  end if;
  if exists (select 1 from public.vehicle_members m where m.vehicle_id = vehicle and m.user_id = recipient) then
    return 'member';
  end if;

  insert into mototrack_private.vehicle_invites (vehicle_id, sender_id, recipient_id, sender_label)
  values (vehicle, sender, recipient, mototrack_private.vehicle_share_sender_label(sender))
  on conflict (vehicle_id, recipient_id) do nothing;
  return case when found then 'invited' else 'pending' end;
end;
$$;

create function mototrack_private.pending_vehicle_invites()
returns table(id uuid, make text, model text, colour text, registration text, sender_name text)
language sql stable security definer set search_path = ''
as $$
  select i.id, v.make, v.model, v.colour, v.registration, i.sender_label
  from mototrack_private.vehicle_invites i
  join public.vehicles v on v.id = i.vehicle_id
  where i.recipient_id = (select auth.uid())
  order by i.created_at desc, i.id;
$$;

create function mototrack_private.accept_vehicle_invite(invite_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
begin
  select i.vehicle_id into target from mototrack_private.vehicle_invites i
  where i.id = invite_id and i.recipient_id = (select auth.uid());
  if not found then
    raise exception 'This invitation is unavailable.' using errcode = '42501';
  end if;

  -- Lock the vehicle before the invitation, in the same order as leaving, to avoid deadlocks.
  perform 1 from public.vehicles v where v.id = target for share;
  delete from mototrack_private.vehicle_invites i
  where i.id = invite_id and i.recipient_id = (select auth.uid());
  if not found then
    raise exception 'This invitation is unavailable.' using errcode = '42501';
  end if;

  insert into public.vehicle_members (vehicle_id, user_id) values (target, (select auth.uid()))
  on conflict do nothing;
end;
$$;

create function mototrack_private.decline_vehicle_invite(invite_id uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from mototrack_private.vehicle_invites i
  where i.id = invite_id and i.recipient_id = (select auth.uid());
$$;

create function mototrack_private.vehicle_member_list(vehicle uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.user_id, 'name', mototrack_private.vehicle_share_sender_label(m.user_id)
    ) order by m.joined_at, m.user_id), '[]'::jsonb)
  from public.vehicle_members m
  where m.vehicle_id = vehicle and mototrack_private.is_vehicle_member(vehicle);
$$;

revoke all on function mototrack_private.invite_vehicle_member(uuid, text) from public, anon;
revoke all on function mototrack_private.pending_vehicle_invites() from public, anon;
revoke all on function mototrack_private.accept_vehicle_invite(uuid) from public, anon;
revoke all on function mototrack_private.decline_vehicle_invite(uuid) from public, anon;
revoke all on function mototrack_private.vehicle_member_list(uuid) from public, anon;
grant execute on function mototrack_private.invite_vehicle_member(uuid, text) to authenticated;
grant execute on function mototrack_private.pending_vehicle_invites() to authenticated;
grant execute on function mototrack_private.accept_vehicle_invite(uuid) to authenticated;
grant execute on function mototrack_private.decline_vehicle_invite(uuid) to authenticated;
grant execute on function mototrack_private.vehicle_member_list(uuid) to authenticated;

create function public.invite_mototrack_vehicle_member(vehicle uuid, recipient_email text)
returns text language sql security invoker set search_path = ''
as $$ select mototrack_private.invite_vehicle_member(vehicle, recipient_email); $$;
create function public.pending_mototrack_vehicle_invites()
returns table(id uuid, make text, model text, colour text, registration text, sender_name text)
language sql stable security invoker set search_path = ''
as $$ select * from mototrack_private.pending_vehicle_invites(); $$;
create function public.accept_mototrack_vehicle_invite(invite_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select mototrack_private.accept_vehicle_invite(invite_id); $$;
create function public.decline_mototrack_vehicle_invite(invite_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select mototrack_private.decline_vehicle_invite(invite_id); $$;

revoke all on function public.invite_mototrack_vehicle_member(uuid, text) from public, anon;
revoke all on function public.pending_mototrack_vehicle_invites() from public, anon;
revoke all on function public.accept_mototrack_vehicle_invite(uuid) from public, anon;
revoke all on function public.decline_mototrack_vehicle_invite(uuid) from public, anon;
grant execute on function public.invite_mototrack_vehicle_member(uuid, text) to authenticated;
grant execute on function public.pending_mototrack_vehicle_invites() to authenticated;
grant execute on function public.accept_mototrack_vehicle_invite(uuid) to authenticated;
grant execute on function public.decline_mototrack_vehicle_invite(uuid) to authenticated;

-- Loading and saving ---------------------------------------------------------

create or replace function public.load_mototrack_garage(expected_account uuid, after_id uuid default null)
returns setof jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select to_jsonb(v) || jsonb_build_object(
    'favorite', m.favorite,
    'members', mototrack_private.vehicle_member_list(v.id),
    'vehicle_document_folders', coalesce((
      select jsonb_agg(to_jsonb(f)) from public.vehicle_document_folders f where f.vehicle_id = v.id
    ), '[]'::jsonb),
    'vehicle_documents', coalesce((
      select jsonb_agg(to_jsonb(d)) from public.vehicle_documents d where d.vehicle_id = v.id
    ), '[]'::jsonb),
    'service_records', coalesce((
      select jsonb_agg(to_jsonb(s) || jsonb_build_object('service_receipts', coalesce((
        select jsonb_agg(to_jsonb(r)) from public.service_receipts r where r.service_record_id = s.id
      ), '[]'::jsonb))) from public.service_records s where s.vehicle_id = v.id
    ), '[]'::jsonb)
  )
  from public.vehicles v
  join public.vehicle_members m on m.vehicle_id = v.id and m.user_id = expected_account
  where expected_account = (select auth.uid())
    and (after_id is null or v.id > after_id)
  order by v.id
  limit 100;
$$;

-- Same as before, except that any member may save, a 'delete' leaves the vehicle,
-- and the favourite is stored for the saving member only.
create or replace function public.save_mototrack_garage(expected_account uuid, changes jsonb, importing boolean default false)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  change jsonb;
  target_id uuid;
  current_revision integer;
  expected_revision integer;
  incoming public.vehicles;
begin
  if account_id is null or account_id <> expected_account then
    raise exception 'Sign in to save your garage.' using errcode = '42501';
  end if;

  for change in select value from jsonb_array_elements(changes) order by value->>'id'
  loop
    target_id := (change->>'id')::uuid;
    expected_revision := (change->>'revision')::integer;
    select v.revision into current_revision from public.vehicles v
    where v.id = target_id and mototrack_private.is_vehicle_member(v.id) for update;

    if importing and found then
      continue;
    end if;
    if current_revision is distinct from expected_revision then
      raise exception 'This vehicle was changed by someone else or on another device. Reload the garage and try again.'
        using errcode = '40001';
    end if;

    if change->>'operation' = 'delete' then
      perform mototrack_private.leave_vehicle(target_id);
      continue;
    end if;

    incoming := jsonb_populate_record(null::public.vehicles, (change->'vehicle') ||
      jsonb_build_object('id', target_id, 'user_id', account_id, 'revision', coalesce(current_revision, 0) + 1));

    if current_revision is null then
      -- Checked here rather than with ON CONFLICT, which would apply the read rule to the
      -- new row before its creator becomes a member.
      if mototrack_private.vehicle_exists(target_id) then
        raise exception 'This vehicle could not be created.' using errcode = '40001';
      end if;
      insert into public.vehicles (id, user_id, type, make, model, year, registration, vin, manufacture_date, mileage, colour, tax_expiry, test_expiry, imported, notes, image_path, date_added, favorite, engine_size_cc, fuel_type, transmission, body_style, number_of_doors, number_of_seats, engine_number, registration_county, revision)
      values (incoming.id, incoming.user_id, incoming.type, incoming.make, incoming.model, incoming.year, incoming.registration, incoming.vin, incoming.manufacture_date, case when importing then 0 else incoming.mileage end, incoming.colour, incoming.tax_expiry, incoming.test_expiry, incoming.imported, incoming.notes, incoming.image_path, incoming.date_added, false, incoming.engine_size_cc, incoming.fuel_type, incoming.transmission, incoming.body_style, incoming.number_of_doors, incoming.number_of_seats, incoming.engine_number, incoming.registration_county, incoming.revision);
    else
      update public.vehicles set (type, make, model, year, registration, vin, manufacture_date, mileage, colour, tax_expiry, test_expiry, imported, notes, image_path, date_added, engine_size_cc, fuel_type, transmission, body_style, number_of_doors, number_of_seats, engine_number, registration_county, revision) =
        (incoming.type, incoming.make, incoming.model, incoming.year, incoming.registration, incoming.vin, incoming.manufacture_date, incoming.mileage, incoming.colour, incoming.tax_expiry, incoming.test_expiry, incoming.imported, incoming.notes, incoming.image_path, incoming.date_added, incoming.engine_size_cc, incoming.fuel_type, incoming.transmission, incoming.body_style, incoming.number_of_doors, incoming.number_of_seats, incoming.engine_number, incoming.registration_county, incoming.revision)
      where id = target_id;
    end if;

    update public.vehicle_members set favorite = coalesce(incoming.favorite, false)
    where vehicle_id = target_id and user_id = account_id;

    delete from public.vehicle_document_folders as existing
    where existing.vehicle_id = target_id
      and not exists (
        select 1 from jsonb_array_elements(change->'folders') as item
        where (item->>'id')::uuid = existing.id
      );

    insert into public.vehicle_document_folders as existing (vehicle_id, id, name, sort_order)
    select target_id, item.id, item.name, item.sort_order
    from jsonb_populate_recordset(null::public.vehicle_document_folders, change->'folders') as item
    on conflict (id) do update
      set name = excluded.name, sort_order = excluded.sort_order
      where existing.vehicle_id = excluded.vehicle_id;

    delete from public.service_records as existing
    where existing.vehicle_id = target_id
      and not exists (
        select 1 from jsonb_array_elements(change->'services') as item
        where (item->>'id')::uuid = existing.id
      );

    insert into public.service_records as existing (vehicle_id, id, date, description, mileage, cost, kind, items, tracked_items, garage, notes, sort_order)
    select target_id, item.id, item.date, item.description, item.mileage, item.cost, item.kind, item.items, item.tracked_items, item.garage, item.notes, item.sort_order
    from jsonb_populate_recordset(null::public.service_records, change->'services') as item
    order by item.mileage, item.id
    on conflict (id) do update
      set date = excluded.date, description = excluded.description, mileage = excluded.mileage, cost = excluded.cost, kind = excluded.kind, items = excluded.items, tracked_items = excluded.tracked_items, garage = excluded.garage, notes = excluded.notes, sort_order = excluded.sort_order
      where existing.vehicle_id = excluded.vehicle_id;

    delete from public.service_receipts as existing
    using public.service_records as service
    where service.id = existing.service_record_id and service.vehicle_id = target_id
      and not exists (
        select 1 from jsonb_array_elements(change->'receipts') as item
        where (item->>'id')::uuid = existing.id
      );

    insert into public.service_receipts as existing (id, service_record_id, name, storage_path, sort_order)
    select item.id, item.service_record_id, item.name, item.storage_path, item.sort_order
    from jsonb_populate_recordset(null::public.service_receipts, change->'receipts') as item
    join public.service_records as service on service.id = item.service_record_id and service.vehicle_id = target_id
    on conflict (id) do update set name = excluded.name, storage_path = excluded.storage_path, sort_order = excluded.sort_order
      where existing.service_record_id = excluded.service_record_id;

    delete from public.vehicle_documents as existing
    where existing.vehicle_id = target_id
      and not exists (
        select 1 from jsonb_array_elements(change->'documents') as item
        where (item->>'id')::uuid = existing.id
      );

    insert into public.vehicle_documents as existing (vehicle_id, id, name, storage_path, date_added, folder_id, sort_order)
    select target_id, item.id, item.name, item.storage_path, item.date_added, item.folder_id, item.sort_order
    from jsonb_populate_recordset(null::public.vehicle_documents, change->'documents') as item
    on conflict (id) do update
      set name = excluded.name, storage_path = excluded.storage_path, date_added = excluded.date_added, folder_id = excluded.folder_id, sort_order = excluded.sort_order
      where existing.vehicle_id = excluded.vehicle_id;

    if importing then
      update public.vehicles set mileage = greatest(mileage, incoming.mileage)
      where id = target_id;
    end if;
  end loop;
end;
$$;

-- Sending a copy ---------------------------------------------------------------

-- Any member may send a copy, and its files may sit in any member's storage folder.
create or replace function public.prepare_mototrack_vehicle_share(
  sender uuid, source uuid, recipient_email text, include_receipts boolean, include_documents boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  original public.vehicles;
  recipient uuid;
  share_id uuid := gen_random_uuid();
  job mototrack_private.vehicle_shares;
  prefix text;
  captured jsonb;
begin
  select v.* into original from public.vehicles v
    where v.id = source
      and exists (select 1 from public.vehicle_members m where m.vehicle_id = source and m.user_id = sender)
    for share;
  if not found then raise exception 'VEHICLE_UNAVAILABLE'; end if;

  recipient := mototrack_private.verified_recipient(recipient_email);
  if recipient is null or recipient = sender then raise exception 'INVALID_RECIPIENT'; end if;

  select s.* into job from mototrack_private.vehicle_shares s
    where s.sender_id = sender and s.source_id = source and s.recipient_id = recipient;
  if found and ((job.offered_at is not null and job.finished_at is null) or (job.finished_at is not null
      and exists (select 1 from public.vehicles v where v.id = job.id)) or (job.finished_at is null and job.source_revision = original.revision
      and job.with_receipts = include_receipts and job.with_documents = include_documents)) then
    return jsonb_build_object('id', job.id, 'done', job.finished_at is not null or job.offered_at is not null,
      'files', coalesce(job.snapshot->'files', '[]'::jsonb));
  end if;

  prefix := recipient || '/vehicles/' || share_id;
  with folders as materialized (
    select f.*, gen_random_uuid() as copy_id from public.vehicle_document_folders f
    where f.vehicle_id = source and include_documents
  ),
  services as materialized (
    select s.*, gen_random_uuid() as copy_id from public.service_records s where s.vehicle_id = source
  ),
  receipts as materialized (
    select r.*, s.copy_id as parent_id, gen_random_uuid() as copy_id
    from public.service_receipts r join services s on s.id = r.service_record_id
    where include_receipts
  ),
  documents as materialized (
    select d.*, f.copy_id as parent_id, gen_random_uuid() as copy_id
    from public.vehicle_documents d left join folders f on f.id = d.folder_id
    where d.vehicle_id = source and include_documents
  ),
  files as (
    select original.image_path as old_path, prefix || '/photos/shared' as new_path
      where original.image_path is not null
    union all select r.storage_path, prefix || '/receipts/' || r.copy_id from receipts r
    union all select d.storage_path, prefix || '/documents/' || d.copy_id from documents d
      where d.storage_path is not null
  )
  select jsonb_build_object(
    'vehicle', to_jsonb(original) || jsonb_build_object(
      'id', share_id, 'user_id', recipient, 'favorite', false, 'revision', 1, 'date_added', now(),
      'image_path', case when original.image_path is not null then prefix || '/photos/shared' end),
    'folders', coalesce((select jsonb_agg(to_jsonb(f) ||
      jsonb_build_object('id', f.copy_id, 'vehicle_id', share_id)) from folders f), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(to_jsonb(s) ||
      jsonb_build_object('id', s.copy_id, 'vehicle_id', share_id)) from services s), '[]'::jsonb),
    'receipts', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object(
      'id', r.copy_id, 'service_record_id', r.parent_id,
      'storage_path', prefix || '/receipts/' || r.copy_id)) from receipts r), '[]'::jsonb),
    'documents', coalesce((select jsonb_agg(to_jsonb(d) || jsonb_build_object(
      'id', d.copy_id, 'vehicle_id', share_id, 'folder_id', d.parent_id,
      'storage_path', case when d.storage_path is not null then prefix || '/documents/' || d.copy_id end
    )) from documents d), '[]'::jsonb),
    'files', coalesce((select jsonb_agg(to_jsonb(f)) from files f), '[]'::jsonb)
  ) into captured;

  -- Every source file must belong to this vehicle: {any member}/vehicles/{source}/...
  if exists (select 1 from jsonb_array_elements(captured->'files') f
      where split_part(f->>'old_path', '/', 2) is distinct from 'vehicles'
        or split_part(f->>'old_path', '/', 3) is distinct from source::text
        or split_part(f->>'old_path', '/', 4) = '') then
    raise exception 'INVALID_ATTACHMENT_PATH';
  end if;

  insert into mototrack_private.vehicle_shares as previous
    (id, sender_id, source_id, source_revision, recipient_id, with_receipts, with_documents, snapshot)
  values (share_id, sender, source, original.revision, recipient, include_receipts, include_documents, captured)
  on conflict (sender_id, source_id, recipient_id) do update
    set id = excluded.id, source_revision = excluded.source_revision, snapshot = excluded.snapshot,
      with_receipts = excluded.with_receipts, with_documents = excluded.with_documents,
      finished_at = null, offered_at = null, sender_label = null
    where (previous.offered_at is null or previous.finished_at is not null) and (
      (previous.finished_at is not null and not exists (select 1 from public.vehicles v where v.id = previous.id))
      or (previous.finished_at is null and (previous.source_revision <> excluded.source_revision
        or previous.with_receipts <> excluded.with_receipts or previous.with_documents <> excluded.with_documents))
    );

  select s.* into strict job from mototrack_private.vehicle_shares s
    where s.sender_id = sender and s.source_id = source and s.recipient_id = recipient;
  return jsonb_build_object('id', job.id, 'done', job.finished_at is not null or job.offered_at is not null,
    'files', coalesce(job.snapshot->'files', '[]'::jsonb));
end;
$$;
