const fs = require('fs');
const zlib = require('zlib');

/**
 * Decode standard XML entities inside text nodes and attributes.
 */
function decodeXmlEntities(str) {
  if (!str || typeof str !== 'string') return str || '';
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * Parse XML attributes from an opening tag string.
 */
function parseXmlAttrs(attrString) {
  const attrs = {};
  if (!attrString) return attrs;
  const re = /([A-Za-z0-9_:-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(attrString)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2]);
  }
  return attrs;
}

/**
 * Convert Excel column letters (e.g. 'A', 'J', 'AA') to 1-based column number.
 */
function colToNumber(col) {
  let n = 0;
  const up = String(col || '').toUpperCase();
  for (let i = 0; i < up.length; i += 1) {
    n = n * 26 + (up.charCodeAt(i) - 64);
  }
  return n;
}

/**
 * Split cell reference (e.g. 'G15') into { col, row }.
 */
function splitCellRef(ref) {
  const m = String(ref || '').match(/^([A-Z]+)(\d+)$/i);
  if (!m) return { col: '', row: 0 };
  return { col: m[1].toUpperCase(), row: parseInt(m[2], 10) };
}

/**
 * Lightweight zero-dependency ZIP archive reader for .xlsx files using Node built-in zlib.
 */
function readZipEntries(buffer) {
  // Locate End of Central Directory record (PK\x05\x06)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .xlsx archive: End of Central Directory signature not found');
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  const entries = new Map();
  let ptr = centralDirOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (buffer.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error('Invalid .xlsx archive: corrupt ZIP central directory header');
    }
    const compressionMethod = buffer.readUInt16LE(ptr + 10);
    const compressedSize = buffer.readUInt32LE(ptr + 20);
    const uncompressedSize = buffer.readUInt32LE(ptr + 24);
    const fileNameLen = buffer.readUInt16LE(ptr + 28);
    const extraLen = buffer.readUInt16LE(ptr + 30);
    const commentLen = buffer.readUInt16LE(ptr + 32);
    const localHeaderOffset = buffer.readUInt32LE(ptr + 42);

    const fileName = buffer.slice(ptr + 46, ptr + 46 + fileNameLen).toString('utf8');
    ptr += 46 + fileNameLen + extraLen + commentLen;

    entries.set(fileName, {
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset
    });
  }

  return {
    listNames: () => Array.from(entries.keys()),
    has: (name) => entries.has(name),
    readText: (name) => {
      const entry = entries.get(name);
      if (!entry) return null;
      const lh = entry.localHeaderOffset;
      if (buffer.readUInt32LE(lh) !== 0x04034b50) {
        throw new Error(`Invalid local ZIP header for ${name}`);
      }
      const lhFileNameLen = buffer.readUInt16LE(lh + 26);
      const lhExtraLen = buffer.readUInt16LE(lh + 28);
      const dataStart = lh + 30 + lhFileNameLen + lhExtraLen;
      const slice = buffer.slice(dataStart, dataStart + entry.compressedSize);

      if (entry.compressionMethod === 0) {
        return slice.toString('utf8');
      }
      if (entry.compressionMethod === 8) {
        return zlib.inflateRawSync(slice).toString('utf8');
      }
      throw new Error(`Unsupported ZIP compression method ${entry.compressionMethod} in ${name}`);
    }
  };
}

/**
 * Parse xl/sharedStrings.xml into an array of strings.
 */
