import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture } from './capture.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const guides = JSON.parse(readFileSync(join(root, 'resources/documentation/guides.json'), 'utf8'));
const args = process.argv.slice(2);
const previewsOnly = args.includes('--previews-only');
const selected = args.filter(arg => arg !== '--previews-only');
const renderGuides = selected.length ? guides.filter(({ id }) => selected.includes(id)) : guides;
if (selected.some(id => !renderGuides.some(guide => guide.id === id))) {
    throw new Error('Hay un identificador de guía desconocido.');
}

const output = join(root, 'public/videos/documentacion');
function renderPreview(id) {
    const previewTime = { inicio: '32', recurrentes: '20' }[id] ?? '8';
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', previewTime, '-i', join(output, `${id}.mp4`),
        '-frames:v', '1', '-vf', 'scale=800:450', '-q:v', '3',
        join(output, `${id}.jpg`)], { stdio: 'inherit' });
}

if (previewsOnly) {
    for (const guide of renderGuides) renderPreview(guide.id);
    process.exit(0);
}

const cli = realpathSync(execFileSync('which', ['hyperframes'], { encoding: 'utf8' }).trim());
const vendor = resolve(dirname(cli), '../dist/vendor/npm');
const gsap = readdirSync(vendor).find(name => name.startsWith('gsap@'));
const project = mkdtempSync(join(tmpdir(), 'finanzas-documentacion-'));
const template = readFileSync(new URL('./composition.html', import.meta.url), 'utf8');
const escape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const seconds = 12;
const chapters = renderGuides.flatMap(guide => guide.flows.map((flow, flowIndex) => ({ guide, flow, flowIndex })));

try {
    await capture(root, cli, project, chapters);
    mkdirSync(output, { recursive: true });
    cpSync(join(vendor, gsap, 'dist/gsap.min.js'), join(project, 'gsap.js'));
    const scenes = chapters.map(({ guide, flow }, index) => {
        const [title, ...steps] = flow;
        return `<section id="scene-${index}" class="clip scene" data-start="${index * seconds}" data-duration="${seconds}" data-track-index="1">
            <header><span class="brand">Finanzas OS</span><span>${escape(guide.group)}</span></header>
            <div class="preview">
                <img class="shot" src="shot-${index}-0.jpg" alt="">
                <img class="shot" src="shot-${index}-1.jpg" alt="">
            </div>
            <div class="content"><p class="module">${escape(guide.title)}</p><h1>${escape(title)}</h1>
            <ol>${steps.map(step => `<li><span>${escape(step)}</span></li>`).join('')}</ol>
            <p class="demo">Datos de demostración</p></div>
        </section>`;
    }).join('\n');
    writeFileSync(join(project, 'index.html'), template
        .replace('<!-- scenes -->', scenes)
        .replace('data-duration="1"', `data-duration="${chapters.length * seconds}"`));
    const master = join(project, 'master.mp4');
    execFileSync(cli, ['render', '.', '--output', master, '--quality', 'draft', '--workers', '4', '--strict'], {
        cwd: project, stdio: 'inherit',
    });
    let offset = 0;
    for (const guide of renderGuides) {
        const duration = guide.flows.length * seconds;
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(offset), '-i', master, '-t', String(duration),
            '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', '-movflags', '+faststart', join(output, `${guide.id}.mp4`)], { stdio: 'inherit' });
        renderPreview(guide.id);
        offset += duration;
    }
} finally {
    rmSync(project, { recursive: true, force: true });
}
