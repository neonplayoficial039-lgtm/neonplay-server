const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const app = express();
app.use(cors());
app.use(express.json());

const JOYSTICK_URL = "https://joyst1ckshop.com/api/v1";
const API_KEY = process.env.JOYSTICK_API_KEY;
const ADMIN_CLAVE = process.env.ADMIN_CLAVE || "neonplay2026";

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

let codigos = {};
let pedidos = [];
let usuarios = [];

// 📧 Te avisa a tu correo, esto NO se borra nunca
function avisarAdmin(asunto, texto) {
  transporter.sendMail({
    from: 'NEONPLAY ⚡ <' + process.env.EMAIL_USER + '>',
    to: process.env.EMAIL_USER,
    subject: asunto,
    text: texto
  }).catch(e => console.log('Error avisando:', e.message));
}

// 👥 Guarda a todo el que se registre o entre, sin repetir
function guardarUsuario(email) {
  email = (email || '').trim().toLowerCase();
  if (!email.includes('@')) return;
  let existe = usuarios.find(u => u.email === email);
  if (existe) {
    existe.ultimaVez = new Date().toLocaleString('es-CU');
    existe.veces = (existe.veces || 1) + 1;
  } else {
    usuarios.unshift({
      email: email,
      fecha: new Date().toLocaleString('es-CU'),
      ultimaVez: new Date().toLocaleString('es-CU'),
      veces: 1
    });
    avisarAdmin(
      '👥 Nuevo cliente NEONPLAY: ' + email,
      'Se registró un cliente nuevo en tu web 🎉\n\n📧 Correo: ' + email +
      '\n📅 Fecha: ' + new Date().toLocaleString('es-CU') +
      '\n\nEste correo es tu respaldo, no se borra aunque el servidor se duerma.'
    );
  }
}

// 📝 La web avisa cuando alguien entra o se registra
app.post('/api/registrar-usuario', (req, res) => {
  guardarUsuario(req.body.email);
  res.json({ok:true});
});

// 🔐 Solo tú ves todos los registrados
app.get('/api/usuarios', (req, res) => {
  if (req.query.clave !== ADMIN_CLAVE) return res.status(401).json({error:'Clave incorrecta'});
  res.json(usuarios);
});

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
  guardarUsuario(email);
  res.json({ok:true});
});

// 📥 El cliente crea un pedido y se guarda aquí
app.post('/api/nuevo-pedido', (req, res) => {
  let p = req.body || {};
  if (!p.id || !p.pack) return res.status(400).json({error:'Faltan datos'});
  guardarUsuario(p.email);
  let pedido = {
    num: Date.now(),
    pack: p.pack, joy: p.joy, total: p.total, cup: p.cup || '',
    id: p.id, pago: p.pago, desde: p.desde || '', email: p.email || '',
    fecha: new Date().toLocaleString('es-CU'),
    estado: 'pendiente'
  };
  pedidos.unshift(pedido);
  avisarAdmin(
    '📦 Nuevo pedido NEONPLAY: ' + pedido.pack,
    'Llegó un pedido nuevo 🔥\n\n📦 Paquete: ' + pedido.pack +
    '\n👤 ID Free Fire: ' + pedido.id +
    '\n💰 Total: $' + pedido.total + ' (' + pedido.cup + ')' +
    '\n💳 Pago: ' + pedido.pago +
    '\n📱 Desde: ' + pedido.desde +
    '\n📧 Correo: ' + pedido.email +
    '\n📅 Fecha: ' + pedido.fecha +
    '\n\nEntra a tu Panel Admin para aceptarlo.'
  );
  res.json({ok:true, num: pedido.num});
});

// 🔐 Solo tú ves todos los pedidos
app.get('/api/pedidos', (req, res) => {
  if (req.query.clave !== ADMIN_CLAVE) return res.status(401).json({error:'Clave incorrecta'});
  res.json(pedidos);
});

// ✅ Tú aceptas y se envía por Joystick
app.post('/api/aceptar-pedido', async (req, res) => {
  try {
    if (req.body.clave !== ADMIN_CLAVE) return res.status(401).json({error:'Clave incorrecta'});
    let pedido = pedidos.find(p => p.num === req.body.num);
    if (!pedido) return res.status(404).json({error:'Pedido no encontrado'});
    if (pedido.estado === 'enviado') return res.status(400).json({error:'Ya fue enviado'});
    let r = await fetch(JOYSTICK_URL + "/pedido", {
      method: "POST",
      headers: { "Authorization": "Bearer " + API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ juego:'Free Fire', paquete: pedido.joy, id_jugador: pedido.id })
    });
    let data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    pedido.estado = 'enviado';
    res.json({ok:true, data});
  } catch(e){ res.status(500).json({error:e.message}); }
});

// ❌ Rechazar un pedido
app.post('/api/rechazar-pedido', (req, res) => {
  if (req.body.clave !== ADMIN_CLAVE) return res.status(401).json({error:'Clave incorrecta'});
  let pedido = pedidos.find(p => p.num === req.body.num);
  if (!pedido) return res.status(404).json({error:'Pedido no encontrado'});
  pedido.estado = 'rechazado';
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
