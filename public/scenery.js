// All dimensions in terrain metres. The three lodges are stylized landmarks
// based on the roof patterns in the aerial, with extra height for readability.
function lodgeMesh(lodges) {
  const vertices = [];
  const wood = [.56,.31,.17], cedar = [.71,.44,.26], stone = [.36,.33,.34];
  const trim = [.2,.18,.2], glass = [.27,.5,.63], snow = [.97,.99,1];
  function face(points,color,shade=1,lit=0) {
    for (const i of points.length===3 ? [0,1,2] : [0,1,2,0,2,3]) {
      vertices.push(...points[i], ...color.map(c=>c*shade), lit);
    }
  }
  // Local x runs along the ridge, local y across it.
  function chalet([east,north,z], angle, width, depth, eave, rise, wall, chimney) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = (x,y,h)=>[east+x*c-y*s,north+x*s+y*c,z+h];
    const a = width/2, b = depth/2;
    for (const sign of [-1,1]) {
      const side = (x,h,d=0)=>p(x,sign*(b+d),h);
      const end = (y,h,d=0)=>p(sign*(a+d),y,h);
      for (const [point,span,shade] of [[side,a,sign>0 ? .76 : 1],[end,b,sign>0 ? .74 : .91]]) {
        const panel = (x,y,w,h,d,col,lit)=>face([point(x,y,d),point(x+w,y,d),
          point(x+w,y+h,d),point(x,y+h,d)],col,shade,lit);
        panel(-span,-10,2*span,11,0,stone);
        panel(-span,1,2*span,eave-1,0,wall);
        const bays = Math.floor(2*span/5);
        const pitch = (2*span-2)/bays;
        for (let i=0;i<bays;i++) {
          const x = -span+1+i*pitch;
          panel(x,1,pitch*.82,eave-2,.14,trim);
          for (const row of eave>=10 ? [1.65,6.2] : [1.65]) {
            panel(x+.34,row,pitch*.82-.68,Math.min(3.45,eave-row-1.4),.27,glass,
              (i+sign)%4===0 ? .61 : 1);
          }
        }
      }
      face([end(-b,eave),end(b,eave),end(0,eave+rise)],wall,.86);
      face([end(-2,eave+.4,.15),end(2,eave+.4,.15),end(0,eave+rise-.8,.15)],glass,1,1);
      const roof = (x,d)=>p(x*(a+1.5),sign*(b+1.4),eave+d);
      face([roof(-1,-1),roof(1,-1),roof(1,0),roof(-1,0)],trim);
      face([roof(-1,0),roof(1,0),p(a+1.5,0,eave+rise+1),p(-a-1.5,0,eave+rise+1)],
        snow,sign>0 ? .82 : 1);
      // Snow cornice along the ridge and a stone chimney.
      face([p(-a-1.5,0,eave+rise+1.1),p(a+1.5,0,eave+rise+1.1),
        p(a+1.5,sign,eave+rise+1),p(-a-1.5,sign,eave+rise+1)],snow);
      if (chimney) {
        const q = (i,j,k)=>p(a*.61+1.45*i,1.45*j,eave+rise+4*k);
        face([q(-1,sign,-1),q(1,sign,-1),q(1,sign,1),q(-1,sign,1)],stone);
        face([q(sign,-1,-1),q(sign,1,-1),q(sign,1,1),q(sign,-1,1)],trim);
      }
    }
    // Projecting timber entrance with a smaller cross gable.
    const door = (x,h,d=5)=>p(x,b+d,h);
    for (const sign of [-1,1]) {
      const x = 5*sign;
      face([door(x,-7),door(x,7),door(x,7,-.1),door(x,-7,-.1)],wood,.72);
      face([door(x*1.17,7,6),door(x*1.17,7,-4),door(0,12,-4),door(0,12,6)],snow,sign>0 ? .78 : 1);
    }
    face([door(-5,-7),door(5,-7),door(5,7),door(-5,7)],wall);
    face([door(-5,7),door(5,7),door(0,12)],wood);
    face([door(-2,7,5.1),door(2,7,5.1),door(0,9.5,5.1)],glass,1,.95);
    for (const x of [-2.5,.2]) {
      face([door(x,0,5.1),door(x+2.3,0,5.1),door(x+2.3,5.5,5.1),door(x,5.5,5.1)],glass,1,.84);
    }
  }
  const [agassiz,hart,fremont] = lodges;
  const offset = ([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz];
  chalet(agassiz,1.87,49,23,11,7,wood,true);
  chalet(offset(agassiz,18,-5,1),.1,32,18,8,5,cedar);
  chalet(hart,1.56,47,34,12,8,cedar,true);
  chalet(offset(hart,-19,1,-1),.02,24,24,9,6,wood);
  chalet(fremont,1.04,43,21,9,5,wood,true);
  return new Float32Array(vertices);
}

