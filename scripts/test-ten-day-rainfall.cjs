const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('assets/utech-main.js','utf8');
function extract(name){
    let start=source.indexOf('function '+name+'(');
    if(source.slice(start-6,start)==='async ')start-=6;
    return source.slice(start,source.indexOf('\n}',start)+2);
}
const cells=new Map();
const pending=[];
let mode='rainfall',coefficient=.5,user='main',rainUser='rain-source';
const sandbox={MAIN_SUMMARY_DAYS:10,console,Map,
    document:{getElementById(id){if(!cells.has(id))cells.set(id,{style:{}});return cells.get(id);}},
    getMainUserIdInputValue:()=>user,
    getOutsideSourceRequest:()=>({userId:user,pointId:'P11'}),
    getRainfallSourceRequest:()=>({userId:rainUser}),
    getRainfallCalculationMode:()=>mode,getRainfallTipCoefficient:()=>coefficient,
    getTenDayJstDateKey:offset=>'2026-12-'+String(21-offset).padStart(2,'0'),
    getTenDayJstNowSqlDateTime:()=> '2026-12-21 12:00:00',
    fetchDataSafe:(...args)=>new Promise(resolve=>pending.push({args,resolve})),
    localStorage:{setItem(){}},Chart:{getChart:()=>null},allCharts:[],rainfallRequestSequence:0
};
for(const name of ['clearAllSyncedTooltips','destroyRainChart','restoreMainGraphVisibility','restoreMainAxisLinks','saveUserIdHistory','updateOutsideSourceNote','updateRainfallSourceNote','resetDailyTempStats','renderEnvironmentScores','initializeTenDaySummaryTables','loadTenDayTemperatureSummaries','loadTenDaySolarSummary','clearSyncedTooltipGroup','clearChartNoDataState'])sandbox[name]=()=>{};
const c=vm.createContext(sandbox);
vm.runInContext('let tenDayRainfallRequestSequence=0;'+['getSummaryRowDateKey','createDailyRainfallMap','renderTenDayRainfallSummary','resetTenDayRainfallSummary','invalidateTenDayRainfallSummary','loadTenDayRainfallSummary','loadTenDayDailySummaries','formatDailySummaryRainfallValue','isFiniteRainfallValue','destroyCharts'].map(extract).join('\n'),c);
// Exercise the actual loadData startup sequence through chart destruction and daily fetch startup.
const start=source.indexOf('async function loadData(');
vm.runInContext(source.slice(start,source.indexOf('    try{',start))+'}',c);
const rows=[
    {recorded_at:'2026-12-21 01:00:00',rainfall_interval:'2.25',rainfall_tip_interval:4},
    {recorded_at:'2026-12-21 02:00:00',rainfall_interval:'1.25',rainfall_tip_interval:3},
    {recorded_at:'2026-12-21 03:00:00',rainfall_interval:null,rainfall_tip_interval:null},
    {recorded_at:'2026-12-20 01:00:00',rainfall_interval:0,rainfall_tip_interval:0}
];
(async()=>{
    await c.loadData();
    assert.equal(pending[0].args[0],'rain-source');
    assert.equal(pending[0].args[1],'P41');
    assert.equal(pending[0].args[2].start,'2026-12-12 00:00:00');
    pending[0].resolve({data:rows});
    await new Promise(setImmediate);
    assert.equal(cells.get('outsideDay9Rain').textContent,'4','daily rainfall survives chart initialization');
    assert.equal(cells.get('outsideDay8Rain').textContent,'0','zero is a valid measurement');
    assert.equal(cells.get('outsideDay7Rain').textContent,'-','missing remains missing');
    assert.equal(cells.get('outsideDay9Rain').style.color,'#0000FF');
    assert.equal(cells.get('outsideDay8Rain').style.color,'#0000FF','valid zero is blue');
    assert.equal(cells.get('outsideDay7Rain').style.color,'#000');
    mode='tip';
    const tip=c.loadTenDayRainfallSummary(rainUser);
    pending[1].resolve({data:rows});await tip;
    assert.equal(cells.get('outsideDay9Rain').textContent,'4','tip coefficient applied');
    const stale=c.loadTenDayRainfallSummary(rainUser);
    c.invalidateTenDayRainfallSummary();pending[2].resolve({data:rows});await stale;
    assert.equal(cells.get('outsideDay9Rain').textContent,'-','stale request remains rejected');
    assert.equal(cells.get('outsideDay9Rain').style.color,'#000','reset restores black');
    console.log('Ten-day rainfall tests passed: loadData initialization order, alternate source, range, rainfall/tip totals, valid zero, missing values and invalidated requests.');
})().catch(error=>{console.error(error);process.exitCode=1;});
