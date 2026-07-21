const ZIP32_MAX = 0xffff_ffff;
const ZIP32_MAX_ENTRIES = 0xffff;
const ZIP16_MAX = 0xffff;

const LOCAL_FILE_HEADER_SIGNATURE = 0x0403_4b50;
const CENTRAL_DIRECTORY_HEADER_SIGNATURE = 0x0201_4b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x0605_4b50;
const VERSION_2_0 = 20;
const UTF8_FLAG = 0x0800;
const STORE_METHOD = 0;

const LOCAL_FILE_HEADER_SIZE = 30;
const CENTRAL_DIRECTORY_HEADER_SIZE = 46;
const END_OF_CENTRAL_DIRECTORY_SIZE = 22;

export interface StoredZipEntry {
  name: string;
  data: Uint8Array;
}

interface PreparedZipEntry {
  nameBytes: Buffer;
  data: Buffer;
  crc32: number;
  localHeaderOffset: number;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < table.length; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) === 1 ? 0xedb8_8320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array) {
  let value = 0xffff_ffff;
  for (const byte of data) {
    value = CRC32_TABLE[(value ^ byte) & 0xff]! ^ (value >>> 8);
  }
  return (value ^ 0xffff_ffff) >>> 0;
}

function validateEntryName(name: unknown, seenNames: Set<string>) {
  if (typeof name !== "string" || name.length === 0) {
    throw new TypeError("ZIP entry names must be non-empty strings.");
  }
  if (name.includes("\\")) {
    throw new TypeError(`ZIP entry name must use forward slashes: ${name}`);
  }
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    throw new TypeError(`ZIP entry name must be relative: ${name}`);
  }
  if (name.includes("\0")) {
    throw new TypeError("ZIP entry names cannot contain NUL bytes.");
  }

  const segments = name.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new TypeError(`ZIP entry name contains an unsafe path segment: ${name}`);
  }
  if (seenNames.has(name)) {
    throw new TypeError(`Duplicate ZIP entry name: ${name}`);
  }
  seenNames.add(name);
}

function encodeEntryName(name: string) {
  const encoded = Buffer.from(name, "utf8");
  if (encoded.length > ZIP16_MAX) {
    throw new RangeError(`ZIP entry name is too long: ${name}`);
  }
  return encoded;
}

function dosTimestamp(now: Date) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError("ZIP timestamp must be a valid Date.");
  }

  const year = Math.min(2107, Math.max(1980, now.getUTCFullYear()));
  const date = ((year - 1980) << 9) | ((now.getUTCMonth() + 1) << 5) | now.getUTCDate();
  const time =
    (now.getUTCHours() << 11) | (now.getUTCMinutes() << 5) | (now.getUTCSeconds() >> 1);
  return { date, time };
}

function addWithinZip32(total: number, value: number, description: string) {
  const next = total + value;
  if (next > ZIP32_MAX) {
    throw new RangeError(`${description} exceeds the ZIP32 size limit.`);
  }
  return next;
}

/**
 * Creates a deterministic-shape ZIP32 archive using only stored (uncompressed) entries.
 * Entry order is preserved and all input byte arrays are copied before the archive is written.
 */
