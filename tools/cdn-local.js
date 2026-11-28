// Serve o Tailwind e o Font Awesome a partir de cópias locais quando os CDNs não estão acessíveis.
const fs = require('fs'), path = require('path');
// Onde os CDNs (Tailwind e Font Awesome) não são acessíveis, CDN_LOCAL aponta uma pasta com tailwind.css
// (gerado com o CLI do Tailwind 3 sobre o index.html) e node_modules/@fortawesome/fontawesome-free 6.4.0.
module.exports = async function servirCDNLocal(ctx) {
  const dir = process.env.CDN_LOCAL; if (!dir) return;
  const fa = path.join(dir, 'node_modules', '@fortawesome', 'fontawesome-free');
  await ctx.route('https://cdn.tailwindcss.com/**', r => r.fulfill({ contentType: 'application/javascript', body: `document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent=${JSON.stringify(fs.readFileSync(path.join(dir, 'tailwind.css'), 'utf8'))};document.head.appendChild(s);});` }));   // no fim do <head>, como o CDN real (a ordem decide quem vence entre .hidden e o CSS da página)
  await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css', r => r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(fa, 'css', 'all.min.css')) }));
  await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/*', r => { const f = path.join(fa, 'webfonts', r.request().url().split('/').pop()); fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'font/woff2' }) : r.abort(); });
}
