import { get } from "node:https";
import { lookup } from "node:dns";
import ipaddr from "ipaddr.js";

export function download(url, image, signal, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (
      u.protocol !== "https:" ||
      u.port ||
      u.username ||
      u.password ||
      redirects > 4 ||
      !/[a-z]$/i.test(u.hostname)
    )
      throw Error();
    // Bind the checked public address to the actual connection, including redirects.
    const request = get(
      u,
      {
        agent: false,
        signal,
        family: 4,
        lookup(host, options, done) {
          lookup(host, { family: 4 }, (err, ip) => {
            if (err || ipaddr.parse(ip).range() !== "unicast")
              return done(err || Error());
            done(null, ip, 4);
          });
        },
      },
      async (r) => {
        try {
          if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
            r.destroy();
            return resolve(
              download(
                new URL(r.headers.location, u),
                image,
                signal,
                redirects + 1,
              ),
            );
          }
          const mime = r.headers["content-type"]?.split(";")[0];
          if (
            r.statusCode !== 200 ||
            !(image
              ? /^image\/(jpeg|png|webp|avif)$/.test(mime)
              : mime === "text/html")
          )
            throw Error();
          const chunks = [];
          let size = 0;
          for await (const chunk of r) {
            size += chunk.length;
            if (size > (image ? 8000000 : 4000000)) throw Error();
            chunks.push(chunk);
          }
          resolve({
            url: u.href,
            mime,
            body: Buffer.concat(chunks).toString("base64"),
          });
        } catch (e) {
          r.destroy();
          reject(e);
        }
      },
    );
    request.on("error", reject);
  });
}
