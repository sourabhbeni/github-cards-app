// Shared logic for Cloudflare Worker + Oracle Docker (Node). No dependencies.
// Store interface: { get(key)->Promise<string|null>, set(key,value)->Promise<void> }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => n == null || Number.isNaN(+n) ? '—' : (+n).toLocaleString('en-US');
const dayMs = 864e5;
const isoDay = d => new Date(d).toISOString().slice(0,10);

function shell(w,h,title,body,sub=''){
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121A2A"/><stop offset=".55" stop-color="#0B0F17"/><stop offset="1" stop-color="#080B11"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".14"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".05"/><stop offset="1" stop-color="#ffffff" stop-opacity=".02"/></linearGradient>
<linearGradient id="mint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#06B6D4"/></linearGradient>
<filter id="blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="34"/></filter>
<style>text{font-family:ui-rounded,system-ui,-apple-system,'Segoe UI',sans-serif;fill:#F5F7FA}.muted{fill:#9AA7B8}.small{font-size:13px}.label{font-size:13px;fill:#9AA7B8;letter-spacing:.08em}.big{font-size:40px;font-weight:800}.title{font-size:20px;font-weight:800}.num{font-size:20px;font-weight:800}</style>
</defs>
<rect width="${w}" height="${h}" rx="20" fill="url(#bg)"/>
<circle cx="${w*.12}" cy="0" r="110" fill="#2563EB" opacity=".15" filter="url(#blur)"><animate attributeName="cx" values="${w*.12};${w*.22};${w*.12}" dur="26s" repeatCount="indefinite"/></circle>
<circle cx="${w*.92}" cy="${h*.15}" r="100" fill="#06B6D4" opacity=".15" filter="url(#blur)"><animate attributeName="cy" values="${h*.15};${h*.35};${h*.15}" dur="30s" repeatCount="indefinite"/></circle>
<circle cx="${w*.08}" cy="${h}" r="90" fill="#7C3AED" opacity=".16" filter="url(#blur)"/>
<rect x="8" y="8" width="${w-16}" height="${h-16}" rx="16" fill="url(#glass)" stroke="#ffffff" stroke-opacity=".16"/>
<path d="M24 9 H${w-24}" stroke="#ffffff" stroke-opacity=".45" stroke-linecap="round"/>
<text x="24" y="38" class="title">${esc(title)}</text>
${sub?`<text x="24" y="58" class="small muted">${esc(sub)}</text>`:''}
${body}</svg>`;
}
const statBox=(x,y,label,value)=>{const v=String(value??'—');const shown=v.replace(/,(?=\S)/g,', ');const cls=v.length>11?'small':'num';const weight=v.length>11?' font-weight="800" textLength="118" lengthAdjust="spacingAndGlyphs"':'';return `<g><rect x="${x}" y="${y}" width="150" height="72" rx="14" fill="#ffffff" fill-opacity=".06" stroke="#ffffff" stroke-opacity=".12"/><text x="${x+16}" y="${y+26}" class="label">${esc(label)}</text><text x="${x+16}" y="${y+56}" class="${cls}"${weight}>${esc(shown)}</text></g>`;};

export const render = {
  views:(user,count)=>shell(420,124,'Profile views',`<text x="24" y="108" class="big">${fmt(count)}</text><text x="96" y="108" class="small muted">total views</text><circle cx="380" cy="88" r="7" fill="#34D399"><animate attributeName="opacity" values="1;.25;1" dur="2s" repeatCount="indefinite"/></circle>`,`@${user} · self-hosted counter`),
  stats:(user,d)=>shell(700,250,`${user} · GitHub stats`,[
    statBox(24,80,'REPOSITORIES',fmt(d?.user?.public_repos)),statBox(190,80,'TOTAL STARS',fmt(d?.stars)),
    statBox(356,80,'FOLLOWERS',fmt(d?.user?.followers)),statBox(522,80,'FOLLOWING',fmt(d?.user?.following)),
    statBox(24,164,'FORKS',fmt(d?.forks)),statBox(190,164,'SINCE',d?.user?.created_at?new Date(d.user.created_at).getFullYear():'—'),
    statBox(356,164,'LOCATION',d?.user?.location||'—'),statBox(522,164,'PUBLIC GISTS',fmt(d?.user?.public_gists))
  ].join(''),'liquid glass · self-hosted, no third-party card service'),
  langs:(user,d)=>{
    const rows=(d?.langs||[]).slice(0,5); const max=rows[0]?.pct||1;
    const body=rows.length?rows.map((l,i)=>`<g><text x="24" y="${96+i*34}" class="small">${esc(l.name)}</text><rect x="150" y="${84+i*34}" width="360" height="12" rx="6" fill="#ffffff" fill-opacity=".10"/><rect x="150" y="${84+i*34}" width="${Math.max(14,360*l.pct/max)}" height="12" rx="6" fill="url(#mint)"><animate attributeName="width" from="0" to="${Math.max(14,360*l.pct/max)}" dur=".9s" fill="freeze"/></rect><text x="526" y="${96+i*34}" class="small muted">${l.pct.toFixed(1)}%</text></g>`).join('')
      :`<text x="24" y="110" class="small muted">Language data warming up — refresh shortly.</text>`;
    return shell(620,280,'Top languages',body,`@${user} · weighted by repository size`);
  },
  streak:(user,d)=>shell(700,230,'Contribution streak',[
    statBox(24,86,'TOTAL',fmt(d?.streak?.total)),statBox(190,86,'CURRENT STREAK',d?.streak?`${d.streak.current} days`:'—'),
    statBox(356,86,'LONGEST',d?.streak?`${d.streak.longest} days`:'—'),statBox(522,86,'SOURCE',d?.streak?.source||'—'),
    `<text x="24" y="196" class="small muted">${d?.streak?.source==='events'?'Approximate from recent public push events. Set GITHUB_TOKEN for exact contribution calendar.':'Exact contribution calendar via GitHub GraphQL.'}</text>`
  ].join(''),`@${user}`),
  trophy:(user,d)=>{
    const tiers=[[1000,'SSS'],[500,'SS'],[200,'S'],[100,'AAA'],[50,'AA'],[20,'A'],[10,'B'],[1,'C']];
    const tier=v=>v==null?'—':(tiers.find(([t])=>v>=t)?.[1]||'C');
    const items=[['Stars',d?.stars],['Followers',d?.user?.followers],['Repos',d?.user?.public_repos],['Forks',d?.forks],['Years',d?.user?.created_at?Math.max(1,new Date().getFullYear()-new Date(d.user.created_at).getFullYear()):null],['Contributions',d?.streak?.total]];
    return shell(700,240,'Trophies',items.map(([label,v],i)=>{
      const x=24+i*110;return `<g><circle cx="${x+46}" cy="116" r="38" fill="#ffffff" fill-opacity=".07" stroke="url(#mint)" stroke-width="2"/><text x="${x+46}" y="124" text-anchor="middle" class="num">${tier(v)}</text><text x="${x+46}" y="178" text-anchor="middle" class="small muted">${esc(label)}</text><text x="${x+46}" y="198" text-anchor="middle" class="small">${fmt(v)}</text></g>`;
    }).join(''),`@${user} · self-hosted tiers`);
  },
  activity:(user,d)=>{
    const rows=(d?.repos||[]).slice(0,5);
    return shell(700,280,'Recent activity',rows.length?rows.map((r,i)=>`<g><circle cx="34" cy="${92+i*36}" r="5" fill="#34D399"/><text x="52" y="${98+i*36}" class="small" font-weight="700">${esc(r.name)}</text><text x="330" y="${98+i*36}" class="small muted">${esc(r.language||'—')} · ${fmt(r.stargazers_count)} star${r.stargazers_count===1?'':'s'}</text><text x="540" y="${98+i*36}" class="small muted">${esc(isoDay(r.pushed_at))}</text></g>`).join('')
      :`<text x="24" y="110" class="small muted">Activity warming up — refresh shortly.</text>`,`@${user} · recently pushed public repositories`);
  },
  weather:(w,cfg={})=>shell(520,176,cfg.city||'Weather',`
    <text x="24" y="122" class="big">${w?Math.round(w.temp)+'°F':'—'}</text>
    <text x="170" y="100" class="num">${esc(w?.label||'Weather warming up')}</text>
    <text x="170" y="126" class="small muted">Feels ${w?Math.round(w.feels)+'°F':'—'} · humidity ${w?fmt(w.humidity)+'%':'—'} · wind ${w?Math.round(w.wind)+' mph':'—'}</text>
    <circle cx="456" cy="88" r="26" fill="#FACC15" opacity=".85"><animate attributeName="r" values="24;28;24" dur="4s" repeatCount="indefinite"/></circle>`,
    'Open-Meteo · no API key'),
  hero:(user,cfg={},d=null)=>shell(860,300,cfg.title||`Hi, I'm ${d?.user?.name||user}`,`
    <rect x="520" y="48" width="290" height="220" rx="18" fill="#ffffff" fill-opacity=".06" stroke="#ffffff" stroke-opacity=".14"/>
    <rect x="556" y="92" width="160" height="104" rx="10" fill="#0B1220" stroke="#34D399" stroke-opacity=".5"/>
    ${[0,1,2,3].map(i=>`<rect x="570" y="${108+i*20}" width="${110-i*14}" height="7" rx="3.5" fill="${i%2?'#06B6D4':'#34D399'}"><animate attributeName="width" values="20;${110-i*14};20" dur="${2.4+i*.5}s" repeatCount="indefinite"/></rect>`).join('')}
    <rect x="540" y="214" width="250" height="10" rx="5" fill="#ffffff" fill-opacity=".18"/>
    <circle cx="766" cy="92" r="18" fill="#FACC15" opacity=".8"><animate attributeName="opacity" values=".55;.95;.55" dur="3s" repeatCount="indefinite"/></circle>
    <g transform="translate(702,162) scale(1.6)"><g>
      <rect x="38" y="34" width="10" height="26" rx="2" fill="#F59E0B"><animateTransform attributeName="transform" type="rotate" values="-7 38 60;11 38 60;-7 38 60" dur="1.8s" repeatCount="indefinite"/></rect>
      <rect x="0" y="18" width="44" height="30" rx="2" fill="#FBBF24"/><rect x="2" y="2" width="10" height="14" rx="2" fill="#FBBF24"/><rect x="30" y="2" width="10" height="14" rx="2" fill="#FBBF24"/>
      <rect x="9" y="24" width="7" height="9" rx="2" fill="#111827"/><rect x="27" y="24" width="7" height="9" rx="2" fill="#111827"/>
      <rect x="19" y="34" width="6" height="4" rx="2" fill="#F472B6"/><rect x="6" y="48" width="9" height="8" rx="2" fill="#F59E0B"/><rect x="29" y="48" width="9" height="8" rx="2" fill="#F59E0B"/>
    </g></g>
    <text x="24" y="104" class="small muted">${esc(cfg.subtitle||d?.user?.bio||[d?.user?.company,d?.user?.location].filter(Boolean).join(' · ')||'Building in public')}</text>
    <text x="24" y="148" class="num">${esc(cfg.tagline||(d?.user?.location?`Based in ${d.user.location}`:'Self-hosted profile cards.'))}</text>
    <text x="24" y="190" class="small muted">${esc(cfg.skills||((d?.langs||[]).slice(0,4).map(l=>l.name).join(' · '))||'Open source')}</text>
    <rect x="24" y="222" width="190" height="40" rx="20" fill="url(#mint)"/><text x="119" y="248" text-anchor="middle" class="small" font-weight="800" fill="#06281D">${esc(cfg.site||(d?.user?.blog?String(d.user.blog).replace(/^https?:\/\//,'').replace(/\/$/,''):'github.com/'+user))}</text>`,
    `@${user} · tiny room, self-hosted`),

  room:(user,d,w,cfg={})=>{
    const label=w?.label||'Weather warming up';
    const low=label.toLowerCase();
    const rainy=/rain|drizzle|shower|thunder/.test(low), snowy=/snow/.test(low), foggy=/fog/.test(low);
    const cloudy=rainy||snowy||foggy||/cloud|overcast/.test(low);
    const trunc=(t,n)=>{t=String(t??'');return t.length>n?t.slice(0,n-1)+'…':t;};
    const rows=(d?.repos||[]).slice(0,5);
    const cloud=(x,y,sc,op,dur)=>`<g transform="translate(${x},${y}) scale(${sc})" opacity="${op}"><g fill="#E2E8F0"><ellipse cx="0" cy="0" rx="34" ry="16"/><ellipse cx="-24" cy="6" rx="24" ry="12"/><ellipse cx="24" cy="6" rx="26" ry="13"/><animateTransform attributeName="transform" type="translate" values="0 0;14 0;0 0" dur="${dur}s" repeatCount="indefinite"/></g></g>`;
    const drops=rainy?[0,1,2,3,4,5].map(i=>`<line x1="${70+i*34}" y1="150" x2="${62+i*34}" y2="172" stroke="#7DD3FC" stroke-width="3" stroke-linecap="round" opacity=".8"><animate attributeName="opacity" values=".15;.9;.15" dur="${1.1+i*.17}s" repeatCount="indefinite"/></line>`).join(''):'';
    const flakes=snowy?[0,1,2,3,4,5].map(i=>`<circle cx="${66+i*36}" cy="${146+(i%3)*18}" r="4" fill="#F8FAFC" opacity=".9"><animate attributeName="cy" values="${146+(i%3)*18};${196+(i%3)*10};${146+(i%3)*18}" dur="${3+i*.4}s" repeatCount="indefinite"/></circle>`).join(''):'';
    const monitorRows=rows.length?rows.map((r,i)=>`<g><circle cx="356" cy="${148+i*34}" r="5" fill="#34D399"/><text x="370" y="${144+i*34}" font-size="15" font-weight="700">${esc(trunc(r.name,24))}</text><text x="370" y="${160+i*34}" font-size="11" class="muted">${esc(trunc(r.language||'—',16))} · ${fmt(r.stargazers_count)} star${r.stargazers_count===1?'':'s'} · ${esc(isoDay(r.pushed_at))}</text></g>`).join('')
      :`<text x="356" y="160" class="small muted">Activity warming up — refresh shortly.</text>`;
    // Mini contribution heatmap: last 26 weeks (Sun-aligned) on the monitor.
    const contrib=d?.contributions||d?.streak||null;
    const counts=new Map((contrib?.days||[]).map(x=>[x.date,x.count||0]));
    const todayUtc=new Date(isoDay(Date.now())+'T00:00:00Z');
    const heatStart=new Date(todayUtc-(todayUtc.getUTCDay()+25*7)*dayMs);
    const heatColor=c=>c<=0?'#ffffff':c===1?'#134E4A':c<=3?'#0F766E':c<=6?'#14B8A6':'#34D399';
    const heatCells=Array.from({length:26*7},(_,i)=>{
      const date=new Date(heatStart.getTime()+Math.floor(i/7)*7*dayMs+(i%7)*dayMs);
      const key=isoDay(date), future=date>todayUtc, c=counts.get(key)||0;
      const x=368+Math.floor(i/7)*10, y=340+(i%7)*10;
      return `<rect data-date="${key}" x="${x}" y="${y}" width="8" height="8" rx="2" fill="${heatColor(c)}" fill-opacity="${future?.04:c<=0?.08:1}"><title>${key}: ${c} contribution${c===1?'':'s'}</title></rect>`;
    }).join('');
    const contribLabel=!contrib?'warming up':contrib.source==='calendar'?'exact calendar':'approx. public pushes';
    const contribHead=`<line x1="342" y1="308" x2="656" y2="308" stroke="#ffffff" stroke-opacity=".12"/>
    <text x="356" y="328" font-size="13" font-weight="800">Contributions</text>
    <text x="646" y="328" text-anchor="end" font-size="11" class="muted">${fmt(contrib?.total)} total · ${contrib?contrib.current+'d streak':'— streak'}</text>
    ${heatCells}
    <text x="356" y="420" font-size="10" class="muted">last 26 weeks · ${contribLabel}</text>
    <text x="646" y="420" text-anchor="end" font-size="10" class="muted">less → more</text>`;
    return shell(700,560,'The room',`
    <rect x="24" y="446" width="652" height="98" rx="14" fill="#1E293B" opacity=".55"/>
    <line x1="24" y1="446" x2="676" y2="446" stroke="#ffffff" stroke-opacity=".14"/>
    <ellipse cx="170" cy="532" rx="118" ry="16" fill="#7C3AED" opacity=".22"/>
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cloudy?'#334155':'#1D4ED8'}"/><stop offset="1" stop-color="${cloudy?'#64748B':'#38BDF8'}"/></linearGradient>
    <clipPath id="winClip"><rect x="40" y="82" width="232" height="226" rx="12"/></clipPath></defs>
    <rect x="32" y="74" width="248" height="242" rx="16" fill="#0F172A" stroke="#ffffff" stroke-opacity=".28" stroke-width="2"/>
    <g clip-path="url(#winClip)">
      <rect x="40" y="82" width="232" height="226" fill="url(#sky)"/>
      ${cloudy?'':`<circle cx="222" cy="126" r="26" fill="#FACC15"><animate attributeName="r" values="24;28;24" dur="4s" repeatCount="indefinite"/></circle>`}
      ${cloud(112,124,.85,cloudy?.95:.75,16)}${cloud(196,158,.62,cloudy?.85:.55,21)}
      ${drops}${flakes}
      ${foggy?'<rect x="40" y="150" width="232" height="90" fill="#CBD5E1" opacity=".28"/>':''}
      <path d="M40 268 Q110 232 168 262 T272 256 V308 H40 Z" fill="#14532D" opacity=".75"/>
      <rect x="40" y="82" width="232" height="226" fill="#ffffff" opacity=".05"/>
    </g>
    <line x1="156" y1="82" x2="156" y2="308" stroke="#0F172A" stroke-width="7" opacity=".65"/>
    <line x1="40" y1="195" x2="272" y2="195" stroke="#0F172A" stroke-width="7" opacity=".65"/>
    <rect x="24" y="314" width="264" height="12" rx="6" fill="#ffffff" fill-opacity=".20"/>
    <text x="52" y="248" font-size="44" font-weight="800">${w?Math.round(w.temp)+'°F':'—'}</text>
    <text x="52" y="276" font-size="17" font-weight="700">${esc(trunc(label,20))}</text>
    <text x="52" y="298" font-size="11" fill="#E2E8F0">${esc(trunc((cfg.city||'Local').split(',')[0],14))} · feels ${w?Math.round(w.feels)+'°':'—'} · ${w?fmt(w.humidity)+'%':'—'} · ${w?Math.round(w.wind)+' mph':'—'}</text>
    <rect x="40" y="352" width="224" height="10" rx="5" fill="#92400E" opacity=".8"/>
    ${[0,1,2,3,4].map(i=>`<rect x="${56+i*24}" y="${316+(i%3)*4}" width="16" height="${36-(i%3)*4}" rx="3" fill="${['#2563EB','#06B6D4','#7C3AED','#34D399','#F59E0B'][i]}" opacity=".85"/>`).join('')}
    <path d="M216 352 q-16-34 4-52 q4 26 14 34 q10-22 24-28 q-2 30-16 46 Z" fill="#22C55E" opacity=".8"/>
    <path d="M206 352 h48 l-7 30 h-34 Z" fill="#B45309"/>
    <rect x="330" y="82" width="338" height="352" rx="16" fill="#020617" stroke="#34D399" stroke-opacity=".45" stroke-width="2"/>
    <rect x="342" y="94" width="314" height="328" rx="10" fill="#0B1220"/>
    <circle cx="362" cy="114" r="5" fill="#F87171"/><circle cx="380" cy="114" r="5" fill="#FACC15"/><circle cx="398" cy="114" r="5" fill="#34D399"/>
    <text x="416" y="120" font-size="15" font-weight="800">Recent activity</text>
    <line x1="342" y1="130" x2="656" y2="130" stroke="#ffffff" stroke-opacity=".12"/>
    ${monitorRows}
    ${contribHead}
    <rect x="478" y="434" width="42" height="24" fill="#334155"/>
    <rect x="438" y="456" width="122" height="10" rx="5" fill="#475569"/>
    <rect x="306" y="466" width="382" height="14" rx="7" fill="#92400E" opacity=".85"/>
    <rect x="330" y="480" width="14" height="52" fill="#78350F"/><rect x="654" y="480" width="14" height="52" fill="#78350F"/>
    <rect x="420" y="490" width="160" height="12" rx="6" fill="#1F2937" stroke="#ffffff" stroke-opacity=".18"/>
    <circle cx="646" cy="64" r="7" fill="#FACC15" opacity=".9"><animate attributeName="opacity" values=".5;1;.5" dur="3s" repeatCount="indefinite"/></circle>
    <path d="M646 71 L622 118 H670 Z" fill="#FACC15" opacity=".10"/>
    <g transform="translate(96,438) scale(1.55)"><g>
      <rect x="38" y="34" width="10" height="26" rx="2" fill="#F59E0B"><animateTransform attributeName="transform" type="rotate" values="-7 38 60;11 38 60;-7 38 60" dur="1.8s" repeatCount="indefinite"/></rect>
      <rect x="0" y="18" width="44" height="30" rx="2" fill="#FBBF24"/><rect x="2" y="2" width="10" height="14" rx="2" fill="#FBBF24"/><rect x="30" y="2" width="10" height="14" rx="2" fill="#FBBF24"/>
      <rect x="4" y="5" width="5" height="7" rx="2" fill="#FDE68A"/><rect x="33" y="5" width="5" height="7" rx="2" fill="#FDE68A"/>
      <rect x="9" y="24" width="7" height="9" rx="2" fill="#111827"><animate attributeName="height" values="9;9;1;9" dur="4.4s" repeatCount="indefinite"/></rect>
      <rect x="27" y="24" width="7" height="9" rx="2" fill="#111827"><animate attributeName="height" values="9;9;1;9" dur="4.4s" repeatCount="indefinite"/></rect>
      <rect x="19" y="34" width="6" height="4" rx="2" fill="#F472B6"/><rect x="6" y="48" width="9" height="8" rx="2" fill="#F59E0B"/><rect x="29" y="48" width="9" height="8" rx="2" fill="#F59E0B"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 -2.5;0 0" dur="5s" repeatCount="indefinite"/>
    </g></g>
    <text x="40" y="416" class="small muted">weather outside · GitHub inside</text>`,
    `@${user} · ${esc(cfg.city||'Local weather')} outside, GitHub inside`);
  },
  cat:(user)=>shell(700,200,'Pixel cat says hi',`
    <text x="40" y="112" class="num">Self-hosted. No $12/mo.</text>
    <text x="40" y="142" class="small muted">Animated SVG, served by GitHub.</text>
    <ellipse cx="520" cy="172" rx="86" ry="12" fill="#000000" opacity=".35"/>
    <g transform="translate(462,40) scale(2.3)"><g>
      <rect x="38" y="34" width="10" height="26" rx="2" fill="#F59E0B"><animateTransform attributeName="transform" type="rotate" values="-7 38 60;11 38 60;-7 38 60" dur="1.8s" repeatCount="indefinite"/></rect>
      <rect x="0" y="18" width="44" height="30" rx="2" fill="#FBBF24"/><rect x="2" y="2" width="10" height="14" rx="2" fill="#FBBF24"/><rect x="30" y="2" width="10" height="14" rx="2" fill="#FBBF24"/>
      <rect x="4" y="5" width="5" height="7" rx="2" fill="#FDE68A"/><rect x="33" y="5" width="5" height="7" rx="2" fill="#FDE68A"/>
      <rect x="9" y="24" width="7" height="9" rx="2" fill="#111827"><animate attributeName="height" values="9;9;1;9" dur="4.4s" repeatCount="indefinite"/></rect>
      <rect x="27" y="24" width="7" height="9" rx="2" fill="#111827"><animate attributeName="height" values="9;9;1;9" dur="4.4s" repeatCount="indefinite"/></rect>
      <rect x="19" y="34" width="6" height="4" rx="2" fill="#F472B6"/><rect x="6" y="48" width="9" height="8" rx="2" fill="#F59E0B"/><rect x="29" y="48" width="9" height="8" rx="2" fill="#F59E0B"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 -2.5;0 0" dur="5s" repeatCount="indefinite"/>
    </g></g>
    <rect x="586" y="44" width="64" height="36" rx="16" fill="#ffffff" fill-opacity=".10" stroke="#ffffff" stroke-opacity=".18"/>
    <text x="618" y="68" text-anchor="middle" class="small" font-weight="800">hi!</text>`,
    `@${user} · self-hosted`),
};

function streakFromDays(days,total,source){
  const set=new Set(days); let longest=0,run=0,prev=null;
  for(const d of [...set].sort()){ run=(prev&&Date.parse(d)-Date.parse(prev)===dayMs)?run+1:1; longest=Math.max(longest,run); prev=d; }
  let cursor=new Date(); if(!set.has(isoDay(cursor))) cursor=new Date(Date.now()-dayMs);
  let current=0; while(set.has(isoDay(cursor))){current++;cursor=new Date(cursor-dayMs);}
  return {total,current,longest,source};
}
// counts: Map<isoDay,number>. Returns streak fields + per-day counts for the
// room heatmap. source 'calendar' = exact GraphQL, 'events' = approx pushes.
function contributionsFromCounts(counts,total,source){
  const days=[...counts].filter(([,c])=>c>0).map(([date])=>date);
  return {...streakFromDays(days,total,source),
    days:[...counts].map(([date,count])=>({date,count})).sort((a,b)=>a.date<b.date?-1:1),
    approx:source!=='calendar'};
}
async function gh(fetchFn,env,path){
  const r=await fetchFn(`https://api.github.com${path}`,{headers:{accept:'application/vnd.github+json','user-agent':'github-cards-app',...(env.GITHUB_TOKEN?{authorization:`Bearer ${env.GITHUB_TOKEN}`}:{})}});
  if(!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}
async function fetchGitHub(fetchFn,env,user){
  const [profile,repos,events]=await Promise.all([
    gh(fetchFn,env,`/users/${encodeURIComponent(user)}`),
    gh(fetchFn,env,`/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed&type=owner`),
    gh(fetchFn,env,`/users/${encodeURIComponent(user)}/events/public?per_page=100`).catch(()=>[]),
  ]);
  const own=repos.filter(r=>!r.fork);
  const langMap=new Map();
  for(const r of own) if(r.language) langMap.set(r.language,(langMap.get(r.language)||0)+Math.max(1,r.size||1));
  const langTotal=[...langMap.values()].reduce((a,b)=>a+b,0)||1;
  let contributions;
  if(env.GITHUB_TOKEN){
    try{
      const q=`query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
      const r=await fetchFn('https://api.github.com/graphql',{method:'POST',headers:{authorization:`Bearer ${env.GITHUB_TOKEN}`,'content-type':'application/json','user-agent':'github-cards-app'},body:JSON.stringify({query:q,variables:{login:user}})});
      if(!r.ok) throw new Error('graphql');
      const cal=(await r.json())?.data?.user?.contributionsCollection?.contributionCalendar;
      if(!cal) throw new Error('graphql empty');
      const counts=new Map(cal.weeks.flatMap(w=>w.contributionDays).map(d=>[d.date,d.contributionCount||0]));
      contributions=contributionsFromCounts(counts,cal.totalContributions,'calendar');
    }catch{ /* fall through to events */ }
  }
  if(!contributions){
    // No token: approximate from recent public push events, counting commits
    // per push (payload.size, else commits array, else 1). Labelled approx.
    const counts=new Map(); let total=0;
    for(const e of (events||[]).filter(e=>e.type==='PushEvent')){
      const n=e.payload?.size??e.payload?.commits?.length??1;
      const day=isoDay(e.created_at);
      counts.set(day,(counts.get(day)||0)+n); total+=n;
    }
    contributions=contributionsFromCounts(counts,total,'events');
  }
  return {user:profile,repos:repos.slice(0,10),stars:own.reduce((a,r)=>a+(r.stargazers_count||0),0),
    forks:own.reduce((a,r)=>a+(r.forks_count||0),0),
    langs:[...langMap].map(([name,v])=>({name,pct:v/langTotal*100})).sort((a,b)=>b.pct-a.pct),
    streak:contributions,contributions};
}
const WMO={0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Fog',51:'Drizzle',53:'Drizzle',55:'Drizzle',61:'Rain',63:'Rain',65:'Heavy rain',71:'Snow',73:'Snow',75:'Snow',80:'Showers',81:'Showers',82:'Heavy showers',95:'Thunderstorm'};
async function fetchWeather(fetchFn,env={}){
  if(!env.WEATHER_LAT||!env.WEATHER_LON) throw new Error('WEATHER_LAT/WEATHER_LON not configured');
  const lat=env.WEATHER_LAT, lon=env.WEATHER_LON, tz=encodeURIComponent(env.WEATHER_TZ||'auto');
  const u=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${tz}`;
  const r=await fetchFn(u); if(!r.ok) throw new Error(`weather ${r.status}`);
  const c=(await r.json()).current;
  return {temp:c.temperature_2m,feels:c.apparent_temperature,humidity:c.relative_humidity_2m,wind:c.wind_speed_10m,label:WMO[c.weather_code]||'Local weather'};
}
async function cached(store,key,ttlSec,loader){
  let stale=null;
  try{ const raw=await store.get(key); if(raw){ stale=JSON.parse(raw); if(Date.now()-stale.ts<ttlSec*1000) return {data:stale.data,state:'cache'}; } }catch{}
  try{ const data=await loader(); try{await store.set(key,JSON.stringify({ts:Date.now(),data}));}catch{} return {data,state:'live'}; }
  catch(e){ if(stale) return {data:stale.data,state:'stale'}; return {data:null,state:'placeholder',error:String(e.message||e)}; }
}
// Camo-friendly: exact image content-type, explicit Content-Length (no
// chunked/streamed body), public cache headers, HEAD = headers only.
const svgResponse=(svg,{cache=1800,state,head=false}={})=>new Response(head?null:svg,{headers:{
  'content-type':'image/svg+xml',
  'content-length':String(new TextEncoder().encode(svg).length),
  'cache-control':cache?`public, max-age=${cache}, s-maxage=${cache}, stale-while-revalidate=86400`:'public, max-age=0, must-revalidate',
  ...(state?{'x-data-state':state}:{}),'x-content-type-options':'nosniff'}});

export async function handle(request,env={},store,fetchFn=globalThis.fetch){
  const url=new URL(request.url);
  const defaultUser=(env.DEFAULT_USER||'octocat').replace(/[^A-Za-z0-9-]/g,'')||'octocat';
  const user=(url.searchParams.get('username')||defaultUser).replace(/[^A-Za-z0-9-]/g,'')||defaultUser;
  // Personal env (hero text, site label, weather location) belongs to
  // DEFAULT_USER only. For any other ?username=, ignore it and use that
  // user's GitHub name/bio/location/blog; weather becomes a placeholder
  // rather than showing the default user's city as theirs.
  const isDefault=user.toLowerCase()===defaultUser.toLowerCase();
  const cfg=isDefault
    ?{title:env.HERO_TITLE,subtitle:env.HERO_SUBTITLE,tagline:env.HERO_TAGLINE,skills:env.HERO_SKILLS,site:env.SITE_LABEL,city:env.WEATHER_CITY}
    :{};
  const weatherEnv=isDefault?env:{...env,WEATHER_LAT:undefined,WEATHER_LON:undefined,WEATHER_CITY:undefined,WEATHER_TZ:undefined};
  const ttl=+(env.CACHE_TTL_SEC||1800);
  const head=request.method==='HEAD';
  // Accept both /api/hero and /api/hero.svg (GitHub Camo + README friendly).
  const path=(url.pathname.replace(/\/$/,'')||'/').replace(/\.svg$/i,'');
  if(path==='/'||path==='/health') return new Response(head?null:JSON.stringify({ok:true,service:'github-cards-app',user,card_mode:(env.CARD_MODE||'local').toLowerCase()==='camo'?'camo':'local',card_base_url:env.CARD_BASE_URL||null,endpoints:['/api/views.svg','/api/trophy.svg','/api/stats.svg','/api/langs.svg','/api/streak.svg','/api/hero.svg','/api/weather.svg','/api/activity.svg','/api/cat.svg','/api/room.svg']}),{headers:{'content-type':'application/json'}});
  if(path==='/api/hero'){
    const {data,state}=await cached(store,`github:${user}:v2`,ttl,()=>fetchGitHub(fetchFn,env,user));
    return svgResponse(render.hero(user,cfg,data),{state,head});
  }
  if(path==='/api/cat') return svgResponse(render.cat(user),{head});
  if(path==='/api/views'){
    const key=`views:${user}`; let count=+(await store.get(key).catch(()=>0))||0;
    if(!head&&url.searchParams.get('count')!=='false'){ count++; await store.set(key,String(count)); }
    return svgResponse(render.views(user,count),{cache:0,state:'live',head});
  }
  if(path==='/api/weather'){
    const {data,state}=await cached(store,`weather:${weatherEnv.WEATHER_LAT||'unset'},${weatherEnv.WEATHER_LON||'unset'}`,ttl,()=>fetchWeather(fetchFn,weatherEnv));
    return svgResponse(render.weather(data,cfg),{state,head});
  }
  if(path==='/api/room'){
    const [ghR,wxR]=await Promise.all([
      cached(store,`github:${user}:v2`,ttl,()=>fetchGitHub(fetchFn,env,user)),
      cached(store,`weather:${weatherEnv.WEATHER_LAT||'unset'},${weatherEnv.WEATHER_LON||'unset'}`,ttl,()=>fetchWeather(fetchFn,weatherEnv)),
    ]);
    const state=[ghR.state,wxR.state].includes('placeholder')?'placeholder':[ghR.state,wxR.state].includes('stale')?'stale':[ghR.state,wxR.state].includes('live')?'live':'cache';
    return svgResponse(render.room(user,ghR.data,wxR.data,cfg),{state,head});
  }
  const kind={'/api/stats':'stats','/api/langs':'langs','/api/streak':'streak','/api/trophy':'trophy','/api/activity':'activity'}[path];
  if(kind){
    const {data,state}=await cached(store,`github:${user}:v2`,ttl,()=>fetchGitHub(fetchFn,env,user));
    return svgResponse(render[kind](user,data),{state,head});
  }
  return new Response('Not found',{status:404});
}
export { esc, streakFromDays };
