-- ==============================================================================
-- FCHub — Migration 15: Fungsi Pembayaran & Tanda Terima Upah Tunai
-- File: supabase/migrations/20261127000015_wage_receipt_functions.sql
-- Urutan Eksekusi: 2 dari 4 (Jalankan SETELAH Migration 14 berhasil)
--
-- Cakupan (semua security definer, set search_path = public, revoke public/anon):
-- 1. public.generate_wage_ref_number
-- 2. public.calculate_wage_snapshot_for_week
-- 3. public.pay_wage_with_signature
-- 4. public.pay_wage_without_signature
-- 5. public.complete_wage_signature
-- 6. public.record_wage_dispute
-- 7. public.cancel_wage_payment (menolak bila bertanda tangan sah)
-- 8. public.mark_wage_paid (ditutup untuk mencegah bypass serah terima)
-- ==============================================================================

begin;

-- ==============================================================================
-- 1. HELPER: public.generate_wage_ref_number
-- ==============================================================================
create or replace function public.generate_wage_ref_number(p_tanggal timestamptz default now())
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tahun text;
  v_seq bigint;
begin
  v_tahun := to_char(coalesce(p_tanggal, now()), 'YYYY');
  v_seq := nextval('public.wage_payment_ref_seq');
  return 'UPH-' || v_tahun || '-' || lpad(v_seq::text, 5, '0');
end;
$$;

revoke all on function public.generate_wage_ref_number(timestamptz) from public, anon;
grant execute on function public.generate_wage_ref_number(timestamptz) to authenticated;

-- ==============================================================================
-- 2. HELPER: public.calculate_wage_snapshot_for_week
-- ==============================================================================
create or replace function public.calculate_wage_snapshot_for_week(
  p_user_id uuid,
  p_periode_mulai date,
  out o_periode_mulai date,
  out o_periode_selesai date,
  out o_total_pcs bigint,
  out o_upah_saat_ini bigint,
  out o_total_dibayar_aktif bigint,
  out o_sisa bigint,
  out o_rincian jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  o_periode_mulai := public.get_week_start(p_periode_mulai);
  o_periode_selesai := public.get_week_end(p_periode_mulai);

  -- Hitung total pcs dan upah saat ini dari entri yang disetujui (Aturan Bisnis #1, #2)
  select
    coalesce(sum(pe.qty_disetujui), 0)::bigint,
    coalesce(sum(pe.qty_disetujui * pe.tarif_snapshot), 0)::bigint
  into o_total_pcs, o_upah_saat_ini
  from public.production_entries pe
  where pe.user_id = p_user_id
    and pe.status = 'disetujui'
    and pe.tanggal_kerja >= o_periode_mulai
    and pe.tanggal_kerja <= o_periode_selesai;

  -- Susun rincian per proyek (snapshot jsonb)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'project_id', prj.id,
        'nama_proyek', prj.nama,
        'tarif_snapshot', sub.tarif_snapshot,
        'total_pcs', sub.total_pcs,
        'subtotal', sub.subtotal
      ) order by prj.nama asc
    ),
    '[]'::jsonb
  )
  into o_rincian
  from (
    select
      pe.project_id,
      pe.tarif_snapshot,
      sum(pe.qty_disetujui)::bigint as total_pcs,
      sum(pe.qty_disetujui * pe.tarif_snapshot)::bigint as subtotal
    from public.production_entries pe
    where pe.user_id = p_user_id
      and pe.status = 'disetujui'
      and pe.tanggal_kerja >= o_periode_mulai
      and pe.tanggal_kerja <= o_periode_selesai
    group by pe.project_id, pe.tarif_snapshot
  ) sub
  join public.projects prj on prj.id = sub.project_id;

  -- Hitung total pembayaran aktif yang sudah tercatat
  select coalesce(sum(wp.jumlah), 0)::bigint
  into o_total_dibayar_aktif
  from public.wage_payments wp
  where wp.user_id = p_user_id
    and wp.periode_mulai = o_periode_mulai
    and wp.status = 'dibayar';

  -- Hitung sisa yang belum dibayar
  o_sisa := o_upah_saat_ini - o_total_dibayar_aktif;
