// Run the actual graph PHP aggregation and the ten-day JavaScript aggregation on identical P41 rows.
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict');
const main=fs.readFileSync('assets/utech-main.js','utf8');
const php=fs.readFileSync('get_rainfall_data.php','utf8');
function extract(name){const start=main.indexOf('function '+name+'(');return main.slice(start,main.indexOf('\n}',start)+2);}
const c=vm.createContext({Map});
vm.runInContext(['getSummaryRowDateKey','isFiniteRainfallValue','createDailyRainfallMap','formatDailySummaryRainfallValue'].map(extract).join('\n'),c);
const graphPhp=php.slice(php.indexOf('function rainfallEpochMilliseconds('),php.indexOf('function runRainfallApi('));
const runner=graphPhp+`
$fixture=json_decode(stream_get_contents(STDIN),true);
$tz=new DateTimeZone('Asia/Tokyo');
$result=buildRainfallAggregation($fixture['rows'],new DateTimeImmutable('2026-12-19 00:00:00',$tz),new DateTimeImmutable('2026-12-19 00:00:00',$tz),new DateTimeImmutable('2026-12-21 12:00:00',$tz),$tz,'rainfall',999);
echo json_encode($result);
`;
function compare(rows){
 const graph=JSON.parse(cp.execFileSync('php',['-r',runner],{input:JSON.stringify({rows}),encoding:'utf8'}));
 const summary=c.createDailyRainfallMap(rows,'rainfall',999);
 for(const [date,key] of [['2026-12-19','day_before_yesterday'],['2026-12-20','yesterday'],['2026-12-21','today']]){
  const day=summary.get(date),value=day?.count?day.hundredths/100:null;
  assert.equal(value,graph.daily_totals[key],date+' raw totals');
  const points=graph.hourly.filter(p=>p.date_key===date&&!p.missing);
  assert.equal(value,points.length?points.at(-1).daily_cumulative:null,date+' last graph cumulative point');
  if(value!==null)assert.equal(c.formatDailySummaryRainfallValue(value),String(Math.round(graph.daily_totals[key])));
 }
 return graph.daily_totals;
}
const fixture=[
 {recorded_at:'2026-12-19 00:00:00',rainfall_interval:'0.00',rainfall_cumulative:10000,rainfall_tip_interval:9999},
 {recorded_at:'2026-12-20 00:00:00',rainfall_interval:'0.12',rainfall_cumulative:10000,rainfall_tip_interval:9999},
 {recorded_at:'2026-12-20 23:59:59',rainfall_interval:'0.23',rainfall_cumulative:10000,rainfall_tip_interval:9999},
 {recorded_at:'2026-12-21 00:00:00',rainfall_interval:'1.25',rainfall_cumulative:10000,rainfall_tip_interval:9999},
 {recorded_at:'2026-12-21 09:10:00',rainfall_interval:null,rainfall_cumulative:10000,rainfall_tip_interval:9999},
 {recorded_at:'2026-12-21 11:10:00',rainfall_interval:'2.25',rainfall_cumulative:10000,rainfall_tip_interval:9999}
];
assert.deepEqual(compare(fixture),{day_before_yesterday:0,yesterday:.35,today:3.5});
compare([]);
const many=[];
for(let d=19;d<=21;d++)for(let minute=0;minute<(d===21?720:1440);minute+=10){
 many.push({recorded_at:`2026-12-${d} ${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}:00`,rainfall_interval:minute%70===0?null:((minute*13+d)%100/100).toFixed(2)});
}
compare(many);
console.log('PHP graph / JavaScript ten-day parity passed: daily boundaries, raw totals, last cumulative points, missing/zero, 10-minute samples, and ignored cumulative/tip/coefficient fields in rainfall mode.');
console.log('Display example: graph 0.35 mm -> summary 0 mm; graph 3.50 mm -> summary 4 mm (integer rounding).');
