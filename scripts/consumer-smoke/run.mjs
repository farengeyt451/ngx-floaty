/**
 * Consumer smoke test: installs the packed library into a fresh `ng new` app of a given
 * Angular version, then builds it (AOT + strict templates) and runs its unit test.
 *
 *   node scripts/consumer-smoke/run.mjs [--angular 21|22|next] [--tarball path/to/ngx-floaty-x.y.z.tgz] [--keep]
 *
 * Without --tarball the library is built and packed first. The app is created in a temp
 * directory, removed afterwards unless --keep is passed.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    angular: { type: 'string', default: '21' },
    tarball: { type: 'string' },
    keep: { type: 'boolean', default: false },
  },
});

const repoRoot = resolve(import.meta.dirname, '../..');
const fixtures = join(import.meta.dirname, 'fixtures');
const workDir = mkdtempSync(join(tmpdir(), `ngx-floaty-consumer-${args.angular}-`));
const appDir = join(workDir, 'consumer');

function run(command, commandArgs, cwd) {
  console.log(`\n$ ${command} ${commandArgs.join(' ')}   (in ${cwd})`);
  const { status } = spawnSync(command, commandArgs, { cwd, stdio: 'inherit' });
  if (status !== 0) {
    throw new Error(`"${command} ${commandArgs.join(' ')}" exited with code ${status}`);
  }
}

function packLibrary() {
  run('npm', ['run', 'build:lib'], repoRoot);
  run('npm', ['pack', '--pack-destination', workDir], join(repoRoot, 'dist/ngx-floaty'));
  const tarball = readdirSync(workDir).find(name => name.endsWith('.tgz'));
  return join(workDir, tarball);
}

/**
 * The peer range `>=21.0.0` never matches prereleases (semver rule), so an app on an Angular
 * prerelease gets ERESOLVE. Overriding only ngx-floaty's Angular peers keeps npm's peer handling
 * for everything else; `--legacy-peer-deps` would also drop required peers such as Vitest 5's `vite`.
 */
function allowPrereleasePeers() {
  const { version } = JSON.parse(readFileSync(join(appDir, 'node_modules/@angular/core/package.json'), 'utf8'));
  if (!version.includes('-')) return;
  console.warn(`\n@angular/core ${version} is a prerelease: overriding ngx-floaty's Angular peer range.`);

  const manifestPath = join(appDir, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.overrides = {
    ...manifest.overrides,
    'ngx-floaty': { '@angular/core': '$@angular/core', '@angular/common': '$@angular/common' },
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

try {
  const tarball = args.tarball ? resolve(args.tarball) : packLibrary();

  run(
    'npx',
    [
      '--yes',
      `@angular/cli@${args.angular}`,
      'new',
      'consumer',
      '--defaults',
      '--interactive=false',
      '--skip-git',
      '--routing=false',
      '--ssr=false',
      '--style=css',
      '--package-manager=npm',
    ],
    workDir
  );
  allowPrereleasePeers();
  run('npm', ['install', tarball], appDir);

  rmSync(join(appDir, 'src/app/app.html'), { force: true });
  rmSync(join(appDir, 'src/app/app.css'), { force: true });
  cpSync(fixtures, join(appDir, 'src/app'), { recursive: true });

  run('npx', ['ng', 'version'], appDir);
  run('npx', ['ng', 'build'], appDir);
  run('npx', ['ng', 'test', '--watch=false'], appDir);

  console.log(`\nConsumer smoke passed for Angular ${args.angular}.`);
} finally {
  if (args.keep) {
    console.log(`App kept at ${appDir}`);
  } else {
    rmSync(workDir, { recursive: true, force: true });
  }
}
