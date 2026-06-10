import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { TopEditorBar } from "@/components/editor/TopEditorBar"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

describe("TopEditorBar", () => {
  beforeEach(() => {
    useEditorStore.getState().init("leave-guard-test", JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)))
    useEditorStore.setState({ isDirty: true })
  })

  it("asks how to handle unsaved changes before leaving templates", () => {
    render(<TopEditorBar title="Weekend Big Deals" onTitleChange={() => undefined} />)

    fireEvent.click(screen.getByLabelText("Back to templates"))

    expect(screen.getByText("Do you want to save your flyer before leaving?")).toBeInTheDocument()
    expect(screen.getByText("Save flyer")).toBeInTheDocument()
    expect(screen.getByText("Don't save")).toBeInTheDocument()
    expect(screen.getByText("Cancel")).toBeInTheDocument()
  })
})
