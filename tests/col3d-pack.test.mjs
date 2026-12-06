import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { extractZipBuffer } from '../tools/extract-col3d-pack.mjs';

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const locals = [], centrals = [];
  let localOffset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data || '');
    const crc = crc32(data);
    const flags = entry.flags || 0;
    const method = entry.method || 0;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    locals.push(local, compressed);

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(entry.corruptCrc ? (crc ^ 0xffffffff) >>> 0 : crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(entry.externalAttributes || 0, 38);
    central.writeUInt32LE(localOffset, 42);
    name.copy(central, 46);
    centrals.push(central);
    localOffset += local.length + compressed.length;
  }
  const centralBytes = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...locals, centralBytes, eocd]);
}

async function withTemp(run) {
  const dir = await mkdtemp(join(tmpdir(), 'col3d-pack-'));
  try { await run(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('extrai ZIP válido e verifica CRC', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'assets/test.txt', data: 'ok' }]);
    const result = await extractZipBuffer(zip, join(dir, 'out'), { expectedFiles: 1 });
    assert.equal(result.files, 1);
    assert.equal(await readFile(join(dir, 'out/assets/test.txt'), 'utf8'), 'ok');
  });
});

test('rejeita path traversal', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: '../escape.txt', data: 'no' }]);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /caminho inseguro/);
  });
});

test('rejeita CRC corrompido', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'bad.txt', data: 'content', corruptCrc: true }]);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /CRC-32 inválido/);
  });
});

test('rejeita entradas criptografadas', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'secret.txt', data: 'no', flags: 1 }]);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /criptografada recusada/);
  });
});

test('rejeita links simbólicos', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'link', data: 'target', externalAttributes: (0xa000 << 16) >>> 0 }]);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /tipo especial recusado/);
  });
});

test('rejeita ZIP truncado', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'file.txt', data: 'abc' }]).subarray(0, 20);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /curto demais/);
  });
});

test('rejeita caminhos duplicados sem distinção de caixa', async () => {
  await withTemp(async dir => {
    const zip = makeZip([{ name: 'Assets/a.txt', data: '1' }, { name: 'assets/A.txt', data: '2' }]);
    await assert.rejects(extractZipBuffer(zip, join(dir, 'out')), /caminho duplicado/);
  });
});

test('extrai entradas DEFLATE raw', async () => {
  await withTemp(async dir => {
    const value = 'compressed content '.repeat(50);
    const zip = makeZip([{ name: 'assets/compressed.txt', data: value, method: 8 }]);
    const result = await extractZipBuffer(zip, join(dir, 'out'), { expectedFiles: 1 });
    assert.equal(result.files, 1);
    assert.equal(await readFile(join(dir, 'out/assets/compressed.txt'), 'utf8'), value);
  });
});
