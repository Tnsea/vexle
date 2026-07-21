import assert from "node:assert/strict";
import test from "node:test";

import { createStoredZip } from "@/lib/zip-archive";

const LOCAL_SIGNATURE = 0x0403_4b50;
const CENTRAL_SIGNATURE = 0x0201_4b50;
const END_SIGNATURE = 0x0605_4b50;

function crc32(data: Uint8Array) {
  let crc = 0xffff_ffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) === 1 ? 0xedb8_8320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffff_ffff) >>> 0;
}

interface ParsedEntry {
  name: string;
  data: Buffer;
  crc: number;
  localOffset: number;
  flags: number;
  method: number;
  dosTime: number;
  dosDate: number;
}

function parseStoredZip(archive: Buffer) {
  const endOffset = archive.length - 22;
  assert.equal(archive.readUInt32LE(endOffset), END_SIGNATURE);
  assert.equal(archive.readUInt16LE(endOffset + 4), 0);
  assert.equal(archive.readUInt16LE(endOffset + 6), 0);
  const entryCount = archive.readUInt16LE(endOffset + 10);
  assert.equal(archive.readUInt16LE(endOffset + 8), entryCount);
  const centralSize = archive.readUInt32LE(endOffset + 12);
  const centralOffset = archive.readUInt32LE(endOffset + 16);
  assert.equal(centralOffset + centralSize, endOffset);
  assert.equal(archive.readUInt16LE(endOffset + 20), 0);

  const entries: ParsedEntry[] = [];
  let cursor = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    assert.equal(archive.readUInt32LE(cursor), CENTRAL_SIGNATURE);
    const flags = archive.readUInt16LE(cursor + 8);
    const method = archive.readUInt16LE(cursor + 10);
    const dosTime = archive.readUInt16LE(cursor + 12);
    const dosDate = archive.readUInt16LE(cursor + 14);
    const crc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const nameBytes = archive.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = nameBytes.toString("utf8");

    assert.equal(compressedSize, uncompressedSize);
    assert.equal(archive.readUInt32LE(localOffset), LOCAL_SIGNATURE);
    assert.equal(archive.readUInt16LE(localOffset + 6), flags);
    assert.equal(archive.readUInt16LE(localOffset + 8), method);
    assert.equal(archive.readUInt16LE(localOffset + 10), dosTime);
    assert.equal(archive.readUInt16LE(localOffset + 12), dosDate);
    assert.equal(archive.readUInt32LE(localOffset + 14), crc);
    assert.equal(archive.readUInt32LE(localOffset + 18), compressedSize);
    assert.equal(archive.readUInt32LE(localOffset + 22), uncompressedSize);
    assert.equal(archive.readUInt16LE(localOffset + 26), nameLength);
    const localExtraLength = archive.readUInt16LE(localOffset + 28);
    assert.equal(localExtraLength, 0);
    assert.deepEqual(
      archive.subarray(localOffset + 30, localOffset + 30 + nameLength),
      nameBytes,
    );
    const dataStart = localOffset + 30 + nameLength + localExtraLength;
    const data = archive.subarray(dataStart, dataStart + compressedSize);

    entries.push({ name, data, crc, localOffset, flags, method, dosTime, dosDate });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(cursor, endOffset);
  return { entries, centralOffset, centralSize };
}

