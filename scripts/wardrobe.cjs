// Optional art build: node scripts/wardrobe.cjs (requires sharp).
// Bake outfit palettes once. Panning on a phone needs no filters or readback.
const sharp = require('sharp');
const path = require('node:path');
const dir = path.join(__dirname,'../public/assets');
const palettes = [
  // jacket, helmet, trim
  ['09cec1','ff5758','fabb24'], ['ff7544','34dfeb','8840f5'],
  ['f449a5','ffe33a','33eadb'], ['99df35','2698ff','fc6478'],
  ['509bff','fc8c27','38e7a4'], ['fad122','ec3777','44abf6'],
  ['9655f2','40f4c1','ff8f38'], ['f24248','aedbff','f6d657'],
].map(p=>p.map(hex=>Buffer.from(hex,'hex')));
const cells = [
  ['rider-palettes',7,20], ['apres-ski',3,9], ['sitting-snowboarders',2,4],
  ['mountain-crew',3,1], ['lift-passengers',4,12],
];
const w = 64*palettes.length;
const h = 64*cells.reduce((n,[,,count])=>n+count,0);
const output = Buffer.alloc(w*h*4);

async function build() {
  let row=0;
  for (const [name,columns,count] of cells) {
    const source = await sharp(path.join(dir,name+'.webp')).ensureAlpha().raw().toBuffer();
    for (let i=0;i<count;i++,row++) {
      const rider = name==='rider-palettes', patrol = name==='mountain-crew';
      const lift = name==='lift-passengers';
      const cell = rider ? i*columns+1 : patrol ? 2 : lift && i>=6 ? i+2 : i;
      const x0 = cell%columns*64, y0 = Math.floor(cell/columns)*64;
      for(let k=0;k<palettes.length;k++) {
        for(let y=0;y<64;y++) for(let x=0;x<64;x++) {
          const a = ((y+y0)*columns*64+x+x0)*4;
          const b = ((row*64+y)*w+k*64+x)*4;
          if (source[a+3]<16) continue;
          const r=source[a], g=source[a+1], blue=source[a+2];
          const high=Math.max(r,g,blue), low=Math.min(r,g,blue);
          // Preserve outlines, specular highlights, complexions and mirrored lenses.
          const skin = r>g && g>blue && g-blue>22 && g>r*.47 && blue>r*.23;
          const glass = y<27 && g>r*1.3 && blue>200 && g>155;
          const equipment = lift && (y<20 || y>48 || (i>=6 && (x<13 || x>49 || blue>g && blue>r)));
          const uniform = patrol && y>17;
          if(high-low<49 || high<100 || skin || glass || equipment || uniform) {
            output.writeUInt32LE(source.readUInt32LE(a),b);
            continue;
          }
          const accent = y<16 ? 1 : y>43 ? 2 : 0;
          const colors=palettes[lift ? (k+Math.floor(x/16)*3)%palettes.length : k][accent];
          for(let channel=0;channel<3;channel++)
            output[b+channel]=low+Math.round((high-low)*colors[channel]/255);
          output[b+3]=source[a+3];
        }
      }
    }
  }
  await sharp(output,{raw:{width:w,height:h,channels:4}}).webp({quality:94,alphaQuality:100,effort:6,smartSubsample:true}).toFile(path.join(dir,'wardrobe.webp'));
}
build().catch(error=>{ console.error(error); process.exitCode=1; });
