const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const helper=fs.readFileSync('chart-label-color.js','utf8');
const paths=['assets/utech-shared.js','yui-tech/index.html','g-flow/temperature.js'];
let cases=0;
for(const path of paths){
 const source=fs.readFileSync(path,'utf8');
 const start=source.indexOf('const pointLabelPlugin = {');
 const plugin=source.slice(start,source.indexOf('\n};',start)+3);
 for(const latest of [false,true])for(const [dataset,expected]of [
  [{label:'温度 (℃)',borderColor:'rgb(255, 0, 0)'},'rgb(255, 0, 0)'],
  [{label:'湿度 (%)',borderColor:'rgb(0, 100, 255)'},'rgb(0, 100, 255)'],
  [{label:'日射強度 (W/㎡)',borderColor:'#FFBF00',pointLabelColor:'#997300'},'#997300'],
  [{label:'積算日射量 (MJ/㎡)',borderColor:'#FF0000'},'#FF0000'],
  [{label:'fallback',borderColor:()=> 'red'},'#000']
 ]){
  const rendered=[];
  const ctx={save(){},restore(){},measureText:t=>({width:t.length*6}),beginPath(){},arc(){},fill(){},stroke(){},fillRect(){},fillText(text){rendered.push([text,this.fillStyle]);}};
  const point={x:100,y:100};
  const chart={ctx,tooltip:{getActiveElements:()=>[{datasetIndex:0,index:0}]},data:{datasets:[{...dataset,data:[{x:1,y:25}]}]},getDatasetMeta:()=>({data:[point]}),scales:{x:{getPixelForValue:()=>100},y:{getPixelForValue:()=>100,options:{title:{text:''}}}},chartArea:{left:0,right:500,top:0,bottom:300},canvas:{id:'test'}};
  const context=vm.createContext({window:{},syncedCrosshairLatest:{1:latest},cursorLatest:latest,getChartSyncGroup:()=>1,isAuxiliaryChartDataset:()=>false});
  vm.runInContext(helper+'\n'+plugin+'\npointLabelPlugin.afterDatasetsDraw(testChart);',vm.createContext(Object.assign(context,{testChart:chart})));
  assert.equal(rendered.length,2,path+' draws name and value');
  assert.ok(rendered.every(([,color])=>color===expected),path+' '+dataset.label+' latest='+latest);
  cases++;
 }
}
for(const [file,src]of [['index.html','chart-label-color.js'],['u-tech-plus/index.html','chart-label-color.js'],['yui-tech/index.html','../chart-label-color.js'],['g-flow/index.php',"../chart-label-color.js"]]){
 const html=fs.readFileSync(file,'utf8');
 assert.ok(html.includes(src),file+' includes shared helper');
 const consumer=file==='g-flow/index.php'?html.indexOf("'temperature.js'"):file==='yui-tech/index.html'?html.indexOf('const pointLabelPlugin'):html.indexOf('src="assets/utech-shared.js"');
 assert.ok(html.indexOf(src)<consumer,file+' loads helper before consumers');
}
const yui=fs.readFileSync('yui-tech/index.html','utf8');
for(const match of yui.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/\bsrc=/.test(match[1]))new vm.Script(match[2]);
console.log('Chart label color tests passed: '+cases+' real-plugin draw cases, including latest values, fallback colors, four-page loading order and Yui inline syntax.');
