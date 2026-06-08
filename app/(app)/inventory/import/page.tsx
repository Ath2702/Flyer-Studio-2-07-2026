import { CsvImporter } from "@/components/inventory/CsvImporter"

export default function ImportPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Import Inventory</h1>
        <p className="text-muted-foreground">Upload CSV, XLS, or XLSX. Map product name, SKU, category, MRP, sale price, and unit.</p>
      </div>
      <CsvImporter />
    </div>
  )
}
