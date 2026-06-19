import { loadE2EEnvironment } from "./supabase-test-client"

export default async function globalSetup() {
  loadE2EEnvironment()
}
