BEGIN;

-- INVENTORY TABLE
CREATE TABLE public.inventory (
    user_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES auth.users(id) ON DELETE CASCADE,

    card_id UUID NOT NULL,

    finish TEXT NOT NULL
        CHECK (finish IN ('nonfoil', 'foil', 'etched')),

    quantity INTEGER NOT NULL
        CHECK (quantity > 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_id, card_id, finish)
);

-- ROW LEVEL SECURITY
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

-- TABLE PERMISSIONS
REVOKE ALL ON public.inventory FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.inventory TO authenticated;

-- SELECT POLICY
CREATE POLICY "Users can read their own inventory"
ON public.inventory
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- INSERT POLICY
CREATE POLICY "Users can insert their own inventory"
ON public.inventory
FOR INSERT
TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

-- UPDATE POLICY
CREATE POLICY "Users can update their own inventory"
ON public.inventory
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

-- DELETE POLICY
CREATE POLICY "Users can delete their own inventory"
ON public.inventory
FOR DELETE
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- UPDATE TIMESTAMP FUNCTION
CREATE FUNCTION public.update_inventory_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();

    RETURN NEW;
END;
$$;

-- UPDATE TIMESTAMP TRIGGER
CREATE TRIGGER inventory_updated_at
BEFORE UPDATE ON public.inventory
FOR EACH ROW
EXECUTE FUNCTION public.update_inventory_timestamp();

COMMIT;