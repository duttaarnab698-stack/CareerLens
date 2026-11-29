import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Chart,Icon,Kpis,Select,number,request,share} from './ui'
import {Explorer,Gap} from './careers'
import './style.css'

const pages=[
  ['overview','Overview','Market overview','Explore hiring activity, experience requirements and geographic patterns in the Naukri archive.'],
  ['market','Job Market','Job market analysis','Compare advertised titles, employers and industries across historical postings.'],
  ['skills','Skill Demand','Skill demand','Discover which skills employers mentioned and how demand varied by role.'],
  ['salary','Salary Analysis','Salary analysis','Explore comparable annual salary ranges and the evidence behind each comparison.'],
  ['jobs','Job Explorer','Job explorer','Browse the archive by title, company, location or skill.'],
  ['gap','Skill Gap Analyzer','Skill gap analyzer','Compare your skills with the requirements mentioned in historical advertisements.']
]
const leading=(data,n)=>Object.fromEntries(Object.entries(data).sort((a,b)=>b[1]-a[1]).slice(0,n))
function Insights({items}){
  return <section className="panel insights"><span className="tile"><Icon name="bulb"/></span><h2>Key insights</h2>{items.length?items.map(([label,text])=><div key={label}><h4>{label}</h4><p>{text}</p></div>):<p>No postings match these filters.</p>}</section>
}
function marketInsights(m,s){
  const out=[]
  for(const [data,label,end] of [[m.industries,'Industry concentration','of postings in this selection'],[m.locations,'Location concentration','of first-listed locations']]){
    const first=Object.entries(leading(data,1))[0]
    if(first)out.push([label,first[0]+' accounts for '+share(first[1],s.total)+' '+end+' ('+number(first[1])+').'])
  }
  const peak=Object.entries(leading(m.months,1))[0]
  if(peak)out.push(['Peak activity',new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(peak[0]+'-01T00:00:00Z'))+' recorded '+number(peak[1])+' postings.'])
  return out
}
function Overview({s,m}){
  return <><Kpis items={[
    ['brief','Job postings',number(s.total),'Historical advertisements'],['city','Employers',number(s.companies),'Distinct named employers'],
    ['grad','Fresher eligible',number(s.freshers),'Zero minimum years'],['layers','Skills detected',number(s.skill_count),'Distinct dictionary terms']]}/>
    <div className="feature-grid"><Chart title="Job posting activity" note="Historical postings by month" data={m.months} line/><Insights items={marketInsights(m,s)}/></div>
    <div className="grid"><Chart title="Leading industries" note="Top five industries by posting count" data={leading(m.industries,5)}/><Chart title="Leading locations" note="Top five first-listed locations" data={leading(m.locations,5)}/></div>
    <Chart title="Experience requirements" note="Postings grouped by the minimum experience stated in the advertisement" data={{'Zero years accepted':s.freshers,'Prior experience required':s.known_experience-s.freshers,'Unspecified or unclear':s.total-s.known_experience}}/></>
}
function Skills({d,role}){
  const first=Object.entries(leading(d.demand,1))[0]
  return <><Kpis items={[['layers','Tracked skills',number(Object.keys(d.demand).length),'Distinct recognized terms'],['brief','Postings with skills',number(d.covered),'At least one dictionary match'],['chart','Extraction coverage',share(d.covered,d.total),'Share of selected postings']]}/>
    <div className="feature-grid"><Chart title="Most mentioned skills" note="Top 15 by distinct postings · hover to see share" data={leading(d.demand,15)} total={d.total}/>
    <section className="panel"><h2>{role||'All roles'}</h2><p>{first?first[0]+' was the most frequently mentioned skill in this selection.':'No skill mentions in this selection.'}</p><table><thead><tr><th>Skill</th><th>Postings</th><th>Share</th></tr></thead><tbody>{Object.entries(leading(d.demand,15)).map(([k,v])=><tr key={k}><td>{k}</td><td>{number(v)}</td><td>{share(v,d.total)}</td></tr>)}</tbody></table><small>Share of all {number(d.total)} selected postings. One posting can mention multiple skills.</small></section></div></>
}
function Salary({p}){
  return <><Kpis items={[['money','Median midpoint',p.median==null?'—':'₹'+p.median+' L','Annual advertised range'],['brief','Comparable bands',number(p.comparable),'Of '+number(p.total)+' postings'],['chart','Salary availability',share(p.comparable,p.total),'Share with a comparable annual band']]}/>
    <Chart title="Salary distribution" note="Annual advertised range midpoints · INR lakh" data={p.distribution}/>
    <div className="grid">{[['roles','Role family'],['experience','Minimum years']].map(([key,title])=><section className="panel" key={key}><h2>Salary by {title.toLowerCase()}</h2><p>Median annual midpoint and sample size</p><table><thead><tr><th>{title}</th><th>Bands</th><th>Median (₹ L)</th></tr></thead><tbody>{Object.entries(p[key]).map(([name,v])=><tr key={name}><td>{name}</td><td>{number(v.n)}</td><td>{number(v.median)}</td></tr>)}</tbody></table>{!Object.keys(p[key]).length&&<p>No comparable bands.</p>}</section>)}</div></>
}
function selectedPage(){return pages.find(p=>p[0]===window.location.hash.slice(1))||pages[0]}
function App(){
  const [page,setPage]=useState(selectedPage),[role,setRole]=useState(''),[loc,setLoc]=useState('')
  const [options,setOptions]=useState(null),[data,setData]=useState(null),[error,setError]=useState('')
  const [slug,,title,description]=page
  const key=JSON.stringify([slug,role,loc])
  useEffect(()=>{const go=()=>{setPage(selectedPage());window.scrollTo(0,0)};window.addEventListener('hashchange',go);return ()=>window.removeEventListener('hashchange',go)},[])
  useEffect(()=>{
    const controller=new AbortController()
    setError('');document.title=title+' · CareerLens'
    const names=['stats']
    if(slug==='overview'||slug==='market')names.push('market')
    if(slug==='skills'||slug==='salary')names.push(slug)
    const query='?'+new URLSearchParams({role,location:loc})
    Promise.all(names.map(n=>request('/api/'+n+query,{signal:controller.signal}))).then(values=>{
      if(controller.signal.aborted)return
      setOptions({roles:values[0].roles,locations:values[0].locations})
      setData({key,...Object.fromEntries(names.map((n,i)=>[n,values[i]]))})
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message)})
    return ()=>controller.abort()
  },[slug,role,loc,key,title])
  const filters=options&&<div className="filters"><span className="filter-icon"><Icon name="filter"/></span><Select label="Role family" value={role} onChange={setRole} items={options.roles} all="All roles"/><Select label="First-listed location" value={loc} onChange={setLoc} items={options.locations} all="All locations"/></div>
  const ready=data?.key===key
  return <><header className="top"><div className="top-inner"><a className="brand" href="#overview"><img className="brandmark" src="/careerlens.svg" alt="" width="35" height="35"/><span>CareerLens<small className="tagline">See beyond the job market.</small></span></a><nav aria-label="Main navigation">{pages.map(([id,label])=><a key={id} href={'#'+id} aria-current={slug===id?'page':undefined}>{label}</a>)}</nav></div></header>
    <main><section className="hero"><div><span className="archive"><Icon name="calendar"/> Historical archive <i/> 2015–2017</span><h1>{title}</h1><p>{description}</p></div><div className="paper-art" aria-hidden="true"><i/><i/><i/><i/></div></section>
    {slug!=='gap'&&slug!=='jobs'&&filters}
    {error&&<p className="panel" role="alert">{error}</p>}
    {slug==='jobs'?<Explorer role={role} location={loc} filters={filters}/>:!ready?(!error&&<p role="status">Loading the archive…</p>):<>
      {slug==='overview'&&<Overview s={data.stats} m={data.market}/>}
      {slug==='market'&&<><div className="grid">{[['titles','Advertised titles'],['companies','Hiring companies'],['industries','Industries'],['locations','First-listed locations']].map(([k,t])=><Chart key={k} title={t} note="Top ten by historical posting count" data={data.market[k]}/>)}</div><Insights items={marketInsights(data.market,data.stats)}/></>}
      {slug==='skills'&&<Skills d={data.skills} role={role}/>}
      {slug==='salary'&&<Salary p={data.salary}/>}
      {slug==='gap'&&<Gap roles={data.stats.roles}/>}</>}
    <footer><strong>CareerLens</strong> · AI-Powered Job Market &amp; Skill Gap Analytics<br/>2015–2017 data adapted from <a href="https://www.kaggle.com/datasets/PromptCloudHQ/jobs-on-naukricom">PromptCloud’s Jobs on Naukri.com</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a></footer></main></>
}
createRoot(document.getElementById('root')).render(<App/>)

