import zlib from 'node:zlib';

const COMPRESSIBLE_MIME_RE = /^(text\/|application\/(json|javascript|ecmascript|xml|xhtml\+xml|manifest\+json)|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;

export function createCompressionMiddleware() {
  return function compressionMiddleware(req, res, next) {
    if (req.method === 'HEAD') return next();
    const accept = String(req.headers['accept-encoding'] || '');
    if (!/\b(gzip|deflate)\b/i.test(accept)) return next();

    const useGzip = /\bgzip\b/i.test(accept);
    const encoding = useGzip ? 'gzip' : 'deflate';

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origSetHeader = res.setHeader.bind(res);

    let stream = null;
    let decided = false;
    let passthrough = false;
    let ended = false;
    let bufferedChunks = [];
    let bufferedSize = 0;

    function varyEncoding() {
      const existing = res.getHeader('Vary');
      if (!existing) {
        origSetHeader('Vary', 'Accept-Encoding');
      } else {
        const str = Array.isArray(existing) ? existing.join(', ') : String(existing);
        if (!/accept-encoding/i.test(str)) {
          origSetHeader('Vary', `${str}, Accept-Encoding`);
        }
      }
    }

    function shouldCompress(totalBytes) {
      if (res.headersSent) return false;
      if (res.statusCode === 204 || res.statusCode === 304) return false;
      if (res.getHeader('Content-Encoding')) return false;
      if (res.getHeader('Cache-Control') && /no-transform/i.test(String(res.getHeader('Cache-Control')))) return false;
      const contentType = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_MIME_RE.test(contentType)) return false;
      const contentLength = Number(res.getHeader('Content-Length') || totalBytes || 0);
      if (contentLength > 0 && contentLength < MIN_COMPRESS_BYTES) return false;
      return totalBytes >= MIN_COMPRESS_BYTES;
    }

    function flushPassthrough() {
      decided = true;
      passthrough = true;
      let ok = true;
      for (const item of bufferedChunks) {
        ok = origWrite(item.chunk, item.encoding);
      }
      bufferedChunks = [];
      return ok;
    }

    function initCompressedStream() {
      decided = true;
      varyEncoding();
      res.removeHeader('Content-Length');
      origSetHeader('Content-Encoding', encoding);

      stream = useGzip
        ? zlib.createGzip({ level: 6 })
        : zlib.createDeflate({ level: 6 });

      stream.on('data', (chunk) => {
        if (!res.writableEnded) {
          origWrite(chunk);
        }
      });
      stream.on('drain', () => {
        if (!res.writableEnded) {
          res.emit('drain');
        }
      });
      stream.on('end', () => {
        if (!ended) {
          ended = true;
          origEnd();
        }
      });
      stream.on('error', () => {
        if (!ended) {
          ended = true;
          origEnd();
        }
      });

      for (const item of bufferedChunks) {
        stream.write(item.chunk, item.encoding);
      }
      bufferedChunks = [];
      return !stream.writableNeedDrain;
    }

    res.on('close', () => {
      if (stream && !stream.destroyed) {
        stream.destroy();
      }
    });

    res.write = function wrappedWrite(chunk, enc, cb) {
      if (typeof enc === 'function') {
        cb = enc;
        enc = undefined;
      }
      if (passthrough) return origWrite(chunk, enc, cb);
      if (stream) return stream.write(chunk, enc, cb);

      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc || 'utf8');
      bufferedChunks.push({ chunk: buf, encoding: undefined });
      bufferedSize += buf.length;

      let canContinue = true;
      if (!decided && bufferedSize >= MIN_COMPRESS_BYTES) {
        if (shouldCompress(bufferedSize)) {
          canContinue = initCompressedStream();
        } else {
          canContinue = flushPassthrough();
        }
      }
      if (typeof cb === 'function') cb();
      return canContinue;
    };

    res.end = function wrappedEnd(chunk, enc, cb) {
      if (typeof chunk === 'function') {
        cb = chunk;
        chunk = undefined;
        enc = undefined;
      } else if (typeof enc === 'function') {
        cb = enc;
        enc = undefined;
      }

      if (passthrough) return origEnd(chunk, enc, cb);

      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc || 'utf8');
        if (stream) {
          stream.write(buf);
        } else {
          bufferedChunks.push({ chunk: buf, encoding: undefined });
          bufferedSize += buf.length;
        }
      }

      if (!decided) {
        if (shouldCompress(bufferedSize)) {
          initCompressedStream();
        } else {
          flushPassthrough();
          if (ended) return res;
          ended = true;
          const resVal = origEnd();
          if (typeof cb === 'function') cb();
          return resVal;
        }
      }

      if (stream) {
        if (typeof cb === 'function') stream.once('end', cb);
        stream.end();
        return res;
      }

      if (ended) return res;
      ended = true;
      return origEnd(cb);
    };

    next();
  };
}
