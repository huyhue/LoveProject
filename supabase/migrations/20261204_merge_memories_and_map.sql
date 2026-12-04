-- Merge optional map location & extra photo directly onto public.memories
ALTER TABLE public.memories
  ADD COLUMN IF NOT EXISTS extra_image_data text,
  ADD COLUMN IF NOT EXISTS place_name text,
  ADD COLUMN IF NOT EXISTS lat double precision,
  ADD COLUMN IF NOT EXISTS lng double precision;

UPDATE public.memories
SET place_name = 'Đồi chè Cầu Đất, Đà Lạt', lat = 11.8322, lng = 108.5324
WHERE id = 'mem-dalat' AND lat IS NULL;

UPDATE public.memories
SET place_name = 'Quán cà phê nhỏ trung tâm', lat = 10.7769, lng = 106.7009
WHERE id = 'mem-cafe' AND lat IS NULL;
