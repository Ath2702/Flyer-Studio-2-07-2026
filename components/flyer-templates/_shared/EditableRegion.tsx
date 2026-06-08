import { EditableText } from "@/components/studio/EditableText"

interface EditableRegionProps {
  regionId: string
  value: string
  className?: string
  onTextEdit?: (regionId: string, value: string) => void
}

export function EditableRegion({ regionId, value, className, onTextEdit }: EditableRegionProps) {
  return <EditableText regionId={regionId} value={value} className={className} onSave={onTextEdit} />
}
