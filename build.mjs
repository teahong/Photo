import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';

// Only public app assets belong in the deployment. Never read the local js/config.js.
const assets = [
  'index.html', 'assets/school-logo.png', 'css/style.css', 'css/festival.css',
  'js/app.js', 'js/filters.js', 'js/backgrounds.js', 'js/compose.js',
  'js/logo.js', 'js/uploader.js', 'js/connection.js'
];
const config = await readFile('js/config.example.js', 'utf8');
for (const name of ['gasUrl', 'gasToken']) {
  if (!config.includes(name + ": '',")) throw new Error('Public settings must be empty');
}
for (const file of assets) {
  const target = 'dist/' + file;
  await mkdir(dirname(target), {recursive:true});
  await copyFile(file, target);
}
await writeFile('dist/js/config.js', config);
