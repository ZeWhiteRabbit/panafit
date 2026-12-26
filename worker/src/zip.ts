/** A small ZIP writer, without compression. For the debug file. */
const T = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255]! ^ (c >>> 8); return ~c >>> 0 }
export function zip(files: [string, string][]) {
  const te = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = []; let at = 0
  const head = (size: number, f: (v: DataView) => void) => { const b = new Uint8Array(size); f(new DataView(b.buffer)); return b }
  for (const [name, text] of files) {
    const n = te.encode(name), b = te.encode(text), c = crc(b)
    const same = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5a21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true) }
    parts.push(head(30, (v) => { v.setUint32(0, 0x04034b50, true); same(v, 4) }), n, b)
    dir.push(head(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); same(v, 6); v.setUint32(42, at, true) }), n)
    at += 30 + n.length + b.length
  }
  const size = dir.reduce((q, x) => q + x.length, 0)
  const all = [...parts, ...dir, head(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true) })], out = new Uint8Array(all.reduce((q, x) => q + x.length, 0))
  let p = 0; for (const x of all) { out.set(x, p); p += x.length }
  return out
}
