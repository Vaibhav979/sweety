const fs = require('node:fs');
const { generateKeyPairSync } = require('node:crypto');
fs.mkdirSync('keys', { recursive: true, mode: 0o700 });
if (fs.existsSync('keys/private.pem') || fs.existsSync('keys/public.pem')) {
  console.error('Keys already exist. Refusing to overwrite.'); process.exit(1);
}
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048, privateKeyEncoding:{type:'pkcs8',format:'pem'},
  publicKeyEncoding:{type:'spki',format:'pem'}
});
fs.writeFileSync('keys/private.pem', privateKey, {mode:0o600,flag:'wx'});
fs.writeFileSync('keys/public.pem', publicKey, {flag:'wx'});
console.log('Generated local RSA keypair.');
