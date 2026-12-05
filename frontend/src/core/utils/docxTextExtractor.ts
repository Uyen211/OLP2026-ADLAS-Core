// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ giải nén tệp .docx trực tiếp.");
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const ds = new DecompressionStream("deflate-raw");
  const stream = new Blob([copy.buffer]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

function findZipEntry(bytes: Uint8Array, targetName: string): Uint8Array | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return null;

  const centralOffset = view.getUint32(eocdOffset + 16, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const decoder = new TextDecoder("utf-8");
  let ptr = centralOffset;

  for (let idx = 0; idx < totalEntries && ptr + 46 <= bytes.length; idx++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

    if (name === targetName) {
      const lNameLen = view.getUint16(localOffset + 26, true);
      const lExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      return method === 0 ? slice : slice;
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

function getZipEntryCompression(bytes: Uint8Array, targetName: string): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      let ptr = view.getUint32(i + 16, true);
      const total = view.getUint16(i + 10, true);
      const dec = new TextDecoder("utf-8");
      for (let idx = 0; idx < total && ptr + 46 <= bytes.length; idx++) {
        if (view.getUint32(ptr, true) !== 0x02014b50) break;
        const nameLen = view.getUint16(ptr + 28, true);
        const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
        if (name === targetName) return view.getUint16(ptr + 10, true);
        ptr += 46 + nameLen + view.getUint16(ptr + 30, true) + view.getUint16(ptr + 32, true);
      }
      break;
    }
  }
  return -1;
}

function xmlToPlainText(xml: string): string {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const body = doc.getElementsByTagName("w:body")[0] ?? doc.documentElement;
  const lines: string[] = [];

  const readText = (node: Element): string => {
    const texts = Array.from(node.getElementsByTagName("w:t"));
    return texts.map((el) => el.textContent ?? "").join("").trim();
  };

  for (const child of Array.from(body.children)) {
    if (child.tagName === "w:tbl") {
      for (const row of Array.from(child.getElementsByTagName("w:tr"))) {
        const cells = Array.from(row.getElementsByTagName("w:tc")).map(readText);
        if (cells.some(Boolean)) lines.push(cells.join(" | "));
      }
    } else {
      const text = readText(child);
      if (text) lines.push(text);
    }
  }
  return lines.join("\n");
}

export async function extractTextFromSyllabusFile(file: File): Promise<string> {
  if (!file.name.toLowerCase().endsWith(".docx")) {
    return file.text();
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const rawEntry = findZipEntry(bytes, "word/document.xml");
  if (!rawEntry) {
    throw new Error("Không tìm thấy nội dung word/document.xml trong tệp .docx.");
  }
  const method = getZipEntryCompression(bytes, "word/document.xml");
  const xmlBytes = method === 8 ? await inflateRaw(rawEntry) : rawEntry;
  return xmlToPlainText(new TextDecoder("utf-8").decode(xmlBytes));
}
