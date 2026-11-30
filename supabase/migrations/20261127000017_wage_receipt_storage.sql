-- ==============================================================================
-- FCHub — Migration 17: Bucket Storage & Kebijakan Tanda Tangan
-- File: supabase/migrations/20261127000017_wage_receipt_storage.sql
-- Urutan Eksekusi: 4 dari 4 (Jalankan SETELAH Migration 16 berhasil)
--
-- Cakupan:
-- 1. Bucket privat 'wage-signatures' (public = false, max 1 MB, hanya image/png)
-- 2. Kebijakan storage.objects:
--    - INSERT: hanya owner (is_owner())
--    - SELECT: hanya owner (is_owner())
--    - DELETE: hanya owner dan hanya untuk berkas yang belum dirujuk
--      public.wage_payments.tanda_tangan_path (pembersihan berkas yatim).
-- ==============================================================================

begin;

-- ==============================================================================
-- 1. STORAGE BUCKET: wage-signatures (Privat, Maksimal 1 MB, Hanya PNG)
-- ==============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wage-signatures',
  'wage-signatures',
  false,
  1048576, -- 1 MB
  array['image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/png'];

-- ==============================================================================
-- 2. KEBIJAKAN STORAGE: storage.objects
-- ==============================================================================
drop policy if exists "Owner can upload wage signatures" on storage.objects;
create policy "Owner can upload wage signatures"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'wage-signatures' and public.is_owner());

drop policy if exists "Owner can view wage signatures" on storage.objects;
create policy "Owner can view wage signatures"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'wage-signatures' and public.is_owner());

-- Delete hanya untuk berkas tanda tangan yang belum pernah dirujuk (pembersihan yatim)
-- Aman karena kolom public.wage_payments.tanda_tangan_path sudah dibuat pada Migration 14
drop policy if exists "Owner can delete unreferenced wage signatures" on storage.objects;
create policy "Owner can delete unreferenced wage signatures"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'wage-signatures'
    and public.is_owner()
    and not exists (
      select 1 from public.wage_payments wp
      where wp.tanda_tangan_path = storage.objects.name
    )
  );

commit;