test("createStoredZip writes valid local, central, and end records with stored data and CRC32", () => {
  const plain = Buffer.from("123456789", "utf8");
  const binary = Uint8Array.from([0, 1, 2, 254, 255]);
  const archive = createStoredZip(
    [
      { name: "plain.txt", data: plain },
      { name: "nested/旗帜.txt", data: binary },
    ],
    new Date("2026-07-18T13:45:59.999Z"),
  );
  const parsed = parseStoredZip(archive);

  assert.equal(archive.readUInt32LE(0), LOCAL_SIGNATURE);
  assert.deepEqual(
    parsed.entries.map((entry) => entry.name),
    ["plain.txt", "nested/旗帜.txt"],
  );
  assert.deepEqual(parsed.entries[0]!.data, plain);
  assert.deepEqual(parsed.entries[1]!.data, Buffer.from(binary));
  assert.equal(parsed.entries[0]!.crc, 0xcbf4_3926);
  assert.equal(parsed.entries[1]!.crc, crc32(binary));
  assert.equal(parsed.entries[0]!.localOffset, 0);
  assert.equal(parsed.entries[1]!.localOffset, 30 + Buffer.byteLength("plain.txt") + plain.length);
  assert.equal(parsed.entries[0]!.flags, 0x0800);
  assert.equal(parsed.entries[1]!.flags, 0x0800);
  assert.equal(parsed.entries[0]!.method, 0);
  assert.equal(parsed.entries[1]!.method, 0);
  assert.equal(parsed.entries[0]!.dosTime, (13 << 11) | (45 << 5) | 29);
  assert.equal(parsed.entries[0]!.dosDate, ((2026 - 1980) << 9) | (7 << 5) | 18);
});

test("createStoredZip copies data without changing the input array, entries, or bytes", () => {
  const firstData = Uint8Array.from([10, 20, 30]);
  const secondData = Buffer.from("unchanged");
  const first = Object.freeze({ name: "first.bin", data: firstData });
  const second = Object.freeze({ name: "second.txt", data: secondData });
  const entries = Object.freeze([first, second]);
  const firstBefore = firstData.slice();
  const secondBefore = Buffer.from(secondData);

  const archive = createStoredZip(entries as unknown as Array<{ name: string; data: Uint8Array }>);
  assert.deepEqual(firstData, firstBefore);
  assert.deepEqual(secondData, secondBefore);
  assert.equal(entries[0], first);
  assert.equal(entries[1], second);

  firstData.fill(99);
  assert.deepEqual(parseStoredZip(archive).entries[0]!.data, Buffer.from(firstBefore));
});

test("createStoredZip clamps UTC years to the DOS range", () => {
  const early = parseStoredZip(
    createStoredZip([{ name: "early", data: new Uint8Array() }], new Date("1900-01-02T03:04:05Z")),
  ).entries[0]!;
  const late = parseStoredZip(
    createStoredZip([{ name: "late", data: new Uint8Array() }], new Date("2200-12-31T23:59:58Z")),
  ).entries[0]!;

  assert.equal(early.dosDate >> 9, 0);
  assert.equal(late.dosDate >> 9, 2107 - 1980);
  assert.equal(early.dosTime, (3 << 11) | (4 << 5) | 2);
  assert.equal(late.dosTime, (23 << 11) | (59 << 5) | 29);
});

test("createStoredZip rejects empty, absolute, ambiguous, traversal, and duplicate names", () => {
  const invalidNames = [
    "",
    "/absolute.txt",
    "C:/absolute.txt",
    "folder\\file.txt",
    ".",
    "..",
    "folder/./file.txt",
    "folder/../file.txt",
    "folder//file.txt",
    "folder/",
    "nul\0name.txt",
  ];
  for (const name of invalidNames) {
    assert.throws(() => createStoredZip([{ name, data: new Uint8Array() }]), { name: "TypeError" });
  }

  assert.throws(
    () =>
      createStoredZip([
        { name: "same.txt", data: new Uint8Array() },
        { name: "same.txt", data: new Uint8Array() },
      ]),
    /Duplicate ZIP entry name/,
  );
});

test("createStoredZip rejects empty archives, too many entries, and invalid timestamps", () => {
  assert.throws(() => createStoredZip([]), /at least one entry/);
  const empty = new Uint8Array();
  const tooMany = Array.from({ length: 65_536 }, (_, index) => ({
    name: `entry-${index}`,
    data: empty,
  }));
  assert.throws(() => createStoredZip(tooMany), /more than 65535 entries/);
  assert.throws(
    () => createStoredZip([{ name: "valid", data: empty }], new Date(Number.NaN)),
    /valid Date/,
  );
});
