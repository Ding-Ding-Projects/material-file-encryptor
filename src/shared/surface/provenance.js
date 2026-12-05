import { SurfaceElement, element, register } from './registry.js';
export function formatProvenance(provenance,language='en',timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const date = typeof provenance?.builtAt==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(provenance.builtAt) ? new Date(provenance.builtAt) : null;
  const valid=date && Number.isFinite(date.getTime());
  const version=typeof provenance?.version==='string' && provenance.version.trim() ? provenance.version.trim() : (language==='yue'?'無法取得版本':'Version unavailable');
  const updated=valid?new Intl.DateTimeFormat(language==='yue'?'zh-HK':'en-CA',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone}).format(date):language==='yue'?'無法取得建置時間':'Build time unavailable';
  return {version,updated,timeZone:valid?timeZone:null};
}
/** The short form under the navigation rail: "Version 0.2.0" over "Built 4 Dec 2026, 09:12". The full time with seconds and the
 * time zone stays in the tooltip and the accessible name, so the narrow rail never wraps a zone name across lines. */
export function shortProvenance(provenance,language='en',timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const full=formatProvenance(provenance,language,timeZone);
  const hasVersion=typeof provenance?.version==='string'&&provenance.version.trim();
  const version=hasVersion?(language==='yue'?`版本 ${full.version}`:`Version ${full.version}`):full.version;
  let built=full.updated;
  if(full.timeZone){const date=new Date(provenance.builtAt);const when=new Intl.DateTimeFormat(language==='yue'?'zh-HK':'en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone}).format(date);built=language==='yue'?`建置於 ${when}`:`Built ${when}`;}
  return {version,built,label:`${full.version} · ${full.updated}${full.timeZone?` (${full.timeZone})`:''}`};
}
export class BuildProvenance extends SurfaceElement {
  connectedCallback(){this.render();}
  set value(value){this.provenance=value;this.render();}
  render(){this.style(':host{display:block;width:80px;margin:0 auto;padding:0;text-align:center;font-size:11px;line-height:15px;color:var(--md-sys-color-on-surface-variant,currentColor)}.version{display:block;font-weight:600}');const p=shortProvenance(this.provenance,this.language);this.title=p.label;this.shadowRoot.append(element('span',{role:'status','aria-label':p.label},[element('span',{class:'version',text:p.version}),element('span',{text:p.built})]));}
}
register('mfe-build-provenance',BuildProvenance);
