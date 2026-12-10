/**
 * Browser half of the page-background bundle.
 *
 * The user picks a local image once in Settings → General → Page background;
 * the picture is stored in this browser's `localStorage` and painted behind the
 * whole app. Nothing is bundled with the plugin and no upload leaves the
 * browser.
 *
 * Three independent pieces, each owned by `ctx.effect` so disabling or
 * unloading the plugin leaves nothing behind:
 *
 * 1. The chosen image is written as inline styles on `html` (cover, centred,
 *    fixed). Remote URLs, data URLs and blobs would all work here; a data URL
 *    keeps it self-contained.
 * 2. `ctx.theme.overrideTokens` makes the two opaque ground tokens transparent
 *    while an image is set — the window/frame/centre floor and the sidebar
 *    column. Every consumer of those tokens follows automatically, so no
 *    CSS-module class name of another package is touched, and raised surfaces
 *    (menus, cards, code blocks) keep their own backgrounds and stay readable.
 * 3. One row in the General settings section owns the choose/replace/remove
 *    controls.
 */

/** Package name; also the browser module id and the theme-override layer id. */
const PKG = '@local/dsh-wallpaper'

/** Locale namespace of this plugin's UI copy. */
const NS = 'wallpaper-background'

/** Where the chosen image lives in this browser. */
const STORAGE_KEY = 'dsh.wallpaper-background.image'

/** Longest edge an upload is resized to before it is stored. */
const MAX_EDGE = 2560

/** JPEG quality of the stored copy. */
const QUALITY = 0.88

/** Roughly the practical `localStorage` budget per origin, in characters. */
const MAX_STORED_CHARS = 4_000_000

const TOKENS = {
  /** Window canvas, frame floor, conversation root and panel-page ground. */
  '--dsw-alias-bg-base': { light: 'transparent', dark: 'transparent' },
  /** Sidebar column and the Windows caption row. */
  '--dsw-specific-sidebar-fill': { light: 'transparent', dark: 'transparent' },
}

const CSS = `
.wp-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 16px 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.wp-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.wp-title {
  font-size: 14px; font-weight: 400; line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.wp-desc {
  font-size: 12px; line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.wp-status { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wp-status[data-error] { color: var(--dsw-alias-state-error-primary); }
.wp-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.wp-button {
  box-sizing: border-box; height: 32px; padding: 0 14px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-md);
  background: transparent;
  font: inherit; font-size: 13px; line-height: 20px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.wp-button:disabled { opacity: 0.5; cursor: default; }
@media (hover: hover) {
  .wp-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
}
.wp-button[data-primary] {
  background: var(--dsw-alias-bg-module-platform);
  border-color: var(--dsw-alias-border-selected);
}
.wp-preview {
  width: 96px; height: 56px; flex-shrink: 0;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm);
  background-size: cover; background-position: center;
}
`

const ZH = {
  'row.title': '页面背景图',
  'row.description': '选择一张本地图片铺满整个页面。图片只保存在当前浏览器，不会上传。',
  'row.choose': '选择图片',
  'row.replace': '更换图片',
  'row.remove': '移除',
  'row.none': '当前使用默认背景。',
  'row.current': '当前已使用自定义背景。',
  'row.reading': '正在处理图片…',
  'row.stored': '已应用，刷新后仍然保留。',
  'row.removed': '已恢复默认背景。',
  'row.error.type': '这个文件不是图片，请换一张。',
  'row.error.quota': '图片太大，无法保存。请换一张小一点的图片。',
  'row.error.read': '读取图片失败，请重试。',
}

const EN = {
  'row.title': 'Page background',
  'row.description': 'Pick a local image to fill the whole page. The image stays in this browser and is never uploaded.',
  'row.choose': 'Choose image',
  'row.replace': 'Replace image',
  'row.remove': 'Remove',
  'row.none': 'The default background is in use.',
  'row.current': 'A custom background is in use.',
  'row.reading': 'Processing the image…',
  'row.stored': 'Applied. It stays after a refresh.',
  'row.removed': 'Default background restored.',
  'row.error.type': 'That file is not an image.',
  'row.error.quota': 'The image is too large to store. Try a smaller one.',
  'row.error.read': 'Could not read the image. Try again.',
}

/** Read the stored image, tolerating a disabled or full storage backend. */
function readStored() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return typeof value === 'string' && value.startsWith('data:image/') ? value : null
  } catch {
    return null
  }
}

/** Resize and re-encode one picked file into a data URL that fits in storage. */
async function toStoredImage(file) {
  if (!file || (file.type !== '' && !file.type.startsWith('image/'))) throw new Error('type')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('read')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', QUALITY)
  if (dataUrl.length > MAX_STORED_CHARS) throw new Error('quota')
  return dataUrl
}

