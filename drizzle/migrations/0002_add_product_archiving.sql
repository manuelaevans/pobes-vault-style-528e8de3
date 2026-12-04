ALTER TABLE public.products
  ADD COLUMN archived_at timestamp with time zone;

COMMENT ON COLUMN public.products.archived_at IS 'When set, the product is hidden from the storefront but retained for admin restoration.';

CREATE INDEX products_archived_at_idx ON public.products (archived_at);