function parseSharedStrings(xml) {
  if (!xml) return [];
  const strings = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch;
  while ((siMatch = siRe.exec(xml)) !== null) {
    // Exclude phonetic guide runs <rPh>...</rPh> if present
    const cleaned = siMatch[1].replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let text = '';
    let tMatch;
    while ((tMatch = tRe.exec(cleaned)) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    strings.push(text);
  }
  return strings;
}

/**
 * Parse workbook relationships and sheet list -> [{ name, sheetId, targetPath }].
 */
function parseWorkbookSheets(zip) {
  const wbXml = zip.readText('xl/workbook.xml');
  const relsXml = zip.readText('xl/_rels/workbook.xml.rels');
  if (!wbXml) throw new Error('Missing xl/workbook.xml in workbook');

  const relTargets = new Map();
  if (relsXml) {
    const relRe = /<Relationship\b([^>]*)\/?>/g;
    let rm;
    while ((rm = relRe.exec(relsXml)) !== null) {
      const attrs = parseXmlAttrs(rm[1]);
      if (attrs.Id && attrs.Target) {
        let target = attrs.Target.replace(/^\//, '');
        if (!target.startsWith('xl/')) {
          target = `xl/${target}`;
        }
        relTargets.set(attrs.Id, target);
      }
    }
  }

  const sheets = [];
  const sheetRe = /<sheet\b([^>]*)\/?>/g;
  let sm;
  while ((sm = sheetRe.exec(wbXml)) !== null) {
    const attrs = parseXmlAttrs(sm[1]);
    const rId = attrs['r:id'] || attrs.id;
    const targetPath = relTargets.get(rId) || `xl/worksheets/sheet${sheets.length + 1}.xml`;
    sheets.push({
      name: attrs.name,
      sheetId: attrs.sheetId,
      targetPath
    });
  }
  return sheets;
}

/**
 * Parse a worksheet XML string into a map of cells keyed by Excel coordinate (e.g. 'G15').
 */
function parseWorksheet(xml, sharedStrings) {
  const cells = new Map();
  if (!xml) return cells;

  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let cm;
  while ((cm = cellRe.exec(xml)) !== null) {
    const attrs = parseXmlAttrs(cm[1]);
    const inner = cm[2] || '';
    const ref = (attrs.r || '').toUpperCase();
    if (!ref) continue;

    const { col, row } = splitCellRef(ref);
    const type = attrs.t || 'n';

    const fMatch = inner.match(/<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/);
    const vMatch = inner.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
    const isMatch = inner.match(/<is\b[^>]*>([\s\S]*?)<\/is>/);

    const formula = fMatch ? decodeXmlEntities(fMatch[1]) : null;
    const rawValue = vMatch ? decodeXmlEntities(vMatch[1]) : null;

    let value = null;
    if (type === 's' && rawValue !== null) {
      const idx = parseInt(rawValue, 10);
      value = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length
        ? sharedStrings[idx]
        : '';
    } else if (type === 'inlineStr' && isMatch) {
      const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let txt = '';
      let tm;
      while ((tm = tRe.exec(isMatch[1])) !== null) {
        txt += decodeXmlEntities(tm[1]);
      }
      value = txt;
    } else if (type === 'str' || type === 'e') {
      value = rawValue !== null ? rawValue : '';
    } else if (type === 'b') {
      value = rawValue === '1' || rawValue === 'true';
    } else if (rawValue !== null && rawValue !== '') {
      const num = Number(rawValue);
      value = Number.isFinite(num) ? num : rawValue;
    }

    cells.set(ref, {
      ref,
      col,
      row,
      type,
      formula: formula !== null ? `=${formula}` : null,
      value
    });
  }

  return cells;
}

/**
 * Read and parse an .xlsx workbook file synchronously, preserving both formulas and cached values.
 *
 * @param {string} filePath Absolute or relative path to the .xlsx file
 */
function readXlsxWorkbook(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Workbook file not found: ${filePath}`);
  }
  const buffer = fs.readFileSync(filePath);
  const zip = readZipEntries(buffer);
  const sharedStrings = parseSharedStrings(zip.readText('xl/sharedStrings.xml'));
  const sheetDefs = parseWorkbookSheets(zip);

  const sheets = {};
  for (const def of sheetDefs) {
    const sheetXml = zip.readText(def.targetPath);
    const cells = parseWorksheet(sheetXml, sharedStrings);
    sheets[def.name] = {
      name: def.name,
      targetPath: def.targetPath,
      cells,
      getCell(ref) {
        return cells.get(String(ref || '').toUpperCase()) || null;
      },
      getCellValue(ref, fallback = null) {
        const c = cells.get(String(ref || '').toUpperCase());
        return c && c.value !== undefined && c.value !== null ? c.value : fallback;
      },
      getCellFormula(ref) {
        const c = cells.get(String(ref || '').toUpperCase());
        return c ? c.formula : null;
      },
      getRowRange(startCol, endCol, startRow, endRow) {
        const c1 = colToNumber(startCol);
        const c2 = colToNumber(endCol);
        const rows = [];
        for (let r = startRow; r <= endRow; r += 1) {
          const rowObj = { rowNumber: r };
          for (const [, cell] of cells.entries()) {
            if (cell.row === r) {
              const cn = colToNumber(cell.col);
              if (cn >= c1 && cn <= c2) {
                rowObj[cell.col] = cell;
              }
            }
          }
          rows.push(rowObj);
        }
        return rows;
      }
    };
  }

  return {
    filePath,
    sheetNames: sheetDefs.map((s) => s.name),
    sheets
  };
}

module.exports = {
  readXlsxWorkbook,
  colToNumber,
  splitCellRef
};
