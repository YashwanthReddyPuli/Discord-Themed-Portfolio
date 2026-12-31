import fs from 'node:fs'
import {createInterface} from 'node:readline/promises'
if(!fs.existsSync('.env'))fs.copyFileSync('.env.example','.env')
const text=fs.readFileSync('.env','utf8')
if(!/^DISCORD_ID=\d+/m.test(text)){
 const prompt=createInterface({input:process.stdin,output:process.stdout})
 console.log('Lanyard exposes Discord presence publicly. Join discord.gg/lanyard only if you want this.')
 const id=(await prompt.question('Discord user ID (Enter to skip): ')).trim()
 prompt.close()
 if(id&&/^\d{17,20}$/.test(id))fs.writeFileSync('.env',text.replace(/^DISCORD_ID=.*$/m,'DISCORD_ID='+id))
 else if(id)console.log('Invalid ID. Skipping Discord.')
}
