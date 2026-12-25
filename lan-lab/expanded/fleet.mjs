// Small glTF 2 reader for our Blender export contract: baked transforms,
// indexed triangles, uncompressed binary POSITION and material names.
export function decodeFleet(buffer){
 const view=new DataView(buffer),word=i=>view.getUint32(i,true)
 if(word(0)!==0x46546c67||word(4)!==2||word(8)!==buffer.byteLength||word(16)!==0x4e4f534a)throw Error('Invalid GLB header')
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,word(12))))
 const bin=28+word(12)
 if(word(bin-4)!==0x004e4942)throw Error('Missing GLB binary data')
 function read(id,dim){
  const a=json.accessors[id],v=json.bufferViews[a.bufferView]
  const Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
  if(!Type||v.byteStride||a.sparse||v.buffer!==0)throw Error('Unsupported fleet layout')
  return new Type(buffer,bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*dim)
 }
 return ['Kestrel','Needle','Heavy'].map(name=>{
  const node=json.nodes.find(n=>n.name===name)
  if(!node||node.matrix||node.translation||node.scale||node.rotation)throw Error('Bake transforms for '+name)
  return json.meshes[node.mesh].primitives.map(p=>{
   const coords=read(p.attributes.POSITION,3),indices=read(p.indices,1)
   if((p.mode??4)!==4||indices.length%3)throw Error('Expected triangles')
   return {coords,indices,material:json.materials[p.material].name}
  })
 })
}
export const fleet=typeof document==='undefined'?null:await fetch('/fleet.glb')
 .then(r=>{if(!r.ok)throw Error('Missing fleet');return r.arrayBuffer()})
 .then(decodeFleet).catch(error=>{console.warn('Using procedural backup',error);return null})

