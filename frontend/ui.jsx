import React,{useEffect,useRef} from 'react'
import Plotly from 'plotly.js-basic-dist-min'

export const number = value => value == null ? '—' : value.toLocaleString('en-IN')
export const share = (value,total) => total ? (100*value/total).toFixed(1)+'%' : '—'
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

export async function request(url, options){
  const response=await fetch(apiBaseUrl + url,options)
  const data=await response.json()
  if(!response.ok) throw Error(typeof data.detail==='string'?data.detail:'Unable to load these records.')
  return data
}
const paths={
  brief:'M3 8h18v12H3z M8 8V5h8v3 M3 12q9 5 18 0 M11 13h2',
  city:'M3 21V7h8v14 M11 3h8v18 M1 21h21 M6 10h2 M6 14h2 M14 7h2 M14 11h2 M14 15h2',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1114 0z M14 10a2 2 0 11-4 0 2 2 0 014 0z',
  grad:'M2 9l10-5 10 5-10 5z M6 12v5q6 5 12 0v-5 M22 9v7',
  layers:'M2 8l10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  time:'M21 12a9 9 0 11-18 0 9 9 0 0118 0z M12 6v6l4 2',
  calendar:'M3 5h18v16H3z M7 3v5 M17 3v5 M3 10h18',
  upload:'M12 16V3 M7 8l5-5 5 5 M4 15v5h16v-5',
  bulb:'M9 17c0-3-4-4-4-8a7 7 0 1114 0c0 4-4 5-4 8z M9 20h6',
  search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0z M15 15l6 6',
  filter:'M3 7h9 M16 7h5 M3 17h3 M10 17h11 M12 4v6 M7 14v6',
  money:'M3 5h18v14H3z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  chart:'M3 3v18h18 M7 15l4-5 4 2 5-7'
}
export function Icon({name}){return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>}
export function Kpis({items}){return <div className="kpis">{items.map(([icon,label,value,note])=><article key={label}><div className="metric-label"><span className="tile"><Icon name={icon}/></span>{label}</div><strong>{value}</strong><small>{note}</small></article>)}</div>}
export function Select({label,value,onChange,items,all}){return <label>{label}<select value={value} onChange={e=>onChange(e.target.value)}>{all&&<option value="">{all}</option>}{items.map(item=><option key={item}>{item}</option>)}</select></label>}
export function Chart({title,note,data,line=false,color='#6384c0',total}){
  const ref=useRef(null)
  useEffect(()=>{
    const entries=Object.entries(data)
    if(!entries.length) return
    const node=ref.current
    const labels=entries.map(([key])=>key), values=entries.map(([,n])=>n)
    const trace=line?{type:'scatter',mode:'lines+markers',x:labels,y:values,line:{color,width:3},marker:{size:5},fill:'tozeroy',fillcolor:'rgba(102,144,213,.13)',hovertemplate:'%{x}<br>%{y:,} postings<extra></extra>'}
      :{type:'bar',orientation:'h',y:labels,x:values,marker:{color},customdata:values.map(v=>share(v,total)),hovertemplate:'%{y}<br>%{x:,} postings'+(total?' · %{customdata}':'')+'<extra></extra>'}
    const render=()=>{
      const max=node.clientWidth<400?17:32
      Plotly.react(node,[trace],{height:line?260:Math.max(205,labels.length*33+30),margin:{t:10,r:16,b:32,l:line?44:4},
        paper_bgcolor:'transparent',plot_bgcolor:'transparent',font:{family:'Inter, Segoe UI, sans-serif',size:12,color:'#526179'},bargap:.42,
        xaxis:{gridcolor:'#e9edf4',zeroline:false,nticks:line?6:5},yaxis:line?{gridcolor:'#e9edf4',rangemode:'tozero'}:{type:'category',autorange:'reversed',automargin:true,tickvals:labels,ticktext:labels.map(x=>x.length>max?x.slice(0,max-1)+'…':x)}},
        {displayModeBar:false,responsive:true})
    }
    render()
    let width=node.clientWidth
    const observer=new ResizeObserver(()=>{if(width!==node.clientWidth){width=node.clientWidth;render()}})
    observer.observe(node)
    return ()=>{observer.disconnect();Plotly.purge(node)}
  },[data,line,color,total])
  return <section className="panel chart"><h2>{title}</h2><p>{note}</p>{Object.keys(data).length?<div ref={ref}/>:<p>No matching records.</p>}</section>
}
export function Tags({items,tone=''}){return items.length?<div className={'tags '+tone}>{items.map(s=><span key={s}>{s}</span>)}</div>:<p>None identified.</p>}

