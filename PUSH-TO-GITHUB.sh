#!/bin/bash
# Run this in Git Bash from the shelfsnap folder
# CLOSE VS CODE FIRST, then run: bash PUSH-TO-GITHUB.sh

set -e
cd "$(dirname "$0")"

echo ">>> Removing stale lock..."
rm -f .git/index.lock

echo ">>> Commit 1: gitignore + config"
git add .gitignore
git commit -m "chore: exclude prompts and internal guides from repo" 2>/dev/null || echo "already committed"

echo ">>> Commit 2: core lib + types"
git add \
  lib/ \
  2>/dev/null || true
git commit -m "feat(lib): discount, grid-layout, product-controls, hero-date, types" 2>/dev/null || echo "skip"

echo ">>> Commit 3: canvas components"
git add \
  components/editor/canvas/ \
  components/editor/modals/ \
  components/editor/controls/ \
  components/editor/product/ \
  components/ui/alert-dialog.tsx \
  2>/dev/null || true
git commit -m "feat(canvas): clean price style, grid reflow, stacked price, date modal" 2>/dev/null || echo "skip"

echo ">>> Commit 4: editor panels + shell"
git add \
  components/editor/panels/ \
  components/editor/FlyerEditorShell.tsx \
  components/editor/RightPanel.tsx \
  components/editor/TopEditorBar.tsx \
  components/editor/TopEditorBar.test.tsx \
  components/editor/CanvasViewport.tsx \
  components/editor/CanvasViewport.test.tsx \
  components/editor/CanvasPreview.tsx \
  components/editor/StudioLoadingVisual.tsx \
  components/studio/ \
  2>/dev/null || true
git commit -m "feat(editor): panels, shell, export, studio canvas" 2>/dev/null || echo "skip"

echo ">>> Commit 5: auth + app nav + brand"
git add \
  components/auth/ \
  components/app/ \
  components/brand/ \
  components/templates-browser/ \
  components/ui/ \
  app/ \
  2>/dev/null || true
git commit -m "feat(auth): loading overlay, dark bg, sidebar user profile + logout, favicon" 2>/dev/null || echo "skip"

echo ">>> Commit 6: public assets + remaining"
git add \
  public/ \
  2>/dev/null || true
git add -A
git commit -m "chore: public assets, e2e tests, remaining tracked changes" 2>/dev/null || echo "nothing left"

echo ""
echo "====================================="
echo "All commits done! Now run:"
echo ""
echo "  git push -u origin main"
echo ""
echo "====================================="
