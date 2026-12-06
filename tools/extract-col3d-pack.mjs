import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

const PART_BLOBS = [
  '1103bbe24c7214482466841195c40686cc679aaf',
  '4541b61dc329a4072cd53aec810db5cfe6927b02',
  '8bc825ec8df781a5098d4f3546f67151538103cf',
  'dfcdde6d039eb4e9e5c95c8a1b8220643eec2391',
  'b23769a40afc793dd955055fe5d636170ba3edcb',
  '5a9824764035f7316659437b02d062fc9ac9c855',
  'ef3bc954981ec7187f171d990d3812a82d3100c3',
  'c90a0f3348c3189618562c229a0992dd3a111ba5',
  '701e2eeb85888ab720535e4a7f00044cb8664bf9',
  'b98670cec2ffe147bc4f10e4d173f92adb83c6a1',
  'cacc2207154242f8cbada749d677b5cdf172dd4c',
  'bef4f675fa8885fdbeaa504e3fb107160f1ed3ae',
  '5b3e26d43264175fc6d61a2215dd33e2927dfc77',
  '17326a2af52bd0ddfc399ebfad31f271a3eda012',
  '84eac8ccc3621d836c9356750c28b8fd12c9e9bb',
  'd5d6b316f009ccfc387f1d2436bc2e783933476e',
  '696a0aef37e33b947ca0021b88c7f84c65721612',
  '4ada32076ccd09c5048ebe7893e0dd8d7f7ff467',
  'e9951d83af1057e5962eed61f195fa148f15696b',
];
const EXPECTED_BASE64_CHARS = 74001736;
const EXPECTED_ZIP_BYTES = 55501302;
const EXPECTED_FILES = 458;
const MAX_ENTRIES = 1000;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024 * 1024;

function fail(message) {
  throw new Error('COL 3D pack: ' + message);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readName(zip, offset, length, flags) {
  const raw = zip.subarray(offset, offset + length);
  if (raw.length !== length) fail('nome de entrada truncado');
  if (flags & 0x0800) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(raw); }
    catch { fail('nome UTF-8 inválido'); }
  }
  if (raw.some(byte => byte > 0x7f)) fail('nome não ASCII sem flag UTF-8');
  return raw.toString('ascii');
}

function safeDestination(root, name, isDirectory) {
  if (!name || name.includes('\0') || name.includes('\\') || name.startsWith('/') || /^[A-Za-z]:/.test(name)) {
    fail('caminho absoluto/inválido no ZIP: ' + JSON.stringify(name));
  }
  const clean = isDirectory ? name.slice(0, -1) : name;
  const segments = clean.split('/');
  if (!clean || segments.some(part => !part || part === '.' || part === '..' || part.includes(':'))) {
    fail('caminho inseguro no ZIP: ' + JSON.stringify(name));
  }
  const destination = resolve(root, ...segments);
  const rootPath = resolve(root);
  if (destination !== rootPath && !destination.startsWith(rootPath + sep)) {
    fail('entrada tenta sair do diretório de destino: ' + JSON.stringify(name));
  }
  return destination;
}

