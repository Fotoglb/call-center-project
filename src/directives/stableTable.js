// Keep the table's occupied space when loading/filtering reduces its row count.
// The reservation belongs to this page instance and is released on navigation.
const states = new WeakMap()

export const stableTable = {
  mounted(el) {
    const table = el.querySelector('table')
    if (!table) return
    const state = { height: 0, originalMinHeight: el.style.minHeight }
    const reserve = () => {
      const height = Math.ceil(table.getBoundingClientRect().height + el.offsetHeight - el.clientHeight)
      if (height > state.height) {
        state.height = height
        el.style.minHeight = `${height}px`
      }
    }
    state.observer = new ResizeObserver(reserve)
    state.observer.observe(table)
    states.set(el, state)
    reserve()
  },
  beforeUnmount(el) {
    const state = states.get(el)
    if (!state) return
    state.observer.disconnect()
    el.style.minHeight = state.originalMinHeight
    states.delete(el)
  },
}
