import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export default function BillingPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-black">Billing</h1>
      <Card className="mt-6">
        <CardContent className="p-6">
          <Badge>Starter</Badge>
          <div className="mt-3 text-2xl font-black">Read-only tier display</div>
          <p className="mt-2 text-muted-foreground">Stripe is intentionally not included in v1. Multi-page flyers and pro exports are shown as gated upgrade affordances.</p>
        </CardContent>
      </Card>
    </div>
  )
}
