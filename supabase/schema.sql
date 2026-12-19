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

BEGIN;

CREATE OR REPLACE FUNCTION public.change_inventory_quantity(
    p_card_id UUID,
    p_finish TEXT,
    p_change INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_quantity INTEGER;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    IF p_card_id IS NULL THEN
        RAISE EXCEPTION 'Invalid card identifier.';
    END IF;

    IF p_finish IS NULL OR
       p_finish NOT IN ('nonfoil', 'foil', 'etched') THEN
        RAISE EXCEPTION 'Invalid finish.';
    END IF;

    IF p_change IS NULL OR p_change NOT IN (-1, 1) THEN
        RAISE EXCEPTION 'Invalid quantity change.';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            v_user_id::TEXT || ':' ||
            p_card_id::TEXT || ':' ||
            p_finish,
            0
        )
    );

    SELECT quantity
    INTO v_quantity
    FROM public.inventory
    WHERE user_id = v_user_id
      AND card_id = p_card_id
      AND finish = p_finish;

    v_quantity := GREATEST(
        0,
        COALESCE(v_quantity, 0) + p_change
    );

    IF v_quantity = 0 THEN
        DELETE FROM public.inventory
        WHERE user_id = v_user_id
          AND card_id = p_card_id
          AND finish = p_finish;
    ELSE
        INSERT INTO public.inventory (
            user_id,
            card_id,
            finish,
            quantity
        )
        VALUES (
            v_user_id,
            p_card_id,
            p_finish,
            v_quantity
        )
        ON CONFLICT (user_id, card_id, finish)
        DO UPDATE SET quantity = EXCLUDED.quantity;
    END IF;

    RETURN v_quantity;
END;
$$;

REVOKE ALL ON FUNCTION public.change_inventory_quantity(
    UUID, TEXT, INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.change_inventory_quantity(
    UUID, TEXT, INTEGER
) TO authenticated;

COMMIT;