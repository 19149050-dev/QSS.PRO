-- ==============================================================================
-- QC SHEETS: Hồ sơ QC Vật liệu / Hồ sơ QC Chất lượng
-- Mỗi công trình có tối đa 3 dòng: kind = 'material' | 'quality' | 'settings'
-- Chạy trong Supabase Dashboard > SQL Editor
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.qc_sheets (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_name text NOT NULL,
  kind text NOT NULL,
  data jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  CONSTRAINT qc_sheets_project_kind_key UNIQUE (project_name, kind)
);

ALTER TABLE public.qc_sheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read qc_sheets" ON public.qc_sheets;
DROP POLICY IF EXISTS "Allow public write qc_sheets" ON public.qc_sheets;

CREATE POLICY "Allow public read qc_sheets"
  ON public.qc_sheets
  FOR SELECT
  USING (true);

CREATE POLICY "Allow public write qc_sheets"
  ON public.qc_sheets
  FOR ALL
  USING (true)
  WITH CHECK (true);
