import dgram from 'node:dgram';
import { Resolver } from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import { parseAddress } from './minecraft.js';

const resolver = new Resolver({ timeout: 2500, tries: 2 });
const safe = (promise, fallback) => promise.catch(() => fallback);

async function zoneOf(host) {
  const labels = host.split('.');
  for (let i = 0; i < labels.length - 1; i++) {
    const zone = labels.slice(i).join('.');
    const ns = await safe(resolver.resolveNs(zone), []);
    if (ns.length) return { zone, ns: ns.sort() };
  }
  return { zone: labels.slice(-2).join('.'), ns: [] };
}

async function network(ip) {
  if (!net.isIPv4(ip)) return null;
  const [origin, reverse] = await Promise.all([
    safe(resolver.resolveTxt(`${ip.split('.').reverse().join('.')}.origin.asn.cymru.com`), []),
    safe(resolver.reverse(ip), []),
  ]);
  const [asn, , country] = (origin[0]?.join('') || '').split('|').map((s) => s.trim());
  const number = asn?.split(' ')[0];
  const named = number ? await safe(resolver.resolveTxt(`AS${number}.asn.cymru.com`), []) : [];
  const name = (named[0]?.join('') || '').split('|').pop().trim();
  return { ip, asn: number ? `AS${number}` : '', name, country: country || '', reverse: reverse[0] || '' };
}

const certificate = (host) =>
  new Promise((resolve) => {
    const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 5000 });
    const done = (value) => { socket.destroy(); resolve(value); };
    socket.on('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      done(cert?.valid_to ? { issuer: String(cert.issuer?.O || cert.issuer?.CN || ''), expires: Date.parse(cert.valid_to), trusted: socket.authorized } : null);
    });
    socket.on('timeout', () => done(null));
    socket.on('error', () => done(null));
  });

async function website(host) {
  const started = Date.now();
  try {
    const res = await fetch(`https://${host}`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AyrixMC-status)' } });
    const ms = Date.now() - started;
    const html = (await res.text()).slice(0, 200000);
    const title = /<title[^>]*>([^<]{1,300})/i.exec(html)?.[1].replace(/\s+/g, ' ').trim() || '';
    return { host, up: res.status < 500, status: res.status, ms, title: title.slice(0, 160), server: res.headers.get('server') || '' };
  } catch {
    return { host, up: false };
  }
}

async function registration(zone) {
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(zone)}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data = await res.json();
    const at = (action) => Date.parse(data.events?.find((e) => e.eventAction === action)?.eventDate) || null;
    const registrar = data.entities?.find((e) => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3];
    return { registrar: typeof registrar === 'string' ? registrar : '', created: at('registration'), expires: at('expiration') };
  } catch {
    return null;
  }
}

const bedrock = (host, port = 19132) =>
  new Promise((resolve) => {
    const socket = dgram.createSocket('udp4');
    const started = Date.now();
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      resolve(value);
    };
    const timer = setTimeout(() => done(null), 3000);
    socket.on('error', () => done(null));
    socket.on('message', (m) => {
      if (m[0] !== 0x1c || m.length < 35) return done(null);
      const [, , , version, online, max] = m.subarray(35).toString('utf8').split(';');
      done({ port, version: version || '', online: Number(online) || 0, max: Number(max) || 0, latency: Date.now() - started });
    });
    const magic = Buffer.from('00ffff00fefefefefdfdfdfd12345678', 'hex');
    socket.send(Buffer.concat([Buffer.from([1]), Buffer.alloc(8), magic, Buffer.alloc(8)]), port, host, (e) => e && done(null));
  });

export async function inspect(address) {
  const { host } = parseAddress(address);
  if (net.isIP(host)) {
    const [info, geyser] = await Promise.all([network(host), bedrock(host)]);
    return { host, isIp: true, zone: '', records: [], networks: info ? [info] : [], bedrock: geyser, website: null, certificate: null, registration: null, checkedAt: Date.now() };
  }
  const { zone, ns } = await zoneOf(host);
  const [a, aaaa, cname, srv, mx, txt, site, cert, reg, geyser] = await Promise.all([
    safe(resolver.resolve4(host), []),
    safe(resolver.resolve6(host), []),
    safe(resolver.resolveCname(host), []),
    safe(resolver.resolveSrv(`_minecraft._tcp.${host}`), []),
    safe(resolver.resolveMx(zone), []),
    safe(resolver.resolveTxt(zone), []),
    website(zone),
    certificate(zone),
    registration(zone),
    bedrock(host),
  ]);
  const records = [
    ...a.sort().map((value) => ({ type: 'A', name: host, value })),
    ...aaaa.sort().map((value) => ({ type: 'AAAA', name: host, value })),
    ...cname.map((value) => ({ type: 'CNAME', name: host, value })),
    ...srv.sort((x, y) => x.name.localeCompare(y.name)).map((r) => ({ type: 'SRV', name: `_minecraft._tcp.${host}`, value: `${r.name}:${r.port}` })),
    ...ns.map((value) => ({ type: 'NS', name: zone, value })),
    ...mx.sort((x, y) => x.priority - y.priority).map((r) => ({ type: 'MX', name: zone, value: `${r.priority} ${r.exchange}` })),
    ...txt.map((r) => ({ type: 'TXT', name: zone, value: r.join('').slice(0, 500) })),
  ];
  const targets = [...new Set([...a, ...(await Promise.all(srv.slice(0, 3).map((r) => safe(resolver.resolve4(r.name), [])))).flat()])].slice(0, 6);
  const networks = (await Promise.all(targets.map(network))).filter(Boolean);
  return { host, isIp: false, zone, records, networks, bedrock: geyser, website: site, certificate: cert, registration: reg, checkedAt: Date.now() };
}
