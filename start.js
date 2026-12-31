import './frontend.js'
import fs from 'node:fs'
import http from 'node:http'
import {randomBytes,createHash} from 'node:crypto'
import {token,github,presence,recent,artwork} from './services.js'
if(fs.existsSync('.env'))process.loadEnvFile()
const base='http://127.0.0.1:8123',redirect_uri=base+'/callback'
let state,verifier
http.createServer(async(req,res)=>{
 try{
 if(req.headers.host!=='127.0.0.1:8123')return res.writeHead(403).end()
 const {pathname:p,searchParams:q}=new URL(req.url,base)
 if(p==='/connect'){
 if(!process.env.SPOTIFY_CLIENT_ID)return res.end('Add SPOTIFY_CLIENT_ID to .env and restart.')
 state=randomBytes(24).toString('hex')
 verifier=randomBytes(48).toString('base64url')
 const params=new URLSearchParams({response_type:'code',client_id:process.env.SPOTIFY_CLIENT_ID,scope:'user-read-currently-playing user-read-recently-played',state,redirect_uri,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
 return res.writeHead(302,{Location:'https://accounts.spotify.com/authorize?'+params}).end()
 }
 if(p==='/callback'){
 if(!state||q.get('state')!==state||!q.get('code'))return res.writeHead(400).end('Connection cancelled. Start again at /connect.')
 state=null
 const data=await token({grant_type:'authorization_code',redirect_uri,code:q.get('code'),code_verifier:verifier})
 if(!data.refresh_token)throw Error()
 const src=fs.existsSync('.env')?fs.readFileSync('.env','utf8'):''
 fs.writeFileSync('.env',src.replace(/^SPOTIFY_REFRESH_TOKEN=.*$/gm,'').trim()+'\nSPOTIFY_REFRESH_TOKEN='+data.refresh_token+'\n',{mode:0o600})
 return res.end('Spotify linked. Restart the server and reopen the site.')
 }
 const send=(o,type='application/json')=>{res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',type);res.end(typeof o==='string'||Buffer.isBuffer(o)?o:JSON.stringify(o))}
 if(p==='/api/presence')return send(await presence())
 if(p==='/api/history'){await presence();return send(recent())}
 if(p==='/api/github')return send(await github().catch(()=>({ok:false})))
 if(p==='/api/game-artwork')return send({metadata:await artwork(q.get('name')).catch(()=>({}))})
 if(p==='/api/artwork'){
  const url=new URL(q.get('url'))
  if(url.protocol!=='https:'||url.port||!['i.scdn.co','cdn.discordapp.com','media.discordapp.net','shared.akamai.steamstatic.com','cdn.akamai.steamstatic.com','shared.fastly.steamstatic.com','dcdn.dstn.to'].includes(url.hostname))return res.writeHead(403).end()
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5500)})
  const type=r.headers.get('content-type')
  if(!r.ok||!/^image\/(png|jpeg|webp|gif|avif)$/.test(type))return res.writeHead(404).end()
  return send(Buffer.from(await r.arrayBuffer()),type)
 }
 let file=p
 if(p==='/_next/image')file=q.get('url')||''
 if(/^\/assets\/(tirokors|tapeye)\.png$/.test(file))file=file.replace('.png','.svg')
 if(!/^\/[a-zA-Z0-9_.\/-]*$/.test(file)||file.includes('..'))return res.writeHead(404).end()
 if(!file.includes('.'))file=file.replace(/\/$/,'')+'/index.html'
 const type=({html:'text/html;charset=utf-8',js:'application/javascript',css:'text/css',woff2:'font/woff2',jpg:'image/jpeg',svg:'image/svg+xml'})[file.split('.').pop()]
 if(!type||!fs.existsSync('public'+file))return res.writeHead(404).end()
 const buf=fs.readFileSync('public'+file)
 if(!/\.(js|html)$/.test(file))return send(buf,type)
 const id=process.env.DISCORD_ID||''
 const ws=!!id&&!process.env.SPOTIFY_REFRESH_TOKEN&&!process.env.STEAM_KEY
 let content=buf.toString().replaceAll('DISCORD_ID_HERE',id).replaceAll('window.liveSocket',String(ws))
 if(!id)content=content.replaceAll('https://discord.com/users/${e}','https://discord.com/app').replaceAll('https://discord.com/users/','https://discord.com/app')
 if(file.endsWith('.html')&&(req.headers.rsc||q.has('_rsc'))){
  const data=Array.from(content.matchAll(/self\.__next_f\.push\((\[1,.*?\])\)<\/script>/g),x=>JSON.parse(x[1])[1]).join('')
  return send(data,'text/x-component')
 }
 return send(content,type)
 }catch{res.writeHead(502).end('Request unavailable. Check configuration.')}
}).listen(8123,'127.0.0.1',()=>console.log(base))
if(process.env.DISCORD_ID&&!/^\d{17,20}$/.test(process.env.DISCORD_ID))throw Error('Enter a numeric Discord user ID in .env')
if(process.env.DISCORD_ID||process.env.STEAM_KEY||process.env.SPOTIFY_REFRESH_TOKEN)setInterval(()=>presence().catch(()=>{}),15000)
