-- ==============================================================================
-- FCHub — Migration 16: View Status Upah & Riwayat Mingguan Penjahit
-- File: supabase/migrations/20261127000016_wage_receipt_views.sql
-- Urutan Eksekusi: 3 dari 4 (Jalankan SETELAH Migration 15 berhasil)
--
-- Cakupan & Keamanan (Butir 5):
-- 1. View v_wage_status (security_invoker = true, kolom baru di akhir):
--    status_penerimaan, nomor_referensi, diterima_pada
-- 2. View v_tailor_weekly_history (security_invoker = true, kolom baru di akhir):
--    status_penerimaan, nomor_referensi, diterima_pada
-- 3. TIDAK memuat kolom sensitif: tanda_tangan_path, tanda_tangan_sha256,
--    bukti_sha256, atau alasan_tanpa_ttd.
-- 4. Grant select ke authenticated saja; revoke all dari public dan anon.
-- ==============================================================================

begin;

-- ==============================================================================
-- 1. PERBARUI VIEW: public.v_wage_status
-- Menambahkan kolom di AKHIR view:
--   posisi 14: status_penerimaan
--   posisi 15: nomor_referensi
--   posisi 16: diterima_pada
-- ==============================================================================
create or replace view public.v_wage_status
with (security_invoker = true)
as
with weekly_entries as (
  select
    pe.user_id,
    public.get_week_start(pe.tanggal_kerja) as week_start,
    public.get_week_end(pe.tanggal_kerja) as week_end,
    coalesce(sum(pe.qty_disetujui), 0)::bigint as total_pcs_saat_ini,
    coalesce(sum(pe.qty_disetujui * pe.tarif_snapshot), 0)::bigint as upah_saat_ini
  from public.production_entries pe
  where pe.status = 'disetujui'
  group by
    pe.user_id,
    public.get_week_start(pe.tanggal_kerja),
    public.get_week_end(pe.tanggal_kerja)
),
weekly_payments as (
  select
    wp.user_id,
    wp.periode_mulai as week_start,
    wp.periode_selesai as week_end,
    coalesce(sum(wp.jumlah), 0)::bigint as total_dibayar,
    max(wp.dibayar_pada) as tanggal_bayar_terakhir,
    (array_agg(wp.dibayar_oleh order by wp.dibayar_pada desc))[1] as dibayar_oleh_last,
    count(wp.id)::bigint as total_transaksi_bayar,
    (array_agg(wp.status_penerimaan order by wp.dibayar_pada desc))[1] as status_penerimaan_last,
    (array_agg(wp.nomor_referensi order by wp.dibayar_pada desc))[1] as nomor_referensi_last,
    (array_agg(wp.diterima_pada order by wp.dibayar_pada desc))[1] as diterima_pada_last
  from public.wage_payments wp
  where wp.status = 'dibayar'
  group by
    wp.user_id,
    wp.periode_mulai,
    wp.periode_selesai
),
all_weeks as (
  select distinct
    u.id as user_id,
    u.nama as nama_penjahit,
    u.username as username_penjahit,
    coalesce(we.week_start, wp.week_start) as week_start,
    coalesce(we.week_end, wp.week_end) as week_end
  from public.users u
  left join weekly_entries we on we.user_id = u.id
  left join weekly_payments wp on wp.user_id = u.id
  where u.role = 'penjahit'
    and (we.week_start is not null or wp.week_start is not null)
)
select
  aw.user_id,
  aw.nama_penjahit,
  aw.username_penjahit,
  aw.week_start,
  aw.week_end,
  coalesce(we.total_pcs_saat_ini, 0)::bigint as total_pcs_saat_ini,
  coalesce(we.upah_saat_ini, 0)::bigint as upah_saat_ini,
  coalesce(wp.total_dibayar, 0)::bigint as total_dibayar,
  greatest(0, coalesce(we.upah_saat_ini, 0) - coalesce(wp.total_dibayar, 0))::bigint as sisa,
  case
    when coalesce(we.upah_saat_ini, 0) = 0 and coalesce(wp.total_dibayar, 0) = 0 then 'Tanpa upah'
    when coalesce(wp.total_dibayar, 0) = 0 then 'Belum dibayar'
    when coalesce(wp.total_dibayar, 0) = coalesce(we.upah_saat_ini, 0) then 'Lunas'
    when coalesce(wp.total_dibayar, 0) < coalesce(we.upah_saat_ini, 0) then 'Kurang bayar'
    else 'Lebih bayar'
  end as status_pembayaran,
  wp.tanggal_bayar_terakhir,
  payer.nama as dibayar_oleh_nama,
  coalesce(wp.total_transaksi_bayar, 0)::bigint as total_transaksi_bayar,
  -- Kolom baru di akhir (hanya kolom aman tanpa data tanda tangan/alasan):
  wp.status_penerimaan_last as status_penerimaan,
  wp.nomor_referensi_last as nomor_referensi,
  wp.diterima_pada_last as diterima_pada
from all_weeks aw
left join weekly_entries we
  on we.user_id = aw.user_id
  and we.week_start = aw.week_start
left join weekly_payments wp
  on wp.user_id = aw.user_id
  and wp.week_start = aw.week_start
left join public.users payer
  on payer.id = wp.dibayar_oleh_last;

comment on view public.v_wage_status is
  'Status pembayaran upah per penjahit per minggu lengkap dengan informasi tanda terima aman (Aturan Bisnis #13, #22).';

revoke all on public.v_wage_status from public, anon;
grant select on public.v_wage_status to authenticated;