// Batch trees together. Some WebKit drivers submit one draw per instance.
// 128 vec4s fit comfortably within the WebGL 2 uniform limits.
export const batchSize = 128;
function pineMesh() {
  const vertices = [], indices = [];
  function ring(radius,z,tint) {
    const start = vertices.length/7;
    for (let j=0;j<5;j++) {
      const a = j*Math.PI*.4;
      const light = .83-.12*Math.cos(a)-.19*Math.sin(a);
      vertices.push(radius*Math.cos(a),radius*Math.sin(a),z,
        ...tint.map(c=>c*light),0);
    }
    return start;
  }
  const stem = ring(.027,-.08,[.21,.17,.16]);
  const trunk = ring(.024,.34,[.35,.24,.17]);
  for (let i=0;i<5;i++) {
    const j = (i+1)%5;
    indices.push(stem+i,stem+j,trunk+i, trunk+i,stem+j,trunk+j);
  }
  for (const [base,r,tip,col] of [[.16,.24,.72,[.065,.22,.24]],
    [.41,.20,.86,[.11,.29,.31]],[.64,.145,1,[.2,.39,.42]]]) {
    const first = ring(r,base,col);
    const apex = vertices.length/7;
    vertices.push(0,0,tip,.55,.73,.76,0);
    for (let i=0;i<5;i++) indices.push(first+i,first+(i+1)%5,apex);
  }
  const batch = [], faces = [];
  for (let i=0;i<batchSize;i++) {
    // Use the fourth tint channel as the tree index plus two (zero to one is reserved for windows).
    for (let j=0;j<vertices.length;j++) batch.push(j%7===6 ? i+2 : vertices[j]);
    for (const index of indices) faces.push(index+i*vertices.length/7);
  }
  return {vertices:new Float32Array(batch),indices:new Uint16Array(faces)};
}

export function scenery(gl,program,field,forest,lodges) {
  const points = new Float32Array(forest.length*2);
  let count = 0;
  for (let i=0;i<forest.length;i+=2) {
    const x = forest[i], y = forest[i+1];
    if (lodges.some(([u,v])=>Math.abs(u-x)<39 && Math.abs(v-y)<34)) continue;
    const xyz = field.point([x,y]);
    const height = (11 + ((x*191 ^ y*103) & 255)/20) * Math.min(1,(3580-xyz[2])/200);
    points.set([...xyz,height],count++*4);
  }
  const buffer = (data,target=gl.ARRAY_BUFFER)=>{
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  };
  function mesh(data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(data);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
    return vao;
  }
  const buildings = lodgeMesh(lodges);
  const houses = mesh(buildings);
  const pine = pineMesh();
  const trees = mesh(pine.vertices);
  buffer(pine.indices,gl.ELEMENT_ARRAY_BUFFER);
  gl.bindVertexArray(null);
  const location = gl.getUniformLocation(program,'roots[0]');
  const instances = new Float32Array(4*batchSize);
  const treeIndices = pine.indices.length/batchSize;
  function drawBatch(n) {
    gl.uniform4fv(location,instances,0,n*4);
    gl.drawElements(gl.TRIANGLES,treeIndices*n,gl.UNSIGNED_SHORT,0);
  }
  return ({project,width,height,scale})=>{
    gl.bindVertexArray(trees);
    let n = 0;
    // Include crowns and roots just beyond the viewport during a pan.
    const margin = 55*scale;
    for (let i=0;i<count*4;i+=4) {
      const [x,y] = project([points[i],points[i+1],points[i+2]]);
      if (x < -margin || x>width+margin || y < -margin || y>height+margin) continue;
      for (let j=0;j<4;j++) instances[n*4+j] = points[i+j];
      if (++n===batchSize) { drawBatch(n); n = 0; }
    }
    if (n) drawBatch(n);
    gl.bindVertexArray(houses);
    gl.drawArrays(gl.TRIANGLES,0,buildings.length/7);
    gl.bindVertexArray(null);
  };
}
