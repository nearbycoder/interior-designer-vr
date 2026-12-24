import {schedule,scheduleCSV} from './report-data.js'
import {sections,reportBody,reportStyle,reportHTML} from './report-paper.js'
import {$,$$,modal,download,icon,escape,options} from './ui.js'
import {capture} from './photography.js'

export function projectReport(a){
  const data=schedule(a.plan,a.record.start,a.report,a.g.read(6))
  Object.assign(data,{prefs:{...a.prefs},reserve:10,name:a.name,photo:a.record.cover||''})
  try{data.photo=capture(a,{mode:'walk',size:1440,before:false})}catch{}
  const pages=a.quiet?sections.slice(0,4):sections
  const tabs=pages.map((label,i)=>'<button data-report-page="'+i+'">'+label+'</button>').join('')
  const el=modal('<style>'+reportStyle+'</style><div class="ps-controls"><div class="ps-bar"><div><div class="kicker">Project report</div>'+
    '<h2 id="dialog-heading">'+escape(a.name)+'</h2></div>'+
    '<button data-save-csv class="btn secondary">'+icon('table-2')+'CSV</button><button data-save-report class="btn wine">'+icon('file-down')+'Save HTML</button></div>'+
    '<div class="ps-bar"><nav aria-label="Report sections">'+tabs+'</nav>'+
    '<label><span>Offcuts</span><select aria-label="Offcut allowance" data-reserve>'+options([0,5,10,15,20].map(id=>({id,name:id+'%'})),data.reserve)+'</select></label></div></div>'+
    '<div class="ps-scroll"></div><div class="ps-help">Both downloads include all sections. Open the HTML file in your browser to print or save a PDF. CSV measurements are metric.</div>','project-report')
  const main=$('.ps-scroll',el)
  let section=0
  function show(i){
    section=i
    for(const button of $$('[data-report-page]',el))button.setAttribute('aria-pressed',String(+button.dataset.reportPage===i))
    main.innerHTML=reportBody(data,i)
    main.scrollTop=0
  }
  for(const b of $$('[data-report-page]',el))b.onclick=()=>show(+b.dataset.reportPage)
  $('[data-reserve]',el).onchange=e=>{data.reserve=Number(e.target.value);show(1)}
  $('[data-save-report]',el).onclick=()=>download(new Blob([reportHTML(data)],{type:'text/html'}),data.name+' - project report.html')
  $('[data-save-csv]',el).onclick=()=>download(new Blob([scheduleCSV(data,data.name,data.reserve)],{type:'text/csv;charset=utf-8'}),data.name+' - schedule.csv')
  show(section)
}