end;
$$;

revoke all on function public.calculate_wage_snapshot_for_week(uuid, date) from public, anon;
grant execute on function public.calculate_wage_snapshot_for_week(uuid, date) to authenticated;

-- ==============================================================================
-- 3. FUNGSI: pay_wage_with_signature (Serah Terima Upah dengan Tanda Tangan)
-- ==============================================================================
create or replace function public.pay_wage_with_signature(
  p_user_id uuid,
  p_periode_mulai date,
  p_tanda_tangan_path text,
  p_tanda_tangan_sha256 text,
  p_catatan text default null,
  p_penerima_jenis text default 'sendiri',
  p_penerima_nama text default null,
  p_penerima_hubungan text default null
)
returns public.wage_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date;
  v_week_end date;
  v_total_pcs bigint;
  v_upah_saat_ini bigint;
  v_total_dibayar_aktif bigint;
  v_sisa bigint;
  v_rincian jsonb;
  v_clean_path text;
  v_clean_sha text;
  v_status_penerimaan text;
  v_nomor_ref text;
  v_bukti_sha256 text;
  v_now timestamptz := now();
  v_payment public.wage_payments;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if not public.is_owner() then
    raise exception 'Akses ditolak: Hanya owner yang dapat mencatat pembayaran upah.'
      using errcode = '42501';
  end if;

  v_clean_path := trim(coalesce(p_tanda_tangan_path, ''));
  v_clean_sha := trim(coalesce(p_tanda_tangan_sha256, ''));

  if length(v_clean_path) = 0 then
    raise exception 'Path berkas tanda tangan wajib diisi.' using errcode = 'P0002';
  end if;

  if length(v_clean_sha) = 0 then
    raise exception 'Sidik SHA-256 tanda tangan wajib diisi.' using errcode = 'P0002';
  end if;

  -- Pastikan berkas tanda tangan benar-benar ada di bucket wage-signatures
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'wage-signatures' and name = v_clean_path
  ) then
    raise exception 'Berkas tanda tangan tidak ditemukan pada sistem penyimpanan: %', v_clean_path
      using errcode = 'P0002';
  end if;

  -- Pastikan berkas tanda tangan belum pernah digunakan pada transaksi lain
  if exists (
    select 1 from public.wage_payments
    where tanda_tangan_path = v_clean_path
  ) then
    raise exception 'Berkas tanda tangan ini sudah pernah digunakan pada transaksi pembayaran lain.'
      using errcode = 'P0003';
  end if;

  if p_penerima_jenis = 'diwakilkan' then
    if length(trim(coalesce(p_penerima_nama, ''))) = 0 then
      raise exception 'Nama penerima perwakilan wajib diisi bila upah diambilkan.' using errcode = 'P0004';
    end if;
    if length(trim(coalesce(p_penerima_hubungan, ''))) = 0 then
      raise exception 'Hubungan keluarga/kerabat penerima wajib diisi bila upah diambilkan.' using errcode = 'P0004';
    end if;
    v_status_penerimaan := 'diterima_diwakilkan';
  else
    v_status_penerimaan := 'diterima_ttd';
  end if;

  v_week_start := public.get_week_start(p_periode_mulai);
  perform pg_advisory_xact_lock(hashtext('wage_pay_' || p_user_id::text || '_' || v_week_start::text));

  select
    o_periode_mulai, o_periode_selesai, o_total_pcs, o_upah_saat_ini, o_total_dibayar_aktif, o_sisa, o_rincian
  into
    v_week_start, v_week_end, v_total_pcs, v_upah_saat_ini, v_total_dibayar_aktif, v_sisa, v_rincian
  from public.calculate_wage_snapshot_for_week(p_user_id, p_periode_mulai);

  if v_sisa <= 0 then
    raise exception 'Tidak ada sisa upah yang perlu dibayar untuk penjahit ini pada periode %.', v_week_start
      using errcode = 'P0001';
  end if;

  v_nomor_ref := public.generate_wage_ref_number(v_now);

  v_bukti_sha256 := encode(
    extensions.digest(
      v_nomor_ref || '|' ||
      p_user_id::text || '|' ||
      v_week_start::text || '|' ||
      v_sisa::text || '|' ||
      v_rincian::text || '|' ||
      v_clean_sha || '|' ||
      v_now::text,
      'sha256'
    ),
    'hex'
  );

  insert into public.wage_payments (
    user_id,
    periode_mulai,
    periode_selesai,
    total_pcs,
    jumlah,
    rincian,
    status,
    catatan,
    dibayar_oleh,
    dibayar_pada,
    nomor_referensi,
    status_penerimaan,
    diterima_pada,
    penerima_jenis,
    penerima_nama,
    penerima_hubungan,
    tanda_tangan_path,
    tanda_tangan_sha256,
    bukti_sha256,
    alasan_tanpa_ttd
  ) values (
    p_user_id,
    v_week_start,
    v_week_end,
    v_total_pcs,
    v_sisa,
    v_rincian,
    'dibayar',
    nullif(trim(p_catatan), ''),
    auth.uid(),
    v_now,
    v_nomor_ref,
    v_status_penerimaan,
    v_now,
    case when p_penerima_jenis = 'diwakilkan' then 'diwakilkan' else 'sendiri' end,
    case when p_penerima_jenis = 'diwakilkan' then trim(p_penerima_nama) else null end,
    case when p_penerima_jenis = 'diwakilkan' then trim(p_penerima_hubungan) else null end,
    v_clean_path,
    v_clean_sha,
    v_bukti_sha256,
    null
  )
  returning * into v_payment;

  insert into public.wage_payment_events (
    user_id,
    periode_mulai,
    payment_id,
    jenis,
    pelaku,
    catatan,
    dibuat_pada
  ) values (
    p_user_id,
    v_week_start,
    v_payment.id,
    'dibayar',
    auth.uid(),
    'Serah terima upah tunai dengan bukti tanda terima (' || v_status_penerimaan || '). Nomor: ' || v_nomor_ref,
    v_now
  );

  return v_payment;
