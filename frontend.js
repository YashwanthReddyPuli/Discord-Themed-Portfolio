// Restore the compiled static site without installing dependencies.
// Run node frontend.js --pack after editing the extracted public directory.
import fs from 'node:fs'
import path from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
const archive='public.json.gz'
const root=path.resolve('public')
if(process.argv[2]==='--pack' && process.argv[1]?.endsWith('frontend.js')){
 const files={}
 for(const file of fs.readdirSync(root,{recursive:true}).sort()){
  const full=path.join(root,file)
  if(fs.lstatSync(full).isFile())files[file.split(path.sep).join('/')]=fs.readFileSync(full).toString('base64')
 }
 fs.writeFileSync(archive,gzipSync(JSON.stringify(files),{level:9}))
}else if(fs.existsSync(archive)){
 const stamp=path.join(root,'.bundle-version')
 const version=String(fs.statSync(archive).mtimeMs)
 if(!fs.existsSync(stamp)||fs.readFileSync(stamp,'utf8')!==version){
  const files=JSON.parse(gunzipSync(fs.readFileSync(archive)))
  for(const [name,content] of Object.entries(files)){
   const file=path.resolve(root,name)
   if(!file.startsWith(root+path.sep)||!/^[-a-zA-Z0-9_./]+$/.test(name)||name.includes('..'))throw Error('Invalid asset path')
   fs.mkdirSync(path.dirname(file),{recursive:true})
   fs.writeFileSync(file,Buffer.from(content,'base64'))
  }
  fs.writeFileSync(stamp,version)
 }
}
