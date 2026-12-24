const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const JOYSTICK_URL = "https://joyst1ckshop.com/api/v1";
const API_KEY = process.env.JOYSTICK_API_KEY;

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
