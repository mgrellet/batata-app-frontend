/// <reference types="node" />
import { deflateRawSync } from 'node:zlib'

// Builds a minimal valid .docx (a zip with one word/document.xml) in memory.

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function run(text: string, fmt: { b?: boolean; u?: boolean } = {}): string {
  const pr = `${fmt.b ? '<w:b/>' : ''}${fmt.u ? '<w:u w:val="single"/>' : ''}`
  return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
}

/** A paragraph from runs; plain strings become plain runs. */
export function para(...parts: string[]): string {
  const body = parts.map((p) => (p.startsWith('<') ? p : run(p))).join('')
  return `<w:p>${body}</w:p>`
}

export const mr = (text: string) => `<m:r><m:t>${esc(text)}</m:t></m:r>`
export const math = (inner: string) => `<m:oMath>${inner}</m:oMath>`
export const frac = (num: string, den: string) =>
  `<m:f><m:num>${mr(num)}</m:num><m:den>${mr(den)}</m:den></m:f>`

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (const b of data) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Zip with the given entries. `stored` writes them uncompressed (method 0). */
export function zip(entries: Record<string, string>, stored = false): ArrayBuffer {
  const chunks: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(entries)) {
    const raw = Buffer.from(text, 'utf8')
    const data = stored ? raw : deflateRawSync(raw)
    const nameBuf = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(stored ? 0 : 8, 8)
    local.writeUInt32LE(crc32(raw), 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    const head = Buffer.alloc(46)
    head.writeUInt32LE(0x02014b50, 0)
    head.writeUInt16LE(20, 4)
    head.writeUInt16LE(20, 6)
    head.writeUInt16LE(stored ? 0 : 8, 10)
    head.writeUInt32LE(crc32(raw), 16)
    head.writeUInt32LE(data.length, 20)
    head.writeUInt32LE(raw.length, 24)
    head.writeUInt16LE(nameBuf.length, 28)
    head.writeUInt32LE(offset, 42)
    central.push(head, nameBuf)
    chunks.push(local, nameBuf, data)
    offset += 30 + nameBuf.length + data.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(central.length / 2, 8)
  end.writeUInt16LE(central.length / 2, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  const all = Buffer.concat([...chunks, cd, end])
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer
}

export function buildDocx(paragraphs: string[], stored = false): ArrayBuffer {
  const xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="${W}" xmlns:m="${M}"><w:body>${paragraphs.join('')}</w:body></w:document>`
  return zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': xml }, stored)
}

/** A .docx whose word/document.xml is the given raw XML (for Word-shaped fixtures with their own namespaces). */
export function buildDocxFromXml(documentXml: string): ArrayBuffer {
  return zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': documentXml })
}
