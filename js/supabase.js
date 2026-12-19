import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://retnqfagxvhlldzsvsku.supabase.co";
const SUPABASE_KEY = "sb_publishable_xZf3kfhxvqo5efk0xK-3gg_kaht-eNS";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);