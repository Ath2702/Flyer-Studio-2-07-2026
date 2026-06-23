import { createClient } from "@supabase/supabase-js"

import { expect, test } from "../helpers/e2e-fixtures"
import {
  createConfirmedTestUser,
  createSupabaseUserClient,
  loadE2EEnvironment,
  upsertProductsForStore,
} from "../helpers/supabase-test-client"

test.describe("RLS/security", () => {
  test("user B cannot read user A products or flyers through anon-authenticated access", async ({
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    const [product] = await upsertProductsForStore(supabaseAdmin, authenticatedUser.storeId, [testData.products[0]])
    const { data: template, error: templateError } = await supabaseAdmin
      .from("templates")
      .select("id")
      .eq("slug", "weekend-big-deals")
      .single()
    expect(templateError).toBeNull()

    const { data: flyer, error: flyerError } = await supabaseAdmin
      .from("flyers")
      .insert({
        store_id: authenticatedUser.storeId,
        template_id: template?.id,
        title: testData.flyerTitle,
        product_states: [],
      })
      .select("id")
      .single()
    expect(flyerError).toBeNull()

    await createConfirmedTestUser(supabaseAdmin, {
      email: testData.alternateEmail,
      password: testData.password,
      storeName: `${testData.prefix} Other Market`,
    })

    const env = loadE2EEnvironment()
    const anon = createClient(env.supabaseUrl, env.anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const signIn = await anon.auth.signInWithPassword({
      email: testData.alternateEmail,
      password: testData.password,
    })
    expect(signIn.error).toBeNull()
    const token = signIn.data.session?.access_token
    expect(token).toBeTruthy()

    const userClient = createSupabaseUserClient(token as string, env)
    const productRead = await userClient.from("products").select("*").eq("id", String(product.id))
    const flyerRead = await userClient.from("flyers").select("*").eq("id", String(flyer?.id))

    if (productRead.error) {
      expect(productRead.error.message).toMatch(/permission denied|not authorized|jwt|rls/i)
    } else {
      expect(productRead.data).toEqual([])
    }

    if (flyerRead.error) {
      expect(flyerRead.error.message).toMatch(/permission denied|not authorized|jwt|rls/i)
    } else {
      expect(flyerRead.data).toEqual([])
    }
  })
})
