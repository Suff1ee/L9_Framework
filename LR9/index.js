const fs = require('fs').promises;
const path = require('path');
const { createApp } = require('./mini-framework');

const DATA_STREAMS_PATH = path.join(__dirname, 'data-streams.json');
const DATA_STREAMERS_PATH = path.join(__dirname, 'data-streamers.json');

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf-8');
  return JSON.parse(raw);
}

async function writeJson(filePath, data) {
  const json = JSON.stringify(data, null, 2);
  await fs.writeFile(filePath, json, 'utf-8');
}

function findById(collection, id) {
  return collection.find((item) => item.id === id);
}

function randomId(prefix) {
  return (
    prefix +
    '-' +
    Math.random().toString(16).slice(2, 8) +
    '-' +
    Date.now().toString(16).slice(-4)
  );
}

const app = createApp();

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

app.setErrorHandler((err, req, res) => {
  console.error('Error handler:', err);
  if (res.headersSent) {
    return res.end();
  }
  res
    .status(500)
    .json({ error: 'Internal Server Error', message: err.message || 'Unexpected error' });
});

// STREAMS

app.get('/streams', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMS_PATH);
    res.json(data.streams);
  } catch (e) {
    next(e);
  }
});

app.get('/streams/:id', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMS_PATH);
    const stream = findById(data.streams, req.params.id);
    if (!stream) {
      return res.status(404).json({ error: 'Stream not found' });
    }
    res.json(stream);
  } catch (e) {
    next(e);
  }
});

app.post('/streams', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMS_PATH);
    const newStream = {
      id: randomId('s'),
      title: body.title || 'New stream',
      category: body.category || 'Just Chatting',
      viewers: body.viewers !== undefined ? Number(body.viewers) : 0,
      isLive: body.isLive !== undefined ? Boolean(body.isLive) : false,
      tags: Array.isArray(body.tags) ? body.tags : ['ru'],
      startedAt: body.startedAt || new Date().toISOString(),
      revision: 1,
    };
    data.streams.push(newStream);
    await writeJson(DATA_STREAMS_PATH, data);
    res.status(201).json(newStream);
  } catch (e) {
    next(e);
  }
});

app.put('/streams/:id', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMS_PATH);
    const stream = findById(data.streams, req.params.id);
    if (!stream) {
      return res.status(404).json({ error: 'Stream not found' });
    }
    stream.title = body.title || stream.title;
    stream.category = body.category || stream.category;
    stream.viewers =
      body.viewers !== undefined ? Number(body.viewers) : Number(stream.viewers || 0);
    stream.isLive =
      body.isLive !== undefined ? Boolean(body.isLive) : Boolean(stream.isLive);
    stream.tags = Array.isArray(body.tags) ? body.tags : stream.tags;
    stream.startedAt = body.startedAt || stream.startedAt;
    stream.revision = (stream.revision || 0) + 1;
    await writeJson(DATA_STREAMS_PATH, data);
    res.json(stream);
  } catch (e) {
    next(e);
  }
});

app.patch('/streams/:id', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMS_PATH);
    const stream = findById(data.streams, req.params.id);
    if (!stream) {
      return res.status(404).json({ error: 'Stream not found' });
    }

    if (body.title !== undefined) stream.title = body.title;
    if (body.category !== undefined) stream.category = body.category;
    if (body.viewers !== undefined) stream.viewers = Number(body.viewers);
    if (body.isLive !== undefined) stream.isLive = Boolean(body.isLive);
    if (body.tags !== undefined && Array.isArray(body.tags)) stream.tags = body.tags;
    if (body.startedAt !== undefined) stream.startedAt = body.startedAt;

    stream.revision = (stream.revision || 0) + 1;

    await writeJson(DATA_STREAMS_PATH, data);
    res.json(stream);
  } catch (e) {
    next(e);
  }
});

app.delete('/streams/:id', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMS_PATH);
    const index = data.streams.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Stream not found' });
    }
    const removed = data.streams.splice(index, 1)[0];
    await writeJson(DATA_STREAMS_PATH, data);
    res.json({ removed });
  } catch (e) {
    next(e);
  }
});

// STREAMERS

app.get('/streamers', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMERS_PATH);
    res.json(data.streamers);
  } catch (e) {
    next(e);
  }
});

app.get('/streamers/:id', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMERS_PATH);
    const streamer = findById(data.streamers, req.params.id);
    if (!streamer) {
      return res.status(404).json({ error: 'Streamer not found' });
    }
    res.json(streamer);
  } catch (e) {
    next(e);
  }
});

app.post('/streamers', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMERS_PATH);
    const newStreamer = {
      id: randomId('st'),
      nickname: body.nickname || 'new_streamer',
      followers: body.followers !== undefined ? Number(body.followers) : 0,
      partner: body.partner !== undefined ? Boolean(body.partner) : false,
      languages: Array.isArray(body.languages) ? body.languages : ['ru'],
      joinedAt: body.joinedAt || new Date().toISOString(),
      revision: 1,
    };
    data.streamers.push(newStreamer);
    await writeJson(DATA_STREAMERS_PATH, data);
    res.status(201).json(newStreamer);
  } catch (e) {
    next(e);
  }
});

app.put('/streamers/:id', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMERS_PATH);
    const streamer = findById(data.streamers, req.params.id);
    if (!streamer) {
      return res.status(404).json({ error: 'Streamer not found' });
    }
    streamer.nickname = body.nickname || streamer.nickname;
    streamer.followers =
      body.followers !== undefined ? Number(body.followers) : Number(streamer.followers || 0);
    streamer.partner =
      body.partner !== undefined ? Boolean(body.partner) : Boolean(streamer.partner);
    streamer.languages = Array.isArray(body.languages) ? body.languages : streamer.languages;
    streamer.joinedAt = body.joinedAt || streamer.joinedAt;
    streamer.revision = (streamer.revision || 0) + 1;
    await writeJson(DATA_STREAMERS_PATH, data);
    res.json(streamer);
  } catch (e) {
    next(e);
  }
});

app.patch('/streamers/:id', async (req, res, next) => {
  try {
    const body = req.body || {};
    const data = await readJson(DATA_STREAMERS_PATH);
    const streamer = findById(data.streamers, req.params.id);
    if (!streamer) {
      return res.status(404).json({ error: 'Streamer not found' });
    }

    if (body.nickname !== undefined) streamer.nickname = body.nickname;
    if (body.followers !== undefined) streamer.followers = Number(body.followers);
    if (body.partner !== undefined) streamer.partner = Boolean(body.partner);
    if (body.languages !== undefined && Array.isArray(body.languages)) {
      streamer.languages = body.languages;
    }
    if (body.joinedAt !== undefined) streamer.joinedAt = body.joinedAt;

    streamer.revision = (streamer.revision || 0) + 1;

    await writeJson(DATA_STREAMERS_PATH, data);
    res.json(streamer);
  } catch (e) {
    next(e);
  }
});

app.delete('/streamers/:id', async (req, res, next) => {
  try {
    const data = await readJson(DATA_STREAMERS_PATH);
    const index = data.streamers.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Streamer not found' });
    }
    const removed = data.streamers.splice(index, 1)[0];
    await writeJson(DATA_STREAMERS_PATH, data);
    res.json({ removed });
  } catch (e) {
    next(e);
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Twitch app listening on http://localhost:${PORT}`);
});

