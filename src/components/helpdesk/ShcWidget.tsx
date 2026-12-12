"use client";

import {useEffect,useRef,useState} from "react";
import styles from "./ShcWidget.module.css";
import {useSiteReady} from "@/lib/site-ready";

// The Projects card embeds the real Ask SHC site, so the interface, privacy notice,
// answers and daily allowance are exactly those of shc.gihyunkim.com.
const site=(process.env.NEXT_PUBLIC_SHC_ENDPOINT||"https://shc.gihyunkim.com").replace(/\/$/,"")+"/";

function Icon({name}:{name:"chat"|"close"|"expand"|"collapse"|"external"}){
 const paths={chat:<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,expand:<><path d="M14 3h7v7M10 21H3v-7M21 3l-8 8M3 21l8-8"/></>,collapse:<><path d="M21 3l-7 7M14 3v7h7M3 21l7-7M3 14h7v7"/></>,external:<><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></>};
 return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function ShcWidget(){
 const siteReady=useSiteReady();
 const [open,setOpen]=useState(false),[expanded,setExpanded]=useState(false),[loaded,setLoaded]=useState(false);
 const launcher=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  if(!open)return;
  heading.current?.focus();
  const onKey=(e:KeyboardEvent)=>{if(e.key!=="Escape")return;if(expanded)setExpanded(false);else{setOpen(false);launcher.current?.focus();}};
  window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);
 },[open,expanded]);
 useEffect(()=>{
  if(!expanded)return;
  const previous=document.body.style.overflow;document.body.style.overflow="hidden";
  return()=>{document.body.style.overflow=previous;};
 },[expanded]);
 function close(){setExpanded(false);setOpen(false);launcher.current?.focus();}
 if(!siteReady)return null;
 return <div className={`${styles.root} ${expanded?styles.maximized:""}`} data-lenis-prevent>
 <button type="button" className={styles.backdrop} aria-label="Return to compact chat" tabIndex={-1} aria-hidden={!expanded} onClick={()=>setExpanded(false)}/>
 {open&&<section id="shc-widget-panel" className={`${styles.panel} ${expanded?styles.expanded:""}`} role="dialog" aria-modal={expanded} aria-labelledby="shc-widget-heading">
  <div className={styles.chatMain}>
   <header className={styles.header}>
    <span className={styles.mark}><Icon name="chat"/></span>
    <div><h2 id="shc-widget-heading" ref={heading} tabIndex={-1}>Ask SHC</h2><p>Shun Hing College · Student help desk</p></div>
    <div className={styles.tools}>
     <a href={site} target="_blank" rel="noopener noreferrer" aria-label="Open Ask SHC in a new tab" title="Open in a new tab"><Icon name="external"/></a>
     <button type="button" aria-label={expanded?"Collapse chat":"Expand chat"} title={expanded?"Collapse":"Expand"} onClick={()=>setExpanded(v=>!v)}><Icon name={expanded?"collapse":"expand"}/></button>
     <button type="button" aria-label="Close Ask SHC" title="Close" onClick={close}><Icon name="close"/></button>
    </div>
   </header>
   <div className={styles.frameWrap}>
    {!loaded&&<p className={styles.frameLoading} role="status">Loading Ask SHC…</p>}
    <iframe className={styles.frame} src={site} title="Ask SHC, Shun Hing College student help desk" referrerPolicy="no-referrer" allow="clipboard-write" onLoad={()=>setLoaded(true)}/>
   </div>
  </div>
 </section>}
 <button ref={launcher} type="button" className={styles.launcher} aria-label={open?"Close Ask SHC":"Open Ask SHC"} aria-expanded={open} aria-controls="shc-widget-panel" tabIndex={expanded?-1:0} aria-hidden={expanded} onClick={()=>open?close():setOpen(true)}><Icon name={open?"close":"chat"}/>{!open&&<span>Ask SHC</span>}</button>
 </div>;
}
