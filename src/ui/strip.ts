/**
 * The exhibit strip: a numbered jump menu to the page's seven exhibits, with
 * the one being read marked by aria-current and underlined.
 *
 * The number is aria-hidden, so a screen reader names each link by its title.
 */

import { el } from './dom'

const EXHIBITS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'core-panel', title: 'One pipeline, four modes' },
  { id: 'stage-sha3', title: 'SHA3-256' },
  { id: 'stage-shake', title: 'SHAKE' },
  { id: 'stage-cshake', title: 'cSHAKE' },
  { id: 'stage-kmac', title: 'KMAC' },
  { id: 'contrast-panel', title: 'Why key it this way' },
  { id: 'scope-panel', title: 'Scope' },
]

export function exhibitStrip(): HTMLElement {
  return el(
    'nav',
    { class: 'exhibit-strip', 'aria-label': 'Exhibits' },
    el(
      'ol',
      { role: 'list' },
      ...EXHIBITS.map((exhibit, i) =>
        el(
          'li',
          {},
          el(
            'a',
            { class: 'exhibit-strip-item', href: `#${exhibit.id}` },
            el('span', {
              class: 'exhibit-strip-num',
              'aria-hidden': 'true',
              text: String(i + 1).padStart(2, '0'),
            }),
            ` ${exhibit.title}`,
          ),
        ),
      ),
    ),
  )
}

/**
 * Mark the exhibit being read: the last one whose top has passed just under
 * the sticky top bar, where a strip link lands it (scroll-margin-top is 5rem).
 */
export function trackExhibitStrip(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item'))
  const targets = links.map((link) => document.getElementById(link.hash.slice(1)))
  let frame = 0
  const update = (): void => {
    frame = 0
    let current = -1
    targets.forEach((target, index) => {
      if (target && target.getBoundingClientRect().top <= 96) current = index
    })
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    })
  }
  window.addEventListener(
    'scroll',
    () => {
      if (!frame) frame = requestAnimationFrame(update)
    },
    { passive: true },
  )
  update()
}

/**
 * The exhibits are drawn after the page loads, so a shared link to one of them
 * cannot land on it by itself. Called once, when the first render is complete.
 */
export function landOnHash(): void {
  const id = window.location.hash.slice(1)
  if (EXHIBITS.some((exhibit) => exhibit.id === id)) document.getElementById(id)?.scrollIntoView()
}
