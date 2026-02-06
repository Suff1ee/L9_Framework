const http = require('http');
const { URL } = require('url');

function createRoute(path) {
  const parts = path.split('/').filter(Boolean);
  const keys = [];
  const regexParts = parts.map((part) => {
    if (part.startsWith(':')) {
      keys.push(part.slice(1));
      return '([^/]+)';
    }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  });

  const regex = new RegExp(`^/${regexParts.join('/')}/?$`);

  return { regex, keys };
}

function matchRoute(routeDef, path) {
  const match = routeDef.regex.exec(path);
  if (!match) return null;
  const params = {};
  routeDef.keys.forEach((key, index) => {
    params[key] = match[index + 1];
  });
  return params;
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';

    req.on('data', (chunk) => {
      data += chunk;
      // 1MB limit for safety
      if (data.length > 1_000_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });

    req.on('end', () => {
      if (!data) {
        resolve(null);
        return;
      }
      const contentType = req.headers['content-type'] || '';
      try {
        if (contentType.includes('application/json')) {
          resolve(JSON.parse(data));
        } else if (contentType.includes('application/x-www-form-urlencoded')) {
          const params = new URLSearchParams(data);
          const obj = {};
          for (const [key, value] of params.entries()) {
            obj[key] = value;
          }
          resolve(obj);
        } else {
          resolve(data);
        }
      } catch (e) {
        reject(e);
      }
    });

    req.on('error', reject);
  });
}

function createApp() {
  const routes = { GET: [], POST: [], PUT: [], PATCH: [], DELETE: [] };
  const middlewares = [];

  let errorHandler = (err, req, res) => {
    console.error('Unhandled error:', err);
    if (res.headersSent) {
      return res.end();
    }
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Internal Server Error',
        message: err.message || 'Unexpected error',
      }),
    );
  };

  function register(method, path, handler) {
    const route = createRoute(path);
    routes[method].push({ ...route, handler });
  }

  function enhanceResponse(res) {
    res.status = function (code) {
      res.statusCode = code;
      return res;
    };

    res.send = function (data) {
      if (data === undefined || data === null) {
        res.end();
        return;
      }

      if (Buffer.isBuffer(data)) {
        if (!res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', 'application/octet-stream');
        }
        res.end(data);
        return;
      }

      if (typeof data === 'object') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(data));
        return;
      }

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(String(data));
    };

    res.json = function (data) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
    };

    return res;
  }

  async function handleRequest(nodeReq, nodeRes) {
    const res = enhanceResponse(nodeRes);

    const method = nodeReq.method.toUpperCase();
    const url = new URL(nodeReq.url, `http://${nodeReq.headers.host}`);

    const req = nodeReq;
    req.query = Object.fromEntries(url.searchParams.entries());
    req.params = {};
    req.body = null;

    try {
      if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
        req.body = await parseBody(nodeReq);
      }
    } catch (e) {
      return errorHandler(e, req, res);
    }

    const methodRoutes = routes[method] || [];
    let matchedRoute = null;
    for (const route of methodRoutes) {
      const params = matchRoute(route, url.pathname);
      if (params) {
        matchedRoute = { route, params };
        break;
      }
    }

    if (!matchedRoute) {
      res.status(404).json({ error: 'Not Found' });
      return;
    }

    req.params = matchedRoute.params;

    const stack = [...middlewares, matchedRoute.route.handler];
    let index = 0;

    function next(err) {
      if (err) {
        return errorHandler(err, req, res);
      }
      const layer = stack[index++];
      if (!layer) {
        if (!res.writableEnded) {
          res.end();
        }
        return;
      }
      try {
        if (layer.length >= 3) {
          layer(req, res, next);
        } else {
          layer(req, res);
          next();
        }
      } catch (e) {
        next(e);
      }
    }

    next();
  }

  const app = {
    use(fn) {
      middlewares.push(fn);
    },
    get(path, handler) {
      register('GET', path, handler);
    },
    post(path, handler) {
      register('POST', path, handler);
    },
    put(path, handler) {
      register('PUT', path, handler);
    },
    patch(path, handler) {
      register('PATCH', path, handler);
    },
    delete(path, handler) {
      register('DELETE', path, handler);
    },
    setErrorHandler(fn) {
      errorHandler = fn;
    },
    listen(port, cb) {
      const server = http.createServer((req, res) => {
        handleRequest(req, res).catch((err) => {
          errorHandler(err, req, res);
        });
      });
      server.listen(port, cb);
      return server;
    },
  };

  return app;
}

module.exports = { createApp };

