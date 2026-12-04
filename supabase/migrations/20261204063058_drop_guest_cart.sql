-- Removes the guest cart (ADR-050): carts are account-only, so quote_cart, merge_cart and their line
-- validator go, and anon loses price_cart. Contract: docs/DATABASE.md → Cart.

drop function public.quote_cart(jsonb, uuid);
drop function public.merge_cart(jsonb, uuid);
drop function private.validate_cart_lines(jsonb);

-- get_cart (invoker) and checkout still price as the signed-in buyer.
revoke execute on function private.price_cart(jsonb, uuid) from anon;
