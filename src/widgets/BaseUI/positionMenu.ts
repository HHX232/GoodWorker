import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom'

export function positionMenu(trigger: HTMLElement, menu: HTMLElement) {
  menu.style.right = 'auto'
  menu.style.translate = 'none'
  menu.style.overflowY = 'auto'
  return autoUpdate(trigger, menu, async () => {
    const { x, y } = await computePosition(trigger, menu, {
      placement: 'bottom-end',
      middleware: [
        offset(10),
        flip({ padding: 10 }),
        shift({ padding: 10 }),
        size({
          padding: 10,
          apply({ availableHeight }) {
            menu.style.maxHeight = Math.max(0, availableHeight) + 'px'
          },
        }),
      ],
    })
    menu.style.left = x + 'px'
    menu.style.top = y + 'px'
  })
}
