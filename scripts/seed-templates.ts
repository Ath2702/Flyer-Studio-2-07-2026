import { APP_BRAND } from "../lib/brand"
import { templateDefinitions } from "../lib/sample-data"

async function main() {
  console.log(`Prepared ${templateDefinitions.length} ${APP_BRAND.name} templates.`)
  console.log(templateDefinitions.map((template) => `${template.sort_order}. ${template.slug}`).join("\n"))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
