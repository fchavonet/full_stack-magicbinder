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

export async function changeQuantity(cardId, finish, change) {
  validateInventory({
    [cardId]: {
      [finish]: 1
    }
  });

  if (change !== -1 && change !== 1) {
    throw new Error("Invalid quantity change.");
  }

  const { data, error } = await supabase.rpc(
    "change_inventory_quantity",
    {
      p_card_id: cardId,
      p_finish: finish,
      p_change: change
    }
  );

  if (error) {
    throw error;
  }

  if (
    !Number.isInteger(data) ||
    data < 0 ||
    data > 2147483647
  ) {
    throw new Error("Invalid remote quantity.");
  }

  return data;
}

export async function replaceRemoteInventory(inventory) {
  validateInventory(inventory);

  const { error } = await supabase.rpc("replace_inventory", {
    p_inventory: inventory
  });

  if (error) {
    throw error;
  }
}