end;
$$;

comment on function public.pay_wage_with_signature is
  'Mencatat pembayaran sisa upah tunai bersamaan dengan tanda tangan tanda terima di tablet owner (Aturan Bisnis #22).';

revoke all on function public.pay_wage_with_signature(uuid, date, text, text, text, text, text, text) from public, anon;
grant execute on function public.pay_wage_with_signature(uuid, date, text, text, text, text, text, text) to authenticated;

-- ==============================================================================
-- 4. FUNGSI: pay_wage_without_signature (Pembayaran Upah Tanpa Tanda Tangan)
-- ==============================================================================
create or replace function public.pay_wage_without_signature(
  p_user_id uuid,
  p_periode_mulai date,
  p_alasan text,
  p_catatan text default null,
  p_penerima_jenis text default 'sendiri',
  p_penerima_nama text default null,
  p_penerima_hubungan text default null
)
returns public.wage_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date;
  v_week_end date;
  v_total_pcs bigint;
  v_upah_saat_ini bigint;
  v_total_dibayar_aktif bigint;
  v_sisa bigint;
  v_rincian jsonb;
  v_clean_alasan text;
  v_nomor_ref text;
  v_bukti_sha256 text;
  v_now timestamptz := now();
  v_payment public.wage_payments;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if not public.is_owner() then
    raise exception 'Akses ditolak: Hanya owner yang dapat mencatat pembayaran upah.'
      using errcode = '42501';
  end if;

  v_clean_alasan := trim(coalesce(p_alasan, ''));
  if length(v_clean_alasan) < 10 then
    raise exception 'Alasan pembayaran tanpa tanda tangan wajib diisi minimal 10 karakter.'
      using errcode = 'P0004';
  end if;

  if p_penerima_jenis = 'diwakilkan' then
    if length(trim(coalesce(p_penerima_nama, ''))) = 0 then
      raise exception 'Nama penerima perwakilan wajib diisi bila upah diambilkan.' using errcode = 'P0004';
    end if;
    if length(trim(coalesce(p_penerima_hubungan, ''))) = 0 then
      raise exception 'Hubungan keluarga/kerabat penerima wajib diisi bila upah diambilkan.' using errcode = 'P0004';
    end if;
  end if;

  v_week_start := public.get_week_start(p_periode_mulai);
  perform pg_advisory_xact_lock(hashtext('wage_pay_' || p_user_id::text || '_' || v_week_start::text));

  select
    o_periode_mulai, o_periode_selesai, o_total_pcs, o_upah_saat_ini, o_total_dibayar_aktif, o_sisa, o_rincian
  into
    v_week_start, v_week_end, v_total_pcs, v_upah_saat_ini, v_total_dibayar_aktif, v_sisa, v_rincian
  from public.calculate_wage_snapshot_for_week(p_user_id, p_periode_mulai);

  if v_sisa <= 0 then
    raise exception 'Tidak ada sisa upah yang perlu dibayar untuk penjahit ini pada periode %.', v_week_start
      using errcode = 'P0001';
  end if;

  v_nomor_ref := public.generate_wage_ref_number(v_now);

  v_bukti_sha256 := encode(
    extensions.digest(
      v_nomor_ref || '|' ||
      p_user_id::text || '|' ||
      v_week_start::text || '|' ||
      v_sisa::text || '|' ||
      v_rincian::text || '|no_sig|' ||
      v_now::text,
      'sha256'
    ),
    'hex'
  );

  insert into public.wage_payments (
    user_id,
    periode_mulai,
    periode_selesai,
    total_pcs,
    jumlah,
    rincian,
    status,
    catatan,
    dibayar_oleh,
    dibayar_pada,
    nomor_referensi,
    status_penerimaan,
    diterima_pada,
    penerima_jenis,
    penerima_nama,
    penerima_hubungan,
    tanda_tangan_path,
    tanda_tangan_sha256,
    bukti_sha256,
    alasan_tanpa_ttd
  ) values (
    p_user_id,
    v_week_start,
    v_week_end,
    v_total_pcs,
    v_sisa,
    v_rincian,
    'dibayar',
    nullif(trim(p_catatan), ''),
    auth.uid(),
    v_now,
    v_nomor_ref,
    'tanpa_tanda_tangan',
    v_now,
    case when p_penerima_jenis = 'diwakilkan' then 'diwakilkan' else 'sendiri' end,
    case when p_penerima_jenis = 'diwakilkan' then trim(p_penerima_nama) else null end,
    case when p_penerima_jenis = 'diwakilkan' then trim(p_penerima_hubungan) else null end,
    null,
    null,
    v_bukti_sha256,
    v_clean_alasan
  )
  returning * into v_payment;

  insert into public.wage_payment_events (
    user_id,
    periode_mulai,
    payment_id,
    jenis,
    pelaku,
    catatan,
    dibuat_pada
  ) values (
    p_user_id,
    v_week_start,
    v_payment.id,
    'dibayar',
    auth.uid(),
    'Pembayaran upah tunai tanpa tanda tangan. Alasan: ' || v_clean_alasan || '. Nomor: ' || v_nomor_ref,
    v_now
  );

  return v_payment;
