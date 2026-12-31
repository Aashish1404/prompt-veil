'use strict'
// Prioritize whole identifiers over overlapping fragments. No lookups or validation.
const patterns = [
  ['EMAIL', /[\w.%+%-]+@[\w.-]+\.[a-z]{2,}/gi],
  ['GSTIN', /\b\d{2}[a-z]{5}\d{4}[a-z][a-z0-9]Z[a-z0-9]\b/gi],
  ['PAN', /\b[a-z]{5}\d{4}[a-z]\b/gi],
  ['PHONE', /(?:\+91[ -]?|\b91[ -]?|\b)(?:[6-9]\d{4}[ -]?\d{5}|[6-9]\d{2}[ -]?\d{3}[ -]?\d{4})\b/g],
  ['ID12', /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g],
  ['UPI', /[\w.-]+@[a-z][\w-]*/gi]
]
function mask(text, custom=''){
  if(!text.trim()) throw Error('Enter some text to review.')
  if(text.length>100000 || custom.length>5000) throw Error('Use up to 100,000 characters and 5,000 characters of custom terms.')
  const hits=[]
  function add(start, value, type){
    if(hits.length>=20000) throw Error('Too many matches. Use a smaller excerpt or longer terms.')
    hits.push({start,end:start+value.length,value,type})
  }
  const terms=[...new Set(custom.split(/\r?\n/).map(v=>v.trim()).filter(Boolean))]
  if(terms.length>80) throw Error('Enter at most 80 custom terms.')
  for(const term of terms){
    const literal=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    for(const m of text.matchAll(new RegExp(literal,'giu'))) add(m.index,m[0],'CUSTOM')
  }
  for(const [type,regex] of patterns)
    for(const m of text.matchAll(regex)) add(m.index,m[0],type)
  hits.sort((a,b)=>a.start-b.start || b.end-a.end)
  const spans=[]
  for(const hit of hits){
    const prev=spans.at(-1)
    if(prev && prev.end>hit.start){
      if(hit.end>prev.end){
        prev.end=hit.end
        prev.value=text.slice(prev.start,prev.end)
        prev.type='CUSTOM'
      }
    }else spans.push(hit)
  }
  let prefix='PV'
  while(text.includes('[['+prefix+'_')) prefix+='X'
  const dictionary=new Map(), ids=new Map(), counts={}
  let output='', pos=0
  for(const {start,end,type,value} of spans){
    if(!ids.has(value)){
      const token='[['+prefix+'_'+type+'_'+(ids.size+1)+']]'
      ids.set(value,token)
      dictionary.set(token,value)
    }
    counts[type]=(counts[type]||0)+1
    output+=text.slice(pos,start)+ids.get(value)
    pos=end
  }
  return {output:output+text.slice(pos),dictionary,counts,total:spans.length}
}
function restore(text,dictionary){
  return text.replace(/\[\[PVX*_[A-Z0-9]+_\d+\]\]/g,key=>dictionary.get(key)??key)
}
if(typeof module!=='undefined') module.exports={mask,restore}
