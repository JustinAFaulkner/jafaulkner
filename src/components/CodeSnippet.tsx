import { useState } from 'react'

type Language = 'vb' | 'csharp' | 'liquid'
type Kind = 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'liquid'

interface Token {
  text: string
  kind: Kind
}

const LABEL: Record<Language, string> = {
  vb: 'VB.NET',
  csharp: 'C#',
  liquid: 'Liquid',
}

const CLASS_NAME: Record<Kind, string> = {
  plain: 'text-on-surface',
  keyword: 'text-primary',
  string: 'text-error',
  comment: 'italic text-outline',
  number: 'text-tertiary-fixed',
  liquid: 'text-secondary',
}

const CSHARP = /(?<comment>\/\/.*$)|(?<string>"(?:\\.|[^"\\])*")|(?<number>\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:var|await|return|if|else|new|async|true|false)\b)/gm
const VB = /(?<comment>'.*$)|(?<string>"(?:[^"]|"")*")|(?<number>\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:Dim|Return|AndAlso|OrElse|If|Then|Else|As|New|Not|True|False|Function|Sub|End)\b)/gm
const LIQUID_TAG = /\{%-?[\s\S]*?-?%\}|\{\{[\s\S]*?\}\}/g
const JAVASCRIPT = /(?<comment>\/\/.*$)|(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(?<number>\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:async|function|await|var|return|if|else|const|let|new)\b)/gm

function kindFrom(match: RegExpExecArray): Kind {
  const groups = match.groups ?? {}
  if (groups.comment) return 'comment'
  if (groups.string) return 'string'
  if (groups.number) return 'number'
  return 'keyword'
}

function scan(code: string, pattern: RegExp): Token[] {
  const tokens: Token[] = []
  let last = 0
  pattern.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(code))) {
    if (match.index > last) tokens.push({ text: code.slice(last, match.index), kind: 'plain' })
    tokens.push({ text: match[0], kind: kindFrom(match) })
    last = match.index + match[0].length
    if (match[0].length === 0) pattern.lastIndex += 1
  }
  if (last < code.length) tokens.push({ text: code.slice(last), kind: 'plain' })
  return tokens
}

function paintLiquidTag(text: string): Token[] {
  if (text.startsWith('{{')) {
    return [
      { text: text.slice(0, 2), kind: 'liquid' },
      { text: text.slice(2, -2), kind: 'plain' },
      { text: text.slice(-2), kind: 'liquid' },
    ]
  }

  const match = /^(\{%[-]?\s*)([A-Za-z]+)?([\s\S]*?)([-]?%\})$/.exec(text)
  if (!match) return [{ text, kind: 'liquid' }]

  const tokens: Token[] = [{ text: match[1], kind: 'liquid' }]
  if (match[2]) tokens.push({ text: match[2], kind: 'keyword' })
  if (match[3]) tokens.push({ text: match[3], kind: 'plain' })
  tokens.push({ text: match[4], kind: 'liquid' })
  return tokens
}

function highlight(code: string, language: Language): Token[] {
  if (language === 'csharp') return scan(code, CSHARP)
  if (language === 'vb') return scan(code, VB)

  const tokens: Token[] = []
  let last = 0
  LIQUID_TAG.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = LIQUID_TAG.exec(code))) {
    if (match.index > last) tokens.push(...scan(code.slice(last, match.index), JAVASCRIPT))
    tokens.push(...paintLiquidTag(match[0]))
    last = match.index + match[0].length
  }
  if (last < code.length) tokens.push(...scan(code.slice(last), JAVASCRIPT))
  return tokens
}

function SnippetCode({ code, language }: { code: string; language: Language }) {
  const tokens = highlight(code, language)

  return (
    <pre className="min-w-0 overflow-x-auto font-code-inline text-code-inline leading-relaxed text-on-surface">
      <code>
        {tokens.map((token, index) => (
          <span key={index} className={CLASS_NAME[token.kind]}>{token.text}</span>
        ))}
      </code>
    </pre>
  )
}

export function CodeSnippet({
  code,
  language,
  collapsible = false,
}: {
  code: string
  language: Language
  collapsible?: boolean
}) {
  const [open, setOpen] = useState(false)

  if (!collapsible) {
    return (
      <div className="min-w-0">
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded bg-surface-container-high px-2 py-0.5 font-label-tech text-label-tech text-primary">{LABEL[language]}</span>
          <span className="font-label-tech text-label-tech text-outline">(illustrative)</span>
        </div>
        <SnippetCode code={code} language={language} />
      </div>
    )
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="rounded bg-surface-container-high px-2 py-0.5 font-label-tech text-label-tech text-primary">{LABEL[language]}</span>
        <span className="font-label-tech text-label-tech text-outline">(illustrative)</span>
        <span className="font-label-tech text-label-tech text-outline">{open ? 'Hide snippet' : 'Show snippet'}</span>
        <span className={`material-symbols-outlined text-[16px] text-primary transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>
      <div className={`grid transition-all duration-300 ease-in-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="pt-3">
            <SnippetCode code={code} language={language} />
          </div>
        </div>
      </div>
    </div>
  )
}
