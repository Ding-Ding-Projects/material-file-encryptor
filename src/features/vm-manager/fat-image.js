/**
 * Writes a 1.44 MB FAT12 image holding a few small files with long file names. It carries the answer files: Windows Setup reads
 * autounattend.xml from the floppy, and cloud-init reads user-data and meta-data from a disk labelled CIDATA. Writing the image
 * here means no extra tool is needed on the host.
 */
const SECTOR = 512, SECTORS = 2880, RESERVED = 1, FAT_SECTORS = 9, FATS = 2, ROOT_ENTRIES = 224;
const ROOT_SECTORS = ROOT_ENTRIES * 32 / SECTOR, DATA_START = RESERVED + FATS * FAT_SECTORS + ROOT_SECTORS, CLUSTERS = SECTORS - DATA_START;

function shortName(name, index) {
  const base = name.replace(/\.[^.]*$/, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'FILE';
  const ext = (/\.([^.]*)$/.exec(name)?.[1] ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return (base + '~' + (index + 1)).padEnd(8, ' ').slice(0, 8) + ext.padEnd(3, ' ');
}
function checksum(short) { let sum = 0; for (let i = 0; i < 11; i++) sum = (((sum & 1) << 7) + (sum >> 1) + short.charCodeAt(i)) & 0xff; return sum; }
function dosTime(date) {
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1);
  const day = ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  return {time, day};
}

/** Builds the image. `files` is a list of {name, content}; names are kept exactly as long file names. */
export function buildFatImage(files, {label = 'MFESETUP', date = new Date(Date.UTC(2026, 0, 1))} = {}) {
  if (!/^[A-Z0-9 _-]{1,11}$/.test(label)) throw new Error('Invalid volume label.');
  const image = Buffer.alloc(SECTOR * SECTORS);
  // Boot sector with the BIOS parameter block of a standard 1.44 MB floppy.
  image.set([0xeb, 0x3c, 0x90], 0); image.write('MSWIN4.1', 3, 'ascii');
  image.writeUInt16LE(SECTOR, 11); image[13] = 1; image.writeUInt16LE(RESERVED, 14); image[16] = FATS; image.writeUInt16LE(ROOT_ENTRIES, 17);
  image.writeUInt16LE(SECTORS, 19); image[21] = 0xf0; image.writeUInt16LE(FAT_SECTORS, 22); image.writeUInt16LE(18, 24); image.writeUInt16LE(2, 26);
  image[36] = 0x00; image[38] = 0x29; image.writeUInt32LE(0x4d464531, 39); image.write(label.padEnd(11, ' '), 43, 'ascii'); image.write('FAT12   ', 54, 'ascii');
  image[510] = 0x55; image[511] = 0xaa;
  const fat = new Uint16Array(CLUSTERS + 2); fat[0] = 0xff0; fat[1] = 0xfff;
  const entries = [];
  const {time, day} = dosTime(date);
  const label11 = label.padEnd(11, ' ');
  const vol = Buffer.alloc(32); vol.write(label11, 0, 'ascii'); vol[11] = 0x08; vol.writeUInt16LE(time, 22); vol.writeUInt16LE(day, 24); entries.push(vol);
  let next = 2;
  files.forEach((file, index) => {
    const content = Buffer.from(file.content, 'utf8');
    if (!/^[^\\/:*?"<>|\u0000-\u001f]{1,64}$/.test(file.name)) throw new Error('Invalid file name.');
    const clusters = Math.max(1, Math.ceil(content.length / SECTOR));
    if (next + clusters > CLUSTERS + 2) throw new Error('The files do not fit on the setup disk.');
    const first = content.length ? next : 0;
    for (let i = 0; i < clusters && content.length; i++) { fat[next + i] = i === clusters - 1 ? 0xfff : next + i + 1; content.copy(image, (DATA_START + next - 2 + i) * SECTOR, i * SECTOR, Math.min(content.length, (i + 1) * SECTOR)); }
    if (content.length) next += clusters;
    const short = shortName(file.name, index), sum = checksum(short);
    const units = [...file.name].map(c => c.charCodeAt(0)); units.push(0);
    while (units.length % 13) units.push(0xffff);
    const parts = units.length / 13;
    const lfn = [];
    for (let part = 0; part < parts; part++) {
      const e = Buffer.alloc(32), chars = units.slice(part * 13, part * 13 + 13);
      e[0] = (part + 1) | (part === parts - 1 ? 0x40 : 0); e[11] = 0x0f; e[13] = sum;
      [1, 3, 5, 7, 9].forEach((offset, i) => e.writeUInt16LE(chars[i], offset));
      [14, 16, 18, 20, 22, 24].forEach((offset, i) => e.writeUInt16LE(chars[5 + i], offset));
      [28, 30].forEach((offset, i) => e.writeUInt16LE(chars[11 + i], offset));
      lfn.unshift(e);
    }
    entries.push(...lfn);
    const entry = Buffer.alloc(32); entry.write(short, 0, 'ascii'); entry[11] = 0x20;
    entry.writeUInt16LE(time, 14); entry.writeUInt16LE(day, 16); entry.writeUInt16LE(day, 18); entry.writeUInt16LE(time, 22); entry.writeUInt16LE(day, 24);
    entry.writeUInt16LE(first, 26); entry.writeUInt32LE(content.length, 28);
    entries.push(entry);
  });
  if (entries.length > ROOT_ENTRIES) throw new Error('Too many files for the setup disk.');
  entries.forEach((entry, index) => entry.copy(image, (RESERVED + FATS * FAT_SECTORS) * SECTOR + index * 32));
  const table = Buffer.alloc(FAT_SECTORS * SECTOR);
  for (let n = 0; n < fat.length; n += 2) {
    const a = fat[n], b = fat[n + 1] ?? 0, offset = n * 3 / 2;
    table[offset] = a & 0xff; table[offset + 1] = ((a >> 8) & 0x0f) | ((b & 0x0f) << 4); table[offset + 2] = (b >> 4) & 0xff;
  }
  for (let copy = 0; copy < FATS; copy++) table.copy(image, (RESERVED + copy * FAT_SECTORS) * SECTOR);
  return image;
}

/** Reads the files back from an image built above. Used to verify the disk before it is attached, and by the tests. */
export function readFatImage(image) {
  const rootOffset = (RESERVED + FATS * FAT_SECTORS) * SECTOR;
  const fatAt = n => { const offset = (RESERVED * SECTOR) + Math.floor(n * 3 / 2), v = image.readUInt16LE(offset); return n % 2 ? v >> 4 : v & 0xfff; };
  const files = []; let label = null, pending = [];
  for (let i = 0; i < ROOT_ENTRIES; i++) {
    const e = image.subarray(rootOffset + i * 32, rootOffset + i * 32 + 32);
    if (e[0] === 0) break;
    if (e[11] === 0x0f) { const chars = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30].map(o => e.readUInt16LE(o)); pending.unshift(...chars); continue; }
    if (e[11] & 0x08) { label = e.toString('ascii', 0, 11).trim(); pending = []; continue; }
    const name = String.fromCharCode(...pending.slice(0, pending.indexOf(0) < 0 ? pending.length : pending.indexOf(0)));
    pending = [];
    const size = e.readUInt32LE(28); let cluster = e.readUInt16LE(26); const parts = [];
    while (cluster >= 2 && cluster < 0xff8 && parts.length * SECTOR < size + SECTOR) { parts.push(image.subarray((DATA_START + cluster - 2) * SECTOR, (DATA_START + cluster - 1) * SECTOR)); cluster = fatAt(cluster); }
    files.push({name, content: Buffer.concat(parts).subarray(0, size).toString('utf8')});
  }
  return {label, files};
}
