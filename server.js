// server.js - URL Shortener Microservice for FreeCodeCamp
const express = require('express');
const cors = require('cors');
const dns = require('dns');
const url = require('url');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({ optionsSuccessStatus: 200 }));
app.use(express.urlencoded({ extended: false })); // IMPORTANTE: Para parsear POST data
app.use(express.json()); // También soportar JSON
app.use(express.static('public'));

// Almacenamiento en memoria (para este ejemplo)
// En producción usarías una base de datos
const urlDatabase = new Map(); // short_url -> original_url
const urlCounter = { count: 0 };
const urlToId = new Map(); // original_url -> short_url (para evitar duplicados)

// Helper function para validar URLs
function isValidUrl(urlString) {
  try {
    const parsedUrl = new URL(urlString);
    
    // Verificar que tenga protocolo http o https
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return false;
    }
    
    // Verificar que tenga hostname
    if (!parsedUrl.hostname) {
      return false;
    }
    
    return true;
  } catch (error) {
    return false;
  }
}

// Helper function para verificar DNS
function verifyDns(hostname) {
  return new Promise((resolve, reject) => {
    dns.lookup(hostname, (err) => {
      if (err) {
        resolve(false); // DNS no resuelve
      } else {
        resolve(true); // DNS válido
      }
    });
  });
}

// Ruta principal - Página de inicio
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

// API endpoint para crear short URL (POST)
app.post('/api/shorturl', async (req, res) => {
  const originalUrl = req.body.url;
  
  // Validación 1: ¿Se envió una URL?
  if (!originalUrl || typeof originalUrl !== 'string') {
    return res.json({ error: 'invalid url' });
  }
  
  // Validación 2: Formato de URL válido
  if (!isValidUrl(originalUrl)) {
    return res.json({ error: 'invalid url' });
  }
  
  try {
    // Extraer hostname para verificación DNS
    const parsedUrl = new URL(originalUrl);
    const hostname = parsedUrl.hostname;
    
    // Validación 3: Verificar DNS (como sugiere FreeCodeCamp)
    const dnsValid = await verifyDns(hostname);
    if (!dnsValid) {
      return res.json({ error: 'invalid url' });
    }
    
    // Verificar si la URL ya existe
    if (urlToId.has(originalUrl)) {
      const existingId = urlToId.get(originalUrl);
      return res.json({
        original_url: originalUrl,
        short_url: existingId
      });
    }
    
    // Generar nuevo short URL ID (secuencial)
    urlCounter.count++;
    const shortUrlId = urlCounter.count;
    
    // Guardar en "base de datos"
    urlDatabase.set(shortUrlId, originalUrl);
    urlToId.set(originalUrl, shortUrlId);
    
    // Responder con el formato EXACTO que pide FreeCodeCamp
    res.json({
      original_url: originalUrl,
      short_url: shortUrlId
    });
    
  } catch (error) {
    console.error('Error processing URL:', error);
    res.json({ error: 'invalid url' });
  }
});

// API endpoint para redirigir usando short URL (GET)
app.get('/api/shorturl/:short_url', (req, res) => {
  const shortUrlId = parseInt(req.params.short_url);
  
  // Validar que sea número
  if (isNaN(shortUrlId)) {
    return res.json({ error: 'invalid url' });
  }
  
  // Buscar URL original
  const originalUrl = urlDatabase.get(shortUrlId);
  
  if (!originalUrl) {
    return res.json({ error: 'No short URL found for the given input' });
  }
  
  // Redirigir a la URL original
  res.redirect(originalUrl);
});

// Endpoint para ver todas las URLs (solo para desarrollo)
app.get('/api/all', (req, res) => {
  const allUrls = Array.from(urlDatabase.entries()).map(([id, url]) => ({
    short_url: id,
    original_url: url
  }));
  
  res.json({
    count: urlCounter.count,
    urls: allUrls
  });
});

// Iniciar servidor
const listener = app.listen(PORT, () => {
  console.log(`URL Shortener Microservice running on port ${listener.address().port}`);
  console.log(`Homepage: http://localhost:${listener.address().port}/`);
  console.log(`API endpoint: http://localhost:${listener.address().port}/api/shorturl`);
  console.log(`Test redirection: http://localhost:${listener.address().port}/api/shorturl/1`);
});

module.exports = app;