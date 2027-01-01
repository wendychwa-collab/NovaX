/**
 * NovaX is a mobile-first, Vault-only product. Browser and extension wallet
 * clients are deferred; this entry point intentionally exposes no key flows.
 */
export function mountNovaXApp(root) {
  if (!root) throw new Error('NovaX mount target is required')
  root.replaceChildren()
  const main = document.createElement('main')
  main.setAttribute('role', 'status')
  main.setAttribute('aria-live', 'polite')
  const heading = document.createElement('h1')
  heading.textContent = 'NovaX Vault'
  const message = document.createElement('p')
  message.textContent = 'Browser and extension clients are not enabled. Use the official Android or iOS application when the native Vault engine has passed its security acceptance.'
  main.append(heading, message)
  root.append(main)
}
