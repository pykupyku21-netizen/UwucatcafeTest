
const {Client,GatewayIntentBits,REST,Routes,SlashCommandBuilder} = require("discord.js")
const cron = require("node-cron")
const express = require("express")
const config = require("./config.json")
const db = require("./database")

const client = new Client({intents:[GatewayIntentBits.Guilds]})

function isZarzad(member){
 return member.roles.cache.has(config.zarzadRole)
}

const commands = [
 new SlashCommandBuilder().setName("duty").setDescription("Rozpocznij służbę"),
 new SlashCommandBuilder().setName("offduty").setDescription("Zakończ służbę"),
 new SlashCommandBuilder()
   .setName("zatrudnij")
   .setDescription("Zatrudnij pracownika")
   .addUserOption(o=>o.setName("osoba").setDescription("Użytkownik").setRequired(true)),
 new SlashCommandBuilder()
   .setName("bl-dodaj")
   .setDescription("Dodaj do czarnej listy")
   .addUserOption(o=>o.setName("osoba").setDescription("Użytkownik").setRequired(true))
   .addStringOption(o=>o.setName("powod").setDescription("Powód").setRequired(true))
   .addAttachmentOption(o=>o.setName("dowod").setDescription("Zdjęcie").setRequired(true)),
 new SlashCommandBuilder().setName("ranking").setDescription("Ranking godzin")
].map(c=>c.toJSON())

const rest = new REST({version:"10"}).setToken(config.token)

async function deploy(){
 await rest.put(
  Routes.applicationGuildCommands(config.clientId,config.guildId),
  {body:commands}
 )
 console.log("Komendy zarejestrowane")
}

deploy()

client.on("interactionCreate",async interaction=>{

 if(!interaction.isChatInputCommand()) return

 const member = interaction.member

 if(!isZarzad(member))
  return interaction.reply({content:"Brak uprawnień",ephemeral:true})

 db.run("INSERT INTO logs VALUES (?,?,?)",[interaction.user.id,interaction.commandName,Date.now()])

 if(interaction.commandName==="duty"){
  db.run("INSERT INTO duty VALUES (?,?)",[interaction.user.id,Date.now()])
  interaction.reply("Rozpocząłeś służbę")
 }

 if(interaction.commandName==="offduty"){
  db.get("SELECT * FROM duty WHERE id=?",[interaction.user.id],(e,row)=>{
   if(!row) return interaction.reply("Nie jesteś na służbie")

   const diff = Math.floor((Date.now()-row.start)/1000)

   db.run("DELETE FROM duty WHERE id=?",[interaction.user.id])
   db.run("INSERT INTO hours VALUES (?,?)",[interaction.user.id,diff])

   interaction.reply("Służba zakończona")
  })
 }

 if(interaction.commandName==="zatrudnij"){
  const user = interaction.options.getUser("osoba")
  db.run("INSERT INTO employees VALUES (?,?)",[user.id,user.tag])
  interaction.reply(user.tag+" został zatrudniony")
 }

 if(interaction.commandName==="bl-dodaj"){
  const user = interaction.options.getUser("osoba")
  const reason = interaction.options.getString("powod")
  const image = interaction.options.getAttachment("dowod")

  db.run("INSERT INTO blacklist VALUES (?,?,?)",[user.id,reason,image.url])

  interaction.reply(user.tag+" dodany do BL")
 }

 if(interaction.commandName==="ranking"){
  db.all("SELECT id,SUM(seconds) as total FROM hours GROUP BY id ORDER BY total DESC",(e,rows)=>{
   let msg="Ranking godzin\n"
   rows.forEach((r,i)=>{
    msg+=(i+1)+". <@"+r.id+"> - "+Math.floor(r.total/3600)+"h\n"
   })
   interaction.reply(msg)
  })
 }

})

cron.schedule("0 20 * * 6",()=>{

 db.all("SELECT id,SUM(seconds) as total FROM hours GROUP BY id",(e,rows)=>{

  let msg="Raport tygodnia\n"

  rows.forEach(r=>{
   msg+="<@"+r.id+"> - "+Math.floor(r.total/3600)+"h\n"
  })

  const channel = client.channels.cache.get(config.summaryChannel)
  if(channel) channel.send(msg)

 })

})

client.once("ready",()=>{
 console.log("Bot online")
})

client.login(config.token)

const app = express()

app.get("/",(req,res)=>{
 db.all("SELECT id,SUM(seconds) as total FROM hours GROUP BY id",(e,rows)=>{
  let html="<h1>Panel zarządu</h1>"
  rows.forEach(r=>{
   html+="<p>"+r.id+" - "+Math.floor(r.total/3600)+"h</p>"
  })
  res.send(html)
 })
})

app.listen(3000,()=>{
 console.log("Panel WWW: http://localhost:3000")
})
