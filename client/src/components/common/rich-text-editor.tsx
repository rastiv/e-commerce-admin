import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Toggle } from '@base-ui/react/toggle'
import { Toolbar } from '@base-ui/react/toolbar'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import {
  Bold,
  Heading,
  Italic,
  Link,
  List,
  ListOrdered,
  Redo2,
  Undo2,
  Unlink,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isAllowedLink } from '@/lib/rich-text'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import type { Ref } from 'react'
import type { Editor } from '@tiptap/react'

// Only the formatting in shared/src/rich-text.ts. Pasted text loses the
// rest, as the editor has no place to keep it.
const extensions = [
  StarterKit.configure({
    heading: { levels: [3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    // It would add an empty paragraph after a list at the end
    trailingNode: false,
    link: {
      openOnClick: false,
      defaultProtocol: 'https',
      isAllowedUri: (url) => isAllowedLink(url),
      HTMLAttributes: { target: null, rel: null },
    },
  }),
]

const buttonClassName =
  'text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/50 data-pressed:bg-brand/15 data-pressed:text-foreground flex size-8 items-center justify-center rounded-md outline-none focus-visible:ring-[3px] data-disabled:pointer-events-none data-disabled:opacity-40 [&_svg]:size-4'

// What was typed, as a link: example.com becomes https://example.com, and
// an email address a mailto: one
const toLink = (text: string): string => {
  const url = text.trim()
  if (/^[a-z][a-z\d+.-]*:/i.test(url)) return url
  return /^[^\s/@]+@[^\s/@]+$/.test(url) ? `mailto:${url}` : `https://${url}`
}

// Sets the link of the selected text, or of the one the cursor is in. With
// nothing selected, the address itself is written as the text.
function LinkButton({
  editor,
  isActive,
}: {
  editor: Editor
  isActive: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)

  const save = () => {
    const href = toLink(url)
    if (!isAllowedLink(href)) {
      setIsInvalid(true)
      return
    }
    const chain = editor.chain().focus()
    if (isActive) {
      chain.extendMarkRange('link').setLink({ href }).run()
    } else if (editor.state.selection.empty) {
      chain
        .insertContent({
          type: 'text',
          text: url.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run()
    } else {
      chain.setLink({ href }).run()
    }
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setUrl(String(editor.getAttributes('link').href ?? ''))
          setIsInvalid(false)
        }
        setOpen(next)
      }}
    >
      <Toolbar.Button
        render={<PopoverTrigger />}
        aria-label={t('editor.link')}
        title={t('editor.link')}
        data-pressed={isActive ? '' : undefined}
        className={buttonClassName}
      >
        <Link />
      </Toolbar.Button>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
        <div className="flex gap-2">
          <Input
            value={url}
            aria-label={t('editor.linkUrl')}
            aria-invalid={isInvalid}
            placeholder="https://example.com"
            inputMode="url"
            autoComplete="off"
            onChange={(event) => {
              setUrl(event.target.value)
              setIsInvalid(false)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              save()
            }}
          />
          <Button type="button" onClick={save} disabled={!url.trim()}>
            {t('editor.linkSave')}
          </Button>
        </div>
        {isInvalid && (
          <p role="alert" className="text-destructive mt-2 text-[13px]">
            {t('editor.linkInvalid')}
          </p>
        )}
        {isActive && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            onClick={() => {
              editor.chain().focus().extendMarkRange('link').unsetLink().run()
              setOpen(false)
            }}
          >
            <Unlink />
            {t('editor.linkRemove')}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}

function EditorToolbar({ editor }: { editor: Editor }) {
  const { t } = useTranslation()
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      heading: current.isActive('heading'),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
      link: current.isActive('link'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()

  const groups = [
    [
      ['bold', Bold, () => run().toggleBold().run()],
      ['italic', Italic, () => run().toggleItalic().run()],
      ['heading', Heading, () => run().toggleHeading({ level: 3 }).run()],
    ],
    [
      ['bulletList', List, () => run().toggleBulletList().run()],
      ['orderedList', ListOrdered, () => run().toggleOrderedList().run()],
    ],
  ] as const

  return (
    <Toolbar.Root
      aria-label={t('editor.toolbar')}
      className="flex flex-wrap items-center gap-0.5 border-b p-1"
    >
      {groups.map((group) => (
        <Toolbar.Group key={group[0][0]} className="flex gap-0.5">
          {group.map(([name, Icon, onPress]) => (
            <Toolbar.Button
              key={name}
              render={
                <Toggle pressed={state[name]} onPressedChange={onPress} />
              }
              aria-label={t(`editor.${name}`)}
              title={t(`editor.${name}`)}
              className={buttonClassName}
            >
              <Icon />
            </Toolbar.Button>
          ))}
          <span aria-hidden className="bg-border mx-1 my-1.5 w-px" />
        </Toolbar.Group>
      ))}
      <LinkButton editor={editor} isActive={state.link} />
      <div className="ml-auto flex gap-0.5">
        <Toolbar.Button
          aria-label={t('editor.undo')}
          title={t('editor.undo')}
          disabled={!state.canUndo}
          onClick={() => run().undo().run()}
          className={buttonClassName}
        >
          <Undo2 />
        </Toolbar.Button>
        <Toolbar.Button
          aria-label={t('editor.redo')}
          title={t('editor.redo')}
          disabled={!state.canRedo}
          onClick={() => run().redo().run()}
          className={buttonClassName}
        >
          <Redo2 />
        </Toolbar.Button>
      </div>
    </Toolbar.Root>
  )
}

type RichTextEditorProps = {
  // HTML, or '' for no text
  value: string
  onChange: (html: string) => void
  onBlur?: () => void
  // For the form, to focus the editor on an error
  ref?: Ref<{ focus: () => void }>
  id?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

// A text with basic formatting, kept as HTML. Tiptap is large, so only
// pages that load later with a route should import this.
export function RichTextEditor({
  value,
  onChange,
  onBlur,
  ref,
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': isInvalid = false,
}: RichTextEditorProps) {
  const editorProps = useMemo(
    () => ({
      attributes: {
        class: 'rich-text min-h-40 px-3 py-2 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-invalid': String(isInvalid),
        ...(id && { id }),
        ...(labelledBy && { 'aria-labelledby': labelledBy }),
        ...(describedBy && { 'aria-describedby': describedBy }),
      },
    }),
    [id, labelledBy, describedBy, isInvalid],
  )
  // The value the editor shows
  const shown = useRef(value)
  const editor = useEditor({
    extensions,
    content: value,
    editorProps,
    onUpdate: ({ editor: current }) => {
      shown.current = current.isEmpty ? '' : current.getHTML()
      onChange(shown.current)
    },
    onBlur: () => onBlur?.(),
  })
  useImperativeHandle(ref, () => ({ focus: () => editor.commands.focus() }), [
    editor,
  ])

  // A value from outside, such as when the form is reset. Setting what the
  // editor wrote itself would move the cursor. Undo does not go back over
  // it.
  useEffect(() => {
    if (value === shown.current) return
    shown.current = value
    editor
      .chain()
      .setMeta('addToHistory', false)
      .setContent(value, { emitUpdate: false })
      .run()
  }, [editor, value])

  return (
    <div
      className={cn(
        'dark:bg-input/30 border-input focus-within:border-ring focus-within:ring-ring/50 rounded-md border shadow-xs transition-[color,box-shadow] focus-within:ring-[3px]',
        isInvalid &&
          'border-destructive focus-within:border-destructive focus-within:ring-destructive/20',
      )}
    >
      <EditorToolbar editor={editor} />
      <EditorContent
        editor={editor}
        className="max-h-96 overflow-y-auto text-base md:text-sm"
      />
    </div>
  )
}
