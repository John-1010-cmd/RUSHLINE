import { build } from 'esbuild'
import { readFile, writeFile, watch } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'

async function compile() {
  const {outputFiles} = await build({
    entryPoints: ['src/main.js'], bundle: true, write: false,
    format: 'iife', target: 'es2020', minify: true, legalComments: 'inline',
  })
  const read = path => readFile(path, 'utf8')
  const fonts = 'node_modules/@fontsource/barlow-condensed/'
  const face = async style => {
    const data = await readFile(fonts + 'files/barlow-condensed-latin-' + style + '.woff2')
    return 'data:font/woff2;base64,' + data.toString('base64')
  }
  const styles = ['style','hud','viewer','mobile','selection']
  const css = (await Promise.all(styles.map(name => read('src/'+name+'.css')))).join('\n')
    .replace('DISPLAY_FONT', await face('800-italic'))
    .replace('LABEL_FONT', await face('600-normal'))
  const notices = (await read('node_modules/three/LICENSE')) + '\n' + (await read(fonts + 'LICENSE'))
  const mark = 'data:image/svg+xml,' + encodeURIComponent((await read('src/mark.svg')).trim())
  const html = (await read('src/game.html'))
    .replaceAll('./mark.svg', () => mark)
    .replace('/* STYLE */', () => css)
    .replace('/* GAME */', () => outputFiles[0].text)
    .replace('<!-- LICENSES -->', () => '<!--\n' + notices + '\n-->')
  await writeFile('index.html', html)
  console.log('Built index.html (' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB)')
}
await compile()
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4177)
  const lan = process.argv.includes('--lan')
  const host = lan ? '0.0.0.0' : '127.0.0.1'
  const server = createServer(async (req, res) => {
    if (!['GET','HEAD'].includes(req.method)){ res.writeHead(405).end(); return }
    if (!['/','/index.html'].includes(req.url.split('?')[0])){ res.writeHead(404).end(); return }
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(await readFile('index.html'))
  })
  server.once('error',error=>{
    if(error.code!=='EADDRINUSE'||process.env.PORT)throw error
    server.listen(0,host)
  })
  server.once('listening',()=>{
    const url = ip => 'http://' + ip + ':' + server.address().port + '/'
    console.log(url('127.0.0.1'))
    if (lan) {
      for (const net of Object.values(networkInterfaces()).flat()) {
        if (net.family==='IPv4' && !net.internal) console.log('LAN  ' + url(net.address))
      }
    }
  })
  server.listen(port,host)
  for await (const change of watch('src')) {
    if (!change.filename) continue
    await compile().catch(console.error)
  }
}