export function createStoredZip(entries: StoredZipEntry[], now: Date = new Date()): Buffer {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new TypeError("A ZIP archive must contain at least one entry.");
  }
  if (entries.length > ZIP32_MAX_ENTRIES) {
    throw new RangeError("ZIP archive contains more than 65535 entries.");
  }

  const timestamp = dosTimestamp(now);
  const seenNames = new Set<string>();
  const validated: Array<{ nameBytes: Buffer; source: Uint8Array }> = [];
  let totalDataSize = 0;
  let localDirectorySize = 0;
  let centralDirectorySize = 0;

  for (const entry of entries) {
    if (entry === null || typeof entry !== "object") {
      throw new TypeError("ZIP entries must be objects.");
    }
    validateEntryName(entry.name, seenNames);
    if (!(entry.data instanceof Uint8Array)) {
      throw new TypeError(`ZIP entry data must be a Uint8Array: ${entry.name}`);
    }

    const nameBytes = encodeEntryName(entry.name);
    const dataSize = entry.data.byteLength;
    if (dataSize > ZIP32_MAX) {
      throw new RangeError(`ZIP entry exceeds the ZIP32 size limit: ${entry.name}`);
    }

    totalDataSize = addWithinZip32(totalDataSize, dataSize, "Total ZIP entry data");
    localDirectorySize = addWithinZip32(
      localDirectorySize,
      LOCAL_FILE_HEADER_SIZE + nameBytes.length + dataSize,
      "ZIP local records",
    );
    centralDirectorySize = addWithinZip32(
      centralDirectorySize,
      CENTRAL_DIRECTORY_HEADER_SIZE + nameBytes.length,
      "ZIP central directory",
    );
    validated.push({ nameBytes, source: entry.data });
  }

  if (localDirectorySize > ZIP32_MAX) {
    throw new RangeError("ZIP central directory offset exceeds the ZIP32 size limit.");
  }
  const archiveSize = localDirectorySize + centralDirectorySize + END_OF_CENTRAL_DIRECTORY_SIZE;
  if (archiveSize > ZIP32_MAX) {
    throw new RangeError("ZIP archive exceeds the ZIP32 size limit.");
  }

  const prepared: PreparedZipEntry[] = validated.map(({ nameBytes, source }) => {
    const data = Buffer.from(source);
    return { nameBytes, data, crc32: crc32(data), localHeaderOffset: 0 };
  });

  const output = Buffer.allocUnsafe(archiveSize);
  let offset = 0;

  for (const entry of prepared) {
    entry.localHeaderOffset = offset;
    output.writeUInt32LE(LOCAL_FILE_HEADER_SIGNATURE, offset);
    output.writeUInt16LE(VERSION_2_0, offset + 4);
    output.writeUInt16LE(UTF8_FLAG, offset + 6);
    output.writeUInt16LE(STORE_METHOD, offset + 8);
    output.writeUInt16LE(timestamp.time, offset + 10);
    output.writeUInt16LE(timestamp.date, offset + 12);
    output.writeUInt32LE(entry.crc32, offset + 14);
    output.writeUInt32LE(entry.data.length, offset + 18);
    output.writeUInt32LE(entry.data.length, offset + 22);
    output.writeUInt16LE(entry.nameBytes.length, offset + 26);
    output.writeUInt16LE(0, offset + 28);
    offset += LOCAL_FILE_HEADER_SIZE;
    entry.nameBytes.copy(output, offset);
    offset += entry.nameBytes.length;
    entry.data.copy(output, offset);
    offset += entry.data.length;
  }

  const centralDirectoryOffset = offset;
  for (const entry of prepared) {
    output.writeUInt32LE(CENTRAL_DIRECTORY_HEADER_SIGNATURE, offset);
    output.writeUInt16LE(VERSION_2_0, offset + 4);
    output.writeUInt16LE(VERSION_2_0, offset + 6);
    output.writeUInt16LE(UTF8_FLAG, offset + 8);
    output.writeUInt16LE(STORE_METHOD, offset + 10);
    output.writeUInt16LE(timestamp.time, offset + 12);
    output.writeUInt16LE(timestamp.date, offset + 14);
    output.writeUInt32LE(entry.crc32, offset + 16);
    output.writeUInt32LE(entry.data.length, offset + 20);
    output.writeUInt32LE(entry.data.length, offset + 24);
    output.writeUInt16LE(entry.nameBytes.length, offset + 28);
    output.writeUInt16LE(0, offset + 30);
    output.writeUInt16LE(0, offset + 32);
    output.writeUInt16LE(0, offset + 34);
    output.writeUInt16LE(0, offset + 36);
    output.writeUInt32LE(0, offset + 38);
    output.writeUInt32LE(entry.localHeaderOffset, offset + 42);
    offset += CENTRAL_DIRECTORY_HEADER_SIZE;
    entry.nameBytes.copy(output, offset);
    offset += entry.nameBytes.length;
  }

  const actualCentralDirectorySize = offset - centralDirectoryOffset;
  output.writeUInt32LE(END_OF_CENTRAL_DIRECTORY_SIGNATURE, offset);
  output.writeUInt16LE(0, offset + 4);
  output.writeUInt16LE(0, offset + 6);
  output.writeUInt16LE(prepared.length, offset + 8);
  output.writeUInt16LE(prepared.length, offset + 10);
  output.writeUInt32LE(actualCentralDirectorySize, offset + 12);
  output.writeUInt32LE(centralDirectoryOffset, offset + 16);
  output.writeUInt16LE(0, offset + 20);
  offset += END_OF_CENTRAL_DIRECTORY_SIZE;

  if (offset !== output.length) {
    throw new Error("ZIP archive size calculation did not match the encoded records.");
  }
  return output;
}