end;
$$;

comment on function public.pay_wage_without_signature is
  'Mencatat pembayaran sisa upah tunai tanpa tanda tangan dengan alasan wajib (Aturan Bisnis #22c).';

revoke all on function public.pay_wage_without_signature(uuid, date, text, text, text, text, text) from public, anon;
grant execute on function public.pay_wage_without_signature(uuid, date, text, text, text, text, text) to authenticated;

-- ==============================================================================
-- 5. FUNGSI: complete_wage_signature (Melengkapi Tanda Tangan Tanda Terima)
-- ==============================================================================
create or replace function public.complete_wage_signature(
  p_payment_id uuid,
  p_tanda_tangan_path text,
  p_tanda_tangan_sha256 text
)
returns public.wage_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.wage_payments;
  v_clean_path text;
  v_clean_sha text;
  v_new_status text;
  v_new_bukti_sha text;
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if not public.is_owner() then
    raise exception 'Akses ditolak: Hanya owner yang dapat melengkapi tanda tangan pembayaran.'
      using errcode = '42501';
  end if;

  v_clean_path := trim(coalesce(p_tanda_tangan_path, ''));
  v_clean_sha := trim(coalesce(p_tanda_tangan_sha256, ''));

  if length(v_clean_path) = 0 or length(v_clean_sha) = 0 then
    raise exception 'Path dan sidik SHA-256 berkas tanda tangan wajib diisi.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from storage.objects
    where bucket_id = 'wage-signatures' and name = v_clean_path
  ) then
    raise exception 'Berkas tanda tangan tidak ditemukan pada sistem penyimpanan: %', v_clean_path
      using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.wage_payments
    where tanda_tangan_path = v_clean_path and id != p_payment_id
  ) then
    raise exception 'Berkas tanda tangan ini sudah pernah digunakan pada transaksi lain.' using errcode = 'P0003';
  end if;

  select * into v_payment
  from public.wage_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'Catatan pembayaran dengan ID % tidak ditemukan.', p_payment_id
      using errcode = 'P0005';
  end if;

  if v_payment.status != 'dibayar' then
    raise exception 'Hanya pembayaran dengan status "dibayar" yang dapat dilengkapi tanda tangannya.'
      using errcode = 'P0005';
  end if;

  if v_payment.status_penerimaan != 'tanpa_tanda_tangan' then
    raise exception 'Pembayaran ini sudah memiliki tanda tangan sebelumnya.'
      using errcode = 'P0005';
  end if;

  if v_payment.penerima_jenis = 'diwakilkan' then
    v_new_status := 'diterima_diwakilkan';
  else
    v_new_status := 'diterima_ttd';
  end if;

  v_new_bukti_sha := encode(
    extensions.digest(
      v_payment.nomor_referensi || '|' ||
      v_payment.user_id::text || '|' ||
      v_payment.periode_mulai::text || '|' ||
      v_payment.jumlah::text || '|' ||
      v_payment.rincian::text || '|' ||
      v_clean_sha || '|' ||
      v_now::text,
      'sha256'
    ),
    'hex'
  );

  update public.wage_payments
  set
    status_penerimaan = v_new_status,
    tanda_tangan_path = v_clean_path,
    tanda_tangan_sha256 = v_clean_sha,
    bukti_sha256 = v_new_bukti_sha,
    diterima_pada = v_now
  where id = p_payment_id
  returning * into v_payment;

  insert into public.wage_payment_events (
    user_id,
    periode_mulai,
    payment_id,
    jenis,
    pelaku,
    catatan,
    dibuat_pada
  ) values (
    v_payment.user_id,
    v_payment.periode_mulai,
    v_payment.id,
    'dilengkapi_tanda_tangan',
    auth.uid(),
    'Tanda tangan tanda terima berhasil dilengkapi (' || v_new_status || '). Nomor: ' || v_payment.nomor_referensi,
    v_now
  );

  return v_payment;
