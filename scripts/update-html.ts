import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Page } from 'cheerio_cms';
import { format } from 'prettier';

const TEMPLATE_URL = 'https://versatiles.org/showcases.html';
const PAGE_URL = 'https://versatiles.org/showcases/';
const SOCIAL_IMAGE_ALT = 'a wall of maps built with VersaTiles, with the VersaTiles logo in front';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const response = await fetch(TEMPLATE_URL);
if (!response.ok) {
	throw new Error(`Failed to fetch ${TEMPLATE_URL}: ${response.status} ${response.statusText}`);
}

const page = new Page(await response.text());

page
	.setBaseUrl(PAGE_URL)
	.setSocialImage(`${PAGE_URL}social.jpg`, SOCIAL_IMAGE_ALT)
	.updateGithubLink('https://github.com/versatiles-org/showcases/edit/main/showcases.yaml')
	.removeMainClass('markdown-body')
	.addMainClass('gallery')
	.setContent(
		'<div id="app"><!--app--></div><script type="module" src="/src/entry-client.ts"></script>',
	);

writeFileSync(
	'index.html',
	await format(page.render(), { parser: 'html', printWidth: 120, useTabs: true }),
);
