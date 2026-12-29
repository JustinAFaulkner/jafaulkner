#!/usr/bin/env node
// The home page, llms.txt, and the MCP profile all read from content/biography.json.
// mcp.php cannot open another file, so this script writes the profile text into it.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const sourcePath = join(root, 'content/biography.json')
const llmsPath = join(root, 'public/llms.txt')
const mcpPath = join(root, 'api/mcp.php')
const checkOnly = process.argv.includes('--check')

const BEGIN = '// BEGIN GENERATED PROFILE'
const END = '// END GENERATED PROFILE'

function fail(message) {
  console.error(message)
  process.exit(1)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function loadBiography() {
  let parsed
  try {
    parsed = JSON.parse(readFileSync(sourcePath, 'utf8'))
  } catch (error) {
    fail(`content/biography.json could not be read: ${error instanceof Error ? error.message : error}`)
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail('content/biography.json must be an object.')
  }
  if (!isNonEmptyString(parsed.location)) {
    fail('content/biography.json needs a location.')
  }
  if (!isNonEmptyString(parsed.summary)) {
    fail('content/biography.json needs a summary.')
  }
  if (!Array.isArray(parsed.paragraphs) || parsed.paragraphs.length === 0) {
    fail('content/biography.json needs at least one paragraph.')
  }

  const paragraphs = parsed.paragraphs.map((paragraph, index) => {
    if (!paragraph || typeof paragraph !== 'object' || !Array.isArray(paragraph.parts) || paragraph.parts.length === 0) {
      fail(`content/biography.json paragraph ${index + 1} needs parts.`)
    }
    const parts = paragraph.parts.map((part, partIndex) => {
      if (!part || typeof part !== 'object' || !isNonEmptyString(part.text)) {
        fail(`content/biography.json paragraph ${index + 1} part ${partIndex + 1} needs text.`)
      }
      if (part.href !== undefined && !isNonEmptyString(part.href)) {
        fail(`content/biography.json paragraph ${index + 1} part ${partIndex + 1} has an empty href.`)
      }
      return {
        text: part.text,
        href: part.href,
      }
    })
    return { parts }
  })

  return {
    location: parsed.location.trim(),
    summary: parsed.summary.trim(),
    paragraphs,
  }
}

function renderParts(parts, format) {
  return parts
    .map((part) => {
      if (!part.href) return part.text
      if (format === 'markdown') return `[${part.text}](${part.href})`
      return part.text
    })
    .join('')
}

function renderPlain(biography) {
  const paragraphs = biography.paragraphs.map((paragraph) => renderParts(paragraph.parts, 'plain'))
  return [biography.summary, ...paragraphs, `Based in ${biography.location}.`].join('\n\n')
}

function renderMarkdownBody(biography) {
  const paragraphs = biography.paragraphs.map((paragraph) => renderParts(paragraph.parts, 'markdown'))
  return [...paragraphs, `Based in ${biography.location}.`].join('\n\n')
}

function renderLlms(biography) {
  return `# Justin Faulkner

> ${biography.summary}

${renderMarkdownBody(biography)}

Base URL: https://jafaulkner.com/

The site is a personal portfolio. Pages are rendered in the browser. A read-only MCP server returns the same public biography, experience, projects, stack, and contact links. It cannot send a message. The contact form is for people to write to Justin.

## Pages

- [Home](https://jafaulkner.com/): Engineering work on business-critical systems, a short biography, and selected systems.
- [Experience](https://jafaulkner.com/experience): Work at Takeflite and Portside, and earlier aviation operations work in Alaska.
- [Stack](https://jafaulkner.com/stack): Languages, platforms, and the day-to-day engineering workflow.
- [Projects](https://jafaulkner.com/projects): Independent work, including Pikas.info and the FFR Perfect Project.
- [Contact](https://jafaulkner.com/contact): How to reach Justin. Email is justinaveryfaulkner@gmail.com.

## Agent access

- [Profile MCP server](https://jafaulkner.com/api/mcp.php): Read-only JSON-RPC. Tools are get_profile, get_experience, get_projects, get_stack, and get_contact.
- [MCP server card](https://jafaulkner.com/.well-known/mcp-server-card.json)
- [ARD manifest](https://jafaulkner.com/.well-known/ard.json)

## Elsewhere

- [GitHub](https://github.com/JustinAFaulkner/)
- [LinkedIn](https://linkedin.com/in/jstnflknr)
`
}

function renderMcpBlock(biography) {
  const text = renderPlain(biography)
  if (text.split(/\r?\n/).some((line) => line === 'PROFILE')) {
    fail('The biography text cannot contain a line that is only PROFILE.')
  }
  return `${BEGIN}
            'text' => <<<'PROFILE'
${text}
PROFILE
            ,
            ${END}`
}

function replaceMcpProfile(source, block) {
  const pattern = new RegExp(`${BEGIN}[\\s\\S]*?${END}`)
  if (!pattern.test(source)) {
    fail('api/mcp.php is missing the generated profile markers.')
  }
  return source.replace(pattern, block)
}

function readNormalized(path) {
  return readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
}

function writeIfChanged(path, next) {
  const raw = readFileSync(path, 'utf8')
  const current = raw.replace(/\r\n/g, '\n')
  if (current === next) return false
  if (checkOnly) {
    const relative = path.slice(root.length + 1).replaceAll('\\', '/')
    fail(`${relative} is out of date. Run npm run sync:biography.`)
  }
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  writeFileSync(path, next.replace(/\n/g, eol))
  return true
}

const biography = loadBiography()
const llms = renderLlms(biography)
const mcp = replaceMcpProfile(readNormalized(mcpPath), renderMcpBlock(biography))

const llmsChanged = writeIfChanged(llmsPath, llms)
const mcpChanged = writeIfChanged(mcpPath, mcp)

if (checkOnly) {
  console.log('Biography copies match content/biography.json.')
} else if (llmsChanged || mcpChanged) {
  console.log('Updated llms.txt and the MCP profile from content/biography.json.')
} else {
  console.log('Biography copies already match content/biography.json.')
}