-- ==============================================================================
-- 2. PERBARUI VIEW: public.v_tailor_weekly_history
-- Menambahkan kolom di AKHIR view:
--   posisi 11: status_penerimaan
--   posisi 12: nomor_referensi
--   posisi 13: diterima_pada
-- ==============================================================================
create or replace view public.v_tailor_weekly_history
with (security_invoker = true)
as
with weekly_project_rates as (
  select
    sub.user_id,
    sub.week_start,
    sub.project_id,
    sub.nama_proyek,
    sum(sub.pcs)::bigint as total_pcs,
    sum(sub.subtotal)::bigint as total_upah,
    min(sub.tarif)::integer as tarif_min,
    max(sub.tarif)::integer as tarif_max,
    case
      when sum(sub.pcs) > 0 then round(sum(sub.subtotal)::numeric / sum(sub.pcs)::numeric)::bigint
      else 0::bigint
    end as tarif_rata_rata,
    jsonb_agg(
      jsonb_build_object(
        'tarif', sub.tarif,
        'pcs', sub.pcs,
        'subtotal', sub.subtotal
      ) order by sub.tarif asc
    ) as rincian_tarif
  from (
    select
      pe.user_id,
      public.get_week_start(pe.tanggal_kerja) as week_start,
      pe.project_id,
      prj.nama as nama_proyek,
      pe.tarif_snapshot as tarif,
      sum(pe.qty_disetujui)::bigint as pcs,
      sum(pe.qty_disetujui * pe.tarif_snapshot)::bigint as subtotal
    from public.production_entries pe
    join public.projects prj on prj.id = pe.project_id
    where pe.status = 'disetujui'
    group by
      pe.user_id,
      public.get_week_start(pe.tanggal_kerja),
      pe.project_id,
      prj.nama,
      pe.tarif_snapshot
  ) sub
  group by
    sub.user_id,
    sub.week_start,
    sub.project_id,
    sub.nama_proyek
),
weekly_rates_agg as (
  select
    wpr.user_id,
    wpr.week_start,
    jsonb_agg(
      jsonb_build_object(
        'project_id', wpr.project_id,
        'nama_proyek', wpr.nama_proyek,
        'total_pcs', wpr.total_pcs,
        'total_upah', wpr.total_upah,
        'tarif_min', wpr.tarif_min,
        'tarif_max', wpr.tarif_max,
        'tarif_rata_rata', wpr.tarif_rata_rata,
        'rincian_tarif', wpr.rincian_tarif
      ) order by wpr.nama_proyek asc
    ) as rincian_proyek
  from weekly_project_rates wpr
  group by wpr.user_id, wpr.week_start
),
weekly_grouped as (
  select
    pe.user_id,
    public.get_week_start(pe.tanggal_kerja) as week_start,
    public.get_week_end(pe.tanggal_kerja) as week_end,
    coalesce(sum(pe.qty_disetujui), 0)::bigint as total_pcs,
    coalesce(sum(pe.qty_disetujui * pe.tarif_snapshot), 0)::bigint as total_upah
  from public.production_entries pe
  where pe.status = 'disetujui'
  group by
    pe.user_id,
    public.get_week_start(pe.tanggal_kerja),
    public.get_week_end(pe.tanggal_kerja)
),
weekly_paid as (
  select
    wp.user_id,
    wp.periode_mulai as week_start,
    coalesce(sum(wp.jumlah), 0)::bigint as total_dibayar,
    max(wp.dibayar_pada) as tanggal_bayar_terakhir,
    (array_agg(wp.status_penerimaan order by wp.dibayar_pada desc))[1] as status_penerimaan_last,
    (array_agg(wp.nomor_referensi order by wp.dibayar_pada desc))[1] as nomor_referensi_last,
    (array_agg(wp.diterima_pada order by wp.dibayar_pada desc))[1] as diterima_pada_last
  from public.wage_payments wp
  where wp.status = 'dibayar'
  group by wp.user_id, wp.periode_mulai
)
select
  wg.user_id,
  wg.week_start,
  wg.week_end,
  wg.total_pcs,
  wg.total_upah,
  coalesce(wp.total_dibayar, 0)::bigint as total_dibayar,
  greatest(0, wg.total_upah - coalesce(wp.total_dibayar, 0))::bigint as sisa,
  case
    when wg.total_upah = 0 and coalesce(wp.total_dibayar, 0) = 0 then 'Tanpa upah'
    when coalesce(wp.total_dibayar, 0) = 0 then 'Belum dibayar'
    when coalesce(wp.total_dibayar, 0) = wg.total_upah then 'Lunas'
    when coalesce(wp.total_dibayar, 0) < wg.total_upah then 'Kurang bayar'
    else 'Lebih bayar'
  end as status_pembayaran,
  wp.tanggal_bayar_terakhir,
  coalesce(wra.rincian_proyek, '[]'::jsonb) as rincian_proyek,
  -- Kolom baru di akhir (hanya kolom aman tanpa data tanda tangan/alasan):
  wp.status_penerimaan_last as status_penerimaan,
  wp.nomor_referensi_last as nomor_referensi,
  wp.diterima_pada_last as diterima_pada
from weekly_grouped wg
left join weekly_paid wp
  on wp.user_id = wg.user_id
  and wp.week_start = wg.week_start
left join weekly_rates_agg wra
  on wra.user_id = wg.user_id
  and wra.week_start = wg.week_start;

comment on view public.v_tailor_weekly_history is
  'Histori mingguan per penjahit lengkap dengan rincian_proyek, tarif, dan nomor referensi serta status penerimaan aman.';

revoke all on public.v_tailor_weekly_history from public, anon;
grant select on public.v_tailor_weekly_history to authenticated;

commit;
