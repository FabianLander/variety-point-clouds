// NumPy .npy format v1.0 writer for Float64Array rows.
// https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html
//
// Layout:
//   magic     "\x93NUMPY"     (6 bytes)
//   version   "\x01\x00"      (2 bytes, v1.0)
//   hdr_len   uint16 LE       (2 bytes, length of header string including trailing \n)
//   header    ASCII Python dict, padded with spaces + final \n so the prelude
//             (10 + hdr_len) is a multiple of 64 — required for SIMD alignment.
//   data      raw float64 bytes, row-major (C order)

/** Serialize an (m × n) float64 array (given as `rows.length` rows of `rows[0].length`) into a .npy buffer. */
export function toNpy(rows: Float64Array[]): Uint8Array {
  const numRows = rows.length;
  const numCols = numRows > 0 ? rows[0].length : 0;

  const shape = numRows === 0 ? '(0,)' : `(${numRows}, ${numCols})`;
  const headerCore = `{'descr': '<f8', 'fortran_order': False, 'shape': ${shape}, }`;

  // Pad header so (10 + headerLen) % 64 == 0, with a trailing '\n'.
  const preludeBase = 10 + headerCore.length + 1;   // +1 for the trailing '\n'
  const pad = (64 - (preludeBase % 64)) % 64;
  const headerStr = headerCore + ' '.repeat(pad) + '\n';
  const headerBytes = new TextEncoder().encode(headerStr);

  const dataLen = numRows * numCols * 8;
  const out = new Uint8Array(10 + headerBytes.length + dataLen);

  // magic + version
  out.set([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59], 0);   // \x93 N U M P Y
  out[6] = 1; out[7] = 0;                              // major.minor = 1.0
  out[8] = headerBytes.length & 0xff;
  out[9] = (headerBytes.length >> 8) & 0xff;
  out.set(headerBytes, 10);

  // data — row-major float64 little-endian
  const view = new DataView(out.buffer, 10 + headerBytes.length);
  let off = 0;
  for (let r = 0; r < numRows; r++) {
    const row = rows[r];
    for (let c = 0; c < numCols; c++) {
      view.setFloat64(off, row[c], true);
      off += 8;
    }
  }

  return out;
}

export function downloadNpy(rows: Float64Array[], filename: string): void {
  const bytes = toNpy(rows);
  const blob = new Blob([bytes as BlobPart], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
