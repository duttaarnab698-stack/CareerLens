import React,{useEffect,useState,useRef} from 'react'
import {request,Icon,number,Tags} from './ui'

function JobCard({job}){
  const [open,setOpen]=useState(false)
  const initials=job.company==='Unknown'?'·':job.company.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  const skills=job.extracted_skills.split('|').filter(Boolean)
  return <article className="panel job"><div className="company"><span className="avatar">{initials}</span><b>{job.company}</b></div>
    <h3>{job.job_title}</h3><ul className="facts">
      <li><Icon name="pin"/>{job.primary_location}</li><li><Icon name="brief"/>{job.min_years==null?'Experience unspecified':job.min_years+'–'+job.max_years+' years'}</li>
      <li><Icon name="money"/>{job.salary_mid_inr==null?'Comparable salary unavailable':'₹'+number(job.salary_mid_inr)+' annual midpoint'}</li>
    </ul><div className="job-bottom"><small>Posted {job.post_date||'· Date unavailable'}</small><button className="secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide details':'View details'}</button></div>
    {open&&<div className="details"><h4>Skills mentioned</h4><Tags items={skills}/><small>Archive record · {job.unique_id}</small></div>}</article>
}
export function Explorer({role,location,filters}){
  const [q,setQ]=useState(''),[fresh,setFresh]=useState(false),[offset,setOffset]=useState(0)
  const [data,setData]=useState(null),[error,setError]=useState('')
  useEffect(()=>setOffset(0),[role,location])
  useEffect(()=>{
    const controller=new AbortController()
    setError('');setData(null)
    const timer=setTimeout(()=>request('/api/jobs?'+new URLSearchParams({q,role,location,fresher:fresh,offset}),{signal:controller.signal})
      .then(setData).catch(e=>{if(!controller.signal.aborted)setError(e.message)}),180)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[q,role,location,fresh,offset])
  return <><section className="panel search-panel"><label>Search historical postings<span className="searchbox"><Icon name="search"/><input type="search" placeholder="Job title, company or skill" value={q} onChange={e=>{setQ(e.target.value);setOffset(0)}}/></span></label>
    {filters}<label className="check"><input type="checkbox" checked={fresh} onChange={e=>{setFresh(e.target.checked);setOffset(0)}}/>Fresher eligible</label></section>
    <section className="match-callout"><span className="tile"><Icon name="upload"/></span><div><b>Find postings that match your skills</b><p>Compare a résumé or skill list with a historical role profile.</p></div><a className="button" href="#gap">Match my skills</a></section>
    {error?<p role="alert">{error}</p>:!data?<p role="status">Searching the archive…</p>:<><div className="section-title"><h2>{number(data.total)} matching postings</h2>{data.total>0&&<small>{number(offset+1)}–{number(offset+data.items.length)} of {number(data.total)}</small>}</div>
    {data.total?<div className="jobs-grid">{data.items.map(job=><JobCard job={job} key={job.unique_id}/>)}</div>:<p className="panel">Try a broader search or change the filters.</p>}
    <div className="pager"><button className="secondary" disabled={!offset} onClick={()=>setOffset(offset-20)}>Previous</button><button disabled={offset+20>=data.total} onClick={()=>setOffset(offset+20)}>Next</button></div></>}</>
}

export function Gap({roles}){
  const [file,setFile]=useState(null),[drag,setDrag]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const input=useRef(null)
  function reset(){setResult(null);setError('')}
  function choose(f){
    reset()
    if(f&&(!/\.pdf$/i.test(f.name)||f.size>5000000)){setFile(null);setError('Choose a PDF of 5 MB or less.');input.current.value='';return}
    setFile(f||null)
  }
  async function submit(e){
    e.preventDefault()
    const body=new FormData(e.currentTarget)
    if(file)body.set('resume',file)
    reset();setBusy(true)
    try{setResult(await request('/api/skill-gap',{method:'POST',body}))}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <><div className="gap-grid"><form className="panel" onSubmit={submit}><h2>Your profile</h2><fieldset disabled={busy}>
    <label>Target role<select name="role" onChange={reset}>{roles.filter(r=>r!=='Other').map(r=><option key={r}>{r}</option>)}</select></label>
    <label>Manual skills<textarea name="skills" placeholder="SQL, Excel, requirements gathering…" onChange={reset}/></label>
    <label className={'drop '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();if(!busy)setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(!busy)choose(e.dataTransfer.files[0])}}>
      <Icon name="upload"/><b>{file?file.name:'Drop a résumé or browse files'}</b><small>Selectable-text PDF · Up to 5 MB</small><input aria-label="Résumé PDF" ref={input} type="file" accept=".pdf,application/pdf" onChange={e=>choose(e.target.files[0])}/></label>
    {file&&<button type="button" className="secondary" onClick={()=>{choose(null);input.current.value=''}}>Remove file</button>}
    {error&&<p role="alert">{error}</p>}<button>{busy?'Analyzing…':'Analyze skills'}</button></fieldset></form>
    <section className="panel coverage" aria-live="polite"><h2>Role skill coverage</h2><div className="ring" style={{'--coverage':(result?.match??0)+'%'}}><b>{result?.match!=null?result.match+'%':'—'}</b></div>
    <p>{result?result.existing.length+' of '+result.target_size+' profile skills matched across '+number(result.cohort)+' historical postings.':'Analyze your skills to see how many of the target role’s most frequently mentioned skills you cover.'}</p>
    {result&&<><h4>Matched skills</h4><Tags items={result.existing} tone="green"/><h4>Missing skills</h4><Tags items={result.missing} tone="amber"/><h4>All recognized skills</h4><Tags items={result.recognized}/></>}</section></div>
    {result&&<div className="grid"><section className="panel"><h2>Learning priorities</h2><p>Missing skills ranked by mentions in this track.</p>{result.learning.length?<ol className="priorities">{result.learning.map(x=><li key={x.skill}><b>{x.skill}</b><small>{number(x.postings)} postings</small></li>)}</ol>:<p>All profile skills matched.</p>}</section>
    <section className="panel"><h2>Historical job matches</h2>{result.recommendations.map((x,i)=><article className="rec" key={i}><h3>{x.title}</h3><p>{x.company} · {x.location}</p><Tags items={x.shared} tone="green"/><small>Cosine similarity · {x.similarity.toFixed(3)}</small></article>)}{!result.recommendations.length&&<p>No historical posting shares a recognized skill.</p>}</section></div>}</>
}

