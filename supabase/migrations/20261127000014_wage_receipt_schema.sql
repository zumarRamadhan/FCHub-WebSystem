-- ==============================================================================
-- FCHub — Migration 14: Skema Tanda Terima Upah & Tabel Audit
-- File: supabase/migrations/20261127000014_wage_receipt_schema.sql
-- Urutan Eksekusi: 1 dari 4
--
-- Cakupan:
-- 1. Ekstensi pgcrypto
-- 2. Penambahan 10 kolom baru pada public.wage_payments (di bagian paling awal)
-- 3. Sequence public.wage_payment_ref_seq
-- 4. Backfill data lama & pengetatan NOT NULL, indeks unik, dan check constraints
-- 5. Tabel log audit append-only: public.wage_payment_events, trigger penolak
--    UPDATE/DELETE, RLS, dan hak akses (select authenticated saja)
-- ==============================================================================

begin;

-- ==============================================================================
-- 1. EKSTENSI KRIPTOGRAFI: pgcrypto
-- ==============================================================================
create extension if not exists pgcrypto with schema extensions;

-- ==============================================================================
-- 2. PERUBAHAN SKEMA: public.wage_payments (SEMUA KOLOM BARU DI AWAL)
-- ==============================================================================
alter table public.wage_payments
  add column if not exists nomor_referensi text,
  add column if not exists status_penerimaan text default 'tanpa_tanda_tangan',
  add column if not exists diterima_pada timestamptz,
  add column if not exists penerima_jenis text default 'sendiri',
  add column if not exists penerima_nama text,
  add column if not exists penerima_hubungan text,
  add column if not exists tanda_tangan_path text,
  add column if not exists tanda_tangan_sha256 text,
  add column if not exists bukti_sha256 text,
  add column if not exists alasan_tanpa_ttd text;

comment on column public.wage_payments.nomor_referensi is 'Nomor referensi unik transaksi upah tunai (format UPH-YYYY-NNNNN).';
comment on column public.wage_payments.status_penerimaan is 'Status tanda terima: diterima_ttd, diterima_diwakilkan, tanpa_tanda_tangan.';
comment on column public.wage_payments.diterima_pada is 'Waktu saat upah tunai diterima oleh penjahit/perwakilan.';
comment on column public.wage_payments.penerima_jenis is 'Jenis penerima uang tunai: sendiri atau diwakilkan.';
comment on column public.wage_payments.penerima_nama is 'Nama lengkap perwakilan penerima upah jika diambilkan.';
comment on column public.wage_payments.penerima_hubungan is 'Hubungan keluarga/kerabat perwakilan penerima upah.';
comment on column public.wage_payments.tanda_tangan_path is 'Path berkas tanda tangan PNG pada bucket privat wage-signatures.';
comment on column public.wage_payments.tanda_tangan_sha256 is 'Sidik SHA-256 berkas tanda tangan penerima.';
comment on column public.wage_payments.bukti_sha256 is 'Sidik kriptografi SHA-256 bukti serah terima utuh (tamper-proof).';
comment on column public.wage_payments.alasan_tanpa_ttd is 'Alasan pembayaran tanpa tanda tangan (minimal 10 karakter).';

-- ==============================================================================
-- 3. SEQUENCE UNTUK NOMOR REFERENSI: UPH-{YYYY}-{NNNNN}
-- ==============================================================================
create sequence if not exists public.wage_payment_ref_seq;

-- ==============================================================================
-- 4. BACKFILL DATA LAMA & PENGETATAN INTEGRITAS
-- ==============================================================================
do $$
declare
  r record;
  v_counter integer := 0;
  v_tahun text;
  v_ref text;
  v_hash text;
begin
  for r in (
    select id, user_id, periode_mulai, jumlah, rincian, dibayar_pada
    from public.wage_payments
    where nomor_referensi is null
    order by dibayar_pada asc, id asc
  ) loop
    v_counter := v_counter + 1;
    v_tahun := to_char(coalesce(r.dibayar_pada, now()), 'YYYY');
    v_ref := 'UPH-' || v_tahun || '-' || lpad(v_counter::text, 5, '0');

    v_hash := encode(
      extensions.digest(
        v_ref || '|' || r.user_id::text || '|' || r.periode_mulai::text || '|' || r.jumlah::text || '|' || r.rincian::text || '|no_sig|' || coalesce(r.dibayar_pada, now())::text,
        'sha256'
      ),
      'hex'
    );

    update public.wage_payments
    set
      nomor_referensi = v_ref,
      status_penerimaan = 'tanpa_tanda_tangan',
      alasan_tanpa_ttd = coalesce(alasan_tanpa_ttd, 'Dibayar sebelum fitur tanda terima'),
      penerima_jenis = coalesce(penerima_jenis, 'sendiri'),
      diterima_pada = coalesce(diterima_pada, dibayar_pada),
      bukti_sha256 = coalesce(bukti_sha256, v_hash)
    where id = r.id;
  end loop;

  -- Sinkronkan sequence dengan nomor tertinggi yang telah di-backfill
  if v_counter > 0 then
    perform setval('public.wage_payment_ref_seq', v_counter, true);
  end if;
