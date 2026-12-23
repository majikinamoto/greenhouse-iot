const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const helper=fs.readFileSync('chart-label-color.js','utf8');
const latest=fs.readFileSync('chart-latest-value.js','utf8');
const standard=[
 ['温度 (℃)','red',21.41,'温度_21.4℃'],
 ['湿度 (%)','blue',72.39,'湿度_72.4%'],
 ['日射強度 (W/㎡)','#FFBF00',123.45,'日射強度_123.5W/㎡','#997300'],
 ['積算日射量 (MJ/㎡)','red',4.23,'積算日射量_4.2MJ/㎡'],
 ['CO2','gray',450.9,'CO2_451ppm',undefined,'ppm'],
 ['風速 (m/s)','green',1.234,'風速_1.23m/s',undefined,'m/s','windChartP61']
];
let count=0;
for(const [label,color,value,text,override,title='',id='test']of standard){
 for(const page of ['assets/utech-shared.js','yui-tech/index.html','g-flow/temperature.js']){
  let latestPlugin;const rendered=[];
  const ctx={save(){},restore(){},measureText:t=>({width:t.length*6}),beginPath(){},arc(){},fill(){},stroke(){},fillRect(){},fillText(text){rendered.push({text,color:this.fillStyle});}};
  const dataset={label,borderColor:color,pointLabelColor:override,data:[{x:1734930000000,y:value}]};
  const chart={ctx,$latestValue:true,width:600,canvas:{id},data:{datasets:[dataset]},chartArea:{left:0,right:500,top:0,bottom:300},isDatasetVisible:()=>true,scales:{x:{min:1734930000000,max:1734930000000,getPixelForValue:()=>300},y:{options:{title:{text:title}},getPixelForValue:()=>150}},getDatasetMeta:()=>({data:[{x:300,y:150}],controller:{getParsed:()=>dataset.data[0]}}),tooltip:{getActiveElements:()=>[{datasetIndex:0,index:0}]}};
  const sandbox={window:{},Chart:{register:p=>{latestPlugin=p;}},syncedCrosshairLatest:{1:false},getChartSyncGroup:()=>1,cursorLatest:false,isAuxiliaryChartDataset:()=>false};
  const c=vm.createContext(sandbox);vm.runInContext(helper+'\n'+latest,c);
  const src=fs.readFileSync(page,'utf8'),start=src.indexOf('const pointLabelPlugin = {');
  vm.runInContext(src.slice(start,src.indexOf('\n};',start)+3)+'\nwindow.normal=pointLabelPlugin;',c);
  sandbox.window.normal.afterDatasetsDraw(chart);
  const normalText=rendered.map(r=>r.text).join(''),normalColor=rendered.at(-1).color;
  rendered.length=0;latestPlugin.afterDraw(chart);
  assert.equal(normalText,text,page);
  assert.equal(rendered[0].text,normalText,page+' same format in latest view');
  assert.equal(rendered[0].color,normalColor,page+' same color in latest view');
  assert.equal(normalColor,override||color);count++;
 }
}
// Specialized pages share their original value-only format for both paths.
const c=vm.createContext({window:{}});vm.runInContext(helper,c);
for(const format of [v=>v.toFixed(0)+' %',v=>v.toFixed(2)+' m/s',v=>v.toFixed(2)+' L',v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:2}).format(v)+' ℃·日']){
 const chart={$pointLabelFormat:(ds,value)=>({labelText:'',valueText:format(value)})};
 assert.equal(c.window.UTechChartLabelColor.text(chart,{},21.415),format(21.415));
}
for(const path of ['index.html','u-tech-plus/index.html','yui-tech/index.html','g-flow/index.php','u-tech-next/index.html','u-tech-dd/index.html']){
 const html=fs.readFileSync(path,'utf8');assert.ok(html.indexOf('chart-label-color.js')<html.indexOf('chart-latest-value.js'),path+' helper loaded first');
}
console.log('Hover/latest parity passed: '+count+' actual paired draw cases, specialized formats and six-service script order.');
