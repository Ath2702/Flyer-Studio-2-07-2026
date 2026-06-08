import { FlyerEditorShell } from "@/components/editor/FlyerEditorShell"

export default function StudioPage({ params }: { params: { flyerId: string } }) {
  return <FlyerEditorShell flyerId={params.flyerId} />
}