window.__ModuleLoader__.load({
  id: PKG,
  factory(require) {
    const React = require('react')
    const h = React.createElement

    return {
      // The Client composition always mounts ui-theme; waiting for its service
      // keeps this plugin inert in a composition that does not.
      inject: ['slots', 'locale', 'theme'],
      apply(ctx) {
        const listeners = new Set()
        let image = readStored()
        let disposeTokens = null

        const emit = () => { for (const listener of listeners) listener() }

        /** The document properties this plugin owns; both paths retract exactly these. */
        const PROPERTIES = ['background-image', 'background-size', 'background-position',
          'background-repeat', 'background-attachment']

        const releaseTokens = () => {
          if (disposeTokens === null) return
          disposeTokens()
          disposeTokens = null
        }

        /** Paint or unpaint the document from the current image. */
        const sync = () => {
          const html = document.documentElement
          if (image === null) {
            for (const property of PROPERTIES) html.style.removeProperty(property)
            releaseTokens()
            return
          }
          html.style.setProperty('background-image', `url("${image}")`)
          html.style.setProperty('background-size', 'cover')
          html.style.setProperty('background-position', 'center center')
          html.style.setProperty('background-repeat', 'no-repeat')
          html.style.setProperty('background-attachment', 'fixed')
          disposeTokens ??= ctx.theme.overrideTokens(PKG, TOKENS)
        }

        const setImage = (next) => { image = next; sync(); emit() }
        const clear = () => { image = null; sync(); emit() }

        ctx.effect(() => {
          sync()
          return () => {
            image = null
            for (const property of PROPERTIES) document.documentElement.style.removeProperty(property)
            releaseTokens()
          }
        }, 'wallpaper: paint the stored image')
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'wallpaper: row dictionaries')
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.plugin = PKG
          tag.dataset.pluginCss = `${PKG}/row.css`
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'wallpaper: row stylesheet')

        /** Settings → General row: current state plus choose/replace/remove. */
        function Row({ t }) {
          const [, force] = React.useState(0)
          const [busy, setBusy] = React.useState(false)
          const [message, setMessage] = React.useState(null)
          const input = React.useRef(null)
          React.useEffect(() => {
            const listener = () => { force((value) => value + 1) }
            listeners.add(listener)
            return () => { listeners.delete(listener) }
          }, [])

          const pick = async (event) => {
            const file = event.target.files && event.target.files[0]
            event.target.value = ''
            if (!file) return
            setBusy(true)
            setMessage({ text: t('row.reading') })
            try {
              const dataUrl = await toStoredImage(file)
              try {
                localStorage.setItem(STORAGE_KEY, dataUrl)
              } catch {
                throw new Error('quota')
              }
              setImage(dataUrl)
              setMessage({ text: t('row.stored') })
            } catch (error) {
              const code = error instanceof Error ? error.message : 'read'
              const key = code === 'type' || code === 'quota' ? `row.error.${code}` : 'row.error.read'
              setMessage({ text: t(key), error: true })
            } finally {
              setBusy(false)
            }
          }

          const remove = () => {
            try { localStorage.removeItem(STORAGE_KEY) } catch { /* storage may be unavailable */ }
            clear()
            setMessage({ text: t('row.removed') })
          }

          return h('div', { className: 'wp-row' },
            h('div', { className: 'wp-text' },
              h('div', { className: 'wp-title' }, t('row.title')),
              h('div', { className: 'wp-desc' },
                image === null ? t('row.description') : t('row.current')),
              message !== null && h('div', {
                className: 'wp-status',
                'data-error': message.error === true ? '' : undefined,
              }, message.text)),
            h('div', { className: 'wp-actions' },
              image !== null && h('div', {
                className: 'wp-preview',
                style: { backgroundImage: `url("${image}")` },
              }),
              h('input', {
                ref: input,
                type: 'file',
                accept: 'image/*',
                style: { display: 'none' },
                onChange: pick,
              }),
              h('button', {
                type: 'button',
                className: 'wp-button',
                'data-primary': image === null ? '' : undefined,
                disabled: busy,
                onClick: () => { input.current && input.current.click() },
              }, busy ? t('row.reading') : image === null ? t('row.choose') : t('row.replace')),
              image !== null && h('button', {
                type: 'button',
                className: 'wp-button',
                disabled: busy,
                onClick: remove,
              }, t('row.remove'))))
        }

        ctx.slots.inject('settings.general.item', () => ctx.slots.register({
          name: 'settings.general.item',
          id: 'wallpaper-background',
          order: 12,
          locale: NS,
        }, Row))
      },
    }
  },
})
