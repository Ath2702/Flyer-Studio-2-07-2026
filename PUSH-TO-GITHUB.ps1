# Run this in PowerShell from the shelfsnap folder
# Close VS Code first, then: .\PUSH-TO-GITHUB.ps1

Set-Location $PSScriptRoot

Write-Host ">>> Removing stale lock..." -ForegroundColor Cyan
if (Test-Path ".git\index.lock") { Remove-Item ".git\index.lock" -Force }

Write-Host ">>> Commit 1: gitignore" -ForegroundColor Cyan
git add .gitignore
git commit -m "chore: exclude prompts and internal guides from repo"

Write-Host ">>> Commit 2: lib" -ForegroundColor Cyan
git add lib/
git commit -m "feat(lib): discount, grid-layout, product-controls, hero-date, types"

Write-Host ">>> Commit 3: canvas components" -ForegroundColor Cyan
git add components/editor/canvas/ components/editor/modals/ components/editor/controls/ components/editor/product/ components/ui/alert-dialog.tsx
git commit -m "feat(canvas): clean price style, grid reflow, stacked price, date modal"

Write-Host ">>> Commit 4: editor panels + shell" -ForegroundColor Cyan
git add components/editor/panels/ components/editor/FlyerEditorShell.tsx components/editor/RightPanel.tsx components/editor/TopEditorBar.tsx components/editor/CanvasViewport.tsx components/editor/CanvasPreview.tsx components/editor/StudioLoadingVisual.tsx components/studio/
git commit -m "feat(editor): panels, shell, export, studio canvas"

Write-Host ">>> Commit 5: auth + nav + brand + app" -ForegroundColor Cyan
git add components/auth/ components/app/ components/brand/ components/templates-browser/ components/ui/ app/
git commit -m "feat(auth): loading overlay, dark bg, sidebar user profile, favicon"

Write-Host ">>> Commit 6: everything else" -ForegroundColor Cyan
git add -A
git commit -m "chore: public assets, e2e tests, remaining changes"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Green
Write-Host "Done! Now run this one command:" -ForegroundColor Green
Write-Host ""
Write-Host "  git push -u origin main" -ForegroundColor Yellow
Write-Host ""
Write-Host "=====================================" -ForegroundColor Green
