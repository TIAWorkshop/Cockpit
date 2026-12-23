// Reading and writing ZIP files with what Node has built in (zlib does the compression; a ZIP adds the list of files).
// Covers what the backups need: up to 4 GB and 65,535 files, UTF-8 names, no passwords. Windows opens the files as usual.
import { open } from "node:fs/promises";
import { promisify } from "node:util";
import zlib from "node:zlib";

const deflate = promisify(zlib.deflateRaw), inflate = promisify(zlib.inflateRaw);
const MAX32 = 0xffffffff, MAX_FILES = 0xffff;
const TABLE = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc32 = zlib.crc32 ?? ((buf) => { let c = -1; for (let i = 0; i < buf.length; i++) c = TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; });   // built in since Node 20.15

const zipError = (code) => Object.assign(new Error(code), { zip: code });   // "too_large" or "damaged"
const dosTime = (d) => ({ time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: (Math.min(127, Math.max(0, d.getFullYear() - 1980)) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });

/** Write a new ZIP: const z = await createZip(path); await z.add("a/b.md", buffer, date); await z.finish(); on an error: await z.abort() */
export async function createZip(path) {
  const file = await open(path, "w"), central = [];
  let at = 0;
  const put = async (buf) => { let done = 0; while (done < buf.length) done += (await file.write(buf, done, buf.length - done)).bytesWritten; at += buf.length; };
  return {
    async add(name, data, when = new Date()) {
      const small = data.length ? await deflate(data) : data, packed = small.length < data.length;   // pictures and PDFs hardly shrink: kept as they are
      const body = packed ? small : data, nameBuf = Buffer.from(name, "utf8"), { time, date } = dosTime(when);
      if (at + body.length + nameBuf.length + 30 > MAX32 || data.length > MAX32 || central.length >= MAX_FILES) throw zipError("too_large");
      const h = Buffer.alloc(30);                     // what the local header and the central directory have in common is written from offset 4 / 6
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(packed ? 8 : 0, 8);
      h.writeUInt16LE(time, 10); h.writeUInt16LE(date, 12); h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nameBuf.length, 26);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 28); c.writeUInt32LE(at, 42);
      central.push(Buffer.concat([c, nameBuf]));
      await put(h); await put(nameBuf); await put(body);
    },
    async finish() {
      const start = at, list = Buffer.concat(central);
      if (start + list.length > MAX32) throw zipError("too_large");
      await put(list);
      const e = Buffer.alloc(22);
      e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(central.length, 8); e.writeUInt16LE(central.length, 10); e.writeUInt32LE(list.length, 12); e.writeUInt32LE(start, 16);
      await put(e);
      await file.sync();                              // really on the disk before the backup counts as made
      await file.close();
    },
    abort: () => file.close().catch(() => {}),
  };
}

/** Open a ZIP: { entries: [{ name, size }], read(entry) → Buffer (checked against its checksum), close() } */
export async function openZip(path) {
  const file = await open(path, "r");
  try {
    const read = async (pos, len) => {
      const buf = Buffer.alloc(len);
      let done = 0;
      while (done < len) { const { bytesRead } = await file.read(buf, done, len - done, pos + done); if (!bytesRead) throw zipError("damaged"); done += bytesRead; }
      return buf;
    };
    const { size } = await file.stat(), tailLen = Math.min(size, 65557), tail = await read(size - tailLen, tailLen);
    let e = tail.length - 22;
    while (e >= 0 && tail.readUInt32LE(e) !== 0x06054b50) e--;
    if (e < 0) throw zipError("damaged");
    const count = tail.readUInt16LE(e + 10), listLen = tail.readUInt32LE(e + 12), listAt = tail.readUInt32LE(e + 16);
    if (listAt + listLen > size) throw zipError("damaged");
    const list = await read(listAt, listLen), entries = [];
    for (let p = 0, i = 0; i < count; i++) {
      if (p + 46 > list.length || list.readUInt32LE(p) !== 0x02014b50) throw zipError("damaged");
      const n = list.readUInt16LE(p + 28), next = p + 46 + n + list.readUInt16LE(p + 30) + list.readUInt16LE(p + 32);
      const name = list.toString("utf8", p + 46, p + 46 + n);
      if (!name.endsWith("/")) entries.push({ name, flags: list.readUInt16LE(p + 8), method: list.readUInt16LE(p + 10), crc: list.readUInt32LE(p + 16), packed: list.readUInt32LE(p + 20), size: list.readUInt32LE(p + 24), at: list.readUInt32LE(p + 42) });
      p = next;
    }
    return {
      entries,
      async read(x) {
        if (x.flags & 1 || (x.method !== 0 && x.method !== 8) || x.at + 30 + x.packed > size) throw zipError("damaged");
        const h = await read(x.at, 30);
        if (h.readUInt32LE(0) !== 0x04034b50) throw zipError("damaged");
        const body = await read(x.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), x.packed);
        let data = body;
        if (x.method === 8) try { data = await inflate(body, { maxOutputLength: Math.max(1, x.size) }); } catch { throw zipError("damaged"); }
        if (data.length !== x.size || crc32(data) !== x.crc) throw zipError("damaged");
        return data;
      },
      close: () => file.close().catch(() => {}),
    };
  } catch (e) { await file.close().catch(() => {}); throw e.zip ? e : e instanceof RangeError ? zipError("damaged") : e; }
}
