const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const app = express();
app.use(cors());
app.use(express.json());

const JOYSTICK_URL = "https://joyst1ckshop.com/api/v1";
const API_KEY = process.env.JOYSTICK_API_KEY;

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

let codigos = {};

app.post('/api/enviar-codigo', async (req, res) => {
  try {
    let email = (req.body.email || '').trim().toLowerCase();
    if (!email.includes('@')) return res.status(400).json({error:'Correo inválido'});
    let codigo = Math.floor(100000 + Math.random()*900000).toString();
    codigos[email] = { codigo, vence: Date.now() + 10*60*1000 };
    await transporter.sendMail({
      from: 'NEONPLAY ⚡ <' + process.env.EMAIL_USER + '>',
      to: email,
      subject: 'Tu código NEONPLAY: ' + codigo,
      text: 'Tu código de verificación NEONPLAY es: ' + codigo + '\nVence en 10 minutos.'
    });
    res.json({ok:true});
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/verificar-codigo', (req, res) => {
  let email = (req.body.email || '').trim().toLowerCase();
  let codigo = (req.body.codigo || '').trim();
  let guardado = codigos[email];
  if (!guardado) return res.status(400).json({error:'Pide un código primero'});
  if (Date.now() > guardado.vence) return res.status(400).json({error:'Código vencido, pide otro'});
  if (codigo !== guardado.codigo) return res.status(400).json({error:'Código incorrecto'});
  delete codigos[email];
  res.json({ok:true});
});

app.get('/api/catalogo', async (req, res) => {
  try {
    let r = await fetch(JOYSTICK_URL + "/catalogo", {
      headers: { "Authorization": "Bearer " + API_KEY }
    });
    let data = await r.json();
    res.json(data);
  } catch(e){ res.status(500).json({error: e.message}); }
});

app.post('/api/pedido', async (req, res) => {
  try {
    let { juego, paquete, id_jugador } = req.body;
    let r = await fetch(JOYSTICK_URL + "/pedido", {
      method: "POST",
      headers: { "Authorization": "Bearer " + API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ juego, paquete, id_jugador })
    });
    let data = await r.json();
    res.status(r.status).json(data);
  } catch(e){ res.status(500).json({error: e.message}); }
});

app.get('/api/pedido/:id', async (req, res) => {
  try {
    let r = await fetch(JOYSTICK_URL + "/pedido/" + req.params.id, {
      headers: { "Authorization": "Bearer " + API_KEY }
    });
    let data = await r.json();
    res.json(data);
  } catch(e){ res.status(500).json({error: e.message}); }
});

app.get('/', (req,res)=> res.send('NEONPLAY Server OK'));
app.listen(process.env.PORT || 3000);
