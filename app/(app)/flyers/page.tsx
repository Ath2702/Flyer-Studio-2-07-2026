import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { sampleFlyers } from "@/lib/sample-data"

export default function FlyersPage() {
  return (
    <div>
      <h1 className="text-3xl font-black">My Flyers</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {sampleFlyers.map((flyer) => (
          <Card key={flyer.id}>
            <CardContent className="p-4">
              <div className="aspect-video rounded-[8px] bg-gradient-to-br from-black to-[#ff3038]" />
              <div className="mt-3 font-semibold">{flyer.title}</div>
              <Button className="mt-3" size="sm"><Link href={`/studio/${flyer.template_slug}`}>Edit</Link></Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