export async function extractZipBuffer(input, outputDirectory, { expectedFiles = null } = {}) {
  const zip = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const outputRoot = resolve(outputDirectory);
  if (zip.length < 22) fail('arquivo ZIP curto demais');

  const searchFrom = Math.max(0, zip.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = zip.length - 22; i >= searchFrom; i--) {
    if (zip.readUInt32LE(i) === 0x06054b50 && i + 22 + zip.readUInt16LE(i + 20) === zip.length) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) fail('EOCD ausente, truncado ou com comentário inválido');

  const disk = zip.readUInt16LE(eocd + 4);
  const centralDisk = zip.readUInt16LE(eocd + 6);
  const diskEntries = zip.readUInt16LE(eocd + 8);
  const entryCount = zip.readUInt16LE(eocd + 10);
  const centralSize = zip.readUInt32LE(eocd + 12);
  const centralOffset = zip.readUInt32LE(eocd + 16);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== entryCount) fail('ZIP multi-disco não é suportado');
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) fail('ZIP64 não é suportado');
  if (entryCount > MAX_ENTRIES) fail('quantidade de entradas excede ' + MAX_ENTRIES);
  const centralEnd = centralOffset + centralSize;
  if (!Number.isSafeInteger(centralEnd) || centralEnd !== eocd) fail('diretório central inconsistente');

  let offset = centralOffset;
  let fileCount = 0;
  let totalBytes = 0;
  const seen = new Set();
  const ranges = [];
  await mkdir(outputRoot, { recursive: true });

  for (let index = 0; index < entryCount; index++) {
    if (offset + 46 > centralEnd || zip.readUInt32LE(offset) !== 0x02014b50) fail('entrada central ' + index + ' inválida');
    const flags = zip.readUInt16LE(offset + 8);
    const method = zip.readUInt16LE(offset + 10);
    const checksum = zip.readUInt32LE(offset + 16);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const uncompressedSize = zip.readUInt32LE(offset + 24);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const startDisk = zip.readUInt16LE(offset + 34);
    const externalAttributes = zip.readUInt32LE(offset + 38);
    const localOffset = zip.readUInt32LE(offset + 42);
    const recordEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > centralEnd) fail('metadados da entrada ' + index + ' truncados');
    if (startDisk !== 0 || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      fail('ZIP64/multi-disco na entrada ' + index);
    }
    if ((flags & 0x0001) || (flags & 0x0040)) fail('entrada criptografada recusada: ' + index);
    if (method !== 0 && method !== 8) fail('método de compressão ' + method + ' não suportado');
    if (uncompressedSize > MAX_ENTRY_BYTES) fail('entrada excede limite individual: ' + index);

    const name = readName(zip, offset + 46, nameLength, flags);
    const isDirectory = name.endsWith('/');
    const destination = safeDestination(outputRoot, name, isDirectory);
    const canonicalName = name.replace(/\/$/, '').toLowerCase();
    if (seen.has(canonicalName)) fail('caminho duplicado no ZIP: ' + name);
    seen.add(canonicalName);

    const unixMode = (externalAttributes >>> 16) & 0xffff;
    const fileType = unixMode & 0xf000;
    if (fileType !== 0 && fileType !== 0x8000 && fileType !== 0x4000) fail('tipo especial recusado: ' + name);
    if (isDirectory !== (fileType === 0x4000) && fileType !== 0) fail('tipo de entrada inconsistente: ' + name);

    if (localOffset + 30 > centralOffset || zip.readUInt32LE(localOffset) !== 0x04034b50) fail('cabeçalho local inválido: ' + name);
    const localFlags = zip.readUInt16LE(localOffset + 6);
    const localMethod = zip.readUInt16LE(localOffset + 8);
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    if (localFlags !== flags || localMethod !== method) fail('cabeçalho local diverge do diretório central: ' + name);
    const localName = readName(zip, localOffset + 30, localNameLength, localFlags);
    if (localName !== name) fail('nome local diverge do diretório central: ' + name);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (!Number.isSafeInteger(dataEnd) || dataStart < localOffset + 30 || dataEnd > centralOffset) fail('dados truncados/fora do ZIP: ' + name);
    ranges.push([localOffset, dataEnd, name]);
    offset = recordEnd;

    if (isDirectory) {
      if (compressedSize !== 0 || uncompressedSize !== 0) fail('diretório com conteúdo inesperado: ' + name);
      await mkdir(destination, { recursive: true });
      continue;
    }
    if (method === 0 && compressedSize !== uncompressedSize) fail('tamanho inválido em entrada armazenada: ' + name);
    const raw = zip.subarray(dataStart, dataEnd);
    let content;
    try {
      content = method === 0 ? Buffer.from(raw) : inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
    } catch (error) {
      fail('descompressão falhou: ' + name + ' (method=' + method + ', compressed=' + compressedSize + ', size=' + uncompressedSize + ', dataStart=' + dataStart + ', reason=' + String(error && error.message || error) + ')');
    }
    if (content.length !== uncompressedSize) fail('tamanho descompactado divergente: ' + name);
    if (crc32(content) !== checksum) fail('CRC-32 inválido: ' + name);
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_BYTES) fail('volume descompactado excede ' + MAX_TOTAL_BYTES + ' bytes');
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, content, { flag: 'wx' });
    fileCount++;
  }

  if (offset !== centralEnd) fail('bytes residuais no diretório central');
  ranges.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < ranges.length; i++) {
    if (ranges[i][0] < ranges[i - 1][1]) fail('entradas ZIP sobrepostas: ' + ranges[i - 1][2] + ' / ' + ranges[i][2]);
  }
  if (expectedFiles !== null && fileCount !== expectedFiles) fail('esperados ' + expectedFiles + ' arquivos, extraídos ' + fileCount);
  return { files: fileCount, totalBytes };
}

export async function extractCol3dPack({ repoRoot = process.cwd(), outputDirectory = resolve(repoRoot, 'dist/col3d') } = {}) {
  const chunks = [];
  for (let index = 0; index < PART_BLOBS.length; index++) {
    const name = 'part-' + String(index).padStart(2, '0') + '.b64';
    const content = await readFile(resolve(repoRoot, 'col3d-pack', name), 'utf8');
    if (!content || content.length % 4 !== 0 || !/^[A-Za-z0-9+/]+$/.test(content)) fail('parte ' + name + ' não é base64 canônico');
    const blobSha = createHash('sha1').update('blob ' + Buffer.byteLength(content) + '\0' + content).digest('hex');
    if (blobSha !== PART_BLOBS[index]) fail('hash Git divergente em ' + name);
    chunks.push(content);
  }
  try {
    await readFile(resolve(repoRoot, 'col3d-pack', 'part-' + String(PART_BLOBS.length).padStart(2, '0') + '.b64'));
    fail('parte extra encontrada; atualize o manifesto após revisão');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const encoded = chunks.join('');
  if (encoded.length !== EXPECTED_BASE64_CHARS) fail('tamanho base64 inesperado: ' + encoded.length);
  const zip = Buffer.from(encoded, 'base64');
  if (zip.length !== EXPECTED_ZIP_BYTES || zip.toString('base64') !== encoded) fail('arquivo ZIP não corresponde ao pack fixado');
  return extractZipBuffer(zip, outputDirectory, { expectedFiles: EXPECTED_FILES });
}
