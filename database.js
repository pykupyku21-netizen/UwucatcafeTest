
const sqlite3 = require("sqlite3").verbose()
const db = new sqlite3.Database("./database.db")

db.run("CREATE TABLE IF NOT EXISTS employees(id TEXT, name TEXT)")
db.run("CREATE TABLE IF NOT EXISTS blacklist(id TEXT, reason TEXT, image TEXT)")
db.run("CREATE TABLE IF NOT EXISTS duty(id TEXT, start INTEGER)")
db.run("CREATE TABLE IF NOT EXISTS hours(id TEXT, seconds INTEGER)")
db.run("CREATE TABLE IF NOT EXISTS logs(user TEXT, command TEXT, date INTEGER)")

module.exports = db
