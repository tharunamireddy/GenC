// Private JSON object keyed by roll, supplied by an authorized roster administrator.
const {readFileSync}=require('node:fs');
const {z}=require('../../backend/node_modules/zod');
let addresses;
module.exports=function verifiedEmail(roll){
 if(!addresses){
  const file=process.env.GENC_VERIFIED_EMAIL_FILE;
  if(!file)throw Error('Set GENC_VERIFIED_EMAIL_FILE to a private verified roster mapping.');
  const source=z.record(z.string(),z.string()).parse(JSON.parse(readFileSync(file,'utf8')));
  const pending=new Map();
  const unique=new Set();
  for(const [id,value] of Object.entries(source)){
   const key=id.trim().toUpperCase(),email=value.trim().toLowerCase();
   if(!key||pending.has(key)||unique.has(email)||!z.email().max(254).safeParse(email)||
      /(?:\.(invalid|example|localhost|test)|@example\.(net|org|com))$/i.test(email))
    throw Error('Invalid or duplicate student email mapping.');
   pending.set(key,email);unique.add(email);
  }
  addresses=pending;
 }
 const email=addresses.get(roll.trim().toUpperCase());
 if(!email)throw Error('The verified email mapping is incomplete.');
 return email;
};
