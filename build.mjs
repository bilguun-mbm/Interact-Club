import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let esbuild;
try {
    esbuild = require('esbuild');
} catch {
    esbuild = require('c:/Users/c8c.mn/Desktop/Project/node_modules/esbuild');
}

const result = await esbuild.build({
    entryPoints: [path.join(__dirname, 'src', 'main.jsx')],
    outfile: path.join(__dirname, 'assets', 'app.js'),
    bundle: true,
    format: 'esm',
    minify: true,
    target: ['es2020'],
    jsx: 'transform',
    external: ['react', 'react-dom/client', 'lucide-react', 'three', 'three/*'],
    logLevel: 'info'
});

if (result.warnings.length > 0) {
    console.warn('Build warnings:', result.warnings);
} else {
    console.log('Production bundle built cleanly -> assets/app.js');
}
