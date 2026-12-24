// The two guides. Their text is in two HTML files, fetched when a guide is
// first opened. A programme in the text becomes a small machine which obeys
// one card at a time and shows the Store before and after it.
import {address} from '../core/program.js'
import {holes,plain,read,walk} from './programmes.js'
import './guide.css'

const texts={guide:()=>import('./field-guide.html?raw'),primer:()=>import('./programming-guide.html?raw')}
const two=n=>String(n).padStart(2,'0')
const safe=t=>t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])
const operand=v=>address(v.id)+(v.restore?'':'c')
const signs={'+':'+','-':'−','*':'×','/':'÷'}

// Lay the contents beside the text and mark the part being read.
export async function openGuide(dialog,load){
  const body=dialog.querySelector('.guide-body')
  if(!body.childElementCount){
    const {default:text}=await texts[dialog.id]()
    body.innerHTML='<nav aria-label="Contents"></nav><article tabindex="-1">'+text+'</article>'
    const nav=body.firstChild,article=body.lastChild,sections=[...article.querySelectorAll('section')]
    const links=sections.map(s=>{
      const b=document.createElement('button')
      b.type='button';b.textContent=s.querySelector('h3').textContent
      b.onclick=()=>{article.scrollTo({top:s.offsetTop-article.offsetTop,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
      nav.append(b);return b
    })
    const mark=()=>{
      const end=article.scrollTop+article.clientHeight>article.scrollHeight-4
      const at=end?sections.length-1:Math.max(0,sections.findLastIndex(s=>s.offsetTop-article.offsetTop<=article.scrollTop+90))
      links.forEach((b,i)=>b.toggleAttribute('aria-current',i===at))
      if(links[at].offsetLeft<nav.scrollLeft||links[at].offsetLeft+links[at].offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=links[at].offsetLeft-20
    }
    article.addEventListener('scroll',mark,{passive:true})
    // On a phone each row of a wide table becomes a short list with these labels.
    for(const table of article.querySelectorAll('.guide-scroll table')){
      const heads=[...table.tHead.rows[0].cells].map(c=>c.textContent)
      if(heads.length<3)continue
      table.classList.add('guide-wide')
      for(const row of table.tBodies[0].rows)[...row.cells].forEach((c,i)=>{if(i)c.dataset.head=heads[i]})
    }
    body.mark=mark
    for(const pre of article.querySelectorAll('pre[data-run]'))pre.replaceWith(machine(pre.textContent,p=>{dialog.close();load(p)}))
  }
  if(!dialog.open)dialog.showModal()
  body.mark()
}

// A programme with its machine on paper.
function machine(text,load){
  const p={...read(text),text},steps=[...walk(p)]
  // Columns which the programme touches, in order. The spare one is left out.
  const used=new Set(p.numbers.map(([id])=>id))
  for(const s of steps)for(const id of [...s.to,s.left.id,s.right.id])if(s.after[id]||s.before[id]||s.to.includes(id))used.add(id)
  const shown=[...used].sort((a,b)=>a-b),start=steps[0].before
  const root=document.createElement('div')
  root.className='prog-run'
  // As it is typed: the orders follow a semicolon and the remark a hash.
  const orders=c=>Object.keys(holes).filter(k=>c.control.includes(k)).map(k=>holes[k][0]).join(', ')
  root.innerHTML=`<div class="prog-deck"><b>${safe(p.name)}</b>
    <table class="prog-numbers"><tbody>${p.numbers.map(([id,v,r])=>`<tr><td><code>V${id} = ${v.replace('-','−')}</code></td><td>${r?'# '+safe(r):''}</td></tr>`).join('')}</tbody></table>
    <ol>${p.cards.map(c=>`<li><span class="prog-marker" aria-hidden="true">▶</span><i>${two(c.number)}</i><code>${operand(c.a)} ${signs[c.op]} ${operand(c.b)} → ${c.dest.map(address).join(', ')}</code><em>${orders(c)&&'; '+orders(c)}</em><small>${c.description&&'# '+safe(c.description)}</small></li>`).join('')}</ol></div>
  <div class="prog-buttons"><button type="button" data-do="run">Run card</button><button type="button" data-do="back">Back</button><button type="button" data-do="end">Run to the end</button><button type="button" data-do="load">Load into the Engine</button></div>
  <div class="prog-states"><div><h4>Before</h4><table><tbody data-before></tbody></table></div><div class="prog-mill"><h4>In the Mill</h4><div data-mill></div></div><div><h4>After</h4><table><tbody data-after></tbody></table></div></div>
  <p class="prog-paper" hidden></p><p class="prog-said" role="status"></p>`
  const $=k=>root.querySelector(k),cards=[...root.querySelectorAll('li')]
  const store=(V,other,next,to=[])=>shown.map(id=>{
    const changed=other&&V[id]!==other[id]||to.includes(id)
    return `<tr class="${changed?'changed':''}${V[id]?'':' empty'}"><th>V${id}</th><td>${plain(V[id])}</td></tr>`
  }).join('')+`<tr class="prog-next${other?' changed':''}"><th>Next card</th><td>${next===null?'Stop':two(next+1)}</td></tr>`
  let at=0
  function show(){
    const s=steps[at-1],next=at===0?0:s.next
    cards.forEach((li,i)=>{li.classList.toggle('next',i===next);li.classList.toggle('done',i===s?.at)})
    $('[data-before]').innerHTML=store(s?s.before:start,null,s?s.at:0)
    $('[data-after]').innerHTML=s?store(s.after,s.before,s.next,s.to):''
    root.classList.toggle('prog-ready',!s)
    if(s){
      const from=v=>`<li><b>${plain(v.x)}</b> from V${v.id}${!v.kept&&v.x!==0n?'<small>cleared</small>':''}</li>`
      $('[data-mill]').innerHTML=`<ul>${from(s.left)}${from(s.right)}</ul><p>Accumulator</p><output>${plain(s.x)}</output><p>${plain(s.left.x)} ${signs[s.card.op]} ${s.right.x<0n?'('+plain(s.right.x)+')':plain(s.right.x)}</p>`
    }else $('[data-mill]').innerHTML='<p>Accumulator</p><output class="empty">0</output><p>Waiting for card 01</p>'
    const lines=steps.slice(0,at).filter(t=>t.printed!==null).map(t=>plain(t.x)),paper=$('.prog-paper')
    paper.hidden=!steps.some(t=>t.printed!==null)
    paper.innerHTML='<b>Printer</b> '+(lines.length?lines.map(l=>'<span>'+l+'</span>').join(''):'<i>Nothing yet</i>')
    const why=!s?'':s.next===null?'The Engine stops.':s.run<0?'The result is not zero, so the marker goes back to card '+two(s.next+1)+'.':
      s.run>0?'The result is zero, so the marker skips to card '+two(s.next+1)+'.':'The marker moves on to card '+two(s.next+1)+'.'
    $('.prog-said').textContent=s?`Card ${two(s.at+1)} put ${plain(s.x)} in ${s.to.map(id=>'V'+id).join(' and ')}. ${why}`:'The numbers are loaded. The marker stands at card 01.'
    $('[data-do=run]').disabled=$('[data-do=end]').disabled=at===steps.length
    $('[data-do=back]').disabled=at===0
  }
  root.addEventListener('click',e=>{
    const what=e.target.closest('button')?.dataset.do
    if(what==='run')at=Math.min(steps.length,at+1)
    else if(what==='back')at=Math.max(0,at-1)
    else if(what==='end')at=steps.length
    else if(what==='load'){load(p);return}
    else return
    show()
  })
  show()
  return root
}
