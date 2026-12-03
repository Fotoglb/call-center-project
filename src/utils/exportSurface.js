// Render export content without contributing overflow to the application page.
export function mountExportSurface(content) {
  const surface = document.createElement('div')
  surface.setAttribute('aria-hidden', 'true')
  surface.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;contain:strict;pointer-events:none;z-index:-1;'
  content.style.position = 'absolute'
  content.style.left = '0'
  content.style.top = '0'
  surface.append(content)
  document.body.append(surface)
  return () => surface.remove()
}

export function revealExportClone(documentClone, contentClone) {
  // Only the renderer's cloned document needs the full export surface visible.
  documentClone.body.append(contentClone)
  contentClone.style.position = 'absolute'
  contentClone.style.left = '0'
  contentClone.style.top = '0'
}