end;
$$;

comment on function public.complete_wage_signature is
  'Melengkapi tanda tangan tanda terima pada pembayaran yang sebelumnya tanpa tanda tangan (Aturan Bisnis #22c).';

revoke all on function public.complete_wage_signature(uuid, text, text) from public, anon;
grant execute on function public.complete_wage_signature(uuid, text, text) to authenticated;

-- ==============================================================================
-- 6. FUNGSI: record_wage_dispute (Pencatatan Perselisihan Upah ke Log Audit)
-- ==============================================================================
create or replace function public.record_wage_dispute(
  p_user_id uuid,
  p_periode_mulai date,
  p_catatan text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date;
  v_clean_catatan text;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if not public.is_owner() then
    raise exception 'Akses ditolak: Hanya owner yang dapat mencatat perselisihan upah.'
      using errcode = '42501';
  end if;

  v_clean_catatan := trim(coalesce(p_catatan, ''));
  if length(v_clean_catatan) = 0 then
    raise exception 'Catatan perselisihan upah wajib diisi.' using errcode = 'P0005';
  end if;

  v_week_start := public.get_week_start(p_periode_mulai);

  insert into public.wage_payment_events (
    user_id,
    periode_mulai,
    payment_id,
    jenis,
    pelaku,
    catatan,
    dibuat_pada
  ) values (
    p_user_id,
    v_week_start,
    null,
    'dipersoalkan',
    auth.uid(),
    v_clean_catatan,
    now()
  );

  return true;
end;
$$;

comment on function public.record_wage_dispute is
  'Mencatat perselisihan upah ke log audit append-only tanpa membuat pembayaran (Aturan Bisnis #22h).';

revoke all on function public.record_wage_dispute(uuid, date, text) from public, anon;
grant execute on function public.record_wage_dispute(uuid, date, text) to authenticated;

-- ==============================================================================
-- 7. PERBARUI FUNGSI: cancel_wage_payment (Tolak bila Bertanda Tangan Sah)
-- ==============================================================================
create or replace function public.cancel_wage_payment(
  p_payment_id uuid,
  p_alasan text
)
returns public.wage_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.wage_payments;
  v_clean_alasan text;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if not public.is_owner() then
    raise exception 'Akses ditolak: Hanya owner yang dapat membatalkan catatan pembayaran upah.'
      using errcode = '42501';
  end if;

  v_clean_alasan := trim(coalesce(p_alasan, ''));
  if length(v_clean_alasan) = 0 then
    raise exception 'Alasan pembatalan pembayaran wajib diisi.'
      using errcode = 'P0002';
  end if;

  select * into v_payment
  from public.wage_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'Catatan pembayaran dengan ID % tidak ditemukan.', p_payment_id
      using errcode = 'P0003';
  end if;

  if v_payment.status != 'dibayar' then
    raise exception 'Hanya pembayaran dengan status "dibayar" yang dapat dibatalkan. Status saat ini: %', v_payment.status
      using errcode = 'P0004';
  end if;

  -- ATURAN BISNIS #22e: Pembayaran yang telah bertanda tangan TIDAK BOLEH dibatalkan
  if v_payment.status_penerimaan in ('diterima_ttd', 'diterima_diwakilkan') then
    raise exception 'Pembayaran dengan tanda terima sah (%) tidak dapat dibatalkan. Jika terdapat selisih hitung, selesaikan melalui pembayaran tambahan.', v_payment.status_penerimaan
      using errcode = 'P0006';
  end if;

  update public.wage_payments
  set
    status = 'dibatalkan',
    dibatalkan_oleh = auth.uid(),
    dibatalkan_pada = now(),
    alasan_batal = v_clean_alasan
  where id = p_payment_id
  returning * into v_payment;

  insert into public.wage_payment_events (
    user_id,
    periode_mulai,
    payment_id,
    jenis,
    pelaku,
    catatan,
    dibuat_pada
  ) values (
    v_payment.user_id,
    v_payment.periode_mulai,
    v_payment.id,
    'dibatalkan',
    auth.uid(),
    'Pembayaran dibatalkan. Alasan: ' || v_clean_alasan || '. Nomor: ' || v_payment.nomor_referensi,
    now()
  );

  return v_payment;
end;
$$;

comment on function public.cancel_wage_payment is
  'Membatalkan pembayaran upah tanpa tanda tangan dengan alasan wajib (Aturan Bisnis #11, #22e).';

revoke all on function public.cancel_wage_payment(uuid, text) from public, anon;
grant execute on function public.cancel_wage_payment(uuid, text) to authenticated;

-- ==============================================================================
-- 8. PERBARUI FUNGSI: mark_wage_paid (Ditutup untuk Mencegah Bypass)
-- ==============================================================================
create or replace function public.mark_wage_paid(
  p_user_id uuid,
  p_periode_mulai date,
  p_catatan text default null
)
returns public.wage_payments
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Fungsi mark_wage_paid ditutup. Gunakan serah terima upah: pay_wage_with_signature (dengan tanda tangan) atau pay_wage_without_signature (tanpa tanda tangan dengan alasan wajib).'
    using errcode = '42501';
end;
$$;

comment on function public.mark_wage_paid is
  'Fungsi legacy yang ditutup demi menjamin alur serah terima bertanda terima (Aturan Bisnis #22h).';

revoke all on function public.mark_wage_paid(uuid, date, text) from public, anon;
grant execute on function public.mark_wage_paid(uuid, date, text) to authenticated;

commit;
