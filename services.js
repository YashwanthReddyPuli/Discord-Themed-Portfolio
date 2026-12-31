const env=process.env
async function get(url,opts={}){
 const r=await fetch(url,{...opts,signal:AbortSignal.timeout(4500)})
 if(!r.ok)throw Error('Service unavailable')
 return r.status===204?null:r.json()
}
export const token=fields=>get('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:env.SPOTIFY_CLIENT_ID,...fields})})
let auth,expires=0
async function spotify(){
 if(!env.SPOTIFY_REFRESH_TOKEN||!env.SPOTIFY_CLIENT_ID)return null
 if(Date.now()>expires){
  const data=await token({grant_type:'refresh_token',refresh_token:env.SPOTIFY_REFRESH_TOKEN})
  auth=data.access_token
  if(data.refresh_token)env.SPOTIFY_REFRESH_TOKEN=data.refresh_token
  expires=Date.now()+1000*(data.expires_in-90)
 }
 const headers={Authorization:'Bearer '+auth}
 const url='https://api.spotify.com/v1/me/player/'
 const [now,recent]=await Promise.all([get(url+'currently-playing',{headers}),get(url+'recently-played?limit=6',{headers}).catch(()=>null)])
 const track=t=>({track_id:t.id,album:t.album.name,title:t.name,sub:t.artists.map(a=>a.name).join(', '),image:t.album.images[0]?.url,url:t.external_urls.spotify,total:t.duration_ms})
 return {now:now?.is_playing&&now.item?.type==='track'?{...track(now.item),progress:now.progress_ms}:null,recent:recent?.items.filter(i=>i.track?.album).map(i=>({...track(i.track),observedAt:Date.parse(i.played_at)}))||[]}
}
async function steam(){
 const id=env.STEAM_ID
 if(!id||!env.STEAM_KEY)return null
 if(!/^\d{17}$/.test(id))throw Error()
 const call=(path,params)=>get('https://api.steampowered.com/'+path+'/?'+new URLSearchParams({key:env.STEAM_KEY,...params}))
 const [info,list]=await Promise.all([call('ISteamUser/GetPlayerSummaries/v2',{steamids:id}),call('IPlayerService/GetOwnedGames/v1',{steamid:id,include_appinfo:1,include_played_free_games:1}).catch(()=>null)])
 const player=info.response.players[0]
 const game=(title,id,sub)=>({id,title,sub,image:'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/'+id+'/header.jpg',url:'https://store.steampowered.com/app/'+id+'/'})
 return {profile:'https://steamcommunity.com/profiles/'+id,now:player.gameextrainfo?game(player.gameextrainfo,player.gameid,'Playing on Steam'):null,recent:(list?.response?.games||[]).filter(g=>g.rtime_last_played).sort((a,b)=>b.rtime_last_played-a.rtime_last_played).slice(0,6).map(g=>({...game(g.name,g.appid,"Steam"),when:g.rtime_last_played*1000}))}
}
import fs from 'node:fs'
const id=()=>env.DISCORD_ID
let history=fs.existsSync('history.json')?JSON.parse(fs.readFileSync('history.json')):{tracks:[],games:[]}
export const recent=()=>({ok:true,configured:true,...history})
let last='',session=0
const artCache=new Map()
export async function artwork(name){
 if(!name||name.length>100)return {}
 if(artCache.has(name))return artCache.get(name)
 const r=await get('https://store.steampowered.com/api/storesearch/?l=english&cc=IN&term='+encodeURIComponent(name))
 const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
 const item=r.items?.find(x=>clean(x.name)===clean(name))
 if(!item)return {}
 const base='https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/'+item.id+'/'
 const data={platformName:'Steam',steamHeaderUrl:base+'header.jpg',steamLibraryUrl:base+'library_600x900.jpg',steamCapsuleUrl:item.tiny_image}
 artCache.set(name,data)
 return data
}
function remember(list,record,key){
 const idx=list.findIndex(a=>a[key]===record[key])
 if(idx===0&&list[0].observedAt>=record.observedAt-60000)return
 if(idx>=0&&list[idx].observedAt>record.observedAt)return
 if(idx>=0)list.splice(idx,1)
 list.unshift(record)
 list.sort((a,b)=>b.observedAt-a.observedAt)
 list.splice(8)
}
function saveSong(t,observedAt){
 if(t?.track_id)remember(history.tracks,{trackId:t.track_id,song:t.song||t.title,artist:t.artist||t.sub,album:t.album,albumArtUrl:t.album_art_url||t.image,trackUrl:'https://open.spotify.com/track/'+t.track_id,observedAt},'trackId')
}
function saveGame(name,iconUrl,coverUrl,platformName,observedAt){
 remember(history.games,{name,platformName,iconUrl,coverUrl,iconCandidates:[iconUrl,coverUrl].filter(Boolean),coverCandidates:[coverUrl,iconUrl].filter(Boolean),observedAt},'name')
}
let snapshot,until=0
export function presence(){
 if(Date.now()>=until||!snapshot){until=Date.now()+10000;snapshot=refresh()}
 return snapshot
}
async function refresh(){
 const safe=async(key,f)=>{try{return await f()}catch{console.warn(key+' unavailable. Check access and settings.');return null}}
 const [r,m,s]=await Promise.all([id()?safe('Discord',()=>get('https://api.lanyard.rest/v1/users/'+id())):null,safe('Spotify',spotify),safe('Steam',steam)])
 const d=r?.data||{activities:[],discord_status:'offline'}
 const before=JSON.stringify(history),now=Date.now()
 if(m){
  const t=m.now
  d.listening_to_spotify=!!t
  d.activities=d.activities.filter(a=>a.name!=='Spotify')
  d.spotify=t?{track_id:t.track_id,song:t.title,artist:t.sub,album:t.album,album_art_url:t.image,timestamps:{start:now-t.progress,end:now-t.progress+t.total}}:null
  for(const a of m.recent)saveSong(a,a.observedAt)
 }
 saveSong(d.spotify,now)
 for(const g of s?.recent||[])if(g.when)saveGame(g.title,g.image,g.image,"Steam",g.when)
 if(s?.now){
  const g=s.now
  if(last!==g.id){session=now;last=g.id}
  if(!d.activities.some(a=>a.name===g.title))d.activities.unshift({type:0,name:g.title,platform:'pc',timestamps:{start:session},assets:{large_image:g.image}})
 }else last=''
 for(const a of d.activities.filter(a=>a.type===0)){
  const info=await safe('Artwork',()=>artwork(a.name))||{}
  const raw=a.assets?.large_image
  const img=raw?.startsWith('https://')?raw:raw&&/^\d+$/.test(raw)&&a.application_id?'https://cdn.discordapp.com/app-assets/'+a.application_id+'/'+raw+'.png':null
  saveGame(a.name,img||info.steamLibraryUrl,info.steamHeaderUrl||img,info.platformName||'PC',now)
 }
 if(before!==JSON.stringify(history))fs.writeFileSync('history.json',JSON.stringify(history))
 if(!r?.data&&!m&&!s)return {ok:false,code:id()?'user_not_monitored':'unconfigured',message:'Connect Discord, Spotify or Steam to share activity.'}
 return {ok:true,data:d}
}
let gh,expiresGH=0
export async function github(){
 if(Date.now()<expiresGH)return gh
 const base='https://api.github.com/users/YashwanthReddyPuli'
 const [u,repos]=await Promise.all([get(base),get(base+'/repos?per_page=100')]).catch(()=>JSON.parse(fs.readFileSync('github-cache.json')))
 const langs={},latest= repos.sort((a,b)=>Date.parse(b.pushed_at)-Date.parse(a.pushed_at)).find(a=>!a.fork)
 for(const a of repos)if(a.language)langs[a.language]=(langs[a.language]||0)+1
 gh={ok:true,profile:{login:u.login,name:u.name,bio:u.bio,company:u.company,avatarUrl:'/avatar.jpg',htmlUrl:u.html_url,publicRepos:u.public_repos,followers:u.followers,following:u.following,totalStars:repos.reduce((n,x)=>n+x.stargazers_count,0),topLanguages:Object.keys(langs).sort((a,b)=>langs[b]-langs[a]).slice(0,4),latestRepo:latest?{name:latest.name,language:latest.language,stars:latest.stargazers_count,url:latest.html_url}:null}}
 expiresGH=Date.now()+300000
 return gh
}