end;
$$;

-- Terapkan NOT NULL setelah backfill selesai
alter table public.wage_payments
  alter column nomor_referensi set not null,
  alter column status_penerimaan set not null,
  alter column penerima_jenis set not null,
  alter column bukti_sha256 set not null;

-- Indeks unik
create unique index if not exists idx_wage_payments_nomor_referensi on public.wage_payments (nomor_referensi);
create unique index if not exists idx_wage_payments_tanda_tangan_path on public.wage_payments (tanda_tangan_path) where tanda_tangan_path is not null;

-- Constraints validasi data penerimaan upah
alter table public.wage_payments drop constraint if exists check_wage_receipt_status;
alter table public.wage_payments
  add constraint check_wage_receipt_status
  check (status_penerimaan in ('diterima_ttd', 'diterima_diwakilkan', 'tanpa_tanda_tangan'));

alter table public.wage_payments drop constraint if exists check_wage_recipient_type;
alter table public.wage_payments
  add constraint check_wage_recipient_type
  check (penerima_jenis in ('sendiri', 'diwakilkan'));

alter table public.wage_payments drop constraint if exists check_wage_receipt_validity;
alter table public.wage_payments
  add constraint check_wage_receipt_validity
  check (
    (
      status_penerimaan = 'tanpa_tanda_tangan'
      and alasan_tanpa_ttd is not null
      and length(trim(alasan_tanpa_ttd)) >= 10
    )
    or
    (
      status_penerimaan in ('diterima_ttd', 'diterima_diwakilkan')
      and tanda_tangan_path is not null
      and tanda_tangan_sha256 is not null
    )
  );

alter table public.wage_payments drop constraint if exists check_wage_rep_validity;
alter table public.wage_payments
  add constraint check_wage_rep_validity
  check (
    penerima_jenis = 'sendiri'
    or (
      penerima_jenis = 'diwakilkan'
      and penerima_nama is not null and length(trim(penerima_nama)) > 0
      and penerima_hubungan is not null and length(trim(penerima_hubungan)) > 0
    )
  );

-- ==============================================================================
-- 5. TABEL LOG AUDIT APPEND-ONLY: public.wage_payment_events & TRIGGER
-- ==============================================================================
create table if not exists public.wage_payment_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete restrict,
  periode_mulai date not null,
  payment_id uuid references public.wage_payments(id) on delete set null,
  jenis text not null check (jenis in ('dibayar', 'dilengkapi_tanda_tangan', 'dibatalkan', 'dipersoalkan')),
  pelaku uuid not null references public.users(id) on delete restrict,
  catatan text,
  dibuat_pada timestamptz not null default now()
);

comment on table public.wage_payment_events is 'Log audit append-only peristiwa pembayaran upah tunai (Aturan Bisnis #22).';

create index if not exists idx_wage_payment_events_user on public.wage_payment_events (user_id, periode_mulai);
create index if not exists idx_wage_payment_events_payment on public.wage_payment_events (payment_id);
create index if not exists idx_wage_payment_events_dibuat on public.wage_payment_events (dibuat_pada desc);

-- Trigger penolak UPDATE dan DELETE pada tabel audit
create or replace function public.trg_prevent_wage_event_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'Operasi % tidak diizinkan pada tabel log audit wage_payment_events (append-only).', TG_OP
    using errcode = '42501';
end;
$$;

drop trigger if exists prevent_mutation_wage_payment_events on public.wage_payment_events;
create trigger prevent_mutation_wage_payment_events
  before update or delete on public.wage_payment_events
  for each row execute function public.trg_prevent_wage_event_mutation();

-- RLS: Hanya owner yang boleh SELECT; tanpa insert/update/delete policy untuk client
alter table public.wage_payment_events enable row level security;

drop policy if exists "Owner can view wage payment events" on public.wage_payment_events;
create policy "Owner can view wage payment events"
  on public.wage_payment_events
  for select
  to authenticated
  using (public.is_owner());

revoke all on public.wage_payment_events from public, anon;
grant select on public.wage_payment_events to authenticated;

commit;
