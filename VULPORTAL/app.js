// app.js — VulnPortal (INTENTIONALLY VULNERABLE - training only)
try {
  process.loadEnvFile();
} catch (err) {
  // Optional: .env file might not exist if variables are injected directly
}
const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const { log } = require('console');


const app = express();
app.use(bodyParser.urlencoded({ extended: true }));

// ✅ NEW: fetch the secret from Vault at startup
const vault = require('node-vault')({
  endpoint: process.env.VAULT_ADDR,   // http://127.0.0.1:8200
  token: process.env.VAULT_TOKEN      // injected by the environment, never hardcoded
});

let API_SECRET;
async function loadSecrets() {
  const res = await vault.read('secret/data/vulnportal'); // KV v2 path
  API_SECRET = res.data.data.api_secret;
  console.log(API_SECRET);
  console.log('Secret loaded from Vault (not from source code).');
}
loadSecrets();

const db = new sqlite3.Database(':memory:');
db.serialize(() => {
  db.run("CREATE TABLE users (id INT, name TEXT, pass TEXT)");
  // ❌ VULN 2: passwords hashed with weak MD5
  const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
  db.run("INSERT INTO users VALUES (1,'admin', ?)", md5('admin123'));
});

app.get('/', (req, res) => {
  res.send('<h1>VulnPortal</h1><a href="/search?q=test">Search</a>');
});

// ❌ VULN 3: SQL Injection (string concatenation)
// ❌ VULN 4: Reflected XSS (raw echo of user input)
app.get('/search', (req, res) => {
  const q = req.query.q;
  const sql = "SELECT name FROM users WHERE name = '" + q + "'";
  db.all(sql, (err, rows) => {
    res.send("You searched for: " + q + "<br>Result: " + JSON.stringify(rows || err));
  });
});

app.listen(3000, () => console.log('VulnPortal on http://localhost:3000'));