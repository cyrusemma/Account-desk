// Bundles the code with Electron into a Windows app in dist/.
import { packager } from '@electron/packager';
const base = { dir: '.', out: 'dist', overwrite: true, asar: true, name: 'Account Desk', appCopyright: '', ignore: [/^\/dist/, /^\/pack\.mjs/, /^\/node_modules/, /^\/test/, /^\/\.git/, /^\/README/] };
for (const [platform, arch] of [['win32', 'x64']]) console.log(await packager({ ...base, platform, arch }));
