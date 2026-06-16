/**
 * One-off script to confirm a user's email via the Supabase Admin API.
 * Uses the credentials from .env.local.
 *
 * Usage: node scripts/confirm-user.mjs <email>
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/confirm-user.mjs <email>");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// 1. List users and find the one matching the email
const { data: listData, error: listError } = await supabase.auth.admin.listUsers();

if (listError) {
  console.error("Error listing users:", listError.message);
  process.exit(1);
}

const user = listData.users.find((u) => u.email === email);

if (!user) {
  console.error(`No user found with email: ${email}`);
  console.log("Existing users:", listData.users.map((u) => u.email).join(", ") || "(none)");
  process.exit(1);
}

if (user.email_confirmed_at) {
  console.log(`✅ User ${email} is already confirmed (since ${user.email_confirmed_at}).`);
  process.exit(0);
}

// 2. Update user to confirm email
const { data: updateData, error: updateError } = await supabase.auth.admin.updateUserById(
  user.id,
  { email_confirm: true }
);

if (updateError) {
  console.error("Error confirming user:", updateError.message);
  process.exit(1);
}

console.log(`✅ Successfully confirmed email for ${email}`);
console.log(`   User ID: ${user.id}`);
