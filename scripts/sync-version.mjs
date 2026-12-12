#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = path.join(ROOT_DIR, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const arg = process.argv[2];
let nextVersion = pkg.version;

function parseSemver(ver) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(ver.trim());
  if (!match) {
    throw new Error(`Versao semantica invalida: ${ver}`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

if (arg) {
  const cur = parseSemver(pkg.version);
  if (arg === 'patch') {
    nextVersion = `${cur.major}.${cur.minor}.${cur.patch + 1}`;
  } else if (arg === 'minor') {
    nextVersion = `${cur.major}.${cur.minor + 1}.0`;
  } else if (arg === 'major') {
    nextVersion = `${cur.major + 1}.0.0`;
  } else {
    parseSemver(arg);
    nextVersion = arg.trim();
  }

  pkg.version = nextVersion;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  const lockPath = path.join(ROOT_DIR, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    lock.version = nextVersion;
    if (lock.packages?.['']) {
      lock.packages[''].version = nextVersion;
    }
    fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
  }
}

const { major, minor, patch } = parseSemver(nextVersion);
const versionCode = major * 10000 + minor * 100 + patch;

// Sincroniza android/app/build.gradle
const gradlePath = path.join(ROOT_DIR, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle
    .replace(/versionCode\s*=\s*\d+/, `versionCode = ${versionCode}`)
    .replace(/versionName\s*=\s*"[^"]+"/, `versionName = "${nextVersion}"`);
  fs.writeFileSync(gradlePath, gradle, 'utf8');
}

// Sincroniza referencias de versao nos docs se presentes
for (const docRel of ['dist/README-DISTRIBUICAO.md', 'README.md']) {
  const docPath = path.join(ROOT_DIR, docRel);
  if (!fs.existsSync(docPath)) continue;
  let text = fs.readFileSync(docPath, 'utf8');
  text = text
    .replace(/jogo-ludo_\d+\.\d+\.\d+_amd64\.deb/g, `jogo-ludo_${nextVersion}_amd64.deb`)
    .replace(/jogo-ludo-\d+\.\d+\.\d+\.apk/g, `jogo-ludo-${nextVersion}.apk`)
    .replace(/(Versão atual:\s*`?v?)\d+\.\d+\.\d+(`?)/g, `$1${nextVersion}$2`);
  fs.writeFileSync(docPath, text, 'utf8');
}

console.log(JSON.stringify({ version: nextVersion, versionCode }));
