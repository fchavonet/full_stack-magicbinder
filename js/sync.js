import { supabase } from "./supabase.js";
import { validateInventory } from "./inventory.js";

const PAGE_SIZE = 1000;

export async function fetchInventory(userId) {
  if (!userId) {
    throw new Error("Authentication required.");
  }

  const inventory = {};
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("inventory")
      .select("card_id, finish, quantity")
      .eq("user_id", userId)
      .order("card_id", { ascending: true })
      .order("finish", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    for (const row of data) {
      if (!inventory[row.card_id]) {
        inventory[row.card_id] = {};
      }

      inventory[row.card_id][row.finish] = row.quantity;
    }

    if (data.length < PAGE_SIZE) {
      break;
    }

    offset += PAGE_SIZE;
  }

  validateInventory(inventory);

  return inventory;
}

export async function saveQuantity(userId, cardId, finish, quantity) {
  if (!userId) {
    throw new Error("Authentication required.");
  }

  validateInventory({
    [cardId]: {
      [finish]: 1
    }
  });

  if (
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > 2147483647
  ) {
    throw new Error("Invalid card quantity.");
  }

  if (quantity === 0) {
    const { error } = await supabase
      .from("inventory")
      .delete()
      .eq("user_id", userId)
      .eq("card_id", cardId)
      .eq("finish", finish);

    if (error) {
      throw error;
    }

    return;
  }

  const { error } = await supabase
    .from("inventory")
    .upsert(
      {
        user_id: userId,
        card_id: cardId,
        finish,
        quantity
      },
      {
        onConflict: "user_id,card_id,finish"
      }
    );

  if (error) {
    throw error;
  }
}
